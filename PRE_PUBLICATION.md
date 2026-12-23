# Pre-publication security checklist

- Keep secrets in the deployment secret store; only public keys belong in frontend variables.
- Review Git history, dependency advisories, repository rules and CI permissions before release.
- Run existing test suites and the security regression tests against staging; do not test with production data.
- Verify authentication, authorization, rate limits and data isolation in the actual deployment.
- Treat rate limits in process memory as supplemental; configure distributed quotas and provider budget limits.

Configure server-side Supabase URL and anon/publishable key and sign in before requesting AI. Demo calculations remain available without remote AI. Validate the deployment and quotas before release.
