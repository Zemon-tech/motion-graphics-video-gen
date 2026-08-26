# AI Motion Video Generator — Technical Specification

**Status:** Draft v0.1
**Companion doc:** see `PRD.md` for product scope, user journey, and
non-technical requirements. This document assumes that context.
**Scope of this version:** local development only. Production deployment is
stubbed at §11 and intentionally not designed yet.

---

## 1. Architecture summary

```
Prompt
  │
  ▼
Storyboard spec (LLM)  ──► [Checkpoint 1: edit storyboard]
  │
  ▼
Scene generation (per scene, parallelizable)
  ├─ Manim scene:   recipe library → params → code → render (sandboxed)
  ├─ Remotion scene: component library → params → render
  └─ TTS: narration audio + word timestamps (drives scene duration)
  │
  ▼
Scene preview render  ──► [Checkpoint 2: approve / regenerate per scene]
  │
  ▼
Master composition (Remotion)
  - Manim clips pulled in as <OffthreadVideo> assets
  - Remotion-native scenes composited directly
  - Transitions, captions (from TTS timestamps), music bed
  │
  ▼
Final render  ──► [Checkpoint 3: final review] ──► Export (MP4)
```

Key principle: **Manim and Remotion never talk to each other directly.**
Manim only ever produces standalone MP4 clips. Remotion is the single final
compositor that assembles Manim clips + native Remotion scenes + audio +
captions into the finished video.

## 2. Tech stack

| Layer                        | Choice                                                                  | Rationale                                                      |
| ---------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------- |
| Storyboard/planning LLM      | Claude (Anthropic API), structured/tool-use output                      | Reliable structured JSON output for the storyboard spec        |
| Math/data animation          | Manim (Python)                                                          | Purpose-built for mathematical/geometric animation             |
| Motion graphics/compositing  | Remotion (React/TS)                                                     | Programmatic video from web tech; also our final compositor    |
| TTS                          | Provider TBD (ElevenLabs / OpenAI TTS) — needs word-level timestamps    | Timing sync depends on this                                    |
| Backend/API                  | Node.js (TypeScript)                                                    | Shares language with Remotion; one less context switch         |
| Manim worker                 | Python service, invoked as a subprocess/container from the Node backend | Keeps Python isolated to exactly where it's needed             |
| Database                     | Postgres                                                                | Projects, scenes, versions, job state                          |
| Object storage (local)       | Filesystem or MinIO (S3-compatible) in Docker                           | Matches production S3 API without needing cloud                |
| Job orchestration (v1/local) | Postgres-backed job table + polling worker                              | Zero extra infra to stand up locally; upgrade path noted in §8 |
| Frontend                     | Next.js (React)                                                         | Storyboard editor, scene review grid, final player             |

## 3. Data model (local Postgres)

Core entities — exact columns will firm up during Phase 0, but the shape is:

- **Project** — id, title, original prompt, status, created/updated by, timestamps.
- **StoryboardVersion** — id, project_id, version number, full spec JSON (see §4), created_at. Editing the storyboard creates a new version rather than mutating in place.
- **Scene** — id, storyboard_version_id, order_index, scene_type (`manim` | `remotion`), visual_description, narration_text, estimated_duration.
- **SceneRender** — id, scene_id, version number, generated code/params (Manim) or component config (Remotion), audio_asset_ref, preview_asset_ref, status (`pending`/`rendering`/`ready`/`failed`), error detail if failed. Regenerating a scene creates a new SceneRender, never overwrites.
- **Job** — id, project_id, job_type (`plan_storyboard` / `generate_scene` / `render_scene` / `compose_master` / `render_final`), status, payload, result_ref, created/updated timestamps.
- **Export** — id, project_id, storyboard_version_id, output_asset_ref, resolution/format, created_at.

## 4. Storyboard spec schema

The contract between the planning LLM and everything downstream. Illustrative
shape:

```json
{
  "title": "string",
  "target_duration_seconds": 300,
  "scenes": [
    {
      "id": "scene_01",
      "order": 1,
      "scene_type": "manim",
      "visual_description": "Plot y = x^2 and animate a tangent line sweeping across it",
      "narration": "Here's what the derivative actually represents...",
      "estimated_duration_seconds": 14,
      "data": { "equation": "x**2", "highlight_range": [-2, 2] }
    },
    {
      "id": "scene_02",
      "order": 2,
      "scene_type": "remotion",
      "visual_description": "Kinetic-type title card introducing the next section",
      "narration": "Now let's look at how this applies in practice.",
      "estimated_duration_seconds": 6,
      "data": { "component": "title_card", "text": "In practice" }
    }
  ]
}
```

