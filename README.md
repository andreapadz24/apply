<p align="center">
  <img src="public/apply-brand-v17.svg" width="72" alt="Apply">
</p>
<h1 align="center">Apply.</h1>
<p align="center"><strong>Finding a job shouldn't be a full-time job.</strong></p>
<p align="center">
  An open-source job tracker for the whole search, from the first saved role to the final offer.<br>
  Find the CV you sent, the answer you gave and the next step you promised. All in one place.
</p>

<p align="center">
  <a href="#get-started"><strong>Get started</strong></a> ·
  <a href="#why-i-built-apply">Why Apply</a> ·
  <a href="#inside-apply">Screenshots</a> ·
  <a href="#connect-your-phone">Phone setup</a> ·
  <a href="#ai-and-gmail">AI and Gmail</a> ·
  <a href="README.it.md">Italiano</a>
</p>

![Six job applications with their current stage, salary range, location and date](docs/screenshots/applications.png)

<sub>Real screens, fictional applications. All roles, salaries and interviews are examples. Company names and logos imply no affiliation. [Image credits](THIRD_PARTY.md#demo-screenshots)</sub>

## Why I built Apply

I started building Apply while I was looking for a job.

A company would get back to me about an interview. I'd read the email, recognize the name and draw a blank.

*Which role was this? Was it the one with the hybrid schedule? Which CV did I send them?*

I'd go back through my sent mail, open a few tabs and try to find the original posting. Sometimes the listing was already gone. By the time I had the details in front of me, I hadn't spent a minute preparing for the interview.

A few minutes per application. Dozens of applications. Week after week.

**That's the time I want to give back to people looking for work.**

So I built Apply around a simple habit. When I apply, I keep a copy of the role, the documents I sent and what I wrote. When someone gets back to me, I open that application and pick up where I left off.

I also use AI to help with my search. With a compatible assistant and access to Gmail, I can ask it to find interview invitations and match them to the right applications. I decide which changes to accept and where to apply next.

I made Apply open source because you should be able to keep your job history on your own computer, take it with you and use it without paying for another subscription.

## Get started

> **Preview · Use fictional data only.** The desktop installer is an unsigned test build. The public phone preview runs beta.10.

### Download the desktop app

1. Sign in to GitHub and open [Apply personal builds](https://github.com/andreapadz24/apply/actions/workflows/personal.yml). Choose a successful run on `main`.
2. Scroll to **Artifacts** and download the ZIP for your computer. Extract it first. The installer includes Node.js. The `.sha256` file is a checksum.
3. Install the package listed below and open Apply from your applications menu. The local program opens in your browser. Choose your language and select **New application**.

| Computer | GitHub artifact | What to open |
| --- | --- | --- |
| Windows x64 | `Apply-windows-latest` | Run the file ending in `Setup.exe`. |
| Mac with Apple silicon | `Apply-macos-latest` | Open the `.dmg` and drag Apply into Applications. |
| Ubuntu or Debian x64 | `Apply-ubuntu-latest` | Install the `.deb` with your package manager. |

<table>
  <tr>
    <td width="50%" valign="top"><strong>Choose a language</strong><br><br><a href="docs/screenshots/welcome.png"><img src="docs/screenshots/welcome.png" width="100%" alt="First launch with five language options"></a></td>
    <td width="50%" valign="top"><strong>Make Apply yours</strong><br><br><a href="docs/screenshots/settings.png"><img src="docs/screenshots/settings.png" width="100%" alt="Settings for theme and language"></a></td>
  </tr>
</table>

Respect any operating system security warnings. GitHub keeps these downloads for a limited time. If a download has expired, [build a fresh copy from your fork](docs/PERSONAL.md#english).

<details>
<summary><strong>Run from source instead</strong></summary>

Install Git and Node.js 24 LTS. In a terminal, run the following commands.

```sh
git clone https://github.com/andreapadz24/apply.git
cd apply
npm ci
npm run build
npm start
```

Open the loopback address printed in the terminal. Leave the terminal open while using Apply. Press **Ctrl+C** to stop the server. Your records stay in your local archive.

</details>

## Inside Apply

### Save the job before the listing disappears

Keep a role in **To apply** while you decide. Save the description, salary range, location and work arrangement. Once you apply, record the date, attach the exact CV and cover letter you sent, and keep a copy of your answers.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Jobs worth a second look</strong><br><br><a href="docs/screenshots/shortlist.png"><img src="docs/screenshots/shortlist.png" width="100%" alt="Saved opportunities at Spotify and Netflix"></a></td>
    <td width="50%" valign="top"><strong>Find a city offline</strong><br><br><a href="docs/screenshots/locations.png"><img src="docs/screenshots/locations.png" width="100%" alt="City suggestions while editing a role"></a></td>
  </tr>
</table>

Location suggestions work offline using [GeoNames data](geo/README.md).

### Get ready for the interview

The recruiter wants to talk about a project you mentioned. Open the application, read your original answer and check the **Timeline** for the notes you took on your last call.

<table>
  <tr>
    <td width="50%" valign="top"><strong>What did I tell them?</strong><br><br><a href="docs/screenshots/role.png"><img src="docs/screenshots/role.png" width="100%" alt="Saved posting and submitted answers for a San Francisco role"></a></td>
    <td width="50%" valign="top"><strong>Where did we leave off?</strong><br><br><a href="docs/screenshots/timeline.png"><img src="docs/screenshots/timeline.png" width="100%" alt="Interview details and earlier updates on the timeline"></a></td>
  </tr>
</table>

### Plan your next follow-up

Open **Overview** before you check your inbox. See the interviews ahead, the follow-ups due and the applications still in progress. Pick a card to get back to the full conversation history you've recorded.

![Overview with upcoming interviews, follow-ups and applications in progress](docs/screenshots/overview.png)

### See where each application stands

Choose cards for details, a list for comparison or **Kanban** to move an application from one stage to the next. Keep closed applications in your history so you can find them again.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Move a card as things change</strong><br><br><a href="docs/screenshots/board.png"><img src="docs/screenshots/board.png" width="100%" alt="Kanban board grouped by application stage"></a></td>
    <td width="50%" valign="top"><strong>Compare roles at a glance</strong><br><br><a href="docs/screenshots/list.png"><img src="docs/screenshots/list.png" width="100%" alt="Compact list of applications and statuses"></a></td>
  </tr>
</table>

### Which CV did I send?

Keep different versions in **Documents**. Open the **Documents** tab on a specific application to see exactly which files you linked to it.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Your document library</strong><br><br><a href="docs/screenshots/documents.png"><img src="docs/screenshots/documents.png" width="100%" alt="CVs, cover letters and portfolio files"></a></td>
    <td width="50%" valign="top"><strong>The files you sent to one company</strong><br><br><a href="docs/screenshots/linked.png"><img src="docs/screenshots/linked.png" width="100%" alt="CV, cover letter and portfolio attached to one application"></a></td>
  </tr>
</table>

### Start the next application with a draft

Keep a few good answers in **Profile**. The next time a form asks about your work, copy one, tailor it to the role and save the final text with that application. Prefer a darker screen? Choose **Dark** in **Settings** or follow your system theme.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Answers you can reuse</strong><br><br><a href="docs/screenshots/profile.png"><img src="docs/screenshots/profile.png" width="100%" alt="Fictional profile and application answers"></a></td>
    <td width="50%" valign="top"><strong>Apply in dark mode</strong><br><br><a href="docs/screenshots/dark.png"><img src="docs/screenshots/dark.png" width="100%" alt="Application cards with the dark theme"></a></td>
  </tr>
</table>

## Connect your phone

<p align="center">
  <a href="docs/screenshots/phone-home.png"><img src="docs/screenshots/phone-home.png" width="23%" alt="Overview on mobile"></a>
  <a href="docs/screenshots/phone-jobs.png"><img src="docs/screenshots/phone-jobs.png" width="23%" alt="Applications in dark mode"></a>
  <a href="docs/screenshots/phone-timeline.png"><img src="docs/screenshots/phone-timeline.png" width="23%" alt="Interview timeline on mobile"></a>
  <a href="docs/screenshots/phone-backup.png"><img src="docs/screenshots/phone-backup.png" width="23%" alt="Encrypted mobile backup"></a>
</p>

On your computer, open **Settings → Connections → Install Apply on your phone**. Scan the installation QR with your phone camera.

- **iPhone** · Open in Safari, tap **Share → Add to Home Screen** and enable **Open as Web App**.
- **Android** · Open the Chrome menu and choose **Install app**.

Open Apply from the new icon before adding records. On iPhone, Safari and the installed app can have separate archives. **The installation QR opens the app. Pairing is a separate step.**

### Transfer once with the standard download

1. Connect both devices to the same Wi-Fi. On the computer, choose **Show QR**.
2. On the phone, open **Other → Connections**. Expand **Manual pairing with two QR codes** if shown. Tap **Scan QR** and point the camera at the computer.
3. On the computer, select **Scan response** and scan the phone’s QR within three minutes.

**The two QR codes are different.** Compare the short verification codes. If they match, confirm the connection, review the changes and approve them on both devices. Repeat for each transfer.

### Sync automatically with your personal cloud

Want to edit a record on the train and find it on your computer when you get home?

1. [Set up a personal build](docs/PERSONAL.md#english) with your own Cloudflare Worker. Use your fork’s version of Apply on both devices.
2. For the first connection, use the same Wi-Fi network with internet access. Choose **Show QR code** on the computer and **Scan QR code** on the phone. Only the phone needs a camera.
3. Check that the short codes match. Confirm the connection, review the changes and choose **Sync and remember** on both devices.

Wait for **Cloud copy up to date** before closing Apply. The other device can be off. It picks up changes, including documents and deletions, when you next open Apply online.

[Camera alternatives, conflicts and sync limits](docs/CONNECT-APPLY.md)

## AI and Gmail

Apply works on its own. If you already use an assistant, the desktop app can share selected tools through the Model Context Protocol (MCP).

1. Open **Settings → Connections → AI assistant**. Choose Codex, Claude Desktop, Claude Code, Gemini CLI or another client with local MCP support.
2. Start with **Read only**. Copy the configuration into your assistant, restart it and try the verification prompt in Apply.
3. If you want help with email, authorize Gmail separately in your assistant. Enable **Manage applications** only when you want it to record changes.

**Three things to try**

> Which applications need a follow-up this week? Show me the last update for each.

> Compare this job posting with my shortlist. Flag missing salary or location details and ask before saving it.

> Look for interview invitations in Gmail from the past week. Match each one to an application and show me the evidence before updating anything.

The Apply tools cannot send emails or submit applications. Your AI provider may process the information you choose to share. [Connection guide and permissions](docs/CONNECT-APPLY.md#connect-an-ai-assistant)

## Your data

The desktop archive lives on your computer. The phone keeps its own copy. **Local files are unencrypted.** Protect your device and make an encrypted `.apply` backup in **Settings → Backup**. Store the password separately. Apply cannot recover it.

Personal sync stores an encrypted copy for 30 days after the last upload. Keep an independent backup. GitHub Pages projects owned by the same account can share a browser origin. See [mobile storage](docs/MOBILE-PWA.md) and [security](SECURITY.md).

<table>
  <tr>
    <td width="50%" valign="top"><strong>Manage connections</strong><br><br><a href="docs/screenshots/connections.png"><img src="docs/screenshots/connections.png" width="100%" alt="Device transfer and AI permissions"></a></td>
    <td width="50%" valign="top"><strong>Keep a separate backup</strong><br><br><a href="docs/screenshots/backup.png"><img src="docs/screenshots/backup.png" width="100%" alt="Export and import an encrypted archive"></a></td>
  </tr>
</table>

## Help improve Apply

A clear bug report, a better translation or a small fix can save someone time on their next application. Start with [Contributing](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md). Report security issues [privately](SECURITY.md#report-a-vulnerability).

[Testing](docs/TESTING.md) · [Architecture](docs/ARCHITECTURE.md) · [Authors](AUTHORS.md) · [Third-party notices](THIRD_PARTY.md)

© 2026 Andrea Padolecchia and Apply contributors. Original code is available under the [MIT License](LICENSE).
