# Realtime voice

## French, Maths, and Code with GPT-Live 1.1

Set `OPENAI_API_KEY` in `.env.local`, start the app, and open `/learn` on localhost or HTTPS. Enter a name, then choose a subject and a level. Add a learning goal if you have one. Open the board, select **Démarrer le direct**, and allow the microphone. Try one of these:

- **Français** · « Dessine une scène de gare qui montre la différence entre l’imparfait et le passé composé. »
- **Maths** · « Dessine les deux côtés de 3x + 5 = 14 et explique comment isoler x. »
- **Code** · « Montre comment une boucle additionne 2, 4 puis 6. Dessine les étapes et indique le total à chaque tour. »

The browser sends an SDP offer, the subject, the level, the language, the teaching mode, and a short lesson summary to `/api/live-session`. The server starts `gpt-live-1.1` and uses `OPENAI_LIVE_SKETCH_MODEL` (default `gpt-6-luna`) for delegated sketches. A sketch contains two to four steps with spoken cues. The browser validates each plan, listens for the cues in the live transcript, and publishes each matching step during audio playback. If a cue is missed, **Voir le croquis complet** can reveal the remaining drawing. Interrupting discards pending steps and keeps the visible drawing.

Use **Couper le micro** to pause input, **Terminer** to leave the conversation, and **Activer le son** if the browser blocks playback. Use **Historique** to find a transcript, sketch, or uploaded support. A previous sketch opens in a separate read-only view and ends the current live connection. Returning to **Mes sessions** saves the board, history and notes on the current device. The browser ends a connection after 15 minutes or 90 seconds in standby. Voice duration and delegated model usage are billed separately. [GPT-Live WebRTC guide](https://developers.openai.com/api/docs/guides/voice-webrtc) · [GPT-Live pricing](https://developers.openai.com/api/docs/models/gpt-live-1.1)

## English grammar workspace

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as Next.js
  participant O as OpenAI
  B->>N: POST /api/realtime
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

The English grammar workspace uses the existing voice controls and a short-lived Realtime credential. Text tutoring and browser read-aloud are available if voice fails. [SDK voice guide](https://openai.github.io/openai-agents-js/guides/voice-agents/build/)
