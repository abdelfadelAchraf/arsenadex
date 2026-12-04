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

Deploy one Next.js app on Vercel. The browser owns the interactive board and renders validated React SVG and KaTeX. Canvas produces cropped stroke images. Paid API calls and live token minting cross the server trust boundary. Dependencies and versions are defined in the lockfile. [Rendering decision](adr/0001-whiteboard-rendering.md) · [API contract](15-api-contracts.md)

DeepSeek Flash generates lessons and tutor replies and interprets images. The server validates structured output and executes the math verifier locally. OpenAI Realtime remains the separate WebRTC voice provider.

The prototype uses React state and CSS for the workspace, SVG for the bounded polynomial plot, a restricted exact rational parser for verification, and language choices for tutor output. These choices keep the shipped dependency set small. Localized interface strings, a full interactive graphing library, and broader expression support remain extension work.
