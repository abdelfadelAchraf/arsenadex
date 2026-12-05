# API contracts

All routes take JSON and respond with JSON. Live routes accept same-origin requests with server-side rate limits. Provider keys never reach the browser. Paid responses carry `Cache-Control: no-store`.

| POST | Request | Success |
| --- | --- | --- |
| /api/realtime | Empty object | `{ secret, model, expiresAt }` |
| /api/live-session | `{ sdp, context, subject?, language?, level?, mode? }` with a WebRTC offer and bounded lesson context | `{ sdp }` with the GPT-Live 1.1 WebRTC answer |
| /api/analyze | `{ subject?, language, source: { kind: "text" or "image", value } }` | `{ kind: "lesson", lesson }` or `{ kind: "clarify", message }` |
| /api/observe | `{ image, before, revision }` | Revision-tagged candidate, or clarification |
| /api/verify | `{ before, after }` | `{ verdict, reason }` |
| /api/tutor | `{ subject?, question, problem, mode, language, history }` | `{ reply, diagram }` with nullable diagram |
| /api/voice-turn | `{ input: { kind: "text", value }, context, mode, intent?, subject?, level?, language? }` | `{ transcript, overview, scenes, challenge, metrics }` |
| /api/french-lesson | Exercise `source` | Validated French lesson or clarification |

`subject` accepts `math`, `coding`, `english`, or `french` and defaults to `math` for older clients. A valid diagram includes a kind, title, and 2–3 short labels. Contrast uses exactly two labels. Generated non-math lessons also include one bounded practice question.

Analyze, observe, tutor, and legacy typed tutor turns use the OpenAI Responses API and `OPENAI_API_KEY`. `OPENAI_MODEL` defaults to `gpt-6-luna`. Requests use low reasoning effort, bounded outputs, timeouts, and Zod validation. Supported math verification runs locally. The English grammar WebRTC token route uses a separately configured Realtime model.

The live-session and legacy voice-turn routes share a server-side hourly quota per instance. Both accept `french`, `math`, or `coding`, defaulting to `french`, and levels `beginner`, `intermediate`, and `advanced`, defaulting to `beginner`. Spoken questions use the Live session’s microphone track. The legacy voice-turn route accepts text, including `intent: "feedback"` for a learner’s response to a challenge.

Errors use `{ error }`. Codes include 400 malformed input, 403 cross-origin request, 413 payload too large, 429 live request budget exceeded, 502 provider failure, and 503 live configuration unavailable. The verifier is deterministic and public. [Data models](16-data-models.md)
