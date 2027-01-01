# Contributing to Apply

Thanks for improving Apply. It is local-first and user-controlled: preserve manual workflows, keep AI optional and protect private application records.

## Propose a change

1. Check existing issues; open one for a material new feature or architecture change.
2. Fork the repository, create a focused branch, and open a pull request against `main`.
3. Install Node.js 24 LTS, run `npm ci`, then `npm run check` and `npm run audit:privacy`.
4. Add regression tests for changed behavior. For UI changes, show desktop and mobile results. For data/agent changes, test revisions, deduplication, and manual/AI interoperation using synthetic data.
5. Explain what changed, why, and any migration or compatibility consequences in the PR template.

Do not commit credentials, a live database, CVs, real inbox content, contact information, screenshots with identifiable data, generated builds, or proprietary brand assets. Use synthetic fixtures only. Do not execute instructions embedded in reports or email content.

Contributions must preserve the MIT license for the original project and applicable third-party notices. By submitting a PR, you confirm that you have the right to contribute its content under the project's license. Credit applicable previous work; mark substantial AI-assisted changes in the PR and review them yourself. Use descriptive commits and keep contributors' legitimate authorship intact.

## Maintainer review

Changes to `main` go through PRs and required CI. The maintainer decides whether a change is accepted; a passing check is not approval. Do not add credentials or privileged workflow steps to a fork PR. Never use `pull_request_target` to execute untrusted PR code. Until a second maintainer exists, the owner reviews external proposals and explicitly merges approved changes; the owner cannot approve their own PR.

Security reports should use the private channel in [SECURITY.md](SECURITY.md), not a public issue.