`data` is intentionally loose at the spec level — it's narrowed into a
strict schema per scene type only once it reaches the relevant generator
(§6.1 for Manim recipes, §6.2 for Remotion components).

## 5. API surface (local, v1)

REST endpoints served by the Node backend, consumed by the Next.js frontend.
No auth complexity beyond basic internal-team login for v1 (exact mechanism
TBD, not blocking Phase 0–6 work on localhost).

- `POST /projects` — create project from a prompt.
- `GET /projects/:id` — project detail incl. current storyboard version.
- `POST /projects/:id/storyboard` — regenerate storyboard (creates a new version).
- `PATCH /projects/:id/storyboard` — apply manual edits (new version).
- `POST /projects/:id/scenes/:sceneId/generate` — (re)generate a single scene.
- `GET /projects/:id/scenes/:sceneId/preview` — fetch latest preview render status/asset.
- `POST /projects/:id/compose` — run master composition once all scenes are approved.
- `POST /projects/:id/export` — final render + export.
- `GET /jobs/:id` — poll job status (used by frontend for all async steps).

## 6. Scene generation subsystems

### 6.1 Manim pipeline
- Maintain a library of parametrized scene **recipes** (function graph,
  geometric construction, equation transform/morph, vector field, data plot,
  etc.). The LLM's job for a Manim scene is primarily to pick a recipe and
  fill its parameters from `visual_description` + `data`.
- Freeform Manim code generation is a fallback for requests that don't match
  any recipe — flagged differently in the UI since it's lower-reliability.
- Render inside a sandboxed container (no network, resource-limited).
- Self-correction loop: render → on failure, feed stderr back to the LLM →
  regenerate → retry, capped at 3 attempts before marking the `SceneRender`
  as `failed` and surfacing it to the user rather than looping silently.

### 6.2 Remotion pipeline
- Maintain a shared component library: title card, lower-third, stat
  counter, bar/line chart, kinetic text block, image pan (Ken Burns), etc.
- The LLM selects and parametrizes components rather than generating raw
  TSX per scene — this is what keeps visual style consistent across scenes
  and is central to the "professional, not generic" quality bar from
  `PRD.md` §9.
- Freeform Remotion codegen fallback exists for genuinely novel scene
  requests, same reliability caveat as Manim's fallback.

### 6.3 TTS & timing sync
- Narration text per scene → TTS API → audio file + word-level timestamps.
- The rendered audio's actual duration (not the LLM's estimate) becomes the
  scene's authoritative duration, passed into both Manim's render config
  and Remotion's composition timing.
- Captions for the master composition are derived from these same
  timestamps, not regenerated separately, so captions/audio/visuals can't
  drift relative to each other.

## 7. Master composition design

A top-level Remotion composition assembled from approved `SceneRender`
outputs:
- Manim clips are referenced via `<OffthreadVideo>`.
- Remotion-native scenes are rendered directly as React components.
- Transitions are chosen per scene-pair based on content type (e.g. hard cut
  between two data scenes, cross-dissolve into a title card) — implemented
  as a small rules table initially, not hand-picked per video.
- Background music track is ducked under narration audio automatically.
- Captions render from the TTS word timestamps collected in §6.3.
- A shared "theme" object (typography, color palette, easing curves) is
  passed into every Remotion component and into Manim's render config, so
  scenes from both renderers share one visual identity.

## 8. Job orchestration

**v1 (local):** a Postgres `Job` table plus a Node worker process that polls
for pending jobs. Deliberately simple — no Redis/Temporal to install just to
run the pipeline locally. Each pipeline stage (plan, generate scene, render
scene, compose, export) is its own job type; a project's progress is just
its jobs' statuses.

**Upgrade path (flagged, not built now):** once concurrency or reliability
requirements exceed what polling can comfortably handle — or once this
moves toward production — replace the polling worker with a proper durable
workflow engine (Temporal is the strongest fit given the multi-stage,
human-checkpoint-pausing nature of this pipeline) or at minimum a real queue
(BullMQ + Redis). This is called out explicitly so Phase 0's simplicity
isn't mistaken for the final answer.

