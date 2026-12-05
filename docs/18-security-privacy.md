# Security and privacy

- OpenAI keys stay server-side and are never passed to the browser. Live routes accept same-origin browser requests without an access code and enforce per-instance rate and payload limits. French routes allow 30 requests per visitor and 240 total requests per hour. For a public deployment across multiple instances, use a shared quota and provider spend limits.
- Realtime secrets expire quickly and can create sessions until expiry. Treat them as bearer credentials. Avoid logging secrets, images, or full model exchanges.
- Bound upload bytes, tool actions, segment count, parser tokens, provider deadlines, and requests. Treat uploaded content and model tool arguments as untrusted.
- Keep agent tracing disabled for the workspace. Local save is explicit and removable. It excludes credentials and original photos. Provider-side handling depends on the account configuration and applicable terms.
- For public rollout, add durable multi-instance quotas and user accounts if persistent personal profiles are required. Review handling of minors’ data before using real student work.
