# Changelog

## 0.9.0 — Connect an assistant

- Choose Dot, Codex, Claude Desktop, Claude Code or Gemini CLI in Apply Desktop and click Connect. The app verifies the local server and saves the client configuration without a terminal.
- Start in read-only mode, change permissions or disconnect in Settings. Dot shares the Codex entry and requires separate computer authorization in ChatGPT.
- Keep manual setup for custom clients and preserve unrelated configuration. No new public endpoint or database migration.

## 0.8.0 — Desktop Edition

- Remember the desktop language across restarts. Switch languages from the header and optionally create a profile at first launch.
- Open Apply in a sandboxed Electron window on Windows, macOS and Linux. Keep the existing local database, file storage and personal cloud configuration.
- Check for updates from the Apply menu. Downloads stay on GitHub.
- Add separate guidance for ChatGPT Desktop, Dot, Claude chat, Grok Bot and Muse. Keep desktop configurations out of cloud-only instructions.
- Show client-specific icons and verification commands. Test the bundled MCP server locally without reading application records.
- Add six opt-in MCP tools for profile edits, verified descriptions, profile photos, company logos, document versions and letters.
- Keep the phone's encrypted sync and manual transfer. A browser pairing belongs to its original profile. Back up both devices and pair once in Electron when switching.

## 0.7.0-beta.4

- Update React and React DOM together to 19.3.1 and check that the client loads before shipping.
- Update Base UI to 1.10.0 and verify that dropdowns keep their accessible label and selected form value.
- Upgrade to TypeScript 7.1.2 and keep the translation checks working with its new compiler API.

## 0.7.0-beta.3

- Set up a personal Cloudflare Worker and phone installation page from Settings → Connections on desktop.
- Verify activation before pairing and resume delayed activation without another upload. Existing manual and preconfigured builds remain available.

## 0.7.0-beta.2

- Direct GitHub downloads for Windows x64, Apple silicon and Debian-based Linux x64.
- Add lists, dates, numbers, links and yes/no fields to any application. Existing sections stay editable.
- Expose the job-search workflow as a read-only MCP resource and separate Claude Code from Claude Desktop setup.

- Preview desktop installers with an included runtime and a guided phone setup.
- Optional personal sync deployed from a GitHub fork. Manual transfers work without Cloudflare.
- Device status panel, animated theme changes and reduced-motion support.

This repository starts with the 0.7 desktop preview. Earlier release history is archived privately.
