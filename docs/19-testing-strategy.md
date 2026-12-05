# Testing strategy

| Layer | Coverage |
| --- | --- |
| Vitest | Exact linear math, bad syntax, division by zero, sign errors, unsupported inputs, dispatcher ownership and idempotency. |
| Browser and HTTP | Learner correction, quadratic plot, language, narrow viewport, freehand, undo/redo, persistence, protected API, malformed request. |
| Mocked integration | Recognition confirmation, ambiguity, stale responses, provider failures, and typed fallback. |
| Live OpenAI | Run on the assigned account with a real photo, microphone, handwriting, and tutor tools. Capture pass/fail per platform and model. |
| Manual rehearsal | Verify HTTPS, speech interruption, text fallback, poor network recovery, actual timing, and French/Darija quality. |

Measure local board mutation around commit and paint (target <100 ms), speech interruption from request to silence (<1 s), handwriting feedback after a completed step (<5 s), and initial analysis (<10 s). Record sample count, browser, environment, and measured values. [Progress and results](27-progress-tracker.md)

Set `BOARDIQ_SMOKE_URL` and `OPENAI_API_KEY` and run `pnpm test:live <exercise-photo> <mistake-photo>` with the [fixture set](../tests/fixtures/exercises.md). The script checks OpenAI text tutoring, exercise recognition, and observation. Set `BOARDIQ_SMOKE_VOICE=true` to include OpenAI Realtime token minting. Deployment protection credentials, if enabled, are supplied separately as `BOARDIQ_VERCEL_BYPASS`. Run the manual microphone and interruption checks separately.
