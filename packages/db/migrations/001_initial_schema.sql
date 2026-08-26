-- Enable UUID generation extension if available
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Migration Tracking Table
CREATE TABLE IF NOT EXISTS schema_migrations (
    id SERIAL PRIMARY KEY,
    migration_name VARCHAR(255) UNIQUE NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Projects Table
CREATE TABLE IF NOT EXISTS projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    prompt TEXT NOT NULL,
    aspect_ratio VARCHAR(10) NOT NULL DEFAULT '16:9' CHECK (aspect_ratio IN ('16:9', '9:16')),
    target_duration_seconds INTEGER NOT NULL DEFAULT 300,
    status VARCHAR(50) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'storyboard_ready', 'generating_scenes', 'scenes_ready', 'composing', 'completed', 'failed')),
    current_storyboard_version_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Storyboard Versions Table
CREATE TABLE IF NOT EXISTS storyboard_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    spec_json JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_project_storyboard_version UNIQUE (project_id, version_number)
);

-- Add foreign key constraint for projects.current_storyboard_version_id
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_projects_current_storyboard_version'
    ) THEN
        ALTER TABLE projects
        ADD CONSTRAINT fk_projects_current_storyboard_version
        FOREIGN KEY (current_storyboard_version_id)
        REFERENCES storyboard_versions(id)
        ON DELETE SET NULL;
    END IF;
END $$;

-- Scenes Table
CREATE TABLE IF NOT EXISTS scenes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    storyboard_version_id UUID NOT NULL REFERENCES storyboard_versions(id) ON DELETE CASCADE,
    scene_key VARCHAR(50) NOT NULL,
    order_index INTEGER NOT NULL,
    scene_type VARCHAR(20) NOT NULL CHECK (scene_type IN ('remotion', 'manim')),
    visual_description TEXT NOT NULL,
    narration_text TEXT NOT NULL,
    estimated_duration_seconds REAL NOT NULL DEFAULT 6.0,
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Scene Renders Table (Stores generation artifacts per scene)
CREATE TABLE IF NOT EXISTS scene_renders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scene_id UUID NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL DEFAULT 1,
    scene_type VARCHAR(20) NOT NULL CHECK (scene_type IN ('remotion', 'manim')),
    recipe_or_component VARCHAR(100),
    generated_code_or_params JSONB NOT NULL DEFAULT '{}'::jsonb,
    audio_asset_ref TEXT,
    audio_duration_seconds REAL,
    word_timestamps JSONB DEFAULT '[]'::jsonb,
    preview_asset_ref TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'generating', 'ready', 'failed')),
    approved BOOLEAN NOT NULL DEFAULT FALSE,
    error_detail TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_scene_render_version UNIQUE (scene_id, version_number)
);

-- Jobs Table (For Background Polling Worker)
CREATE TABLE IF NOT EXISTS jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    job_type VARCHAR(50) NOT NULL CHECK (job_type IN ('plan_storyboard', 'generate_scene', 'render_scene', 'tts_scene', 'compose_master', 'render_final')),
    status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    result_ref TEXT,
    error TEXT,
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 3,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Exports Table
CREATE TABLE IF NOT EXISTS exports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    storyboard_version_id UUID REFERENCES storyboard_versions(id) ON DELETE SET NULL,
    output_asset_ref TEXT NOT NULL,
    resolution VARCHAR(20) NOT NULL DEFAULT '1080p',
    aspect_ratio VARCHAR(10) NOT NULL DEFAULT '16:9',
    file_size_bytes BIGINT,
    duration_seconds REAL,
    status VARCHAR(30) NOT NULL DEFAULT 'ready' CHECK (status IN ('rendering', 'ready', 'failed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indices for performance
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_storyboard_versions_project_id ON storyboard_versions(project_id);
CREATE INDEX IF NOT EXISTS idx_scenes_storyboard_version_id ON scenes(storyboard_version_id);
CREATE INDEX IF NOT EXISTS idx_scene_renders_scene_id ON scene_renders(scene_id);
CREATE INDEX IF NOT EXISTS idx_scene_renders_project_id ON scene_renders(project_id);
CREATE INDEX IF NOT EXISTS idx_jobs_status_created ON jobs(status, created_at);
CREATE INDEX IF NOT EXISTS idx_exports_project_id ON exports(project_id);
