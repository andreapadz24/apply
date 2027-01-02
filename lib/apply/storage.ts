import { env } from "../../server/local-storage";
import { and, asc, count, desc, eq, inArray, notExists, sql } from "drizzle-orm";
import { getDb } from "../../db";
import { applications, applicationAnswers, applicationDocuments, documents, documentInlineFiles, events, workspaces } from "../../db/schema";
import { FILE_LIMIT, LOGO_LIMIT, SENT, type Application, type ApplicationAnswer, type ApplicationInput, type ApplicationSummary, type DocKind, type DocumentDetail, type DocumentVersion, type TimelineEvent } from "./model";
import { normalizeSalary } from "./validation";

export class ApplyError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const missingApplication = () => new ApplyError(404, "Candidatura non trovata.");
const missingDocument = () => new ApplyError(404, "Documento non trovato.");
const applicationScope = (ownerId: string, id: string) => and(eq(applications.ownerId, ownerId), eq(applications.id, id));
const documentScope = (ownerId: string, id: string) => and(eq(documents.ownerId, ownerId), eq(documents.id, id));
const now = () => new Date().toISOString();
const sentState = (status: ApplicationInput["status"] | undefined) => !!status && SENT.includes(status);

function bucket() {
  if (!env.BUCKET) throw new Error("Missing file storage binding");
  return env.BUCKET;
}

export async function provision(ownerId: string) {
  await env.DB.prepare("INSERT OR IGNORE INTO career_workspaces (owner_id) VALUES (?)").bind(ownerId).run();
}

const summaryFields = {
  id: applications.id,
  company: applications.company, role: applications.role, department: applications.department,
  jobUrl: applications.jobUrl, appliedDate: applications.appliedDate, country: applications.country, city: applications.city,
  workMode: applications.workMode, workDetails: applications.workDetails, employmentType: applications.employmentType,
  salaryKind: applications.salaryKind, salaryMin: applications.salaryMin, salaryMax: applications.salaryMax, currency: applications.currency,
  bonus: applications.bonus, equity: applications.equity, compensationNotes: applications.compensationNotes, status: applications.status, lastUpdated: applications.lastUpdated,
  nextStep: applications.nextStep, interviewAt: applications.interviewAt, recruiterName: applications.recruiterName,
  recruiterContact: applications.recruiterContact, followUpDate: applications.followUpDate, logoDomain: applications.logoDomain,
  hasLogo: sql<boolean>`${applications.logoKey} is not null`.mapWith(Boolean),
  everSent: applications.everSent, createdAt: applications.createdAt, revision: applications.revision,
};

const docFields = {
  id: documents.id, seriesId: documents.seriesId, kind: documents.kind, name: documents.name,
  originalName: documents.originalName, mime: documents.mime, size: documents.size, createdAt: documents.createdAt,
  written: sql<boolean>`${documents.body} is not null`.mapWith(Boolean),
};

const eventFields = {
  id: events.id, type: events.type, title: events.title, note: events.note, happenedAt: events.happenedAt,
  previousStatus: events.previousStatus, status: events.status,
};

function attachmentList(links: Array<{ documentId: string; slot: string }>) {
  return links.map(({ documentId, slot }) => ({ id: documentId, kind: slot as DocKind }));
}

const linksQuery = (ownerId: string, version?: string) => getDb().select({
  applicationId: applicationDocuments.applicationId, documentId: applicationDocuments.documentId, slot: applicationDocuments.slot,
}).from(applicationDocuments)
  .innerJoin(applications, eq(applicationDocuments.applicationId, applications.id))
  .where(and(eq(applications.ownerId, ownerId), version ? eq(applicationDocuments.documentId, version) : undefined));

