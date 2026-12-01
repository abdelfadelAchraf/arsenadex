# Realtime voice

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as Next.js
  participant O as OpenAI
  B->>N: POST realtime with access code
  N->>O: Mint 30-second client secret
  O-->>N: Ephemeral credential
  N-->>B: Secret and configured model
  B->>O: Agents SDK WebRTC
  B->>B: Commit board before narration
  B->>O: Request explanation
  O-->>B: Speech and tool events
  B->>B: Stop or detect learner speech
  B->>O: Interrupt response
```

Offer explicit connect, mute, stop, and disconnect controls. Reconnect by requesting a fresh secret. The text tutor is available through a protected route if voice fails. Use a trusted HTTPS origin in rehearsal. [SDK voice guide](https://openai.github.io/openai-agents-js/guides/voice-agents/build/)
