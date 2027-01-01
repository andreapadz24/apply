# Contributing to Apply

The most useful change often starts with a small frustration. Tell us what you were trying to do, what got in the way and what you expected to happen.

Read the [Code of Conduct](CODE_OF_CONDUCT.md) before participating. For a possible vulnerability or unintended disclosure, use [private reporting](SECURITY.md#report-a-vulnerability).

## Choose a starting point

| You want to… | Start here |
| --- | --- |
| Report a bug | [Open an issue](https://github.com/andreapadz24/apply/issues/new/choose). Include the Apply version, OS, browser, installation type and steps using fictional data. |
| Improve a translation | Check the Italian source string and the matching entries in `app/i18n/`. Keep placeholders intact and try the longest label at phone width. |
| Improve an interaction | Show the previous and proposed behavior. Include keyboard, touch and reduced-motion behavior where relevant. |
| Change storage, sync or MCP | Start with the [architecture](docs/ARCHITECTURE.md) and [test guide](docs/TESTING.md). Discuss compatibility and migration risks in an issue before a major change. |

## Run a development copy

Fork Apply, clone your fork and create a branch from the current `main`. Use Node.js 24 LTS and npm with the committed lockfile.

```sh
git switch -c fix/describe-the-change
npm ci
npm run build
```

**Use a disposable data folder and a fresh browser profile.** A normal start can open your existing Apply archive. Run one of the following from the repository root in a separate terminal. Each example uses a new temporary directory and a different local port.

**PowerShell**

```powershell
$env:APPLY_DATA_DIR = Join-Path ([System.IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
$env:APPLY_PORT = '43731'
npm start
```

**macOS or Linux**

```sh
APPLY_DATA_DIR="$(mktemp -d)" APPLY_PORT=43731 npm start
```

Open the loopback address in the terminal. Use fictional roles and test documents you created. Stop the server with **Ctrl+C** before rebuilding. No personal cloud account or deployment is required for local development.

## Verify the change

```sh
npm run check
npm run check:mobile
npm run audit:privacy
npm audit --audit-level=high
npm audit --prefix scripts/worker-tools --audit-level=high
git diff --check
```

The first command checks types, builds the desktop app and runs tests. The mobile check builds and verifies the phone app. The privacy scan complements a manual review of the files you intend to publish.

- Add a regression test for behavior changes. Preserve manual operation when AI and cloud sync are unavailable.
- Check responsive screens and the relevant languages. Use actual app captures with synthetic data. Review screenshots for paths, usernames, QR codes, notifications and metadata.
- For migrations, test both a fresh database and an upgrade from a synthetic older archive. For sync, test conflicts and interrupted transfers. For MCP, exercise read-only and authorized write behavior.
- Keep secrets out of forks and test logs. Never run untrusted pull request code with privileged credentials or `pull_request_target`.

## Open a pull request

1. Review `git status` and your staged diff. Include only the source, tests and documentation needed for this change.
2. Explain the user-visible result, the steps you tested and any limitations in the [PR template](.github/PULL_REQUEST_TEMPLATE.md). Credit substantial AI-assisted work and review it yourself.
3. Target `main`. Address review comments and wait for CI, dependency review and code scanning. Maintainers merge approved changes through the protected branch using squash merge.

## License and attribution

Contribute only work you have the right to distribute under the [MIT License](LICENSE). Keep copyright notices and contributor credits. For a new asset or dependency, document the source, redistribution terms and any required notices in [THIRD_PARTY.md](THIRD_PARTY.md). Company marks in sample screens remain the property of their owners.

Never commit a real archive, résumé, private message, access token, local configuration or generated installer. Maintainers follow the [release checklist](docs/RELEASE.md) for distribution.
