# API contracts

All routes take JSON and respond with JSON. Protected routes require the `x-boardiq-code` header. Session credentials and paid responses carry `Cache-Control: no-store`.

| POST | Request | Success |
| --- | --- | --- |
| /api/realtime | Empty object | `{ secret, model, expiresAt }` |
| /api/analyze | `{ language, source: { kind: "text" or "image", value } }` | `{ kind: "lesson", lesson }` or `{ kind: "clarify", message }` |
| /api/observe | `{ image, before, revision }` | Revision-tagged candidate, or clarification |
| /api/verify | `{ before, after }` | `{ verdict, reason }` |
| /api/tutor | `{ question, problem, mode, language, history }` | `{ reply }` |

Errors use `{ error }`. Codes include 400 malformed input, 401 invalid code, 413 payload too large, 429 live request budget exceeded, 502 provider failure, and 503 live configuration unavailable. The verifier is deterministic and public. [Data models](16-data-models.md)
