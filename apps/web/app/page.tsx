'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@workspace/ui/components/button';
import {
  Sparkles,
  Video,
  Layers,
  Smartphone,
  Monitor,
  Clock,
  ArrowRight,
  RefreshCw,
  Plus,
} from 'lucide-react';

interface ProjectItem {
  id: string;
  title: string;
  prompt: string;
  aspect_ratio: '16:9' | '9:16';
  target_duration_seconds: number;
  status: string;
  created_at: string;
  updated_at: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const [prompt, setPrompt] = useState('');
  const [title, setTitle] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [targetDuration, setTargetDuration] = useState(180);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);

  const fetchProjects = async () => {
    try {
      const res = await fetch('/api/projects');
      const data = await res.json();
      if (data.success && data.projects) {
        setProjects(data.projects);
      }
    } catch (err) {
      console.error('Failed to load projects:', err);
    } finally {
      setLoadingProjects(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          title: title.trim() || undefined,
          aspectRatio,
          targetDurationSeconds: targetDuration,
        }),
      });

      const data = await res.json();
      if (data.success && data.project) {
        router.push(`/projects/${data.project.id}`);
      } else {
        alert(data.error || 'Failed to create project');
      }
    } catch (err) {
      alert('Error creating project');
    } finally {
      setIsSubmitting(false);
    }
  };

  const setPromptExample = (exampleTitle: string, examplePrompt: string, ratio: '16:9' | '9:16') => {
    setTitle(exampleTitle);
    setPrompt(examplePrompt);
    setAspectRatio(ratio);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 selection:bg-blue-600 selection:text-white">
      {/* Header */}
      <header className="border-b border-zinc-800/80 bg-zinc-900/50 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Video className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
                MotionForge AI
              </span>
              <span className="ml-2 text-xs font-medium px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                Remotion + Manim
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-zinc-400 font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Hybrid Pipeline Ready</span>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-6 py-10 space-y-12">
        {/* Hero Form Section */}
        <section className="relative rounded-2xl border border-zinc-800 bg-gradient-to-b from-zinc-900/90 to-zinc-900/40 p-8 shadow-2xl overflow-hidden">
          <div className="absolute top-0 right-0 -mr-20 -mt-20 w-96 h-96 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-96 h-96 rounded-full bg-purple-500/10 blur-3xl pointer-events-none" />

          <div className="max-w-3xl mb-8 space-y-2">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl text-white">
              Create AI Motion Videos in Seconds
            </h1>
            <p className="text-zinc-400 text-base leading-relaxed">
              Describe your idea. Our hybrid engine plans a storyboard, renders mathematical animations with Manim, builds kinetic graphics with Remotion, and composes a finished video with synchronized ElevenLabs voiceover.
            </p>
          </div>

          <form onSubmit={handleCreateProject} className="space-y-6 relative z-10">
            {/* Title (Optional) */}
            <div>
              <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                Project Title (Optional)
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Visualizing Neural Network Cost Gradients"
                className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all"
              />
            </div>

            {/* Prompt Input */}
            <div>
              <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                Video Prompt & Key Points *
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                required
                rows={4}
                placeholder="Explain how gradient descent finds the minimum of a quadratic loss function. Start with a title card, show a 2D parabola graph with a moving tangent line, summarize key formulas, and conclude with key takeaways..."
                className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl p-4 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all resize-y"
              />
            </div>

            {/* Prompt Presets */}
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="text-xs text-zinc-500 self-center mr-1">Inspirations:</span>
              <button
                type="button"
                onClick={() =>
                  setPromptExample(
                    'Gradient Descent & Loss Functions',
                    'Explain the mathematics of Gradient Descent on a parabolic loss curve y = x^2. Contrast standard learning rates vs high learning rates, and show the step-by-step tangent line update.',
                    '16:9'
                  )
                }
                className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-zinc-300 border border-zinc-700/50 transition-colors"
              >
                📐 Math: Gradient Descent
              </button>
              <button
                type="button"
                onClick={() =>
                  setPromptExample(
                    'Q3 Product & Growth Metrics',
                    'Summarize our Q3 achievements: 4.2x user growth, 99.98% uptime, and 12,500 active teams. Include a bar chart comparing Q1 vs Q2 vs Q3.',
                    '16:9'
                  )
                }
                className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-zinc-300 border border-zinc-700/50 transition-colors"
              >
                📊 SaaS: Q3 Growth Metrics
              </button>
              <button
                type="button"
                onClick={() =>
                  setPromptExample(
                    'Quick Tech Tip: Linear Regression',
                    'A 60-second vertical explainer on how linear regression models best-fit lines through scatter points. Punchy kinetic captions and high-energy pacing.',
                    '9:16'
                  )
                }
                className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-zinc-300 border border-zinc-700/50 transition-colors"
              >
                📱 Mobile Short: Linear Fit
              </button>
            </div>

            {/* Settings: Aspect Ratio & Duration */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {/* Aspect Ratio */}
              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                  Aspect Ratio
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setAspectRatio('16:9')}
                    className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border text-sm font-medium transition-all ${
                      aspectRatio === '16:9'
                        ? 'border-blue-500 bg-blue-500/10 text-blue-400 shadow-sm shadow-blue-500/20'
                        : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    <Monitor className="w-4 h-4" />
                    <span>Landscape (16:9)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAspectRatio('9:16')}
                    className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border text-sm font-medium transition-all ${
                      aspectRatio === '9:16'
                        ? 'border-blue-500 bg-blue-500/10 text-blue-400 shadow-sm shadow-blue-500/20'
                        : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>Portrait (9:16)</span>
                  </button>
                </div>
              </div>

              {/* Target Duration */}
              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                  Target Duration: {Math.round(targetDuration / 60)} min ({targetDuration}s)
                </label>
                <div className="flex items-center gap-4 bg-zinc-950/60 border border-zinc-800 rounded-xl px-4 py-2.5">
                  <Clock className="w-4 h-4 text-zinc-500 shrink-0" />
                  <input
                    type="range"
                    min={60}
                    max={300}
                    step={30}
                    value={targetDuration}
                    onChange={(e) => setTargetDuration(Number(e.target.value))}
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                  <span className="text-xs font-mono text-zinc-400 w-12 text-right">
                    {targetDuration}s
                  </span>
                </div>
              </div>
            </div>

            {/* Submit CTA */}
            <div className="pt-4 flex justify-end">
              <Button
                type="submit"
                disabled={isSubmitting || !prompt.trim()}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-sm shadow-lg shadow-blue-500/25 flex items-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Initializing Storyboard Plan...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Generate Storyboard (Checkpoint 1)</span>
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </>
                )}
              </Button>
            </div>
          </form>
        </section>

        {/* Projects Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-zinc-400" />
              <span>Your Projects</span>
            </h2>
            <button
              onClick={fetchProjects}
              className="text-xs text-zinc-400 hover:text-zinc-200 flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          {loadingProjects ? (
            <div className="flex justify-center py-12 text-zinc-500 text-sm">
              Loading projects...
            </div>
          ) : projects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 p-12 text-center text-zinc-500 space-y-3">
              <Video className="w-8 h-8 mx-auto text-zinc-600" />
              <p className="text-sm">No projects created yet. Start by generating your first storyboard above!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {projects.map((project) => (
                <div
                  key={project.id}
                  onClick={() => router.push(`/projects/${project.id}`)}
                  className="group rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 hover:border-zinc-700 hover:bg-zinc-900 transition-all cursor-pointer flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700/50 flex items-center gap-1">
                        {project.aspect_ratio === '9:16' ? (
                          <Smartphone className="w-3 h-3" />
                        ) : (
                          <Monitor className="w-3 h-3" />
                        )}
                        {project.aspect_ratio}
                      </span>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          project.status === 'completed'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                        }`}
                      >
                        {project.status.replace('_', ' ')}
                      </span>
                    </div>

                    <h3 className="font-bold text-base text-zinc-100 group-hover:text-blue-400 transition-colors line-clamp-1">
                      {project.title}
                    </h3>
                    <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                      {project.prompt}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-500">
                    <span>{new Date(project.created_at).toLocaleDateString()}</span>
                    <span className="flex items-center gap-1 text-zinc-300 group-hover:text-blue-400 font-medium">
                      Open Studio <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
