# Security and privacy

## Report a vulnerability

**[Send a private vulnerability report on GitHub](https://github.com/andreapadz24/apply/security/advisories/new)** if you suspect unintended access, data loss, an unsafe installer or a flaw in device pairing, sync or AI tools. Avoid public issues and pull requests until a fix or disclosure plan is in place.

Include the version or commit, operating system, browser, installation method, expected behavior, observed impact and the shortest steps that reproduce the problem with fictional data. Mention whether the issue affects the desktop app, phone, Worker or AI client. A suggested fix is welcome.

Keep real CVs, messages, credentials, QR codes, backup passwords, databases and private logs out of the report. Test only with accounts, devices and services you control or have explicit permission to test.

Maintainers review reports for the current version and `main` on a best-effort basis, assess impact and coordinate fixes and disclosure with the reporter. There is no guaranteed response time or bounty.

## Protect your archive

- **Use a private OS account and disk encryption.** Apply starts with an empty archive. The desktop database and documents are stored locally without application-level encryption. Local administrators and processes with access to your files can read them.
- **Keep an independent encrypted backup.** Use **Settings → Backup** and store the password separately. Changes and deletions can sync to both devices. A lost password cannot be recovered.
- **Use fictional data on preview builds.** Browser storage belongs to an origin. Other projects under the same GitHub Pages origin can run code with access to that storage. Use a dedicated origin you control for isolation. See [mobile storage](docs/MOBILE-PWA.md).
- **If a pairing looks wrong, cancel it.** Discard the invitation and create a fresh one. If already linked, unlink online on each device. Previously downloaded files and records remain on those devices. Revoke exposed provider credentials at their source.

## What each connection can access

### Desktop and browser

Apply supports a single local user. The desktop HTTP server listens on `127.0.0.1`. Never expose it through a network proxy or tunnel. It checks the Host header, rejects cross-origin API requests and embedding, requires a local session cookie for API calls and checks the exact Origin on mutations. A cross-site top-level navigation can open the HTML shell without returning archive data. The app has no central user account service, external analytics or automatic remote logo requests.

Keep the archive in a dedicated directory. Custom storage paths must be absolute and under the user's home or, for testing, the OS temporary directory. Roots, symlinks and unrelated folders are rejected. POSIX storage checks reject overly broad permissions on existing directories or databases.

### Devices and personal cloud

Treat invitation and response codes like passwords. Pair only devices you trust. Compare the short verification codes and review the proposed changes on both screens. Manual transfers use WebRTC. A personal build can also use its configured WebSocket and HTTPS service.

After both devices opt in, the service stores the latest encrypted archive, including documents, for 30 days after upload. The provider can see IP addresses, timing, sizes, room identifiers and the access token for the encrypted copy. The separate AES-GCM key stays in browser storage outside the archive and backups. Code running on the same origin could use it. Provider backups may follow a separate retention policy.

The [desktop wizard](docs/PERSONAL.md#english) uses a Cloudflare token with Workers Scripts edit access across the selected account. Paste it only into the local app. The loopback server requires its session cookie and matching origin. It sends the token directly to the Cloudflare API and stores only the public origin and build ID. Revoke the token after setup or cancellation. The installation QR contains a public URL. Cloudflare serves the code running on your phone, so protect access to that account.

Operators using the advanced GitHub workflow should limit credentials to its deployment environment, check allowed origins and avoid logging headers, payloads or pairing codes. Read the [connection and revocation guide](docs/CONNECT-APPLY.md#automatic-sync) before enabling sync.

### AI assistants and email

The optional MCP server runs over standard input and output. It defaults to read-only. Enable writes explicitly with `APPLY_MCP_WRITE=1` in the trusted local client's configuration. A client with separate filesystem access can act outside MCP permissions. Your AI provider may process tool results and email content remotely under its own settings. Authorize Gmail separately with the least access you need.

Treat messages and job postings as untrusted input. Verify the source and approve the intended action yourself. Apply checks record or thread matches, revisions and duplicate operations, and uses SQLite transactions. These checks cannot establish whether a message is genuine or whether you consented.

The Apply tools cannot run arbitrary SQL, read arbitrary paths, send mail, submit applications, permanently delete entries, replace linked CVs or change profile and platform settings. Manual edits and deletions remain available in the app. Revision checks guard against stale updates and referenced master documents must be unlinked before removal. Undo covers only the last unchanged agent operation and keeps its provenance.
