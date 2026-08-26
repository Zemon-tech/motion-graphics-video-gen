# AI Motion Video Generator — Product Requirements Document

**Status:** Draft v0.1
**Owner:** TBD
**Audience:** internal team (engineering, design, stakeholders)
**Companion doc:** see `SPEC.md` for technical design, phased build plan, and definitions of done.

---

## 1. Overview

An internal tool that turns a text prompt into a fully edited motion video. The
user describes what they want, the system plans a scene-by-scene storyboard,
generates each scene using either Manim (math/data/geometric animation) or
Remotion (motion graphics, kinetic typography, UI-style content, charts,
compositing), adds narration and music, and assembles everything into a final
cut — with the team reviewing and adjusting output at three checkpoints along
the way rather than getting a single opaque "render button."

The tool is for general-purpose video content: not locked to one genre. A
single project might mix an animated chart, a kinetic-type title card, and a
short mathematical visualization in the same video.

## 2. Problem statement

Producing a polished motion-graphics video today requires either hiring a
motion designer or hand-coding animations (Remotion/After Effects) and
separately hand-coding any mathematical or data visualizations (Manim). Both
paths are slow and don't scale with how often the team wants to turn an idea
into a video. We want prompt-to-draft speed without losing the ability to
polish before anything ships — fully unattended generation tends to produce
output that looks AI-generated rather than professionally edited.

## 3. Goals

- Go from a text prompt to a ~5-minute, professionally-paced motion video.
- Support mixed content within one video: mathematical/data visualization
  (Manim) and general motion graphics/kinetic typography/compositing
  (Remotion), chosen automatically per scene.
- Give the team a real edit surface at each major stage, not just a final
  thumbs up/down on a finished render.
- Let any single scene be regenerated or hand-edited without re-running the
  whole pipeline.
- Produce output with synced narration, consistent visual style, and clean
  transitions — not a series of disconnected clips.
- Run entirely on localhost for development; defer production/cloud
  deployment decisions to a later phase (see `SPEC.md` §11 for a stub).

## 4. Non-goals (v1)

- Not a multi-tenant, customer-facing SaaS product. No billing, no external
  account system, no hard tenant isolation.
- Not real-time collaborative editing (multiple people editing the same
  storyboard simultaneously). Single active editor per project is fine.
- Not a general-purpose video editor (no arbitrary timeline scrubbing/manual
  keyframing UI) — editing happens at the level of the storyboard spec and
  scene regeneration, not frame-by-frame manual animation.
- Not optimizing for render cost/speed at scale yet — correctness and output
  quality come first; production performance is a later phase.
- Not building a fully autonomous one-click pipeline — human review steps are
  a deliberate part of the product, not a stopgap.

## 5. Target users & use cases

**Users:** internal team members producing videos for things like internal
updates, explainer content, product walkthroughs, or data-driven summaries —
not necessarily video-production specialists.

**Representative use cases:**
- "Explain how our new pricing model works" (mixed: kinetic-type titles +
  data/chart visualization).
- "Walk through the math behind our recommendation algorithm" (Manim-heavy).
- "Summarize this quarter's results for the all-hands" (Remotion-heavy: charts,
  stat call-outs, title cards).
- "Turn this blog post into a short video" (mixed, LLM decides scene
  breakdown).

## 6. User journey

1. **Prompt** — user describes the video they want (topic, key points, rough
   length/tone if they have one).
2. **Storyboard spec generated** — system proposes a scene-by-scene plan:
   what each scene shows, its narration, its renderer (Manim/Remotion), and
   estimated duration.
3. **Checkpoint 1 — Storyboard review** — user edits scene order, narration
   text, per-scene descriptions, and renderer choice before anything renders.
4. **Scene generation** — system generates Manim code or Remotion
   parameters per scene, synthesizes narration audio (TTS), and renders a
   low-res preview per scene.
5. **Checkpoint 2 — Scene review** — user previews each scene individually,
   approves it, or regenerates just that scene (optionally with a follow-up
   instruction, e.g. "make the chart bars blue").
6. **Master composition** — approved scenes are assembled into one timeline
   with transitions, captions, and background music, synced to narration.
7. **Checkpoint 3 — Final review** — user watches the full assembled cut,
   can flag a specific scene for another pass, then exports.
8. **Export** — final video file (MP4) at production resolution.

## 7. Functional requirements

**Input & planning**
- Free-text prompt input, optionally with a target length hint (default:
  ~5 minutes if unspecified).
- LLM-generated storyboard spec: ordered list of scenes, each with a visual
  description, narration text, renderer assignment, and estimated duration.
- Storyboard spec is a structured, editable object — not opaque code.

**Storyboard editing (checkpoint 1)**
- Reorder, add, delete scenes.
- Edit narration text and visual description per scene.
- Override the auto-assigned renderer (Manim/Remotion) per scene.
- Re-run planning for a single scene without regenerating the whole
  storyboard.

**Scene generation**
- Manim scenes: generated from a library of parametrized scene "recipes"
  (function graphs, geometric constructions, equation transforms, data
  plots, etc.) with freeform code generation as a fallback for
  requests that don't fit an existing recipe.
- Remotion scenes: generated by selecting and parametrizing components from
  a shared component library (title cards, lower-thirds, stat counters,
  charts, kinetic text, image pans) rather than freeform code per scene.
- Per-scene narration audio generated via TTS, with word-level timing.
- Automatic retry/self-correction if a scene fails to render (bounded number
  of attempts before surfacing the failure to the user).

**Scene review (checkpoint 2)**
- Low-res preview render per scene, playable individually.
- Approve / regenerate-with-feedback / manually edit generated
  code-or-parameters per scene.
