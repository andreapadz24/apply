import {restoreDeviceArchive,deviceSnapshot,applyDeviceArchive,deviceIdentity} from "../lib/apply/device-archive-storage";
import { isLocale, translateFor, type Locale } from "../lib/apply/i18n";
import { readCareerProfile, saveCareerProfile, readCareerPhoto, putCareerPhoto, deleteCareerPhoto, PROFILE_PHOTO_LIMIT } from "../lib/apply/profile-storage";
import { profileSaveInput } from "../lib/apply/profile-validation";
import { z } from "zod/v4";
import { FILE_LIMIT, LOGO_LIMIT, WORK, romeNow, statusInfo } from "../lib/apply/model";
import {
  addEvent, ApplyError, attachDocument, createApplication, deleteApplication, deleteDocument, deleteEvent,
  detachDocument, duplicateApplication, exportRows, isInlineMime, putLogo, readApplication, readDocument,
  readDocumentFile, readLogo, readWorkspace, removeLogo, updateApplication, uploadDocument, writeLetter,
} from "../lib/apply/storage";
import { applicationCreate, applicationPatch, eventInput, letterInput, uploadInput } from "../lib/apply/validation";
import type { Status, WorkMode } from "../lib/apply/model";

import { LOCAL_OWNER } from "./local-storage";
import {searchGeo} from "./geo";
import {mutateAnswer} from "./answer-storage";
import {manualAnswer,reorderAnswers} from "../lib/apply/answer-validation";

const privacy = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const ok = (payload: unknown, status = 200) => Response.json(payload, { status, headers: privacy });

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const valid = schema.safeParse(value);
  if (!valid.success) {
    const issue = valid.error.issues[0];
    const message = issue?.code === "invalid_type" ? "Controlla i campi e riprova." : issue?.message;
    throw new ApplyError(400, message || "Controlla i campi e riprova.");
  }
  return valid.data;
}

async function body(request: Request) {
  if (Number(request.headers.get("content-length")) > 2_000_000) throw new ApplyError(413, "Il testo supera il limite consentito.");
  try {
    const text = await request.text();
    if (text.length > 500_000) throw new ApplyError(413, "Il testo supera il limite consentito.");
    return JSON.parse(text);
  } catch (error) {
    if (error instanceof ApplyError) throw error;
    throw new ApplyError(400, "I dati inviati non sono validi.");
  }
}

async function upload(request: Request, limit: number) {
  if (Number(request.headers.get("content-length")) > limit + 64_000) throw new ApplyError(413, "Il file supera il limite consentito.");
  const form = await request.formData().catch(() => { throw new ApplyError(400, "Caricamento non valido."); });
  const file = form.get("file");
  if (!(file instanceof File)) throw new ApplyError(400, "Seleziona un file.");
  if (file.size > limit) throw new ApplyError(413, "Il file supera il limite consentito.");
  return { form, file };
}

