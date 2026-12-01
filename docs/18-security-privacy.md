# Security and privacy

- The standard OpenAI key stays server-side. Live routes require a deployment-specific access code of at least 12 characters and enforce a per-instance request limit. Use private or protected preview access and budget limits for the demo deployment.
- Realtime secrets expire quickly and can create sessions until expiry. Treat them as bearer credentials. Avoid logging the code, secrets, images, or full model exchanges.
- Bound upload bytes, tool actions, segment count, parser tokens, provider deadlines, and requests. Treat uploaded content and model tool arguments as untrusted.
- Keep agent tracing disabled for the workspace. Local save is explicit and removable. It excludes credentials and original photos. Provider-side handling depends on the account configuration and applicable terms.
- For public rollout, add durable multi-instance quotas and replace the shared demo code with user-specific authorization. Review handling of minors’ data before using real student work.
