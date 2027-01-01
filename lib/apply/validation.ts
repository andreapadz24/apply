import { tr } from "./i18n";
import { z } from "zod/v4";
import { DOC_KINDS, EVENT_KINDS, STATUSES, WORK_MODES, type ApplicationInput } from "./model";

import { validOverviewLayout } from "./overview-layout";

const short = (limit = 250) => z.string().trim().max(limit).transform((value) => value || null).nullable();
const long = (limit: number) => z.string().max(limit).transform((value) => value.trim() ? value : null).nullable();

function isDay(value: string) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T12:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const day = z.string().refine(isDay, {error:()=>tr("Inserisci una data valida.")}).nullable();
const wallTime = z.string().refine((value) => value.length === 16 && isDay(value.slice(0, 10)) && /^T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value.slice(10)), {error:()=>tr("Inserisci una data e un orario validi.")});
const money = z.number().min(0).max(1_000_000_000).nullable();
const required = (field: string) => z.string().trim().min(1, {error:()=>tr("Inserisci " + field + ".")}).max(250);

export function safeHttpUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function cleanDomain(value: string) {
  try {
    const normalized = value.trim().toLowerCase();
    const url = new URL(normalized.includes("://") ? normalized : "https://" + normalized);
    const host = url.hostname;
    const valid = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host);
    const local = /\.(?:local|localhost|test|invalid|internal|onion|example)$/.test(host);
    return valid && !local && !url.username && !url.password && !url.port && ["https:", "http:"].includes(url.protocol) ? host : null;
  } catch {
    return null;
  }
}

const fields = z.object({
  company: required("il nome dell’azienda"),
  role: required("il titolo della posizione"),
  department: short(),
  jobUrl: z.string().trim().max(2500).refine((value) => !!safeHttpUrl(value), {error:()=>tr("Inserisci un link http o https completo.")}).nullable(),
  jobDescription: long(240_000),
  overviewLayout: z.string().max(120_000).refine(validOverviewLayout, {error:()=>tr("La struttura delle sezioni non è valida.")}).nullable(),
  appliedDate: day,
  country: short(),
  city: short(),
  workMode: z.enum(WORK_MODES).nullable(),
  workDetails: short(1000),
  employmentType: short(),
  salaryKind: z.enum(["unknown", "single", "range"]).nullable(),
  salaryMin: money,
  salaryMax: money,
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, {error:()=>tr("Inserisci un codice valuta di tre lettere.")}).nullable(),
  bonus: short(2000),
  equity: short(2000),
  benefits: long(16000),
  compensationNotes: long(16000),
  status: z.enum(STATUSES).nullable(),
  nextStep: short(1000),
  interviewAt: wallTime.nullable(),
  recruiterName: short(),
  recruiterContact: short(2500),
  followUpDate: day,
  notes: long(160000),
  logoDomain: z.string().trim().max(600).transform((value, ctx) => {
    const host = cleanDomain(value);
    if (!host) ctx.addIssue({ code: "custom", message: tr("Inserisci un dominio aziendale valido.") });
    return host;
  }).nullable(),
}).strict();

export const applicationPatch = fields.partial();
export const applicationCreate = fields.partial().extend({
  company: fields.shape.company,
  role: fields.shape.role,
  id: z.uuid().optional(),
  documentIds: z.array(z.uuid()).max(50).optional(),
});

export const eventInput = z.object({
  type: z.enum(EVENT_KINDS),
  title: short().optional(),
  note: long(16000).optional(),
  happenedAt: wallTime,
  id: z.uuid().optional(),
}).strict();

export const letterInput = z.object({
  name: required("il nome della lettera"),
  body: z.string().max(100_000).refine((value) => !!value.trim(), {error:()=>tr("Scrivi il testo della lettera.")}),
  baseId: z.uuid().optional(),
  id: z.uuid().optional(),
}).strict();

export const uploadInput = z.object({
  kind: z.enum(DOC_KINDS),
  name: required("il nome della versione"),
  baseId: z.uuid().optional(),
  id: z.uuid().optional(),
}).strict();

export function normalizeSalary(input: Partial<ApplicationInput>, previous?: ApplicationInput) {
  if (!["salaryKind", "salaryMin", "salaryMax", "currency"].some((key) => key in input)) return input;
  const next = { ...previous, ...input };
  if (next.salaryKind === "unknown") return { ...input, salaryMin: null, salaryMax: null };
  if (next.salaryKind === "single") return { ...input, salaryMin: next.salaryMin ?? null, salaryMax: null };
  return input;
}