function fileResponse(file: { body: BodyInit; mime: string; size: number; filename?: string }, inline = true) {
  const isInline = inline && isInlineMime(file.mime);
  const filename = file.filename ?? "logo";
  const ascii = filename.replace(/[^a-zA-Z0-9._ -]/g, "_");
  const encoded = encodeURIComponent(filename.toWellFormed()).replace(/['()*]/g, (value) => "%" + value.charCodeAt(0).toString(16).toUpperCase());
  return new Response(file.body, {
    headers: {
      ...privacy,
      "Content-Type": (isInline || !inline) ? file.mime + (file.mime === "text/plain" ? "; charset=utf-8" : "") : "application/octet-stream",
      "Content-Length": String(file.size),
      "Content-Disposition": (isInline ? "inline" : "attachment") + '; filename="' + ascii + "\"; filename*=UTF-8''" + encoded,
      "X-Frame-Options": "SAMEORIGIN",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}

function csvCell(value: unknown) {
  let text = value == null ? "" : String(value);
  if (/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

async function csv(owner: string, locale:Locale="it") {
  const rows = await exportRows(owner);
  const headings = ["Azienda", "Posizione", "Dipartimento", "Link annuncio", "Job description", "Data candidatura",
    "Paese", "Città", "Modalità", "Dettagli modalità", "Contratto", "Tipo RAL", "RAL minima o singola", "RAL massima", "Valuta",
    "Bonus", "Equity", "Benefit", "Note compensazione", "Stato", "Ultimo aggiornamento", "Prossimo step", "Prossimo colloquio",
    "Recruiter", "Contatto recruiter", "Follow-up", "Note personali", "Sezioni panoramica (JSON)", "Curriculum", "Cover letter", "Altri documenti", "Risposte alla candidatura (JSON)"];
  const t=(key:string)=>translateFor(locale,key);
  const lines = rows.map((row) => [
    row.company, row.role, row.department, row.jobUrl, row.jobDescription, row.appliedDate, row.country, row.city,
    row.workMode && t(WORK[row.workMode as WorkMode]), row.workDetails, row.employmentType,
    row.salaryKind === "unknown" ? t("Non dichiarata") : row.salaryKind === "range" ? t("Fascia") : row.salaryKind === "single" ? t("Singola") : "",
    row.salaryMin, row.salaryMax, row.currency, row.bonus, row.equity, row.benefits, row.compensationNotes,
    row.status && t(statusInfo(row.status as Status).label), row.lastUpdated, row.nextStep, row.interviewAt, row.recruiterName,
    row.recruiterContact, row.followUpDate, row.notes, row.overviewLayout,
    ...["cv", "cover", "other"].map((kind) => row.files.filter((doc) => doc.kind === kind).map((doc) => doc.name).join(" | ")),
    JSON.stringify(row.answers),
  ]);
  const content = "\uFEFF" + [headings.map(t), ...lines].map((row) => row.map(csvCell).join(",")).join("\r\n");
  return new Response(content, {
    headers: { ...privacy, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="apply-candidature-' + romeNow().slice(0, 10) + '.csv"' },
  });
}

const uuid = z.uuid();
type Context = { params: Promise<{ parts: string[] }> };

export async function handle(request: Request, context: Context) {
  try {
    const owner = LOCAL_OWNER;
    const user = { email: "" };
    const url = new URL(request.url);
    const method = request.method;
    const origin = request.headers.get("origin");
    if (method !== "GET" && (request.headers.get("sec-fetch-site") === "cross-site" || (origin && origin !== url.origin))) {
      return ok({ error: "Richiesta non autorizzata." }, 403);
    }
    const { parts } = await context.params;
    const [group, entry, action, item] = parts;
    if(group==="device-sync"&&parts.length===2){
      if(entry==="identity"&&method==="GET")return ok(await deviceIdentity());
      if(entry==="snapshot"&&method==="GET")return ok(await deviceSnapshot(url.searchParams.get("peer")||undefined));
      if((entry==="apply"||entry==="restore")&&method==="POST"){if(Number(request.headers.get("content-length"))>72*1024*1024)throw new ApplyError(413,"Archivio troppo grande.");const text=await request.text();if(text.length>72*1024*1024)throw new ApplyError(413,"Archivio troppo grande.");const data=JSON.parse(text);return ok(entry==="restore"?await restoreDeviceArchive(data.archive,data.expectedGeneration):await applyDeviceArchive(data.archive,data.expectedGeneration,data.peer));}
    }
    if (parts.length===1 && group==="geo" && method==="GET") return ok(await searchGeo(url.searchParams));
    if (group === "profile") {
      if(parts.length===1 && method==="GET")return ok(await readCareerProfile(owner,user.email));
      if(parts.length===1 && method==="PUT") {const input=parse(profileSaveInput,await body(request));return ok(await saveCareerProfile(owner,user.email,input.profile,input.revision));}
      if(parts.length===2 && entry==="photo") {
        if(method==="GET")return fileResponse(await readCareerPhoto(owner));
        if(method==="PUT")return ok(await putCareerPhoto(owner,user.email,(await upload(request,PROFILE_PHOTO_LIMIT)).file));
        if(method==="DELETE")return ok(await deleteCareerPhoto(owner,user.email));
      }
    }
    if (parts.length === 1 && group === "workspace" && method === "GET") return ok(await readWorkspace(owner));
    if (parts.length === 1 && group === "export" && method === "GET") {const locale=request.headers.get("X-Apply-Locale");return csv(owner,isLocale(locale)?locale:"it");}
    if (group === "applications") {
      if (parts.length === 1 && method === "POST") {
        const { id, documentIds, ...input } = parse(applicationCreate, await body(request));
        return ok(await createApplication(owner, input, { id, documentIds }), 201);
      }
      const id = parse(uuid, entry);
      if (parts.length === 2) {
        if (method === "GET") return ok(await readApplication(owner, id));
        if (method === "PATCH") {
          const tag=request.headers.get("if-match");
          const rev=tag===null?undefined:parse(z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(0)),tag);
          return ok(await updateApplication(owner, id, parse(applicationPatch, await body(request)),rev));
        }
        if (method === "DELETE") {
          await deleteApplication(owner, id);
          return ok({ deleted: true });
        }
      }
      if (action === "duplicate" && parts.length === 3 && method === "POST") {
        const input = parse(z.object({ id: uuid.optional() }), await body(request));
        return ok(await duplicateApplication(owner, id, input.id), 201);
      }
      if(action==="answers"){
        if(parts.length===3&&method==="GET"){const detail=await readApplication(owner,id);return ok({answers:detail.answers,revision:detail.application.revision});}
        if(!["POST","PATCH","PUT","DELETE"].includes(method))return ok({error:"Risorsa non trovata."},404);
        const expected=parse(z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)),request.headers.get("if-match"));
        if(parts.length===3&&method==="POST")return ok(await mutateAnswer(owner,id,expected,{type:"add",value:parse(manualAnswer,await body(request))}),201);
        if(parts.length===4&&item==="order"&&method==="PUT")return ok(await mutateAnswer(owner,id,expected,{type:"reorder",ids:parse(reorderAnswers,await body(request)).ids}));
        if(parts.length===4&&method==="PATCH")return ok(await mutateAnswer(owner,id,expected,{type:"edit",id:parse(uuid,item),value:parse(manualAnswer,await body(request))}));
        if(parts.length===4&&method==="DELETE")return ok(await mutateAnswer(owner,id,expected,{type:"delete",id:parse(uuid,item)}));
      }
      if (action === "events") {
        if (parts.length === 3 && method === "POST") return ok(await addEvent(owner, id, parse(eventInput, await body(request))), 201);
        if (parts.length === 4 && method === "DELETE") return ok(await deleteEvent(owner, id, parse(uuid, item)));
      }
      if (action === "documents") {
        if (parts.length === 3 && method === "POST") {
          const input = parse(z.object({ documentId: uuid }), await body(request));
          return ok(await attachDocument(owner, id, input.documentId));
        }
        if (parts.length === 4 && method === "DELETE") return ok(await detachDocument(owner, id, parse(uuid, item)));
      }
      if (action === "logo" && parts.length === 3) {
        if (method === "GET") return fileResponse(await readLogo(owner, id));
        if (method === "PUT") return ok(await putLogo(owner, id, (await upload(request, LOGO_LIMIT)).file));
        if (method === "DELETE") return ok(await removeLogo(owner, id));
      }
    }

    if (group === "documents") {
      if (parts.length === 1 && method === "POST") {
        const { form, file } = await upload(request, FILE_LIMIT);
        const input = parse(uploadInput, {
          kind: form.get("kind"), name: form.get("name"), baseId: form.get("baseId") || undefined, id: form.get("id") || undefined,
        });
        return ok(await uploadDocument(owner, file, {...input,master:form.get("master")==="1"}), 201);
      }
      if (parts.length === 2 && entry === "letters" && method === "POST") return ok(await writeLetter(owner, parse(letterInput, await body(request))), 201);
      const id = parse(uuid, entry);
      if (parts.length === 2) {
        if (method === "GET") return ok(await readDocument(owner, id));
        if (method === "DELETE") {
          await deleteDocument(owner, id);
          return ok({ deleted: true });
        }
      }
      if (parts.length === 3 && action === "file" && method === "GET") {
        return fileResponse(await readDocumentFile(owner, id), url.searchParams.get("download") !== "1");
      }
    }
    return ok({ error: "Risorsa non trovata." }, 404);
  } catch (error) {
    if (error instanceof ApplyError) return ok({ error: error.message }, error.status);
    console.error("Apply. request failed", error);
    return ok({ error: "Si è verificato un problema. Riprova tra poco." }, 500);
  }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
