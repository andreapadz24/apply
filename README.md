<p align="center">
  <img src="public/apply-brand-v17.svg" width="72" alt="Apply">
</p>
<h1 align="center">Apply.</h1>
<p align="center"><strong>Finding a job shouldn’t be a job in itself.</strong></p>
<p align="center">Track applications, interviews and the CV you sent for each role.<br>Your archive lives on your device. Sync and AI are optional.</p>
<p align="center">
  <a href="docs/PERSONAL.md#english"><strong>Install from GitHub</strong></a> ·
  <a href="docs/Devices and AI-APPLY.md">CONNECT</a> ·
  <a href="LICENSE">MIT</a> ·
  <a href="README.it.md">Italiano</a>
</p>

![Apply on desktop](docs/screenshots/applications.png)

*Demo only. Jobs, salaries and interviews are fictional. Company names and marks identify examples. [Image credits](THIRD_PARTY.md#demo-screenshots).*

## Get started

**Preview · Use fictional data only.** The current source is under test. The phone preview from the previous beta is a separate build.

1. **On your computer**, create a fork named `apply`. Follow the [GitHub setup guide](docs/PERSONAL.md#english) to build your installer in **Actions → Apply personal**. The Windows setup program, macOS disk image and Linux Debian package include Node.js.
2. **On your phone**, open **Settings → Connections → Install Apply on your phone** on the computer. Scan the installation QR and add Apply to your Home Screen. Open the new icon before entering data.
3. **Choose how to sync.** Exchange codes for a manual transfer, or set up your own Cloudflare Worker in your fork for automatic encrypted sync. Check the cloud copy is up to date before closing the first device.

Prefer a single computer? With Node.js 24 LTS and Git installed, run the following commands.

```sh
git clone https://github.com/andreapadz24/apply.git
cd apply
npm ci
npm run build
npm start
```

Open the local address printed in the terminal. The default build works offline after setup. It requires no Apply account.

## A closer look

Switch between cards, a list and a Kanban board. Keep interview dates, follow-ups, notes and the documents you submitted with each application. The screenshots use fictional records in desktop and mobile layouts.

<p align="center">
  <img src="docs/screenshots/overview.png" width="49%" alt="Apply on desktop, light theme">
  <img src="docs/screenshots/dark.png" width="49%" alt="Apply on desktop, dark theme">
</p>
<p align="center">
  <img src="docs/screenshots/phone-home.png" width="29%" alt="Apply on mobile, overview">
  &nbsp;&nbsp;
  <img src="docs/screenshots/phone-jobs.png" width="29%" alt="Apply on mobile, applications">
</p>

## Your data

- Create an encrypted backup in **Settings → Backup**. Keep the password somewhere safe. The local database itself is unencrypted.
- The [phone app](docs/MOBILE-PWA.md) stores data in that installation. GitHub Pages projects under the same owner can share the browser origin.
- [Connect a compatible AI assistant](docs/CONNECT-APPLY.md) with local MCP. Start in read-only mode. Gmail access is a separate choice. Apply never sends an email or submits a job application for you.

## Project

[Contribute](CONTRIBUTING.md) · [Testing](docs/TESTING.md) · [Security](SECURITY.md) · [Architecture](docs/ARCHITECTURE.md) · [Credits](AUTHORS.md) · [Third-party notices](THIRD_PARTY.md)

Original Apply code © 2026 Andrea Padolecchia and Apply contributors. [MIT license](LICENSE).
