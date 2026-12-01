# Implementation roadmap

Critical path runs through foundation, board and agent contracts, exercise planning and voice, synchronization, observation, regression testing, and deployment. UI follows foundation in parallel, while exact verification and fixture preparation can begin as soon as shared input contracts are agreed. Reserve the last rehearsal block for regression repair.

```mermaid
flowchart LR
  A0[00 Planning] --> A1[01 Foundation]
  A1 --> A2[02 Workspace]
  A1 --> A3[03 Whiteboard]
  A3 --> A4[04 Agents]
  A4 --> A5[05 Exercise plans]
  A4 --> A6[06 Realtime voice]
  A5 --> A7[07 Synchronization]
  A6 --> A7
  A7 --> A8[08 Correction]
  A8 --> A9[09 Optional adaptation]
  A8 --> A10[10 Reliability]
  A2 --> A10
  A10 --> A11[11 Deployment]
```

## 00 · Project preparation

- **Objective and technical work** — Document scope, agreed contracts, competition rules, quality, and risks.
- **Dependencies and owner** — Initial workspace inspection. C + all. Complexity M.
- **Relevant paths and deliverables** — README, 28 specs, ADR.
- **Acceptance and definition of done** — Team can trace every P0 behavior to a task and acceptance check.
- **Verification** — Doc links and coverage.
- **Likely blocker** — Organizer logistics.

## 01 · Application foundation

- **Objective and technical work** — Pin Next.js, Node, pnpm, SDK and Zod. Set up typed build, env, and CI.
- **Dependencies and owner** — BIQ-000. C. Complexity M.
- **Relevant paths and deliverables** — package.json, lockfile, .github.
- **Acceptance and definition of done** — Frozen installation and production build pass.
- **Verification** — Typecheck, build, CI.
- **Likely blocker** — Registry access.

## 02 · Learning workspace

- **Objective and technical work** — Build landing, exercise intake, responsive workspace, captions, and keyboard controls.
- **Dependencies and owner** — BIQ-100. C. Complexity L.
- **Relevant paths and deliverables** — src/app, workspace component.
- **Acceptance and definition of done** — Learner can start either demo and use typed controls on mobile.
- **Verification** — Browser desktop and mobile.
- **Likely blocker** — Small-screen board usability.

## 03 · Whiteboard engine

- **Objective and technical work** — Implement typed rendering, strokes, math, graph, commands, permissions, revision, and selection.
- **Dependencies and owner** — BIQ-100. B. Complexity L.
- **Relevant paths and deliverables** — Board domain and renderer.
- **Acceptance and definition of done** — Programmatic actions share the board with student ink and preserve ownership.
- **Verification** — Dispatcher and browser tests.
- **Likely blocker** — Coordinate and rendering compatibility.

## 04 · Agent infrastructure

- **Objective and technical work** — Define tutor instructions, reasoning output, activity, and 15 tools.
- **Dependencies and owner** — BIQ-100, BIQ-300. A. Complexity L.
- **Relevant paths and deliverables** — Voice and server routes.
- **Acceptance and definition of done** — Agents can request allowed actions with validated results.
- **Verification** — SDK typecheck and live tool smoke.
- **Likely blocker** — Model entitlements and event shape.

## 05 · Exercise recognition and lesson plans

- **Objective and technical work** — Add photo/text analysis, exact verification, structured output and fixtures.
- **Dependencies and owner** — BIQ-100, BIQ-400. Complete BIQ-500 before integrating BIQ-510. D. Complexity L.
- **Relevant paths and deliverables** — Server routes and math/lesson domain.
- **Acceptance and definition of done** — Photo and typed inputs return a checked plan or clarification.
- **Verification** — Fixture suite and authorized photo smoke.
- **Likely blocker** — Handwriting ambiguity.

## 06 · Realtime voice

- **Objective and technical work** — Mint guarded credentials, connect WebRTC, and expose actual mic/audio states.
- **Dependencies and owner** — BIQ-400. A. Complexity L.
- **Relevant paths and deliverables** — Realtime route and browser session.
- **Acceptance and definition of done** — Live voice, stop, mute, reconnect, and typed recovery work.
- **Verification** — Physical microphone and disconnect smoke.
- **Likely blocker** — Secure context, model access.

## 07 · Lesson synchronization

- **Objective and technical work** — Coordinate commits and speech, track generations, and bound stale work.
- **Dependencies and owner** — BIQ-300, BIQ-510, BIQ-600. A + B. Complexity L.
- **Relevant paths and deliverables** — Workspace controller, voice adapter.
- **Acceptance and definition of done** — Board commits precede explanation and old work is ignored after interruption.
- **Verification** — Barge-in and delayed-event rehearsal.
- **Likely blocker** — Transport timing.

## 08 · Observation and correction

- **Objective and technical work** — Debounce ink, crop by revisions, confirm recognition, validate corrections, and display hints.
- **Dependencies and owner** — BIQ-300, BIQ-500, BIQ-700. D + B. Complexity L.
- **Relevant paths and deliverables** — Board crop, observer route, Solve UI.
- **Acceptance and definition of done** — Sign error is highlighted, hinted, and verified after correction.
- **Verification** — Browser sign loop, stale and live ink.
- **Likely blocker** — Photo quality and recognition latency.

## 09 · Adaptation and multilingual

- **Objective and technical work** — Validate language changes, summaries, camera, session recovery, and adaptive tutoring. Add practice after P0.
- **Dependencies and owner** — BIQ-700, BIQ-800. C + A. Complexity M.
- **Relevant paths and deliverables** — Workspace and IndexedDB.
- **Acceptance and definition of done** — Language preserves board state and optional extensions clear their tests.
- **Verification** — Translation, recovery and native-speaker review.
- **Likely blocker** — Language quality and available time.

## 10 · Reliability and security

- **Objective and technical work** — Run automated suites, failure scenarios, and latency rehearsal. Review quotas and privacy.
- **Dependencies and owner** — BIQ-200, BIQ-300, BIQ-510, BIQ-600, BIQ-700, BIQ-800. D + all. Complexity L.
- **Relevant paths and deliverables** — tests and CI.
- **Acceptance and definition of done** — P0 verified in the target environment and critical gaps resolved.
- **Verification** — Unit, browser, live, manual.
- **Likely blocker** — OpenAI credentials and trusted HTTPS.

## 11 · Deployment and demonstration

- **Objective and technical work** — Deploy protected preview, verify real flow, prepare fallback and pitch.
- **Dependencies and owner** — BIQ-1000, BIQ-1010. E or C + all. Complexity M.
- **Relevant paths and deliverables** — Vercel preview and runbook.
- **Acceptance and definition of done** — Team completes rehearsal and records a verified URL and fallback.
- **Verification** — HTTPS production smoke and jury dry run.
- **Likely blocker** — Vercel access and organizer logistics.

Use [the backlog](21-task-backlog.md) for task ownership and [the tracker](27-progress-tracker.md) for evidence.
