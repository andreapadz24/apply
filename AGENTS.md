# Apply repository instructions

This project has two distinct uses: managing a person's job-search records and developing Apply itself.

For career-tracking requests, use the bundled `skills/apply-workflow/SKILL.md` and the Apply MCP commands. Do not modify code, app configuration, SQLite tables/files, document storage, other apps or accounts to manage a record. If the tools are unavailable, explain what is missing; do not work around the capability boundary.

If the user explicitly asks for software development, follow the development request, use isolated synthetic fixtures, do not access a personal data directory, and run `npm run check`. Never bundle user records, credentials, personal PDFs, original private Git history, or brand assets with unverified distribution terms. Preserve manual workflows, responsive layout and database migrations. Do not publish a release or expand access without the user's explicit direction.
