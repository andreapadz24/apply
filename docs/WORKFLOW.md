# Manual rules and MCP contract

| Section | Rule |
|---|---|
| Da candidare | Not ever submitted and no submission date; archived prospects (withdrawn) are filtered separately |
| Candidature | A confirmed submission or submission date, regardless of current selection state |
| Candidature da seguire | Submitted, excluding rejected and withdrawn; most recent submission first |
| Rifiutate | Submitted with explicit status rejected |
| In agenda | Future interview records and explicit/suggested follow-ups |
| Suggested follow-up | Active submission, no future interview, ≥7 calendar days since last recorded update |

The source of truth is `lib/apply/rules.ts`. Manual controls and the MCP dashboard use it. Data not verified stays missing. A suggested follow-up is not an email sent.

## Tool groups

- Read: apply_policy, apply_dashboard, apply_list_applications, apply_find_application, apply_get_application, apply_list_documents, apply_get_profile, apply_history, apply_preview_email_event, apply_list_application_answers.
- Write (explicit local enablement): apply_create_opportunity, apply_record_email_event, apply_fill_missing_fields, apply_schedule_follow_up, apply_archive_opportunity, apply_add_note, apply_link_document, apply_undo_change, apply_append_application_answers.

MCP calls take typed arguments listed by the protocol. Writes take an exact application ID/revision when applicable, plus source provider, original source ID, opaque account identity if applicable, timestamp with timezone, and optional short evidence. Keep the same original message ID for retry. Source identity is namespaced by purpose; all classifications of one email share the email-event identity. A receipt can create a previously absent draft, then record the submission, with the same original source. Thread associations are private and reused only if match is not contradictory. Multiple same-company/role records require a verified URL/thread or explicit manual selection.

## Job facts: accuracy before completeness

Use the authorized original employer posting or ATS for the job facts, the verified employer/ATS receipt or the user's explicit confirmation for submission, and subsequent correspondence for selection stages. A job-board aggregator, stale listing, search snippet, or company website is not proof of a job fact. If sources conflict or do not establish the fact, pause, show the user the discrepancy and leave the field null. Never fabricate evidence, source IDs, employer names, job titles, salary, eligibility, dates or document versions.

- **Company/title:** copy the actual employer name and published title, preserving seniority, specialization and advertised spelling. Clean surrounding whitespace, not meaning. Do not treat the job board, staffing intermediary or company parent as the employer unless the source identifies it. Do not infer a title from a description.
- **Location/work mode:** record the explicitly advertised city and country for this role, not the applicant's home, headquarters, an office shown on a company website or an inferred hiring region. Use the actual work mode only when stated. For a regional or worldwide remote job, leave city/country null when unspecified and put the exact eligibility region, restricted countries, required office cadence, travel and visa/hiring constraints in `workDetails`. Remote does not imply work from any country. If multiple possible locations are listed, preserve the options in workDetails rather than selecting one.
- **Compensation:** numeric salary fields are for **gross annual base pay only**. Whenever supplying a numeric amount, explicitly set the top-level `salaryBasis: "annual_gross_base"` on create/fill. Use the original published currency (three-letter ISO code), never FX conversion or an inferred currency from location or ambiguous symbol. Set `salaryKind: "single"` and `salaryMin` for exactly one amount; set `salaryKind: "range"` with `salaryMin` and/or `salaryMax` for a stated range or open-ended lower/upper bound. Do not round numbers, mix currencies, invent a missing bound, or use minimum/maximum as OTE. Record verified bonuses/commissions and equity separately. Preserve the exact published wording, period, net/gross, geography and OTE/total package in compensationNotes. Monthly/hourly pay, net pay, ambiguous basis/currency, salary expectation and estimated ranges are not annual gross base: leave numeric fields null. Do not annualize unless the original source itself confirms the annual base amount. If an offer or counteroffer differs from the advertised salary, use factual notes for the new offer; don't overwrite the original band.
- **Dates and status:** saving an opportunity (even a full posting) never means submission. Use a receipt event only when evidence confirms the user actually applied. The optional submittedDate is the actual submission calendar date as explicitly confirmed, in YYYY-MM-DD. A delayed acknowledgement, posting date, deadline, extraction time or today's date is not a submission date. If only submission itself is known, the app records sent/everSent with date null and logs the original receipt timestamp. A later receipt/manual confirmation may fill the exact previously missing date, without downgrading the stage or replacing a different recorded date. Rejection, interview, assessment and offer require explicit matching evidence.
- **Evidence and revisions:** search first by URL and exact company/title and verify the actual posting identifier; the same source ID is reused on retry. For a web source, use the stable posting ID or direct canonical URL and an ISO retrieval/publication timestamp whose meaning is clear in the brief excerpt. For a receipt or recruiter email, use its original message ID, account/thread identity and message timestamp. For manual confirmation, record an actual user instruction/event reference and timestamp. Store minimal excerpts; no full private emails. Read the current revision, fill missing data only, surface conflicts, and verify persisted results. Never make up a source or change user edits to force a successful tool call.

