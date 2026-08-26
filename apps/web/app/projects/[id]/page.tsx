'use client';

import React, { useState, useEffect, useRef, use } from 'react';
import Link from 'next/link';
import { Button } from '@workspace/ui/components/button';
import {
  VideoPlayer,
  SingleScenePlayer,
  SceneRenderItem,
  MasterCompositionProps,
  defaultTheme,
} from '@workspace/remotion';
import {
  ArrowLeft,
  Sparkles,
  Layers,
  Play,
  CheckCircle,
  RefreshCw,
  Sliders,
  Film,
  Download,
  AlertCircle,
  Plus,
  Trash2,
  ChevronRight,
  Monitor,
  Smartphone,
  Volume2,
} from 'lucide-react';

interface SceneItem {
  id: string;
  storyboard_version_id: string;
  scene_key: string;
  order_index: number;
  scene_type: 'remotion' | 'manim';
  visual_description: string;
  narration_text: string;
  estimated_duration_seconds: number;
  data: Record<string, any>;
}

interface SceneRenderRecord {
  id: string;
  scene_id: string;
  version_number: number;
  scene_type: 'remotion' | 'manim';
  recipe_or_component: string;
  generated_code_or_params: Record<string, any>;
  audio_asset_ref: string | null;
  audio_duration_seconds: number | null;
  word_timestamps: any[];
  preview_asset_ref: string | null;
  status: 'pending' | 'generating' | 'ready' | 'failed';
  approved: boolean;
  error_detail: string | null;
}

interface ProjectDetail {
  id: string;
  title: string;
  prompt: string;
  aspect_ratio: '16:9' | '9:16';
  target_duration_seconds: number;
  status: string;
  exported_asset_ref?: string | null;
  created_at: string;
}

interface ExportRecord {
  id: string;
  project_id: string;
  output_asset_ref: string;
  resolution: string;
  aspect_ratio: string;
  file_size_bytes: number | null;
  duration_seconds: number | null;
  status: 'rendering' | 'ready' | 'failed';
  error_detail: string | null;
  created_at: string;
}

