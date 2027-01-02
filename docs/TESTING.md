# Release candidate test scope

Use `npm run check` to compile the manual UI and MCP, then exercise the actual local HTTP server and an actual MCP stdio client against synthetic temporary data. The test verifies empty initialization, local origin/Host/session isolation, static files and document payloads, read-only default, all exposed tool schemas, create/deduplicate/match/preview/record, state transitions and conflict protection, manual revisions, follow-up, undo, exact CV versions, profile CAS, document master protections, photo/logo storage, attachment/duplicate/restore/manual deletion, CSV and persistence across server restart. No live Gmail or real job accounts are used.

Run `npm run audit:privacy` prior to creating any distributable. Build artifacts contain neither personal documents nor live database. The standalone app and its browser UI are tested independently; all runs use synthetic data. This is a release candidate, not an assurance of zero defects. Test the desired desktop client and optional Gmail connector on the user's own computer before any public plugin catalog submission.

## Desktop Edition verification

Run the HTTP and MCP suite against each extracted runtime and the portable ZIP. Version 0.9.0 exercises 200 calls including approved uploads, stale profile and logo revisions, restricted file names, MIME mismatch and read-only rejection. Verify all 25 tools and the workflow resource in the isolated plugin. The native smoke checks are described in [RELEASE.md](RELEASE.md).

## Earlier candidate verification

- Linux: typecheck and production bundling, 83 HTTP/MCP calls, plus state, byte equality, revision and persistence assertions.
- Binary-free portable distribution: the same runtime tests can be repeated after copying only `dist/` outside the source tree. No `node_modules` required for running the prebuilt HTTP and MCP servers.
- Optional plugin bundle: starts in isolation with the official MCP SDK client, with all 19 tools and empty data in read-only mode.
- Dependency audit and configured private-marker/forbidden-file checks are required before release.

Windows direct localhost browser verification passed with isolated synthetic data. Checked first launch with no real records, name and contact saving from Profile > Edit banner > Identity, automatic first/last-name copy fields, first manual opportunity, desktop and 390/320 px responsive detail and primary pages, actual MCP SDK read of the UI data, receipt preview/record/deduplication and resulting dashboard state. The earlier remote proxy correctly failed Host checking. A 0.1.1 fix permits normal top-level cross-site navigation only to the non-private HTML entry point; cross-site API, embedding, hostile Origin and Host remain rejected and are regression-tested. Actual Codex CLI was tested with an ephemeral, scoped local MCP configuration: a synthetic receipt was previewed and recorded once, duplicate replay did not change the dashboard. The actual Gmail connector was queried read-only with a deliberately nonexistent synthetic subject, including in the same Codex session as Apply. The archive remained unchanged; no live email content or personal records were stored. Other AI hosts and marketplace installation have not been independently tested. GitHub CI supplies platform-specific checks. 0.1.2 adds regression tests for invalid/relative/unrelated/symlinked storage directories and raster-only image previews.

## Localization (0.2.0)

The language preference is stored in the browser, never in the application/archive record. Catalog tests check all four translated dictionaries against the original Italian keys, including placeholders and missing literal calls. Windows Chromium browser smoke checks covered seven main routes at 1440, 390 and 320 CSS pixels for all five languages (105 combinations), first-run language selection, Settings switching and reloading, absence of horizontal overflow and browser exceptions, and unchanged workspace/profile records, application revision/status/notes, historical document associations and exact original document bytes. English screenshots use exclusively synthetic data.

## Offline locations (0.3.0)

The bundled, attributed GeoNames index contains 238,212 populated places and 252 country/territory codes. HTTP regressions verify authenticated local search, country filtering, alternative names and accent-insensitive matching, multiple scripts, localized country labels in all five languages, empty/no-match queries and unchanged storage. The full suite now makes 97 HTTP/MCP calls. A real Chromium test on isolated synthetic data exercised keyboard selection, creating a record, editing its country/city, 320px layout and unrestricted manual entry, and saving a profile location. All network requests were restricted to the loopback server and no browser exceptions occurred. The 105 multilingual route/width checks were repeated with the same preserved-data assertions. Portable archive extraction and runtime checks include the offline search endpoint. GeoNames coverage is not an authoritative or exhaustive address service; manual input remains available.

