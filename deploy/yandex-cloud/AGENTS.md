# VM production
- Keep the VM Vite/Nitro target independent from Lovable's default config; the VM uses a custom Node entry and shared relay logic, so preview and self-hosting do not diverge in behavior.
- Use ws explicitly for Node outbound provider connections; Workers retain their fetch-upgrade transport, so neither runtime silently drops authorization.
- Keep deployments manual, locked, staged and health-checked with two loopback ports; drain active speech and paid tasks without a forced stop, so updates do not cut an evening or replay paid work.
- Reuse existing TLS files and preserve old content-addressed assets; never request a certificate or recreate the VM during code deployment.
- Story sounds and music are release files under `public/sounds`, checked against the audio pointer files before every build; the app never plays from a Lovable-only asset route. Why: the VM has no such route, and the evening went silent.
- The deploy replaces the nginx site only when the installed file is byte-identical to the previous release's copy, with rollback on a failed check. Why: static changes must ship without overwriting a hand-edited production config.