The server checks structural contradictions, revisions, known duplicates and status transitions; it cannot authenticate the external source or decide whether the AI's extraction is factually correct. The agent must verify the source itself, report uncertainty, and never submit applications, send emails, contact recruiters or change settings through Apply.

### Structured examples (fictional)

- Published gross annual base: "GBP 42,000–55,000 plus commission." Use `salaryKind: "range", salaryMin: 42000, salaryMax: 55000, currency: "GBP", salaryBasis: "annual_gross_base"` (salaryBasis is top-level; the other fields belong to application/fields). Put the actual commission wording in bonus.
- "Up to EUR 60,000 annual gross base": range, salaryMax 60000, leave salaryMin null, currency EUR, same salaryBasis attestation. Do not enter 0 as a fake bound.
- "EUR 3,500 per month, package varies by location" or "USD 90–110k OTE": leave numeric salary fields null; preserve exact wording in compensationNotes, separately recording verified base only if given.
- "Remote across Europe, no specific office": workMode remote; city and country null, workDetails "Remote across Europe; hiring eligibility by country not stated." Do not enter London just because HQ is there.
- A receipt delivered 4 May confirms a submission made 2 May: submittedDate is 2 May, source timestamp is 4 May. If the receipt gives no actual application date and the user cannot confirm it, omit submittedDate.

## Example user-driven workflow

1. Ask the agent to inspect the local dashboard and Gmail for narrowly relevant application correspondence.
2. Agent searches Apply for the identified company, role or known posting/thread.
3. Agent previews verified receipt/rejection/interview event; if ambiguous, asks rather than guessing.
4. Agent records only authorized changes with current revision and evidence.
5. Apply recalculates queue and timeline, keeping attached original CV and all unrelated records intact.

No autonomous email sending, job submission, credential requests, browsing inside unrelated private services, automatic document substitutions or direct repository/database edits. If clients support a scheduled check, it can run locally under the user's permissions; this app does not set up a Gmail webhook or polling service.

## Application answers

Each application has its own questions and answers in its Overview. Manual entry, editing, copy, reorder and deletion are supported. Answer state distinguishes a draft, verified submitted text and unverified submission. Duplicating an application does not copy its answer history; the CSV export includes an answers JSON column. Read answers only when necessary through apply_list_application_answers. Append actual submitted question and answer text verbatim using apply_append_application_answers, explicitly authorized by the user, with current application revision, confirmedSubmitted: true and original source evidence (e.g. actual submitted form export, receipt quoting answers, or explicit user confirmation). A blank form, posting, draft, generic profile response or generated answer is not evidence that it was sent. Never infer, rewrite or transmit the answer, mark a draft as sent, replace a user edit, create duplicate questions, fabricate source IDs, invoke undo to delete answers, or attempt direct SQL. If the source ID was already processed, accept the duplicate no-op, even after the user edits or deletes the answer manually. If an exact match is not certain, stop. The server validates submission status, origin, duplicate questions and revisions, but cannot independently verify the agent's claim about an external source.
