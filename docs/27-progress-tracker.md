# Progress tracker

## Studio text, illustrations, and session deletion

The studio streams typed tutor replies with recent session context and works without microphone permission. Both tutor modes can request a validated sketch and an optional GPT Image illustration. Image generation runs independently of narration and text streaming. The finished image is saved in local history and can be located on the Excalidraw canvas. The voice prompt now opens substantive answers with a short explanation and uses a shorter acknowledgement delay while the sketch is prepared. The sessions list supports confirmed deletion. IndexedDB autosave checks that the session exists before writing.

Strict TypeScript passed. Browser checks and paid provider calls were deferred. Actual first reply timing and image generation latency remain unmeasured.

## BoardIQ visual identity

The studio welcome screen and alternate workspace use the supplied horizontal SVG logo. The studio toolbar uses the matching symbol, and the browser and Apple icons come from the same kit. The studio uses the kit's green, purple, mint, and cream, and the welcome preview uses a French translation of the tagline. Strict TypeScript passed. Browser appearance and icon rendering remain to be checked.

## Studio interface corrections

The Excalidraw adapter now builds complete native freehand elements for tutor sketches, migrated strokes, triangles, and graph curves. Excalidraw 0.18.1 passes freehand elements through its converter, and its renderer reads `groupIds.length` on every visible element. The adapter now supplies the group list, dimensions, and element metadata before insertion. It keeps stable IDs when revealing sketch steps and skips saving the editor's temporary scene while it loads. Strict TypeScript passed. Browser verification of opening and resuming a session and revealing a live sketch is pending.

Applied Excalidraw-inspired whiteboard ideas selectively: keep the canvas central, make the drawing appear in small cumulative steps, and make progress visible. For a task delegated for drawing, the Responses API now requires the validated `draw_teaching_sketch` tool call, so it cannot finish with text alone. The live model is prompted to delegate on substantive teaching turns where a subject-aware visual helps. The live sketch pipeline queues multiple cue matches instead of revealing all of them in one update. If the spoken transcript uses different wording, it reveals one validated step at a time while audio is playing instead of leaving the board blank; the learner can still reveal the complete sketch on demand. Each sketch now displays its current step count. This change has not been browser-verified yet.

Fixed a session-setup layout regression where the global 100% input width stretched subject radio controls across their cards and squeezed the labels out of view. Radio controls now have a fixed accessible target size; the option text can shrink safely, and the setup columns have explicit minimum-width behavior. The narrow desktop/tablet layout now uses a compact two-column grid.

After this correction, Chromium measured the setup view at 983, 740, and 390 px: document width matched the viewport at all three widths, the cards stayed within their columns, radio width was 18 px, and the subject text retained the remaining card width. Strict TypeScript passed. No automated test suite was run.

Verified the named-session journey in Chromium, including creating a session, opening a guided support, browsing its board through history, returning to the current board, saving notes, reopening the session and reloading its URL. A real GPT-Live connection returned HTTP 200 and opened successfully. No browser runtime error was recorded in these journeys.

Fixed mobile framing so the active visual fills the available width. Removed the entry fade that left support content temporarily unreadable, moved mobile zoom controls above the caption, preserved unlinked discussion sketches in history on disconnect, supplied the learner name in session context, and exit fullscreen before returning to the session list. Strict TypeScript and a production build passed during this repair. Physical microphone and lengthy live conversations still need user validation.

## Live studio redesign

The default entry creates a local named session and collects the subject, level, and optional learning goal before opening the board. A centered voice dock controls GPT-Live. Floating drawing controls, searchable history, local notes, and support import surround the canvas. The session stores transcript entries and the tutor visuals linked to them, alongside imported images. Reviewing an earlier explanation opens its board in a read-only view. The current drawing remains available when review ends.

The recorded-question control and its audio upload path were removed. Previous saved boards can be brought into a named session by subject. Session history remains in the current browser. Native microphone audio is not saved. Build, runtime, and browser verification were deferred at the user's request.

## Shared live tutor for French, Maths, and Code

The three workshops share the voice and text tutor card and a level selector. BoardIQ sends the workshop, level, language, and teaching mode when opening GPT-Live 1.1. The delegated sketch model defaults to `gpt-6-luna`. Sketches reveal cumulative steps at spoken cues and can show equations, code lines, and variable values. Board changes use the ownership-aware dispatcher. Local sessions are saved by subject and the French coding examples work offline.

The production build passed with strict TypeScript. Real OpenAI WebRTC sessions in Chromium used synthetic French microphone prompts. French revealed three parts of a story sketch, Maths revealed two equation steps, and Code revealed three changes including line highlighting and running totals while the tutor was speaking. Each sample used one sketch tool call and one continuation. A real typed maths request returned three scenes.

Browser checks with simulated events verified level inputs, cancellation of pending strokes on interruption, per-subject note recovery, and layout at 390 px. A microphone denial check moved the coding tutor to text after an offline guided lesson without sending a provider request. No automated tests were added. Live verification used synthetic input and phrase-level cues. Physical microphone quality and per-word alignment were not measured.

## GPT-Live 1.1 in the French workshop · December 5, 2026

The French workshop now opens a first-party OpenAI WebRTC session. A delegated drawing tool prepares an original sketch with bounded coordinates and labels. The whiteboard validates and commits the sketch as tutor work, then animates it near the next spoken explanation. The tutor panel displays live captions and provides microphone, playback recovery, and end-session controls. Recorded questions and guided read-aloud remain available.

Strict TypeScript and the Next.js production build passed, including the new `/api/live-session` route. Automated and browser tests were deferred. Live negotiation, French audio, and voice-to-sketch timing still need a browser run with an OpenAI project key. This workspace has no `OPENAI_API_KEY` configured in `.env.local`. See the [French live voice walkthrough](11-realtime-voice.md).