export async function readWorkspace(ownerId: string) {
  await provision(ownerId);
  const db = getDb();
  const [rows, versions, links] = await Promise.all([
    db.select(summaryFields).from(applications).where(eq(applications.ownerId, ownerId))
      .orderBy(desc(applications.appliedDate), desc(applications.createdAt), asc(sql`rowid`)),
    db.select(docFields).from(documents).where(eq(documents.ownerId, ownerId)).orderBy(desc(documents.createdAt), desc(documents.id)),
    linksQuery(ownerId),
  ]);
  const byApp = new Map<string, typeof links>();
  const byVersion = new Map<string, string[]>();
  for (const link of links) {
    const group = byApp.get(link.applicationId) ?? [];
    group.push(link);
    byApp.set(link.applicationId, group);
    const groupIds = byVersion.get(link.documentId) ?? [];
    groupIds.push(link.applicationId);
    byVersion.set(link.documentId, groupIds);
  }
  return {
    applications: rows.map((row) => ({ ...row, attachments: attachmentList(byApp.get(row.id) ?? []) }) as ApplicationSummary),
    documents: versions.map((row) => ({ ...row, usedBy: byVersion.get(row.id) ?? [] }) as DocumentVersion),
  };
}

async function rawApplication(ownerId: string, id: string) {
  const [row] = await getDb().select().from(applications).where(applicationScope(ownerId, id)).limit(1);
  if (!row) throw missingApplication();
  return row;
}

export async function readApplication(ownerId: string, id: string) {
  const db = getDb();
  const [row, history, links, answerRows] = await Promise.all([
    rawApplication(ownerId, id),
    db.select(eventFields).from(events).where(and(eq(events.ownerId, ownerId), eq(events.applicationId, id))).orderBy(desc(events.happenedAt)),
    db.select({ documentId: applicationDocuments.documentId, slot: applicationDocuments.slot }).from(applicationDocuments).where(eq(applicationDocuments.applicationId, id)),
    db.select().from(applicationAnswers).where(and(eq(applicationAnswers.ownerId,ownerId),eq(applicationAnswers.applicationId,id))).orderBy(asc(applicationAnswers.position),asc(applicationAnswers.id)),
  ]);
  const { ownerId: _owner, logoKey, ...visible } = row;
  return { application: { ...visible, hasLogo: !!logoKey, attachments: attachmentList(links) } as Application, events: history as TimelineEvent[], answers: answerRows.map(({ownerId:_owner,applicationId:_app,...answer})=>answer as ApplicationAnswer) };
}

function checkSalary(input: Partial<ApplicationInput>, previous?: ApplicationInput) {
  const normalized = normalizeSalary(input, previous);
  const next = { ...previous, ...normalized };
  if (next.salaryMin != null && next.salaryMax != null && next.salaryMin > next.salaryMax) {
    throw new ApplyError(400, "La RAL minima deve essere inferiore o uguale alla RAL massima.");
  }
  return normalized;
}

async function chosenDocuments(ownerId: string, ids: string[]) {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return [];
  const selected = await getDb().select({ id: documents.id, kind: documents.kind }).from(documents)
    .where(and(eq(documents.ownerId, ownerId), inArray(documents.id, unique)));
  if (unique.length !== selected.length) throw missingDocument();
  if (selected.filter((doc) => doc.kind === "cv").length > 1 || selected.filter((doc) => doc.kind === "cover").length > 1) {
    throw new ApplyError(400, "Scegli un solo curriculum e una sola cover letter.");
  }
  return selected;
}

export async function createApplication(
  ownerId: string,
  input: Partial<ApplicationInput> & { company: string; role: string },
  options: { id?: string; documentIds?: string[] } = {},
) {
  await provision(ownerId);
  const id = options.id ?? crypto.randomUUID();
  const db = getDb();
  if (options.id && (await db.select({ id: applications.id }).from(applications).where(applicationScope(ownerId, id)).limit(1)).length) {
    return readApplication(ownerId, id);
  }
  const timestamp = now();
  const fields = checkSalary(input);
  const selected = await chosenDocuments(ownerId, options.documentIds ?? []);
  const create = db.insert(applications).values({
    ...fields, company: input.company, role: input.role, id, ownerId,
    everSent: !!input.appliedDate || sentState(input.status), createdAt: Date.now(), lastUpdated: timestamp,
  });
  const inject = selected.length ? db.insert(applicationDocuments).values(selected.map((doc) => ({ applicationId: id, documentId: doc.id, slot: doc.kind }))) : null;
  const baseline = input.status ? db.insert(events).values({
    id: crypto.randomUUID(), ownerId, applicationId: id, type: "status", happenedAt: timestamp, status: input.status,
  }) : null;
  try {
    if (inject && baseline) await db.batch([create, inject, baseline]);
    else if (inject) await db.batch([create, inject]);
    else if (baseline) await db.batch([create, baseline]);
    else await create;
  } catch (error) {
    if (options.id && (await db.select({ id: applications.id }).from(applications).where(applicationScope(ownerId, id)).limit(1)).length) return readApplication(ownerId, id);
    throw error;
  }
  return readApplication(ownerId, id);
}