- Regenerating one scene never touches other scenes' state.

**Composition**
- Automatic assembly of approved scenes into a single timeline.
- Transitions between scenes appropriate to content (not one hardcoded
  transition for everything).
- Background music bed, ducked under narration.
- Burned-in or toggleable captions generated from TTS timestamps.
- Consistent visual theme (typography, color palette, motion easing) applied
  across scenes regardless of which renderer produced them.

**Final review & export (checkpoint 3)**
- Full-resolution (or near-final) preview of the assembled video.
- Ability to jump back and flag/regenerate a specific scene from this view.
- Export to MP4 at a configurable resolution (default: 1080p, 16:9).

**Project management**
- Projects are persisted with full version history of the storyboard and
  each scene's generated output, so a regeneration can be compared against
  or reverted to a prior version.
- Multiple team members can own/view projects (internal tool, not
  single-user).

## 8. Non-functional requirements

- **Local-first development:** the full pipeline must run against a local
  Postgres instance and local file storage without any cloud infra; the only
  required external calls are to third-party APIs (LLM, TTS) that have no
  practical local substitute.
- **Traceability:** every generated artifact (storyboard spec, per-scene
  code/params, rendered clip, final export) is stored and associated with
  the prompt/edit that produced it, for debugging and iteration.
- **Resilience:** a failure generating or rendering one scene must not
  crash or block the rest of the pipeline; it should be retried and, if
  still failing, clearly surfaced against that specific scene.
- **Reasonable turnaround:** a full ~5-minute video (storyboard → all scenes
  rendered → composed) should complete in low tens of minutes on local
  hardware, not hours — exact target to be validated once Phase 1–3 of
  `SPEC.md` are built and we have real render-time data.
- **Security:** internal tool, but API keys (LLM, TTS) must not be exposed
  client-side; all third-party calls happen server-side.

## 9. Definition of "professional" quality

Since "looks professionally edited" is inherently subjective, v1 treats it
as these concrete, checkable properties:
- Narration and visuals are synced — no scene where audio and animation
  drift or mismatch in length.
- Consistent typography, color palette, and motion timing across every
  scene, regardless of whether it came from Manim or Remotion.
- Transitions between scenes are deliberate (matched to content), not a
  single default cut/fade applied everywhere.
- No visible generation artifacts: no rendering glitches, no LaTeX/Manim
  compile leftovers, no abrupt silence or audio clipping.
- Pacing feels intentional: scene durations follow the narration length,
  not an arbitrary fixed duration per scene.

## 10. Assumptions & dependencies

*(Flagged explicitly since not yet confirmed — revisit before/while building
Phase 1.)*
- **LLM:** Claude (Anthropic API) for storyboard planning, scene-type
  routing, and code/parameter generation.
- **TTS provider:** a third-party API (e.g. ElevenLabs or OpenAI TTS) with
  word-level timestamp support — needs an account/API key even for local
  dev, since there's no practical local equivalent at this quality bar.
- **Default output format:** 1080p, 16:9, unless the team tells us
  otherwise — flag if verticals/shorts should be in scope for v1.
- **Team size/concurrency:** assumed small (single-digit concurrent
  projects) for v1 — this affects whether Phase 1's simple job queue is
  sufficient or we need to bring in Redis/Temporal sooner (see `SPEC.md`).
- Manim and Remotion both need to be installed and runnable in the local
  dev environment (Python + LaTeX + Cairo for Manim; Node + headless
  Chromium for Remotion).

## 11. Risks

| Risk                                                                             | Impact                                                | Mitigation                                                                                                                                                                |
| -------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LLM-generated Manim code fails to render or produces mathematically wrong output | Broken scenes, wasted review cycles                   | Constrained recipe library first, freeform codegen as fallback only, automated render-and-retry loop, always surface failures rather than silently producing wrong output |
| Generated scenes look inconsistent (different "voice" per scene)                 | Undermines the whole "professional" goal              | Shared design system enforced through the component library, not left to per-scene LLM judgement                                                                          |
| TTS/timing sync drifts between narration and visuals                             | Video feels unsynced/amateur                          | Audio duration is the single source of truth driving scene timing, not the other way around                                                                               |
| 5-minute videos mean 15–40+ scenes per project                                   | Review UI becomes unwieldy, pipeline runtime balloons | Scene review UI must scale to browsing/filtering many scenes; parallelize scene generation where possible                                                                 |
| Cost/latency of LLM + TTS calls per scene                                        | Slow iteration, unpredictable spend                   | Track per-project generation cost/time from Phase 1 onward; cache/reuse unchanged scenes on regeneration                                                                  |

## 12. Milestones (high level)

See `SPEC.md` §11 for the full phase-by-phase technical plan with
task-level todos and definitions of done. At a glance:

1. Storyboard generation + checkpoint 1 review UI working end-to-end.
2. Remotion scene generation working for a single scene type.
3. Manim scene generation working for a single scene type.
4. TTS integration with timing sync.
5. Scene review UI (checkpoint 2) with per-scene regeneration.
6. Master composition (transitions, captions, music).
7. Final review UI (checkpoint 3) + export.
8. Production deployment planning (explicitly deferred until local pipeline
   is proven).

## 13. Open questions

- Should users be able to specify aspect ratio/format per project (vertical
  for social vs. horizontal for presentations), or is 16:9 sufficient for
  v1?
- Do we want a fixed visual "theme" (brand colors/fonts) applied to every
  video, or should theme be a per-project choice?
- How much manual override do we want in the scene review step — just
  "regenerate with feedback," or also direct code/parameter editing for
  technical users?
- What's the actual acceptable end-to-end generation time for a 5-minute
  video? Needs real data once Phases 1–3 exist.