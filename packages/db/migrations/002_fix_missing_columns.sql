-- Migration 002: Add missing columns to exports and projects tables

-- 1. Add error_detail column to exports table
ALTER TABLE exports 
ADD COLUMN IF NOT EXISTS error_detail TEXT;

-- 2. Add exported_asset_ref column to projects table
ALTER TABLE projects 
ADD COLUMN IF NOT EXISTS exported_asset_ref TEXT;

-- 3. Recover any stale export records currently stuck in 'rendering' state
UPDATE exports
SET status = 'failed', error_detail = 'Export interrupted or encountered asset fetch error during initial run'
WHERE status = 'rendering';
