# BoardIQ

**See it. Understand it. Solve it.**

BoardIQ is a shared mathematics whiteboard with progressive lessons, step checking, graphs, and an OpenAI-powered voice tutor. Its two core modes are Teach Me and Solve With Me.

## Run locally

Requires Node.js 24 and pnpm. Use the version pinned in package.json.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the printed localhost URL. Choose the linear example, select Solve With Me, and enter `3x = 14 + 5` followed by `3x = 9`. The first should receive a sign hint and the second should verify. The parabola example shows the roots and vertex. These built-in examples and exact linear checking run without an API key.

On a machine without a pnpm executable, run `npm exec --yes --package=pnpm@12.25.1 -- pnpm install --frozen-lockfile`, then `npm run dev`.

For live AI, use .env.example to set private environment variables and restart. Set an OpenAI key and a random access code of at least 12 characters. Enter that code under **Live AI access**. Use it for voice, live exercise analysis, handwriting, and text dialogue.

## Verification

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

## Project docs

- [Vision](docs/00-project-vision.md), [competition requirements](docs/01-competition-requirements.md), [product requirements](docs/02-product-requirements.md), [competitors](docs/03-competitor-analysis.md), [MVP](docs/04-mvp-scope.md), [UX](docs/05-user-experience.md)
- [Architecture](docs/06-system-architecture.md), [agents](docs/07-agent-architecture.md), [board](docs/08-whiteboard-engine.md), [tools](docs/09-drawing-protocol.md), [lesson engine](docs/10-lesson-execution-engine.md), [voice](docs/11-realtime-voice.md)
- [Multimodal](docs/12-multimodal-analysis.md), [observation](docs/13-student-observation.md), [math](docs/14-mathematical-verification.md), [API](docs/15-api-contracts.md), [models](docs/16-data-models.md), [design](docs/17-ui-design-system.md), [security](docs/18-security-privacy.md)
- [Tests](docs/19-testing-strategy.md), [roadmap](docs/20-implementation-roadmap.md), [backlog](docs/21-task-backlog.md), [team workflow](docs/22-team-workflow.md), [demo](docs/23-demo-scenario.md), [pitch](docs/24-pitch-strategy.md), [deployment](docs/25-deployment.md), [risks](docs/26-risk-register.md), [progress](docs/27-progress-tracker.md)
