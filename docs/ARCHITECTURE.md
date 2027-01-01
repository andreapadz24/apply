# Architecture

```
Browser (manual React UI)       Agent + optional authorized Gmail connector
          | HTTP loopback                      | MCP stdio
          v                                    v
   Node HTTP server                     MCP server (read-only by default)
          |                                    |
          +----------- shared local storage ---+
                            |
                     SQLite (WAL) + files
```

The standalone app keeps the career tracker React views and CSS. It replaces managed hosting, cloud auth and cloud storage with a loopback-only Node server, one OS-user data directory, local SQLite and local file storage. No external API or hosting account is needed. There are no embedded private seeds/imports. Both processes run the same schema migrations under a transaction. The UI refreshes lists while open and reads new detail revisions without replacing an open form.

`lib/apply/rules.ts` defines queues, filters and calendar semantics for both the browser and MCP. Storage implements validated manual operations, profile compare-and-swap, exact document linking and master protections. `server/agent-ops.ts` exposes narrow operations with runtime schemas; parameterized SQL, transactions, monotonic application revisions, source deduplication and visible timeline/audit history. Real email data is supplied only by the user's trusted AI host, not fetched by Apply.

The API binds on 127.0.0.1 and does not serve arbitrary files; session cookies, origin, Host and CSP protect against network/browser attacks. This is not a multi-user authentication system. Do not expose it through a public proxy. The MCP server is a local process launched by a compatible MCP host; no remote transport is provided.

## Invariants

- The original document version attached to a submitted application is independent of the current profile master. Agent tools cannot replace it.
- Revisions change with application updates; stale agent/human field patches fail rather than overwrite newer changes.
- A source email can be processed once per workflow purpose. An email cannot assign two conflicting statuses or records. A known thread cannot silently switch records.
- Submitted history is independent of the current stage. Archived opportunities are not rejected applications.
- Draft creation, archive, undo and timeline history are reversible in scope. User-directed manual deletion is separate and confirmed in the UI.
- The software does not claim that a real job application, email or offer was submitted on the user's behalf.
