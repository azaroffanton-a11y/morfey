# VM production
- Keep the VM Vite/Nitro target independent from Lovable's default config; the VM uses a custom Node entry and shared relay logic, so preview and self-hosting do not diverge in behavior.
- Use ws explicitly for Node outbound provider connections; Workers retain their fetch-upgrade transport, so neither runtime silently drops authorization.
- Keep deployments manual, locked, staged and health-checked with two loopback ports; drain active speech and paid tasks without a forced stop, so updates do not cut an evening or replay paid work.
- Reuse existing TLS files and preserve old content-addressed assets; never request a certificate or recreate the VM during code deployment.