const column = (key: string) => key.replace(/[A-Z]/g, (letter) => "_" + letter.toLowerCase());

export async function updateApplication(ownerId: string, id: string, input: Partial<ApplicationInput>, expectedRevision?:number) {
  const existing = await rawApplication(ownerId, id);
  if(expectedRevision!==undefined&&existing.revision!==expectedRevision)throw new ApplyError(409,"La candidatura è cambiata in un’altra sessione. Ricarica e verifica prima di salvare.");
  const fields = checkSalary(input, existing as ApplicationInput);
  const changed = Object.entries(fields).filter(([key, value]) => value !== existing[key as keyof typeof existing]);
  if (!changed.length) return readApplication(ownerId, id);

  const stamp = now();
  const db = env.DB!;
  const set = changed.map(([key]) => column(key) + " = ?");
  const args = changed.map(([, value]) => value);
  if (sentState(fields.status) || fields.appliedDate) set.push("ever_sent = 1");
  set.push("last_updated = ?");

  // When touching pay bounds, compare against the current row in the write itself.
  // Concurrent edits to the other bound must not create an inverted range.
  const payChanged = changed.some(([key]) => key === "salaryMin" || key === "salaryMax");
  const minSql = changed.some(([key]) => key === "salaryMin") ? "?" : "salary_min";
  const maxSql = changed.some(([key]) => key === "salaryMax") ? "?" : "salary_max";
  const paySql = payChanged ? " AND coalesce(" + minSql + " <= " + maxSql + ", 1)" : "";
  const bounds = payChanged ? [
    ...(minSql === "?" ? [fields.salaryMin ?? null] : []),
    ...(maxSql === "?" ? [fields.salaryMax ?? null] : []),
  ] : [];
  const revisionSql=expectedRevision===undefined?"":" AND revision = ?";
  const revisionArgs=expectedRevision===undefined?[]:[expectedRevision];
  const update = db.prepare("UPDATE applications SET " + set.join(", ") + " WHERE owner_id = ? AND id = ?" + revisionSql+paySql)
    .bind(...args, stamp, ownerId, id,...revisionArgs,...bounds);
  const statusChanged = changed.some(([key]) => key === "status");
  const history = statusChanged ? db.prepare(
    "INSERT INTO application_events (id, owner_id, application_id, type, happened_at, previous_status, status) " +
    "SELECT ?, owner_id, id, 'status', ?, status, ? FROM applications WHERE owner_id = ? AND id = ? AND status IS NOT ?" + revisionSql+paySql,
  ).bind(crypto.randomUUID(), stamp, fields.status ?? null, ownerId, id, fields.status ?? null, ...revisionArgs,...bounds) : null;
  const result = history ? (await db.batch([history, update]))[1] : await update.run();
  if (!result.meta.changes) {
    await rawApplication(ownerId, id);
    throw new ApplyError(409, "La candidatura è cambiata in un’altra sessione. Ricarica e verifica prima di salvare.");
  }
  return readApplication(ownerId, id);
}