### Live connection error fix

Reproduced an empty HTTP 500 from `/api/live-session` and found an OpenAI SDK credential exception in the development server log. The route now checks the key before starting the SDK, catches initialization failures, and returns a French JSON error for missing credentials or an invalid audio answer. The browser preserves valid server errors and recovers from empty or invalid responses.

The production build passed. On localhost, Chromium with a simulated microphone verified the real missing-key response and the retry behavior after a mocked empty HTTP 500 and a mocked invalid SDP answer. The server key is still empty, so an authenticated OpenAI session and the live voice-to-sketch flow remain unverified.

### Live connection cancellation

Once a key was configured, a failed startup could trigger an uncaught browser `AbortError` during cleanup. The tutor now releases its startup controller and clears its timer after consuming the response. Cleanup cancels only work still in progress.

On localhost, Chromium with a simulated microphone verified the real provider rejection, a mocked provider failure, cancellation during a pending request, and retry. No uncaught browser errors were recorded. OpenAI returned `model_not_found` for the live session request. The configured key's model list returned only `gpt-6-luna`, so a successful GPT-Live 1.1 conversation still requires a project with model access.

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

Previous provider verification recorded DeepSeek Flash for text and images. Those results are historical; GPT-6 Luna rows below record the earlier provider's results too.

On December 3, 2026, a direct authenticated DeepSeek Flash probe returned French narration and two structured visual labels using 111 input tokens and 72 output tokens. This probe predates the OpenAI provider migration.

The French voice-turn endpoint passed live on localhost with both a typed question and synthetic French audio. The audio returned two diagram scenes in 3.47 s server-side, including 1.43 s for transcription, using 461 input and 292 output model tokens. The browser suite recorded synthetic audio and mocked the tutor reply and speech events to verify that drawing starts with narration, interruption drops the next scene, replay sends no requests, and microphone denial still allows typing. Real microphone input, voice quality, and audio-to-screen timing remain device checks. [Browser test guide](28-french-browser-test.md)

The revised French interface passed two live Chromium requests without an access code. A question about a train-station scene returned a lesson objective, two composed illustrations, and a practice challenge. A second turn returned feedback on a learner-written example using the objective and challenge. The automated browser tests also cover illustration reveal on the speech event and the learner-feedback context payload.

The French tutor now uses one card with a persistent **Voix / Texte** switch, a microphone-responsive orb, and shared captions and playback controls. The production build, 31 Vitest tests, and 14 Chromium tests passed. The French browser tests use synthetic audio and mocked tutor responses and browser speech. They verify draft retention, cancellation of unsent audio without an API request, switching during narration, pause and resume across modes, automatic text fallback on microphone denial, and replay without an additional request. Chromium previews also verified voice, text, and recording layouts at widths of 390 and 1350 pixels. Physical microphone and installed French voice quality still need a device check. [Browser test guide](28-french-browser-test.md)

The French dashboard now follows the supplied layout with real lesson progress, a board toolbar and zoom, the tutor’s next action, creative practice, and quick links to lesson intake and local session controls. The production build, 31 Vitest tests, and 17 Chromium tests passed. The added browser coverage checks mobile practice and focus, shape drawing and erasing with undo/redo, fullscreen and zoom, notes and export, local save/restore, and keeping a typed draft when a mocked request fails. The Chromium layout checks passed at 320, 390, 850, and 1440 pixels. A separate live browser check used DeepSeek to create a four-step lesson from typed intake and render a two-scene reply to a follow-up. Physical camera and microphone input and natural French voice quality still need device checks. [Browser test guide](28-french-browser-test.md)

## Current implementation update — December 5, 2026

The AI provider is now OpenAI for analysis, tutor replies, image and handwriting recognition, and French voice turns. The server defaults to `gpt-5.4-mini` with low reasoning effort, strict structured output, bounded token budgets, disabled automatic retries, an 18-second model deadline, and no stored Responses. Supported math verification is limited to one tool call and one follow-up. French speech transcription defaults to `gpt-4o-mini-transcribe`. Provider credentials remain server-side. Live lesson and tutor requests no longer require a student access code; same-origin checks, payload limits, and rate limits remain active.

The shared header links directly to French, math, and coding workspaces; choosing math or coding keeps French as the tutor language. Its profile/session menu exposes local save, restore, and removal. In the French workspace, the menu also switches Duo and Focus layouts. Duo adds a dedicated notes pane; Focus prioritizes the board and tutor. French stays the default workspace. The tutor prompts request a contextual diagram when it clarifies math or coding. Existing schema-validated French illustrations remain available.

Verification for this update: **production build passed** with `npm.cmd run build`; strict TypeScript completed during the build. Automated tests and browser checks were not run in this pass, as requested. `OPENAI_API_KEY` is not currently configured in `.env.local`, so live model access and transcription remain pending.

| Check | Browser and model | Result |
| --- | --- | --- |
| Homework photo analysis and ambiguity | GPT-6 Luna via localhost | Synthetic equation image passed. Real photo and ambiguity checks pending. |
| WebRTC connection, live board tool and barge-in | gpt-realtime via localhost | Token minting passed. OpenAI denied the WebRTC connection for the configured model. Text tutoring and browser read-aloud are available while voice model access is resolved. |
| Handwritten step and correction | GPT-6 Luna via localhost | Synthetic sign-error image passed. Human handwriting rehearsal pending. |
| Custom coding, English, and French lessons and requested drawing | GPT-6 Luna via localhost | Three structured lessons and a live text-tutor diagram passed. |
| French and Darija voice | — | Pending |
| Protected production preview and latency | — | Pending |
