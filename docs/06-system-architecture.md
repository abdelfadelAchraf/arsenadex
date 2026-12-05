# System architecture

```mermaid
flowchart LR
  S[Student] --> W[Next.js workspace]
  W --> B[Typed board dispatcher]
  W --> L[Lesson presentation]
  W <-->|WebRTC| V[Realtime Tutor]
  V --> B
  W --> API[Next.js route handlers]
  API --> R[Reasoning and vision]
  API --> O[Observer recognition]
  R --> M[Exact linear verifier]
  O --> M
  W --> D[(IndexedDB)]
```

Deploy one Next.js app on Vercel. The learning studio dynamically loads the open-source Excalidraw React canvas for native sketching, shapes, text, image import, zoom, undo/redo, export, and portable scene persistence. The domain board dispatcher remains the validated boundary for tutor-generated lesson commands and legacy lessons. Paid API calls and live token minting cross the server trust boundary. Dependencies and versions are defined in the lockfile. [Rendering decision](adr/0001-whiteboard-rendering.md) · [API contract](15-api-contracts.md)

OpenAI generates lessons and tutor replies and interprets imported images. The server validates structured output and BoardIQ executes the math verifier locally. `gpt-6-luna` is the configurable default for text, vision, and delegated sketches. The French, Maths, and Code workshops use GPT-Live 1.1 over WebRTC for voice and stream Responses API output for typed questions. Voice sessions start in a listening state. Substantive replies can delegate a validated sketch and reveal its stages against spoken cues. The voice backend can use web search for factual references. Both modes can request an original illustration from the Images API in parallel with the explanation. Generated images are stored on the board and in local history. Current provider latency and browser rendering await verification.

The prototype uses React state and CSS for the workspace, SVG for the bounded polynomial plot, a restricted exact rational parser for verification, and language choices for tutor output. These choices keep the shipped dependency set small. Localized interface strings, a full interactive graphing library, and broader expression support remain extension work.