export async function duplicateApplication(ownerId: string, id: string, copyId?: string) {
  const { application } = await readApplication(ownerId, id);
  const copy = { ...application };
  const { id: _id, attachments, hasLogo, everSent: _everSent, lastUpdated: _lastUpdated, createdAt: _createdAt, revision: _revision, ...fields } = copy;
  const result = await createApplication(ownerId, {
    ...fields, status: "draft", appliedDate: null, followUpDate: null, interviewAt: null, nextStep: null,
  }, { id: copyId, documentIds: attachments.map((doc) => doc.id) });
  if (hasLogo && !result.application.hasLogo) {
    const source = await rawApplication(ownerId, id);
    const file = source.logoKey ? await bucket().get(source.logoKey) : null;
    if (file) await putLogo(ownerId, result.application.id, new Blob([await file.arrayBuffer()], { type: file.httpMetadata?.contentType }));
    return readApplication(ownerId, result.application.id);
  }
  return result;
}

export async function deleteApplication(ownerId: string, id: string) {
  const row = await rawApplication(ownerId, id);
  await getDb().delete(applications).where(applicationScope(ownerId, id));
  if (row.logoKey) await cleanup(row.logoKey);
}

export async function addEvent(ownerId: string, id: string, payload: { type: string; happenedAt: string; title?: string | null; note?: string | null; id?: string }) {
  await rawApplication(ownerId, id);
  const db = getDb();
  const { id: eventId = crypto.randomUUID(), ...values } = payload;
  await db.batch([
    db.insert(events).values({ ...values, id: eventId, ownerId, applicationId: id }).onConflictDoNothing(),
    db.update(applications).set({ lastUpdated: now(), ...(values.type === "sent" ? { everSent: true } : {}) }).where(applicationScope(ownerId, id)),
  ]);
  return readApplication(ownerId, id);
}

export async function deleteEvent(ownerId: string, id: string, eventId: string) {
  await rawApplication(ownerId, id);
  const db = getDb();
  await db.batch([
    db.delete(events).where(and(eq(events.ownerId, ownerId), eq(events.applicationId, id), eq(events.id, eventId), sql`${events.type} != 'status'`)),
    db.update(applications).set({ lastUpdated: now() }).where(applicationScope(ownerId, id)),
  ]);
  return readApplication(ownerId, id);
}

export async function attachDocument(ownerId: string, id: string, documentId: string) {
  const [app, [doc]] = await Promise.all([rawApplication(ownerId, id), chosenDocuments(ownerId, [documentId])]);
  const db = env.DB!;
  const owned = "EXISTS (SELECT 1 FROM document_versions WHERE id = ? AND owner_id = ?)";
  const insert = db.prepare(
    "INSERT OR IGNORE INTO application_documents (application_id, document_id, slot) " +
    "SELECT id, ?, ? FROM applications WHERE id = ? AND owner_id = ? AND " + owned,
  ).bind(doc.id, doc.kind, app.id, ownerId, doc.id, ownerId);
  const touch = db.prepare("UPDATE applications SET last_updated = ? WHERE id = ? AND owner_id = ? AND " + owned)
    .bind(now(), app.id, ownerId, doc.id, ownerId);
  if (doc.kind === "other") await db.batch([insert, touch]);
  else await db.batch([
    db.prepare("DELETE FROM application_documents WHERE application_id = ? AND slot = ? AND " + owned).bind(app.id, doc.kind, doc.id, ownerId),
    insert, touch,
  ]);
  const result = await readApplication(ownerId, id);
  if (!result.application.attachments.some((item) => item.id === documentId)) throw missingDocument();
  return result;
}

export async function detachDocument(ownerId: string, id: string, documentId: string) {
  await rawApplication(ownerId, id);
  const db = getDb();
  await db.batch([
    db.delete(applicationDocuments).where(and(eq(applicationDocuments.applicationId, id), eq(applicationDocuments.documentId, documentId))),
    db.update(applications).set({ lastUpdated: now() }).where(applicationScope(ownerId, id)),
  ]);
  return readApplication(ownerId, id);
}

export async function readDocument(ownerId: string, id: string) {
  const [doc] = await getDb().select({ ...docFields, body: documents.body }).from(documents).where(documentScope(ownerId, id)).limit(1);
  if (!doc) throw missingDocument();
  const links = await linksQuery(ownerId, id);
  return { ...doc, usedBy: links.map((link) => link.applicationId) } as DocumentDetail;
}

