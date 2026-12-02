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
| Vitest deterministic domain suite | 27 passed |
| Playwright Chromium against the production build | 11 passed |

Playwright covered the typed sign correction, graph and language continuity, mobile drawing and undo/redo, verification and token endpoint protection, saved-session recovery, and guided coding, English grammar, and French grammar practice. It also exercised mocked delayed handwriting, optional tutor diagrams, browser read-aloud controls, and microphone denial with a text fallback.

## Live verification record

| Check | Browser and model | Result |
| --- | --- | --- |
| Homework photo analysis and ambiguity | GPT-6 Luna via localhost | Synthetic equation image passed. Real photo and ambiguity checks pending. |
| WebRTC connection, live board tool and barge-in | gpt-realtime via localhost | Token minting passed. OpenAI denied the WebRTC connection for the configured model. Text tutoring and browser read-aloud are available while voice model access is resolved. |
| Handwritten step and correction | GPT-6 Luna via localhost | Synthetic sign-error image passed. Human handwriting rehearsal pending. |
| Custom coding, English, and French lessons and requested drawing | GPT-6 Luna via localhost | Three structured lessons and a live text-tutor diagram passed. |
| French and Darija voice | — | Pending |
| Protected production preview and latency | — | Pending |
