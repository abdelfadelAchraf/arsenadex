# Task backlog

A task is DONE after its stated acceptance and checks. TESTING indicates implementation with verification still in progress. BLOCKED indicates a dependency on credentials or deployment access. Use BACKLOG, READY, IN_PROGRESS, REVIEW, TESTING, BLOCKED, and DONE.

| Task | Phase | Workstream | Task description | Priority | Dependencies (BIQ IDs) | Role | Size | Acceptance | Testing | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| BIQ-000 | 00 | FOUNDATION | Write the product and engineering baseline | P0 | — | C | M | All numbered docs and ownership are traceable | Markdown links and inventory | DONE |
| BIQ-100 | 01 | FOUNDATION | Install pinned dependencies and configure CI | P0 | 000 | C | M | Frozen install and production build | Typecheck and build | DONE |
| BIQ-200 | 02 | FRONTEND | Deliver landing, intake, tutor panel and mobile controls | P0 | 100 | C | L | Typed journey and demos are reachable on a small viewport | Playwright and keyboard | DONE |
| BIQ-300 | 03 | WHITEBOARD | Render board, ink, equation, graph, and typed commands | P0 | 100 | B | L | Drawing and tutor actions share an ownership-aware board | Unit and browser | DONE |
| BIQ-320 | 03 | WHITEBOARD | Replace the learning studio canvas with Excalidraw and persist board scenes in session and lesson history | P0 | 300 | B | L | Native sketch tools, scene recovery, and reviewable explanation snapshots are available across French, Maths, and Code | Manual browser review (deferred by user) | TESTING |
| BIQ-310 | 03 | WHITEBOARD | Support undo, redo and export | P1 | 300 | B | M | Student can reverse board edits and export state | Playwright and manual export | TESTING |
| BIQ-400 | 04 | AI_AGENTS | Define schema-validated Tutor tools and specialist roles | P0 | 100, 300 | A | L | Live action yields a visible board change and activity | Live tool smoke | TESTING |
| BIQ-500 | 05 | MATHEMATICS | Write exact linear verifier and supported grammar | P0 | 100 | D | M | Correct, incorrect and unsupported outcomes are deterministic | Vitest fixtures | DONE |
| BIQ-510 | 05 | AI_AGENTS | Analyze images and text into structured lessons | P0 | 400, 500 | D | L | Upload returns validated plan or clarification | Authorized photo smoke | TESTING |
| BIQ-600 | 06 | REALTIME | Enable protected WebRTC with controls and text fallback | P0 | 400 | A | L | Mic works and denial leaves text available | HTTPS microphone smoke | TESTING |
| BIQ-700 | 07 | LESSON_ENGINE | Coordinate board rendering and interruptible narration | P0 | 300, 510, 600 | A + B | L | Audio follows board commit and old pending work drops | Live interruption and mock events | TESTING |
| BIQ-710 | 07 | REALTIME | Wait for learner speech, draw from the first substantive explanation, expose bounded image search, and keep tutor labels clear of strokes | P0 | 400, 600, 700 | A + B | M | The tutor waits at startup, yields when interrupted, and reveals contextual sketches alongside speech | Manual live browser review (deferred by user) | TESTING |
| BIQ-800 | 08 | OBSERVER | Recognize, confirm and verify a handwritten step | P0 | 500, 700 | D | L | Stale recognition drops and sign error prompts correction | Mocked delays, typed and live ink | TESTING |
| BIQ-900 | 09 | FRONTEND | Deliver language selection and local recovery | P1 | 200, 700 | C | M | Board survives language change and explicit save/restore | Playwright, native speakers | TESTING |
| BIQ-910 | 09 | AI_AGENTS | Add adaptive challenges after P0 acceptance | P1 | 800 | A + D | M | Related exercise and evidence-based feedback | Agent evaluation | BACKLOG |
| BIQ-1000 | 10 | TESTING | Exercise deterministic and mocked browser coverage | P0 | 200, 300, 800 | D | L | Automated core passes on production build | Vitest and Playwright | DONE |
| BIQ-1010 | 10 | TESTING | Run protected live smoke and collect performance | P0 | 510, 600, 700, 800 | D + A | M | Record provider, browser, and timings | Live OpenAI and manual | BLOCKED |
| BIQ-1100 | 11 | DEPLOYMENT | Deploy and verify protected Vercel preview | P0 | 1000, 1010 | E or C | M | HTTPS URL and protected route verified | Production smoke | BLOCKED |
| BIQ-1110 | 11 | PRESENTATION | Rehearse jury demo and offline fallback | P0 | 1000, 1100 | All | M | Team can show the correction loop and disclose evidence | Timed rehearsal | BLOCKED |
| BIQ-1120 | 11 | PRESENTATION | Prepare pitch and agent diagram | P0 | 000 | C + A | S | Evidence mapped against rubric | Peer review | READY |

**Critical path** follows BIQ-100 → BIQ-300 → BIQ-400, then joins BIQ-510 with BIQ-600 → BIQ-700 → BIQ-800 → BIQ-1010 → BIQ-1100. BIQ-200, BIQ-500, and BIQ-1120 can run alongside board and agent development.
