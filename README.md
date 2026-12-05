# BoardIQ

**Make it click.**

BoardIQ’s featured experience is a spoken French grammar tutor. The browser reads the tutor’s French explanations while the shared board reveals each scene. [Browser test guide](docs/28-french-browser-test.md)

## Run locally

Requires Node.js 24 and pnpm. Use the version pinned in package.json.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the printed localhost URL. Choose the linear example, select Solve With Me, and enter `3x = 14 + 5` followed by `3x = 9`. The first should receive a sign hint and the second should verify. The parabola example shows the roots and vertex. These built-in examples and exact linear checking run without an API key.

Every subject has guided examples that work offline. Try tracing a loop or conditional, choosing an English tense or verb, or practicing French past tenses and adjective agreement. Guided practice explains errors and lets the learner retry. Coding snippets are teaching examples and run as text only.

On a machine without a pnpm executable, run `npm exec --yes --package=pnpm@12.25.1 -- pnpm install --frozen-lockfile`, then `npm run dev`.

For live AI, set `OPENAI_API_KEY` in an ignored `.env.local` file and restart. `OPENAI_MODEL` defaults to `gpt-6-luna`. BoardIQ keeps keys server-side and validates generated lessons and drawings.

Open `/learn`, enter a name, then choose **Français**, **Maths**, or **Code** and a level. Add an optional learning goal and open the board. **Démarrer le direct** starts the voice tutor. **Texte** opens a text composer with streamed replies and works without microphone access. A teaching sketch can accompany either kind of reply. The tutor can also request an original illustration, which appears on the board and in the session history after generation.

`OPENAI_LIVE_SKETCH_MODEL` selects the delegated voice model and defaults to `gpt-6-luna`. `OPENAI_STUDIO_IMAGE_MODEL` defaults to `gpt-image-2.6-flare` and uses the same server-side key. Sessions, notes, transcripts, sketches and images are saved in the current browser. Use the trash button in **Mes sessions** to delete a saved session from that device. See the [live voice guide](docs/11-realtime-voice.md).

## Verification

The reusable voice view lives in `src/components/ui`, the `@/components/ui` target configured for shadcn. Tailwind v4 and Base UI are installed through the lockfile. Use `pnpm install --frozen-lockfile` on a fresh checkout. For another project, initialize shadcn with `pnpm dlx shadcn@latest init`, then use that project’s UI alias and stylesheet when copying the component. [shadcn component aliases](https://ui.shadcn.com/docs/components-json) · [Tailwind for Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs)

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