async function rawDocument(ownerId: string, id: string) {
  const [doc] = await getDb().select().from(documents).where(documentScope(ownerId, id)).limit(1);
  if (!doc) throw missingDocument();
  return doc;
}

const mimeByExtension: Record<string, string> = {
  pdf: "application/pdf", txt: "text/plain", md: "text/markdown",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  odt: "application/vnd.oasis.opendocument.text", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg",
  webp: "image/webp", gif: "image/gif",
};

const raster = ["image/png", "image/jpeg", "image/webp", "image/gif"];
export const isInlineMime = (mime: string) => mime === "application/pdf" || mime === "text/plain" || raster.includes(mime);

export async function checkedMime(file: Blob, onlyLogo: boolean) {
  const sizeLimit = onlyLogo ? LOGO_LIMIT : FILE_LIMIT;
  if (!file.size) throw new ApplyError(400, "Il file è vuoto.");
  if (file.size > sizeLimit) throw new ApplyError(413, "Il file supera il limite di " + (onlyLogo ? "2 MB." : "15 MB."));
  const extension = file instanceof File ? file.name.split(".").pop()?.toLowerCase() : undefined;
  const declared = (extension && mimeByExtension[extension]) || (!extension && raster.includes(file.type) ? file.type : "");
  if (!declared || (onlyLogo && !raster.includes(declared))) {
    throw new ApplyError(415, onlyLogo ? "Carica un logo PNG, JPG, WebP o GIF." : "Formato non supportato. Usa PDF, Word (.docx), ODT, testo o immagini.");
  }
  const head = await file.slice(0, 1024).arrayBuffer();
  const bytes = new Uint8Array(head);
  const chars = String.fromCharCode(...bytes);
  const realFormat = declared === "application/pdf" ? chars.includes("%PDF-")
    : declared === "image/png" ? bytes[0] === 137 && chars.slice(1, 4) === "PNG"
    : declared === "image/jpeg" ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
    : declared === "image/webp" ? chars.startsWith("RIFF") && chars.slice(8, 12) === "WEBP"
    : declared === "image/gif" ? /^GIF8[79]a/.test(chars)
    : (extension === "docx" || extension === "odt") ? bytes[0] === 80 && bytes[1] === 75 && bytes[2] === 3 && bytes[3] === 4
    : true;
  if (!realFormat) throw new ApplyError(415, "Il contenuto del file non corrisponde al formato indicato.");
  return declared;
}

async function cleanup(key: string) {
  try { await bucket().delete(key); }
  catch (error) { console.error("Could not remove an unreferenced Apply. object", error); }
}

function fileName(value: string) {
  return value.replace(/[\\/\u0000-\u001f\u007f]/g, "_").slice(0, 200) || "Documento";
}

export async function uploadDocument(ownerId: string, file: File, input: { kind: DocKind; name: string; baseId?: string; id?: string; master?:boolean }) {
  const db = getDb();
  const { kind, name, baseId, id = crypto.randomUUID() } = input;
  if (input.id && (await db.select({ id: documents.id }).from(documents).where(documentScope(ownerId, id)).limit(1)).length) return readDocument(ownerId, id);
  const base = baseId ? await rawDocument(ownerId, baseId) : null;
  if (base && base.kind !== kind) throw new ApplyError(400, "La nuova versione deve avere lo stesso tipo di documento.");
  const mime = await checkedMime(file, false);
  const storageKey = "documents/" + crypto.randomUUID();
  const inlineEligible=mime==="application/pdf"&&file.size<=1024*1024;
  const metadata={id,ownerId,seriesId:base?.seriesId??id,kind,name,mime,size:file.size,originalName:fileName(file.name),createdAt:Date.now()};
  async function saveInline(){
    const bytes=new Uint8Array(await file.arrayBuffer());let binary="";
    for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
    // Keep metadata and bytes in a single transaction. No personal file bytes in static assets.
    try{await db.batch([
      db.insert(documents).values({...metadata,storageKey:"inline/"+id}),
      db.insert(documentInlineFiles).values({documentId:id,ownerId,data:btoa(binary)})
    ]);}catch(error){
      if(input.id&&(await db.select({id:documents.id}).from(documents).where(documentScope(ownerId,id)).limit(1)).length)return readDocument(ownerId,id);
      throw error;
    }
    return readDocument(ownerId,id);
  }
  // Small master PDFs use the same private database as the profile. Large documents retain R2.
  if(input.master&&kind==="cv"&&inlineEligible)return saveInline();
  try{await bucket().put(storageKey,file,{httpMetadata:{contentType:mime}});}
  catch(error){if(!inlineEligible)throw error;await cleanup(storageKey);return saveInline();}
  try{await db.insert(documents).values({...metadata,storageKey});}
  catch(error){
    await cleanup(storageKey);
    if(input.id&&(await db.select({id:documents.id}).from(documents).where(documentScope(ownerId,id)).limit(1)).length)return readDocument(ownerId,id);
    throw error;
  }
  return readDocument(ownerId, id);
}