## Fluid interface and evidence-based MCP writes (0.4.0)

Integrated Windows Chromium tests covered 140 route/locale/viewport combinations (320, 390, 430 and 1440 CSS pixels). Language switching preserved the same loaded document, canonical archive data and profile; the chosen language and theme were retained after refresh. A deliberately delayed app script displayed a stable dark-theme startup shell. At each mobile width the detail actions stayed on one row, the menu opened and closed, and no document overflow or uncaught browser errors occurred. The account avatar stayed centered and non-shrinking.

Nine automated suites, including 138 real HTTP/MCP calls, verified strict salary basis/currency/range validation, delayed and unknown application dates, exact record matching, rejected contradictory sources, idempotency, revisions and unchanged original document bytes. Unverified or non-base compensation stays in notes. Manual UI/API behavior and local-only storage are unchanged.

## Guided setup (0.7.0-beta.3)

Use isolated profiles, synthetic data and mocked Cloudflare API calls. The automated setup tests check token handling, permission failures, consent, asset integrity, upload batches, retries, allowed origins and local request protections.

1. Open Settings → Connections in the standard desktop build. Cancel once and verify manual transfer is still available.
2. Use the fixture token, check the selected account and verify that publishing requires the Workers Free confirmation. Inspect the installation QR for the public URL only.
3. Run the uploaded modules and static files in a local Workers simulator with SQLite Durable Objects. Install the PWA in an isolated phone profile. Pair with the phone camera only.
4. Close the desktop, add a fictional record on mobile and wait for the cloud copy to finish. Close mobile, restart the same desktop profile and check that the new record arrives without another scan.
5. For a live smoke test, use a separately authorized Workers Free account. Check the template, account discovery, first workers.dev setup, token revocation and Safari Home Screen install on an actual iPhone.

## Remembered device checks (0.7.0-beta.2)

Use an isolated desktop data directory and two fresh persistent browser profiles. Use synthetic data exclusively. For local integration run the worker in a simulator bound to 127.0.0.1 port 49782 with a SQLite-backed PairRoom binding named ROOMS. Set APPLY_TEST_RELAY=1 for the desktop and mobile builds in that test shell only. Serve the static package on a loopback port and keep the desktop server on its own loopback port.

For cloud sync, close one profile before saving in the other. Wait for the encrypted copy indicator, close the writer and reopen the reader. Repeat in reverse including an offline save, a dropped final upload response and a multi-part PDF. Verify byte equality, no plaintext on the wire, conflict handling and online unlink. Check that previous direct pairs require opt-in on both devices and then switch without a QR. Test expiry, quota errors and stale revision rejection.

First disable camera access on the computer. Choose Show QR code, scan once via Scan QR code on the phone, compare codes and confirm. Verify no second QR appears. Sync and remember on both. For direct-only checks use manual pairing as follows. Test cancellation, expired invitations, a second scan after use and a malformed QR.

1. Under Manual pairing, complete both QR scans and check the short codes. Verify the automatic option is unchecked. Select it on only one device. Neither device should retain a link or open a signaling socket.
2. Repeat with both boxes checked and complete the sync. Confirm the sync status in the devices popover and verify matching PDF bytes. Verify the signaling socket carries no archive contents.
3. Close both browsers, reopen one and add a record. Reopen the other using the same profile. Verify the new record arrives without scans or confirmation.
4. Save on the other device while both are open. Check the change propagates and unchanged archives do not generate repeated writes. Introduce inconsistent edits to the same record and check both copies remain untouched.
5. Confirm unlinking on either device and reopen both. Verify later edits stay local and both local archives are intact.
6. Repeat on physical iOS and desktop over Wi-Fi before treating the preview as suitable for personal data. Rebuild without the test flag before any release.

For desktop connections, isolate the OS profile and all client configuration directories in temporary storage. Check Dot and Codex against one shared entry, verify read-only and write policy, then disconnect and restart. Exercise malformed files, unrelated servers and concurrent edits. Never use a personal client profile in automation.
