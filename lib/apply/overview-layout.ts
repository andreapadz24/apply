import { z } from "zod/v4";

export const BUILTIN_MODULES = [
  { id: "role", title: "Di cosa si tratta", icon: "briefcase" },
  { id: "compensation", title: "Compenso e benefit", icon: "gift" },
  { id: "work", title: "Condizioni di lavoro", icon: "location" },
] as const;
export type BuiltinModuleId = typeof BUILTIN_MODULES[number]["id"];
export const MODULE_ICONS = ["briefcase", "gift", "location", "target", "globe", "calendar", "checklist", "note", "sparkles"] as const;
// Optional typed content is only available on custom modules. Existing modules
// without a kind remain plain text and round-trip unchanged.
export const MODULE_KINDS = ["text", "list", "date", "datetime", "number", "link", "boolean"] as const;
export type ModuleKind = typeof MODULE_KINDS[number];
function calendarDay(value:string) {
  if(!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value))return false;
  const date=new Date(value+"T12:00:00Z");
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
}
export function compatibleModuleValue(kind:ModuleKind|undefined, value:string|undefined):boolean {
  const v=value??"";
  if(!v.trim()||kind===undefined||kind==="text"||kind==="list")return true;
  if(kind==="date")return calendarDay(v);
  if(kind==="datetime")return v.length===16&&calendarDay(v.slice(0,10))&&/^T(?:[01]\d|2[0-3]):[0-5]\d$/.test(v.slice(10));
  if(kind==="number")return v.length<=80&&/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(v)&&Number.isFinite(Number(v));
  if(kind==="boolean")return v==="yes"||v==="no";
  if(kind==="link"){
    if(v.length>2500||v.trim()!==v)return false;
    try{const u=new URL(v);return (u.protocol==="https:"||u.protocol==="http:")&&!u.username&&!u.password;}catch{return false;}
  }
  return false;
}
const entry = z.object({
  id: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),
  title: z.string().trim().min(1).max(100),
  icon: z.enum(MODULE_ICONS),
  hidden: z.boolean(),
  body: z.string().max(8000).optional(),
  kind: z.enum(MODULE_KINDS).optional(),
}).strict();
export const overviewLayoutSchema = z.array(entry).min(3).max(15).refine(items =>
  new Set(items.map(x => x.id)).size === items.length &&
  BUILTIN_MODULES.every(b => items.some(x => x.id === b.id && x.body === undefined && x.kind === undefined)) &&
  items.every(x => BUILTIN_MODULES.some(b => b.id === x.id) || (x.id.startsWith("custom-") && typeof x.body === "string" && compatibleModuleValue(x.kind,x.body))),
  "La struttura delle sezioni non è valida.");
export type OverviewModule = z.infer<typeof entry>;
export function defaultOverviewModules(): OverviewModule[] {
  return BUILTIN_MODULES.map(b => ({ ...b, hidden: false }));
}
export function parseOverviewModules(value: string | null | undefined): OverviewModule[] {
  if (value) {
    try {
      const parsed = overviewLayoutSchema.safeParse(JSON.parse(value));
      if (parsed.success) return parsed.data;
    } catch {}
  }
  return defaultOverviewModules();
}
export function encodeOverviewModules(items: OverviewModule[]) {
  return JSON.stringify(overviewLayoutSchema.parse(items));
}
export function validOverviewLayout(value: string) {
  try { return overviewLayoutSchema.safeParse(JSON.parse(value)).success; }
  catch { return false; }
}