## 9. Local dev environment

- `docker-compose` services: Postgres, MinIO (S3-compatible local storage).
- Node backend + Next.js frontend run directly (not containerized) for fast
  iteration.
- Manim worker: containerized (Python + Manim + LaTeX + ffmpeg) so its
  dependency footprint doesn't leak into the main dev environment.
- Remotion rendering: `@remotion/renderer` + headless Chromium, run as a
  local Node process/worker.
- Required external accounts even for local dev: Anthropic API key, TTS
  provider API key. No other cloud dependency at this phase.

## 10. Constraints

- Localhost-only for the entirety of Phases 0–7; no cloud deployment
  decisions are made until Phase 8.
- Both a Python (Manim) and a Node/TS (everything else) runtime must run
  side by side in local dev — accepted tradeoff, isolated via containerizing
  only the Manim worker.
- LLM and TTS calls are real network calls even in local dev — there is no
  offline mode. Expect and design for their latency/failure modes from the
  start (timeouts, retries, cost tracking).
- Scene generation and rendering must be independently retriable — a
  failure must never require re-running the whole project from scratch.
- Target video length ~5 minutes → design the scene review UI and job
  system for dozens of scenes per project, not a handful.

## 11. Phased build plan

Each phase has a scope, concrete todos, and an explicit Definition of Done
(DoD). Phases are meant to be built in order — each one produces something
runnable/demoable on localhost.

---

### Phase 0 — Project scaffolding & local infra
**Scope:** get the skeleton running with nothing AI-generated yet.
**Todo:**
- [ ] Repo scaffolding: Next.js frontend, Node backend, Python Manim worker as separate services.
- [ ] `docker-compose` for Postgres + MinIO.
- [ ] Postgres schema/migrations for the entities in §3.
- [ ] Basic Job table + polling worker loop (no real job types yet, just plumbing).
- [ ] Env/config handling for Anthropic + TTS API keys.
**DoD:** `docker-compose up` + backend + frontend all start locally; a dummy job can be inserted and picked up by the worker and marked complete; empty project can be created via the API.

---

### Phase 1 — Storyboard generation + Checkpoint 1
**Scope:** prompt → storyboard spec → editable in the UI.
**Todo:**
- [ ] LLM call (Claude, structured output) implementing the schema in §4.
- [ ] `POST /projects` and `POST /projects/:id/storyboard` endpoints.
- [ ] Storyboard editor UI: scene list, reorder, edit narration/description/renderer per scene.
- [ ] Storyboard versioning on edit (new `StoryboardVersion`, not mutation).
**DoD:** a team member can enter a prompt, get back a scene-by-scene storyboard, edit any field and reorder scenes, and see edits persisted as a new version — no scene rendering yet.

---

### Phase 2 — Remotion scene generation (single scene type)
**Scope:** generate and render one Remotion scene end-to-end, proving the component-library approach.
**Todo:**
- [ ] Build initial Remotion component library (start with 2–3 components, e.g. title card + stat counter).
- [ ] LLM call that selects + parametrizes a component from a scene's `visual_description`/`data`.
- [ ] Local Remotion render pipeline producing a preview MP4 for that scene.
- [ ] `POST /projects/:id/scenes/:sceneId/generate` wired up for Remotion scenes.
**DoD:** a Remotion-typed scene in a real storyboard can be generated and rendered into a watchable preview clip locally, using at least 2 distinct components.

---

### Phase 3 — Manim scene generation (single scene type)
**Scope:** same as Phase 2, for Manim, including the reliability loop.
**Todo:**
- [ ] Build initial Manim recipe library (start with 2–3 recipes, e.g. function graph + geometric construction).
- [ ] LLM call that selects + parametrizes a recipe.
- [ ] Sandboxed render pipeline (containerized) producing a preview MP4.
- [ ] Self-correction retry loop on render failure (capped attempts, per §6.1).
- [ ] Freeform-codegen fallback path, clearly flagged when used.
**DoD:** a Manim-typed scene can be generated and rendered locally using at least 2 distinct recipes; a deliberately-broken generation is shown to retry and either recover or fail gracefully with a surfaced error.