export async function writeLetter(ownerId: string, input: { name: string; body: string; baseId?: string; id?: string }) {
  const db = getDb();
  const { name, body, baseId, id = crypto.randomUUID() } = input;
  if (input.id && (await db.select({ id: documents.id }).from(documents).where(documentScope(ownerId, id)).limit(1)).length) return readDocument(ownerId, id);
  const base = baseId ? await rawDocument(ownerId, baseId) : null;
  if (base && base.kind !== "cover") throw new ApplyError(400, "Scegli una cover letter come versione di partenza.");
  const originalName = fileName(name.replace(/\.txt$/i, "")) + ".txt";
  await db.insert(documents).values({
    id, ownerId, seriesId: base?.seriesId ?? id, kind: "cover", name, body, originalName,
    mime: "text/plain", size: new TextEncoder().encode(body).byteLength, createdAt: Date.now(),
  }).onConflictDoNothing();
  return readDocument(ownerId, id);
}

export async function deleteDocument(ownerId: string, id: string) {
  const doc = await rawDocument(ownerId, id);
  const db = getDb();
  const used = db.select({ id: applicationDocuments.documentId }).from(applicationDocuments).where(eq(applicationDocuments.documentId, id));
  // A master remains in the private archive until explicitly deselected. Check
  // inside the DELETE too, so another tab cannot select a document as it is removed.
  const protectedMaster = sql`NOT EXISTS (SELECT 1 FROM career_profiles WHERE owner_id = ${ownerId} AND (json_extract(profile_json,'$.masterDocId') = ${id} OR json_extract(profile_json,'$.masterCoverDocId') = ${id}))`;
  const result = await db.delete(documents).where(and(documentScope(ownerId, id), notExists(used), protectedMaster)).returning({ id: documents.id });
  if (!result.length) {
    const [linked] = await db.select({ uses: count() }).from(applicationDocuments).where(eq(applicationDocuments.documentId, id));
    if (linked?.uses) throw new ApplyError(409, "Questa versione è collegata a una candidatura. Rimuovi prima il collegamento.");
    const master=await env.DB!.prepare("SELECT 1 FROM career_profiles WHERE owner_id=? AND (json_extract(profile_json,'$.masterDocId')=? OR json_extract(profile_json,'$.masterCoverDocId')=?)").bind(ownerId,id,id).first();
    if(master)throw new ApplyError(409,"Questo documento è un riferimento del profilo. Rimuovi prima il riferimento nelle impostazioni.");
    return;
  }
  if (doc.storageKey && !doc.storageKey.startsWith("inline/")) await cleanup(doc.storageKey);
}

