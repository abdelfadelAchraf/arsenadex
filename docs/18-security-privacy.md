# Security and privacy

- DeepSeek and OpenAI keys stay server-side. DeepSeek handles tutor input and images. OpenAI handles optional WebRTC voice. The French routes accept same-origin browser requests without a code and share per-instance limits of 30 requests per visitor and 240 requests total per hour. Legacy live routes use a deployment-specific access code. For a public deployment across multiple instances, use a shared quota and provider spend limits.
- Realtime secrets expire quickly and can create sessions until expiry. Treat them as bearer credentials. Avoid logging the code, secrets, images, or full model exchanges.
- Bound upload bytes, tool actions, segment count, parser tokens, provider deadlines, and requests. Treat uploaded content and model tool arguments as untrusted.
- Keep agent tracing disabled for the workspace. Local save is explicit and removable. It excludes credentials and original photos. Provider-side handling depends on the account configuration and applicable terms.
- For public rollout, add durable multi-instance quotas and replace the shared demo code with user-specific authorization. Review handling of minors’ data before using real student work.