export default function ProjectStudioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const projectId = resolvedParams.id;

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [scenes, setScenes] = useState<SceneItem[]>([]);
  const [renders, setRenders] = useState<SceneRenderRecord[]>([]);
  const [storyboard, setStoryboard] = useState<any>(null);
  const [jobs, setJobs] = useState<any[]>([]);
  const [latestExport, setLatestExport] = useState<ExportRecord | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeCheckpoint, setActiveCheckpoint] = useState<1 | 2 | 3>(1);

  // Checkpoint 1: Editing State
  const [editableScenes, setEditableScenes] = useState<SceneItem[]>([]);
  const [isSavingStoryboard, setIsSavingStoryboard] = useState(false);

  // Checkpoint 2: Selected Scene for Review
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
  const [regenerateFeedback, setRegenerateFeedback] = useState('');
  const [isRegeneratingScene, setIsRegeneratingScene] = useState(false);

  const [isRetrying, setIsRetrying] = useState(false);
  const hasInitializedCheckpoint = useRef(false);

  // Fetch project state
  const fetchProjectData = async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      const data = await res.json();
      if (data.success) {
        setProject(data.project);
        setStoryboard(data.storyboard);
        setScenes(data.scenes || []);
        setEditableScenes((prev) => (prev.length === 0 ? (data.scenes || []) : prev));
        setRenders(data.renders || []);
        setJobs(data.jobs || []);

        // Initialize active checkpoint only on initial load so polling does not override user navigation
        if (!hasInitializedCheckpoint.current) {
          if (data.project.status === 'completed' || data.project.status === 'scenes_ready') {
            setActiveCheckpoint(3);
          } else if (
            data.project.status === 'storyboard_ready' ||
            data.project.status === 'rendering_scenes' ||
            (data.renders && data.renders.length > 0)
          ) {
            setActiveCheckpoint(2);
          }
          hasInitializedCheckpoint.current = true;
        }

        // Functional update to avoid stale closure overriding user's selected scene
        setSelectedSceneId((prev) => {
          if (prev && data.scenes?.some((s: SceneItem) => s.id === prev)) {
            return prev;
          }
          return data.scenes?.[0]?.id || null;
        });
      }
    } catch (err) {
      console.error('Error fetching project data:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchExportStatus = async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}/export`);
      const data = await res.json();
      if (data.export) {
        setLatestExport(data.export);
        if (data.export.status === 'ready' || data.export.status === 'failed') {
          setIsExporting(false);
        }
      }
    } catch (err) {
      console.warn('Could not fetch export status:', err);
    }
  };

  const handleTriggerExport = async () => {
    setIsExporting(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/export`, {
        method: 'POST',
      });
      const data = await res.json();
      if (data.success) {
        await fetchExportStatus();
        await fetchProjectData();
      } else {
        alert(data.error || 'Failed to trigger video export');
        setIsExporting(false);
      }
    } catch {
      alert('Error triggering video export');
      setIsExporting(false);
    }
  };

  const handleRetryProject = async () => {
    setIsRetrying(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/retry`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        await fetchProjectData();
      } else {
        alert(data.error || 'Failed to retry');
      }
    } catch {
      alert('Error triggering retry');
    } finally {
      setIsRetrying(false);
    }
  };

  useEffect(() => {
    fetchProjectData();
    fetchExportStatus();
    const interval = setInterval(() => {
      fetchProjectData();
      fetchExportStatus();
    }, 3500);
    return () => clearInterval(interval);
  }, [projectId]);

  // Checkpoint 1: Save Storyboard
  const handleSaveStoryboard = async () => {
    setIsSavingStoryboard(true);
    try {
      const spec = {
        title: project?.title || 'Video Storyboard',
        target_duration_seconds: project?.target_duration_seconds || 180,
        aspect_ratio: project?.aspect_ratio || '16:9',
        scenes: editableScenes.map((s, idx) => ({
          id: s.scene_key || `scene_${idx + 1}`,
          order: idx + 1,
          scene_type: s.scene_type,
          visual_description: s.visual_description,
          narration: s.narration_text,
          estimated_duration_seconds: Number(s.estimated_duration_seconds) || 6.0,
          data: s.data || {},
        })),
      };

      const res = await fetch(`/api/projects/${projectId}/storyboard`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ spec }),
      });

      const data = await res.json();
      if (data.success) {
        await fetchProjectData();
        setActiveCheckpoint(2);
      }
    } catch (err) {
      alert('Failed to save storyboard');
    } finally {
      setIsSavingStoryboard(false);
    }
  };

  // Checkpoint 2: Single Scene Regeneration
  const handleRegenerateScene = async (sceneId: string) => {
    setIsRegeneratingScene(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/scenes/${sceneId}/regenerate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedback: regenerateFeedback }),
      });
      const data = await res.json();
      if (data.success) {
        setRegenerateFeedback('');
        await fetchProjectData();
      }
    } catch (err) {
      alert('Failed to queue regeneration');
    } finally {
      setIsRegeneratingScene(false);
    }
  };

  // Checkpoint 2: Scene Approval
  const handleToggleApprove = async (sceneId: string, currentApproved: boolean) => {
    try {
      await fetch(`/api/projects/${projectId}/scenes/${sceneId}/approve`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approved: !currentApproved }),
      });
      await fetchProjectData();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading || !project) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-zinc-400">
        <RefreshCw className="w-6 h-6 animate-spin mr-3 text-blue-500" />
        <span>Loading Studio Workspace...</span>
      </div>
    );
  }

  // Selected scene and render
  const selectedScene = scenes.find((s) => s.id === selectedSceneId) || scenes[0];
  const selectedRender = renders.find((r) => r.scene_id === selectedScene?.id);

  // Prepare Remotion Composition Items for Master Video
  const masterSceneItems: SceneRenderItem[] = scenes.map((scene) => {
    const render = renders.find((r) => r.scene_id === scene.id);
    const durationSeconds = render?.audio_duration_seconds || scene.estimated_duration_seconds || 6.0;
    const durationInFrames = Math.max(30, Math.round(durationSeconds * 30));

    return {
      id: scene.id,
      sceneKey: scene.scene_key,
      sceneType: scene.scene_type,
      componentType: scene.scene_type === 'manim' ? 'manim_clip' : ((render?.recipe_or_component as any) || 'title_card'),
      params: render?.generated_code_or_params || {
        title: scene.visual_description.slice(0, 40),
        subtitle: scene.narration_text.slice(0, 80),
      },
      narrationAudioUrl: render?.audio_asset_ref || null,
      videoAssetUrl: render?.preview_asset_ref || null,
      durationInFrames,
      wordTimestamps: render?.word_timestamps || [],
    };
  });

  const masterCompositionProps: MasterCompositionProps = {
    scenes: masterSceneItems,
    aspectRatio: project.aspect_ratio,
    theme: defaultTheme,
    showCaptions: true,
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      {/* Studio Header */}
      <header className="border-b border-zinc-800 bg-zinc-900/70 backdrop-blur-md px-6 h-16 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-bold text-base text-zinc-100 flex items-center gap-2">
              <span>{project.title}</span>
              <span className="text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono flex items-center gap-1">
                {project.aspect_ratio === '9:16' ? (
                  <Smartphone className="w-3 h-3" />
                ) : (
                  <Monitor className="w-3 h-3" />
                )}
                {project.aspect_ratio}
              </span>
            </h1>
          </div>
        </div>

        {/* Checkpoint Stepper Tabs */}
        <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-xl p-1 text-xs">
          <button
            onClick={() => setActiveCheckpoint(1)}
            className={`px-4 py-1.5 rounded-lg font-medium transition-all ${
              activeCheckpoint === 1
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            1. Storyboard Spec
          </button>
          <button
            onClick={() => setActiveCheckpoint(2)}
            className={`px-4 py-1.5 rounded-lg font-medium transition-all ${
              activeCheckpoint === 2
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            2. Scene Review ({renders.filter((r) => r.approved).length}/{scenes.length})
          </button>
          <button
            onClick={() => setActiveCheckpoint(3)}
            className={`px-4 py-1.5 rounded-lg font-medium transition-all ${
              activeCheckpoint === 3
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            3. Master Timeline & Export
          </button>
        </div>
      </header>

      {/* Main Studio Body */}
      <main className="flex-1 p-6 max-w-7xl mx-auto w-full space-y-6">
        {/* Error Alert Banner */}
        {(project.status === 'failed' || jobs.some((j) => j.status === 'failed')) && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-red-400">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <div>
                <span className="font-semibold text-sm block">Generation Issue Encountered</span>
                <span className="text-xs text-red-300/80">
                  {jobs.find((j) => j.status === 'failed')?.error || 'A task failed during processing. Check worker logs or retry below.'}
                </span>
              </div>
            </div>
            <Button
              onClick={handleRetryProject}
              disabled={isRetrying}
              className="bg-red-600 hover:bg-red-500 text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center gap-1.5 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
              <span>Retry Generation</span>
            </Button>
          </div>
        )}

        {/* Storyboard In-Progress Banner */}
        {scenes.length === 0 && project.status !== 'failed' && (
          <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-6 text-center space-y-3">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-blue-400" />
            <h3 className="font-bold text-sm text-zinc-200">
              AI Storyboard Planner Working...
            </h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              OpenRouter is currently breaking down your prompt into scene-by-scene visual instructions and narration scripts.
            </p>
          </div>
        )}
        {/* ========================================================================= */}
        {/* CHECKPOINT 1: STORYBOARD EDITOR */}
        {/* ========================================================================= */}
        {activeCheckpoint === 1 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-blue-400" />
                  <span>Checkpoint 1: Storyboard Plan & Script</span>
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Edit the narration, visual directions, and assign renderers (Remotion or Manim) before rendering.
                </p>
              </div>

              <Button
                onClick={handleSaveStoryboard}
                disabled={isSavingStoryboard}
                className="bg-blue-600 hover:bg-blue-500 text-white font-semibold px-5 py-2 rounded-xl flex items-center gap-2"
              >
                {isSavingStoryboard ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle className="w-4 h-4" />
                )}
                <span>Save & Proceed to Scene Review</span>
              </Button>
            </div>

            {/* Scenes List Editor */}
            <div className="space-y-4">
              {editableScenes.map((scene, idx) => (
                <div
                  key={scene.id || idx}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4 hover:border-zinc-700 transition-all"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-lg bg-zinc-800 flex items-center justify-center text-xs font-mono font-bold text-zinc-300">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-mono text-zinc-400">
                        {scene.scene_key}
                      </span>
                    </div>

                    {/* Renderer Switcher */}
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-zinc-400">Renderer:</label>
                      <select
                        value={scene.scene_type}
                        onChange={(e) => {
                          const updated = [...editableScenes];
                          if (updated[idx]) {
                            updated[idx] = { ...updated[idx], scene_type: e.target.value as 'remotion' | 'manim' };
                            setEditableScenes(updated);
                          }
                        }}
                        className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1 text-xs text-zinc-200 focus:outline-none focus:border-blue-500"
                      >
                        <option value="remotion">Remotion (Motion Graphics / UI)</option>
                        <option value="manim">Manim (Math / Geometry / Code)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Visual Description */}
                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1">
                        Visual Description (Prompt for renderer)
                      </label>
                      <textarea
                        rows={2}
                        value={scene.visual_description}
                        onChange={(e) => {
                          const updated = [...editableScenes];
                          if (updated[idx]) {
                            updated[idx] = { ...updated[idx], visual_description: e.target.value };
                            setEditableScenes(updated);
                          }
                        }}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-y"
                      />
                    </div>

                    {/* Narration Script */}
                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1">
                        Voiceover Narration Script (ElevenLabs TTS)
                      </label>
                      <textarea
                        rows={2}
                        value={scene.narration_text}
                        onChange={(e) => {
                          const updated = [...editableScenes];
                          if (updated[idx]) {
                            updated[idx] = { ...updated[idx], narration_text: e.target.value };
                            setEditableScenes(updated);
                          }
                        }}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-y"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* CHECKPOINT 2: SCENE REVIEW */}
        {/* ========================================================================= */}
        {activeCheckpoint === 2 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Scene Selector Sidebar */}
            <div className="lg:col-span-4 space-y-3">
              <h3 className="font-bold text-sm text-zinc-300 uppercase tracking-wider mb-2">
                Scenes ({scenes.length})
              </h3>

              <div className="space-y-2 max-h-[75vh] overflow-y-auto pr-1">
                {scenes.map((scene, idx) => {
                  const render = renders.find((r) => r.scene_id === scene.id);
                  const isSelected = selectedScene?.id === scene.id;

                  return (
                    <div
                      key={scene.id}
                      onClick={() => setSelectedSceneId(scene.id)}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-2 ${
                        isSelected
                          ? 'border-blue-500 bg-blue-500/10 shadow-md'
                          : 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-zinc-200">
                          {idx + 1}. {scene.scene_key}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full font-medium text-[10px] ${
                            render?.approved
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                              : render?.status === 'ready'
                              ? 'bg-blue-500/10 text-blue-400'
                              : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {render?.approved ? 'Approved' : render?.status || 'Queued'}
                        </span>
                      </div>

                      <p className="text-xs text-zinc-400 line-clamp-1">
                        {scene.visual_description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active Scene Preview & Edit Panel */}
            <div className="lg:col-span-8 space-y-6">
              {selectedScene && (
                <>
                  {/* Interactive Player Preview */}
                  <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4 shadow-xl">
                    <div className="flex items-center justify-between pb-3 mb-3 border-b border-zinc-800 text-xs text-zinc-400">
                      <span className="font-bold text-zinc-200">
                        {selectedScene.scene_key} Preview ({selectedScene.scene_type})
                      </span>
                      <span>
                        Duration: {(selectedRender?.audio_duration_seconds || selectedScene.estimated_duration_seconds).toFixed(1)}s
                      </span>
                    </div>

                    <div className="flex justify-center bg-black rounded-xl overflow-hidden max-h-[460px]">
                      <SingleScenePlayer
                        key={selectedScene.id}
                        props={{
                          scene: {
                            id: selectedScene.id,
                            sceneKey: selectedScene.scene_key,
                            sceneType: selectedScene.scene_type,
                            componentType: selectedScene.scene_type === 'manim' ? 'manim_clip' : ((selectedRender?.recipe_or_component as any) || 'title_card'),
                            params: selectedRender?.generated_code_or_params || {
                              title: selectedScene.visual_description,
                            },
                            narrationAudioUrl: selectedRender?.audio_asset_ref,
                            videoAssetUrl: selectedRender?.preview_asset_ref,
                            durationInFrames: Math.round((selectedRender?.audio_duration_seconds || selectedScene.estimated_duration_seconds || 6) * 30),
                            wordTimestamps: selectedRender?.word_timestamps || [],
                          },
                          aspectRatio: project.aspect_ratio,
                          theme: defaultTheme,
                        }}
                        durationInFrames={Math.round((selectedRender?.audio_duration_seconds || selectedScene.estimated_duration_seconds || 6) * 30)}
                        aspectRatio={project.aspect_ratio}
                      />
                    </div>
                  </div>

                  {/* Scene Controls & Actions */}
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-bold text-sm text-zinc-200">
                          Narration Script
                        </h4>
                        <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                          &ldquo;{selectedScene.narration_text}&rdquo;
                        </p>
                      </div>

                      <Button
                        onClick={() => handleToggleApprove(selectedScene.id, selectedRender?.approved || false)}
                        className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                          selectedRender?.approved
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200'
                        }`}
                      >
                        <CheckCircle className="w-4 h-4" />
                        <span>{selectedRender?.approved ? 'Approved ✓' : 'Approve Scene'}</span>
                      </Button>
                    </div>

                    {/* Regeneration Feedback Form */}
                    <div className="pt-3 border-t border-zinc-800 flex gap-2">
                      <input
                        type="text"
                        value={regenerateFeedback}
                        onChange={(e) => setRegenerateFeedback(e.target.value)}
                        placeholder="Instruction for regeneration (e.g. 'Make the chart bars emerald green and change title')..."
                        className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-blue-500"
                      />
                      <Button
                        onClick={() => handleRegenerateScene(selectedScene.id)}
                        disabled={isRegeneratingScene}
                        className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 rounded-xl flex items-center gap-1.5"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isRegeneratingScene ? 'animate-spin' : ''}`} />
                        <span>Regenerate</span>
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* CHECKPOINT 3: MASTER COMPOSITION & EXPORT */}
        {/* ========================================================================= */}
        {activeCheckpoint === 3 && (
          <div className="space-y-6">
            {latestExport?.status === 'failed' && latestExport?.error_detail && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 text-amber-400">
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  <div>
                    <span className="font-semibold text-sm block">Previous Export Failed</span>
                    <span className="text-xs text-amber-300/80">{latestExport.error_detail}</span>
                  </div>
                </div>
                <Button
                  onClick={handleTriggerExport}
                  disabled={isExporting}
                  className="bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center gap-1.5 shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isExporting ? 'animate-spin' : ''}`} />
                  <span>Retry Export</span>
                </Button>
              </div>
            )}

            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Film className="w-5 h-5 text-emerald-400" />
                  <span>Checkpoint 3: Master Cut Review & Export</span>
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Full assembled video with automated transitions, animated captions, and ducked audio.
                </p>
              </div>

              <div className="flex items-center gap-3">
                {isExporting || latestExport?.status === 'rendering' ? (
                  <Button
                    disabled
                    className="bg-zinc-800 text-zinc-300 font-semibold px-5 py-2.5 rounded-xl flex items-center gap-2 text-sm cursor-wait"
                  >
                    <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
                    <span>Rendering Master 1080p MP4...</span>
                  </Button>
                ) : latestExport?.status === 'ready' || project?.exported_asset_ref ? (
                  <div className="flex items-center gap-2">
                    <a
                      href={latestExport?.output_asset_ref || project?.exported_asset_ref || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={`video_${project?.id}.mp4`}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-5 py-2.5 rounded-xl shadow-lg shadow-emerald-500/20 flex items-center gap-2 text-sm transition-all"
                    >
                      <Download className="w-4 h-4" />
                      <span>
                        Download MP4 Video{' '}
                        {latestExport?.file_size_bytes
                          ? `(${(latestExport.file_size_bytes / (1024 * 1024)).toFixed(1)} MB)`
                          : '(1080p)'}
                      </span>
                    </a>
                    <Button
                      onClick={handleTriggerExport}
                      disabled={isExporting}
                      className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs px-3 py-2.5 rounded-xl flex items-center gap-1.5"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isExporting ? 'animate-spin' : ''}`} />
                      <span>Re-Export</span>
                    </Button>
                  </div>
                ) : (
                  <Button
                    onClick={handleTriggerExport}
                    disabled={isExporting}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-5 py-2.5 rounded-xl shadow-lg shadow-emerald-500/20 flex items-center gap-2 text-sm"
                  >
                    <Download className="w-4 h-4" />
                    <span>Export Final MP4</span>
                  </Button>
                )}
              </div>
            </div>

            {/* Master Video Player */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 flex flex-col items-center justify-center shadow-2xl">
              <div className="w-full max-w-4xl bg-black rounded-xl overflow-hidden shadow-2xl">
                <VideoPlayer
                  props={masterCompositionProps}
                  aspectRatio={project.aspect_ratio}
                  autoPlay={false}
                />
              </div>
            </div>

            {/* Timeline Breakdown */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-3">
              <h3 className="font-bold text-sm text-zinc-300">
                Timeline Breakdown ({scenes.length} Scenes)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                {scenes.map((scene, idx) => (
                  <div
                    key={scene.id}
                    onClick={() => {
                      setSelectedSceneId(scene.id);
                      setActiveCheckpoint(2);
                    }}
                    className="p-3 rounded-lg border border-zinc-800 bg-zinc-950 hover:border-zinc-700 cursor-pointer space-y-1 text-center group transition-colors"
                  >
                    <span className="text-[10px] font-mono text-zinc-500 block">
                      Scene {idx + 1} ({scene.scene_type})
                    </span>
                    <span className="text-xs font-semibold text-zinc-200 group-hover:text-blue-400 block truncate">
                      {scene.scene_key}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