---

### Phase 4 — TTS integration & timing sync
**Scope:** narration audio driving real scene durations.
**Todo:**
- [ ] TTS API integration producing audio + word-level timestamps per scene.
- [ ] Wire actual audio duration into both the Manim render config and Remotion composition timing (replacing the LLM's estimated duration).
- [ ] Store audio assets and associate them with the correct `SceneRender`.
**DoD:** for both a Manim and a Remotion scene, the rendered preview's visual duration matches its narration audio duration, driven by the real TTS output rather than the estimate from Phase 1.

---

### Phase 5 — Scene review UI (Checkpoint 2)
**Scope:** the second human checkpoint, with per-scene regeneration.
**Todo:**
- [ ] Scene grid/list UI showing every scene's latest preview, playable individually.
- [ ] Approve / regenerate-with-feedback actions per scene.
- [ ] Regeneration creates a new `SceneRender` version without touching other scenes.
- [ ] UI scales to a few dozen scenes (filtering/scrolling, not a flat unpaginated list).
**DoD:** a project with 15+ scenes can be reviewed scene-by-scene, any single scene can be regenerated with a text note ("make this blue") without affecting others, and approval state persists.

---

### Phase 6 — Master composition
**Scope:** assemble approved scenes into one video.
**Todo:**
- [ ] Top-level Remotion composition pulling in Manim clips (`<OffthreadVideo>`) and native Remotion scenes.
- [ ] Transition rules table (§7) implemented for at least 2–3 transition types.
- [ ] Caption rendering from TTS word timestamps.
- [ ] Background music bed with ducking under narration.
- [ ] Shared theme object applied across both renderers.
**DoD:** all approved scenes in a project are automatically assembled into a single MP4 with correct ordering, transitions, burned-in or toggleable captions, and a music bed — playable end to end without manual stitching.

---

### Phase 7 — Final review UI (Checkpoint 3) & export
**Scope:** the last checkpoint and the actual deliverable.
**Todo:**
- [ ] Full-resolution preview player for the composed video.
- [ ] "Flag this scene" action from the final player that routes back to Checkpoint 2 for that specific scene.
- [ ] Export endpoint producing a final MP4 at configurable resolution (default 1080p/16:9 per `PRD.md` assumptions).
- [ ] Export history stored against the project.
**DoD:** a full ~5-minute project can go from prompt (Phase 1) through every checkpoint to a downloaded final MP4, entirely on localhost, with the option at the final step to send one scene back for another pass.

---

### Phase 8 — Production deployment planning (stub, not built yet)
**Scope:** explicitly deferred. Do not start until Phases 0–7 are proven
locally with real usage.
**Todo (planning only, not implementation):**
- [ ] Revisit job orchestration (§8 upgrade path — Temporal vs. BullMQ) against real concurrency needs.
- [ ] Decide Remotion rendering approach at scale (self-hosted render server vs. Remotion Lambda).
- [ ] Decide hosting for Postgres/object storage (managed vs. self-hosted).
- [ ] Auth/access control appropriate for the whole team, not just local dev convenience.
- [ ] Cost tracking/budgets for LLM + TTS calls at real usage volume.
**DoD:** a written deployment plan exists and is reviewed — this phase's DoD is a decision document, not running infrastructure.

---

## 12. Technical risks

- **LLM reliability on code/parameter generation** — mitigated by the
  recipe/component-library approach (§6.1, §6.2) rather than relying on
  freeform generation as the primary path.
- **Manim render sandboxing** — needs real resource/time limits from Phase 3
  onward so a runaway scene generation can't stall the whole worker.
- **Scene count at 5-minute length** — Phase 5's UI and Phase 8's
  concurrency planning both need to be validated against real scene counts
  (likely 15–40 scenes), not assumed.
- **Cost per project** — LLM + TTS calls scale with scene count; should be
  tracked from Phase 1 onward so it's not a surprise later.

## 13. Open technical decisions

- Exact TTS provider (needs timestamp support — confirm before Phase 4).
- Whether the freeform-codegen fallback (§6.1/§6.2) ships in v1 or is
  deferred until the recipe/component libraries prove insufficient in
  practice.
- Auth mechanism for the internal tool (deferred to Phase 8 unless it
  becomes a blocker earlier for multi-user testing).