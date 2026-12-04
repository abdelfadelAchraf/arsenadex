# Deployment runbook

1. Run `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm test:e2e`. Install Chromium first with `pnpm exec playwright install chromium`.
2. In the authorized Vercel project, select Next.js and Node 24. Enable deployment protection for the hackathon preview. Set `DEEPSEEK_API_KEY` and a random `BOARDIQ_ACCESS_CODE` of at least 12 characters. Set `OPENAI_API_KEY` only if the deployment uses OpenAI Realtime voice.
3. Deploy the preview through the team’s authorized repository integration or authenticated Vercel CLI. For direct CLI deployment, run `vercel link` to select the authorized project, then `vercel deploy` for a preview. Keep the last rehearsal-ready deployment available for rollback. Promote a rehearsal-verified build only after checking the intended audience and secrets for that target.
4. Open the preview over HTTPS. Check home, workspace, local demo, unauthorized API behavior, and then make an authorized live smoke pass with the actual device and microphone. Record the deployment URL and results.
5. Share the protected preview with authorized jurors and distribute the demo code separately. Review API quotas and error rates. Roll back to the rehearsal-ready deployment or use the local fallback if live service fails. Set `BOARDIQ_DEMO_MODE=true` on an offline-only build to disable all paid routes explicitly.

The live smoke script accepts a Vercel protection bypass credential via `BOARDIQ_VERCEL_BYPASS` when deployment protection is enabled. Keep that variable local to the smoke process. Follow with a human microphone and barge-in test because a successful token response only verifies minting. [Verification status](27-progress-tracker.md)

See the platform documentation for Node.js runtime and protected-preview settings. [Supported Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) · [Deployment Protection](https://vercel.com/docs/deployment-protection) · [Automation bypass](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation)
