# Connect your devices and AI assistant

Apply works manually with no account, central database or AI subscription. All records and documents belong to your local archive. Connections are two independent optional features in **Settings → Connections**.

## Connect a phone and computer

Open **Settings → Connections**. Starting with 0.7.0-beta.3, the standard desktop app can [set up automatic sync on your own Cloudflare account](PERSONAL.md#english). To stay offline, choose [manual pairing with two QR codes](#manual-pairing-with-two-qr-codes) for each transfer.

### Pair with your personal cloud

Use the same Wi-Fi with Internet access and open Apply in the browser or installation you plan to use every day.

1. Choose **Show QR code** on the computer. Choose **Scan QR code** on the phone. Only the phone needs camera access.
2. Scan the computer screen within three minutes. Keep the QR private. It contains a single-use room and key. The phone replies automatically. Create a fresh invitation if interrupted.
3. Compare the short codes. If they match, choose **Confirm connection** on each device. Review both previews and choose **Sync and remember** on both to allow future automatic changes and deletions, including documents.

### Manual pairing with two QR codes

Expand **Manual pairing with two QR codes** for an offline exchange or to sync once.

1. Open Apply on each device. On either device, choose **Show QR**.
2. On the other device choose **Scan QR**. The app reads the first QR and generates the response without asking you to type or copy anything.
3. On the first device choose **Scan response** and scan the second QR within three minutes of creating the invitation. Keep the whole square in view. The two long text codes are different by design.
4. Compare the short verification code on both screens. Only confirm if it matches. Review the preview and confirm on both devices to apply the merged archive.

If the camera reads the wrong QR, point it at the correct one without leaving the scanner. If the invitation expires, start again with a fresh invitation and response. If the first device has no camera, use **Open QR image** or paste the entire response into the manual code field. Treat both codes as private.

The two QR scans exchange WebRTC's offer and answer directly instead of using a central signaling provider; see the [WebRTC connectivity explanation](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Connectivity). No Apply account or cloud signaling server is needed. The text codes are tucked under optional manual settings for devices without a camera. With manual sync, repeat the scans for each new connection.

Start on the same Wi-Fi. On different networks the optional STUN setting can attempt a direct path; some mobile networks need a user-operated TURN relay for connectivity. Apply does not include or purchase a relay. Both devices must be open and reachable to sync. If the route is unavailable, export and import the encrypted backup from **Settings → Backup**, including documents. Conflicting edits stop rather than overwrite either copy.

## Automatic sync

**New pair** — choose **Sync and remember** in the single-scan flow on both devices to enable encrypted cloud sync. Use the same Wi-Fi with Internet access for the initial direct exchange. With a previous version on either device, the pair stays in direct mode.

**Already paired** — update both browsers, open Connections on both while on the same Wi-Fi and choose **Enable cloud sync** on each. Keep both open until the encrypted copy is up to date. No additional QR is required. The direct reconnection checkbox is available only when both builds have a pairing service configured. Standard desktop downloads have no pairing service. Direct mode still needs both apps open together.

- Select the devices button next to the theme switch and wait for **Cloud copy up to date** before closing. Choose **Manage devices** to open Connections. This confirms the server copy. The other device can be powered off and will fetch the changes when Apply next opens online. Keep using the same profile or Home Screen installation. A suspended iOS app cannot guarantee an unfinished upload. After an offline edit, reopen online and wait for green.
- While open, Apply checks for local edits every 2.5 seconds and for remote changes about every 12 seconds. In-app saves trigger a check immediately. Each change can transfer the full archive, including documents and deletions, over mobile data. An encrypted copy is limited to 72 MiB. Keep an independent backup.
- Incompatible edits stop the merge on the receiving device. Back up both local archives before reconciling changes. No device applies a conflicting merge. Unlink online to delete the active cloud copy and local key. Unlink on the other device too. Previously received local records remain.
- The latest encrypted copy expires 30 days after upload. After expiry unlink and pair again. Abandoned uploads expire after one day. Daily cleanup reclaims expired rows. Revocation markers are kept for 30 days. The provider may retain backups under its own recovery policy.
- Cloudflare sees IP addresses, timing, message sizes and a bearer capability for encrypted storage. The separate non-exportable encryption key lives in IndexedDB outside backups. Other code on the same origin could use it. Use fictional data on the shared preview origin. A reset, new browser profile or separate iOS installation requires a new pairing.

### Operator notes

Deploy both modules in `server/pair-service.mjs` and `server/cloud-store.mjs` with a SQLite-backed PairRoom binding named ROOMS. [Personal builds](PERSONAL.md#english) bind both clients to the fork and its own Worker at build time. Plain builds default to manual transfer. The Worker accepts WSS /v1 for direct signaling and HTTPS /v2 for encrypted storage. Four bounded shards share the Workers Free quotas. Quota exhaustion can interrupt delivery. Do not log request headers, payloads or QR codes. Review allowed origins before deploying. A desktop build without a preset endpoint starts in manual mode and offers guided setup. The wizard deploys the phone app as Worker assets and sets the exact allowed origin to that Worker. For isolated tests set `APPLY_TEST_RELAY=1` for both builds with the Worker simulator on loopback port 49782. Never publish test builds.

## Connect an AI assistant

Use the local desktop package for MCP. The web edition in a desktop browser has its own archive. On the computer, open **Settings → Connections → AI assistant**. Choose a compatible client. Install your client first and close it while saving its settings.

1. Choose **Dot**, **Codex**, **Claude Desktop**, **Claude Code** or **Gemini CLI**. Keep **Read only** for a first test. Click **Connect**. Apply checks its server, tools and permission policy, then saves the entry for your current OS user. This check cannot confirm your account, installed client or workspace permissions.
2. Restart your client and ask it to call apply_policy and apply_dashboard. Check the version and permission level. Gemini CLI requires a trusted project.
3. For Dot, choose **Dot** in Apply and restart Codex. In ChatGPT Desktop open the dot’s profile, then **Computers → Your computer → Allow access**. Review the scope before confirming. This grants access to the computer beyond Apply. Keep ChatGPT open and online. Ask Dot to run the check in a local Codex task.
4. Choose **Update permissions** to change access. **Disconnect** removes the matching Apply entry. Restart the assistant to end existing sessions. Dot and Codex share that entry. To revoke access to the computer itself, choose **Revoke access** in ChatGPT.

Apply checks the standard user configuration. It stops on conflicting entries, unsupported formats such as JSON with comments, or linked files. If you have custom settings or use another profile, use **Manual setup**. Keep your configuration private and preserve existing entries. Desktop browsers and portable builds use the manual instructions below.

### Manual configuration

- **Codex CLI / IDE** with local stdio support. Copy the generated command, run it in a terminal on that computer, and refresh the MCP server list. See the [official configuration documentation](https://developers.openai.com/codex/mcp/).
- **Claude Desktop / Claude Code**: add the generated MCP JSON in Desktop's developer settings, or copy the generated Claude Code command. Merge the entry into existing configuration, do not overwrite other servers. See [local MCP connections](https://modelcontextprotocol.io/docs/2026-07-28/develop/connect-local-servers) and [Claude Code MCP setup](https://code.claude.com/docs/en/mcp-quickstart).
- **Gemini CLI**: copy the generated command to add a user-scoped local STDIO server. See [Gemini CLI MCP servers](https://geminicli.com/docs/tools/mcp-server/).
- **Other clients**. use the generic MCP JSON if that specific client supports local STDIO. A cloud-only client cannot directly access your computer or phone's local archive; support depends on the client and any authorized bridge it provides. Apply does not expose a public MCP endpoint.
- **OpenAI desktop plugin**: the official GitHub release includes a separate desktop-only agent plugin for compatible hosts. The exact local configuration in the app is preferred if you use a custom data directory. Do not mix different archive/schema versions between desktop and mobile.

The UI defaults to **Read only**. Selecting **Manage applications** enables only the scoped write commands in the generated configuration, not general filesystem access. Verify the setup by asking the agent to execute the read-only policy and dashboard commands. Authorize Gmail separately in your own AI client; Apply receives only evidence the agent supplies through its scoped commands. It never grants Gmail access, sends emails, or submits applications itself. Do not paste credentials or API keys into the configuration.

Keep your archive on the computer and sync the phone only when you choose. Do not expose the desktop server to the Internet. Open-source users can build and host the PWA on their own dedicated HTTPS static origin; no particular provider or account is required.

### If the camera is unavailable
The same direct connection can be completed using an image of the other device's QR. In the scan step choose **Open QR image** and select that QR photo or screenshot; decoding takes place locally on your device. If neither camera nor an image is available, use **Copy code** and **Use a code manually**. No central signalling service is introduced. Invalid images/codes are rejected without changing your archive. During final confirmation keep Apply open on both devices; if the other device does not confirm, Apply stops waiting instead of applying changes indefinitely. The encrypted backup remains available under Settings → Backup.

### Agent permissions
New connections start in read-only mode. Existing connections show the saved permission. Choose write access explicitly if you want to let that local client manage your applications. If automatic clipboard access is unavailable, the exact requested command, configuration, or verification message is shown so you can select and copy it manually. Copying a command is not proof of connection: verify it in your client.

**Italiano — senza fotocamera e con connessioni lente:** apri un’immagine del QR o il codice testuale. Il riconoscimento del QR avviene sul tuo dispositivo; non carica immagini online. Entrambi i dispositivi devono restare aperti. Se manca la seconda conferma finale, la sincronizzazione si interrompe senza iniziare l’applicazione delle modifiche; se la rete cade dopo la conferma di entrambi, controlla il risultato su entrambi i dispositivi prima di riprovare. Ogni nuovo collegamento parte in sola lettura. Le connessioni esistenti mostrano i permessi salvati. In caso di copia automatica non disponibile mostriamo il testo esatto da copiare. I client disponibili solo nel cloud non sono collegati direttamente al server MCP locale.

### Desktop Edition

The Electron window runs the same local archive service on loopback. Close older launchers before opening it. The optional **Apply → Open in browser** command opens this service in the default browser. Do not edit in both windows at once. The browser and Electron keep separate language, theme and pairing settings. The private pairing key cannot be exported. Finish syncing, verify both copies and back up each device before disconnecting a previous pair. Pair once from the Electron window. Keep using the same installed phone app.

Use **Settings → Connections → AI assistant** again after moving the installation. Keep read-only access unless edits are needed. Confirm the preview before each write. New tools use the same local storage rules as the UI. Profile and media changes have no agent Undo. Clients may limit payload size below the application limits.

| Tool | Input |
| --- | --- |
| apply_update_profile | Current revision and a patch. Include entire lists when changing them. |
| apply_set_job_description | Verified text, source, application ID and current revision. |
| apply_set_profile_photo | Current profile revision and photoUpdatedAt, PNG/JPEG/WebP up to 512 KiB. |
| apply_set_company_logo | Application ID, current revision and raster image up to 2 MiB. |
| apply_upload_document | Fresh UUID, kind, name and approved file up to 15 MiB. Optional baseId creates a version. |
| apply_write_letter | Fresh UUID, name, text and optional baseId. Link the saved version separately. |

Files require a plain filename and canonical base64 content, never a path. Apply cannot fetch attachments from a mailbox. A compatible agent must obtain the specific approved file. Consider your agent provider's handling of personal data first.

### Test a desktop assistant

Choose **Check configuration** after setup or **Test Apply’s MCP server** in manual mode. Apply launches its bundled stdio server with the selected permissions (read only for manual checks), checks the tool list and reads the policy. This verifies the local installation only. Paste the verification message in the chosen client to check that it can reach the same server.

- [Codex](https://developers.openai.com/codex/mcp/) supports the generated CLI command or TOML in config.toml. Check the entry with `codex mcp get apply`.
- [Claude Desktop](https://modelcontextprotocol.io/docs/develop/connect-local-servers) uses JSON. Merge the apply entry under mcpServers in claude_desktop_config.json and restart the app.
- [Claude Code](https://code.claude.com/docs/en/mcp) uses the generated CLI command. Check the connection with `claude mcp get apply`.
- [Gemini CLI](https://geminicli.com/docs/tools/mcp-server/) lists the connection with `gemini mcp list`. Run it in a project you trust. Untrusted folders may disable MCP.
- For other local stdio clients, use the displayed command, arguments and environment in the format expected by that client.

On Windows the generated commands use PowerShell quoting. If an Apply entry already exists, update its paths in the client before reconnecting. Preserve unrelated entries. The permission shown by apply_policy should match your selection.

### Choosing a chat assistant

- [ChatGPT Desktop](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt) can use local MCP plugins where supported. The optional Apply plugin ZIP requires a compatible plugin host and Node.js 24. Installation availability varies. Check the policy and dashboard before using it. Local tools do not follow your account into web chat.
- [OpenAI Dot](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot) can delegate to a local Codex task if you enable computer access. This is a separate, broad permission. Select Dot in Apply to configure Codex and verify the actual tools in that task.
- [Claude web and mobile](https://support.claude.com/en/articles/11725091-when-to-use-desktop-and-web-connectors) require remote connectors. Choose Claude Desktop for local configuration.
- [Grok Bot](https://docs.grok.com/grok-bot/mcp) runs stdio on its own cloud computer. Local access from [Meta Muse](https://ai.meta.com/muse) is unverified. For either, ask for a draft based on a public posting and copy only reviewed details into Apply.

Never publish your archive, paste configuration paths into a cloud chat or expose the local port. Phone sync does not grant cloud assistants access to Apply.
