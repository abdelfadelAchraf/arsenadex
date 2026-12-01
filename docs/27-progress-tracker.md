# Progress tracker

| Milestone | Evidence | Status |
| --- | --- | --- |
| M0 | Numbered specification, backlog, architecture decision, and demo plan | Documentation written |
| M1 | Landing and responsive workspace | Implemented |
| M2 | Pen, tools, notation, graph, revisions and history | Implemented |
| M3 | Agent commands and activity API | Live check pending |
| M4 | WebRTC tutor and text alternative | Live check pending |
| M5 | Progressive board and narration with interruption | Live check pending |
| M6 | Sign-error correction loop and handwriting recognition | Typed path implemented; live ink check pending |
| M7 | Language selection, local recovery, and optional extensions | Partial; language voice quality and challenges pending |
| M8 | Protected HTTPS, rehearsed demo, actual measurements | Pending |

## Local verification

| Check | Result |
| --- | --- |
| Strict TypeScript and Next.js production build | Passed |
| Vitest deterministic domain suite | 17 passed |
| Playwright Chromium against the production build | 7 passed |

Playwright covered the typed sign correction, graph and language continuity, mobile drawing and undo/redo, verification and token endpoint protection, saved-session recovery, mocked delayed handwriting, and mocked microphone denial with a text fallback.

## Live verification record

| Check | Browser and model | Result |
| --- | --- | --- |
| Real homework photo and ambiguity | — | Pending |
| WebRTC connection, live board tool and barge-in | — | Pending |
| Handwritten step and correction | — | Pending |
| French and Darija voice | — | Pending |
| Protected production preview and latency | — | Pending |