export async function readDocumentFile(ownerId: string, id: string) {
  const doc = await rawDocument(ownerId, id);
  if (doc.body !== null) return { body: doc.body, mime: doc.mime, size: doc.size, filename: doc.originalName };
  if(doc.storageKey?.startsWith("inline/")){
    const [stored]=await getDb().select({data:documentInlineFiles.data}).from(documentInlineFiles).where(and(eq(documentInlineFiles.documentId,id),eq(documentInlineFiles.ownerId,ownerId))).limit(1);
    if(!stored)throw missingDocument();
    const bytes=Uint8Array.from(atob(stored.data),v=>v.charCodeAt(0));
    if(bytes.byteLength!==doc.size)throw new ApplyError(500,"Il file salvato non risulta completo.");
    return {body:bytes,mime:doc.mime,size:doc.size,filename:doc.originalName};
  }
  const object = doc.storageKey ? await bucket().get(doc.storageKey) : null;
  if (!object) throw missingDocument();
  return { body: object.body, mime: doc.mime, size: doc.size, filename: doc.originalName };
}

export async function putLogo(ownerId: string, id: string, file: Blob, expectedRevision?:number) {
  await rawApplication(ownerId, id);
  const mime = await checkedMime(file, true);
  const key = "logos/" + crypto.randomUUID();
  await bucket().put(key, file, { httpMetadata: { contentType: mime } });
  const db = getDb();
  // Swap the pointer before removing redundant bytes.
  const old = await rawApplication(ownerId, id).catch(async (error) => { await cleanup(key); throw error; });
  try {
    const result = await db.update(applications).set({ logoKey: key, lastUpdated: now() }).where(
      and(applicationScope(ownerId, id), expectedRevision===undefined?undefined:eq(applications.revision,expectedRevision), sql`${applications.logoKey} is ${old.logoKey}`),
    ).returning({ id: applications.id });
    if (!result.length) throw new ApplyError(409, "Il logo è cambiato in un’altra sessione. Riprova.");
  } catch (error) {
    await cleanup(key);
    throw error;
  }
  if (old.logoKey) await cleanup(old.logoKey);
  return readApplication(ownerId, id);
}

export async function removeLogo(ownerId: string, id: string) {
  const old = await rawApplication(ownerId, id);
  if (old.logoKey) {
    const result = await getDb().update(applications).set({ logoKey: null, lastUpdated: now() }).where(
      and(applicationScope(ownerId, id), eq(applications.logoKey, old.logoKey)),
    ).returning({ id: applications.id });
    if (result.length) await cleanup(old.logoKey);
  }
  return readApplication(ownerId, id);
}

export async function readLogo(ownerId: string, id: string) {
  const row = await rawApplication(ownerId, id);
  const object = row.logoKey ? await bucket().get(row.logoKey) : null;
  if (!object) throw new ApplyError(404, "Logo non trovato.");
  return { body: object.body, mime: object.httpMetadata?.contentType ?? "application/octet-stream", size: object.size };
}

export async function exportRows(ownerId: string) {
  await provision(ownerId);
  const db = getDb();
  const [rows, linked, answerRows] = await Promise.all([
    db.select().from(applications).where(eq(applications.ownerId, ownerId)).orderBy(desc(applications.appliedDate), desc(applications.createdAt)),
    db.select({ appId: applicationDocuments.applicationId, kind: applicationDocuments.slot, name: documents.name })
      .from(applicationDocuments).innerJoin(documents, eq(documents.id, applicationDocuments.documentId))
      .innerJoin(applications, eq(applications.id, applicationDocuments.applicationId))
      .where(and(eq(applications.ownerId, ownerId), eq(documents.ownerId, ownerId))),
    db.select().from(applicationAnswers).where(eq(applicationAnswers.ownerId,ownerId)).orderBy(asc(applicationAnswers.position),asc(applicationAnswers.id)),
  ]);
  const grouped = new Map<string, typeof linked>();
  for (const item of linked) {
    const group = grouped.get(item.appId) ?? [];
    group.push(item);
    grouped.set(item.appId, group);
  }
  const answersByApp=new Map<string,ApplicationAnswer[]>();
  for(const {ownerId:_owner,applicationId,...answer} of answerRows){const group=answersByApp.get(applicationId)??[];group.push(answer as ApplicationAnswer);answersByApp.set(applicationId,group);}
  return rows.map((row) => ({ ...row, files: grouped.get(row.id) ?? [], answers:answersByApp.get(row.id)??[] }));
}
