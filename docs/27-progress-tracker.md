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

The French tutor uses a single WebP sprite for six activity-driven poses. The browser chooses the pose from microphone, request, narration, drawing, and practice state without network inference. Asset: `public/boardiq/tutor-mascot.webp`.

The supplied voice session component now provides the French recording view in `src/components/ui/voice-session.tsx`. Chromium verified the live input meter layout, recording timer, and cancellation with a simulated microphone. The automated browser suite confirmed that a cancelled recording sends zero requests and a submitted recording sends one. The production build, 31 unit tests, and 14 browser tests passed.

<details>
<summary>BoardIQ mascot source and image prompt</summary>

Created with the built-in ImageGen tool from the supplied BoardIQ mascot sheet and packaged as a transparent WebP.

> Use case: background-extraction, identity-preserve. Edit target: the BoardIQ AI Agent Mascot design sheet in the most recent message. Extract and clean up the SAME robot in six of its pictured core poses for one game-ready UI sprite sheet. Preserve the exact recognizable friendly glossy 3D character: white spherical outer shell with lavender joints, dark midnight face visor with bright cyan expression, purple graduation cap and gold tassel, purple chest badge with its B. Use the poses from the reference, not a redesign. True transparent background (alpha) across the entire sheet. Landscape 3:2, divided into a mathematically even 3-column by 2-row invisible grid. Each of the six cutout robots must fit comfortably inside its own exact cell, with at least 10% cell padding on every edge, centered, consistent size and body proportions, with no overlap or connecting lines. In order from left to right: top left greeting/waving happy; top middle analyzing with magnifying lens; top right explaining pointing up with a little lightbulb; bottom left drawing with the purple pen; bottom middle thinking/listening with hand at chin; bottom right success, happy raised fists and a small gold star. Keep icons next to the corresponding robot and inside that cell. Include NO panel backgrounds, dividing lines, captions, labels, typography, sheet layout graphics, color samples, illustrations of boards, or watermarks. The only letter allowed is the original B integrated into each robot chest. Render clean edges and no drop shadow outside the mascot silhouette. Same angle and soft studio lighting as the design sheet. Single transparent sprite sheet.

</details>

| Check | Result |
| --- | --- |
| Strict TypeScript and Next.js production build | Passed |
| Vitest domain and provider suite | 31 passed |
| Playwright Chromium against the production build | 14 passed |

Playwright covered the typed sign correction, graph and language continuity, mobile drawing and undo/redo, verification and token endpoint protection, saved-session recovery, and guided coding, English grammar, and French grammar practice. It also exercised mocked delayed handwriting, optional tutor diagrams, browser read-aloud controls, and microphone denial with a text fallback.

## Live verification record

BoardIQ now uses DeepSeek Flash for text and images. Mocked provider tests verified the API URL, Flash model, image input, exact math tool round trip, and key isolation. The GPT-6 Luna rows below record the previous provider's results.

On December 3, 2026, a direct authenticated DeepSeek Flash probe returned French narration and two structured visual labels using 111 input tokens and 72 output tokens.

The French voice-turn endpoint passed live on localhost with both a typed question and synthetic French audio. The audio returned two diagram scenes in 3.47 s server-side, including 1.43 s for transcription, using 461 input and 292 output model tokens. The browser suite recorded synthetic audio and mocked the tutor reply and speech events to verify that drawing starts with narration, interruption drops the next scene, replay sends no requests, and microphone denial still allows typing. Real microphone input, voice quality, and audio-to-screen timing remain device checks. [Browser test guide](28-french-browser-test.md)

The revised French interface passed two live Chromium requests without an access code. A question about a train-station scene returned a lesson objective, two composed illustrations, and a practice challenge. A second turn returned feedback on a learner-written example using the objective and challenge. The automated browser tests also cover illustration reveal on the speech event and the learner-feedback context payload.

The French tutor now uses one card with a persistent **Voix / Texte** switch, a microphone-responsive orb, and shared captions and playback controls. The production build, 31 Vitest tests, and 14 Chromium tests passed. The French browser tests use synthetic audio and mocked tutor responses and browser speech. They verify draft retention, cancellation of unsent audio without an API request, switching during narration, pause and resume across modes, automatic text fallback on microphone denial, and replay without an additional request. Chromium previews also verified voice, text, and recording layouts at widths of 390 and 1350 pixels. Physical microphone and installed French voice quality still need a device check. [Browser test guide](28-french-browser-test.md)

The French dashboard now follows the supplied layout with real lesson progress, a board toolbar and zoom, the tutor’s next action, creative practice, and quick links to lesson intake and local session controls. The production build, 31 Vitest tests, and 17 Chromium tests passed. The added browser coverage checks mobile practice and focus, shape drawing and erasing with undo/redo, fullscreen and zoom, notes and export, local save/restore, and keeping a typed draft when a mocked request fails. The Chromium layout checks passed at 320, 390, 850, and 1440 pixels. A separate live browser check used DeepSeek to create a four-step lesson from typed intake and render a two-scene reply to a follow-up. Physical camera and microphone input and natural French voice quality still need device checks. [Browser test guide](28-french-browser-test.md)

| Check | Browser and model | Result |
| --- | --- | --- |
| Homework photo analysis and ambiguity | GPT-6 Luna via localhost | Synthetic equation image passed. Real photo and ambiguity checks pending. |
| WebRTC connection, live board tool and barge-in | gpt-realtime via localhost | Token minting passed. OpenAI denied the WebRTC connection for the configured model. Text tutoring and browser read-aloud are available while voice model access is resolved. |
| Handwritten step and correction | GPT-6 Luna via localhost | Synthetic sign-error image passed. Human handwriting rehearsal pending. |
| Custom coding, English, and French lessons and requested drawing | GPT-6 Luna via localhost | Three structured lessons and a live text-tutor diagram passed. |
| French and Darija voice | — | Pending |
| Protected production preview and latency | — | Pending |
