# Release checklist

## Before creating a release

- Change app, package and MCP/plugin versions together with semantic versioning.
- Start from a clean branch, never from a private workspace export with history or personal records.
- Run `npm ci`, `npm run check`, `npm run audit:privacy`, and `npm audit`. Check source and package allowlists, dependency attribution, and synthetic test data; never add a real document or database to Git.
- Inspect responsive UI and real MCP protocol changes, including optimistic revisions, source deduplication and exactly associated documents.
- Run `npm run release:package`. Verify every archive by extracting it into a fresh temporary directory. Re-run the portable HTTP and MCP suite using `APPLY_TEST_DIST` pointing to the extracted `dist` folder. Check the SHA256SUMS file. The packaging script uses deterministic entry ordering, timestamps and file permissions.
- CI must pass on Windows, macOS and Linux. Inspect dependency/secret and code-scanning reports; investigate material findings before release.
- Keep the main branch protected: PRs, required CI, no force push or deletion. No external contributor receives write access by default.
- Put release ZIPs and SHA256SUMS into a draft GitHub Release. Enable immutable releases first, confirm draft targets the reviewed commit/tag, then publish. Avoid overwriting a published release; issue a new version instead.

## Runtime limitations

The portable ZIP requires Node.js 24 LTS. Native installers bundle the runtime. The application is single-user on loopback; data storage is local but not encrypted at rest. The optional AI host may process data remotely. Apply does not host itself or require a paid subscription. Connect mail separately and grant only the needed host permissions. The independent MCP server was tested in actual Codex with an isolated synthetic archive and a read-only Gmail connection check. Other hosts and a public plugin marketplace listing are not implied or guaranteed.

Maintainers should document any tested/untested platform or connector in release notes. Community contributions are credited through Git commits, PRs and releases; no verified contributor attribution should be removed.

## Desktop Edition
After npm run check and npm run check:mobile, run npm ci --prefix scripts/desktop --ignore-scripts, npm audit --prefix scripts/desktop, node scripts/desktop/node_modules/electron/install.js and npm run package:desktop on each target OS. Electron and builder dependencies stay outside the runtime. CI launches the packaged app on Windows and macOS and the extracted Debian service on Linux with synthetic storage. Inspect Electron and Chromium notices in the installer, verify checksums and disclose signature status. Publish through the protected pull request and immutable release procedure above.
