import { z } from "zod/v4";

export const BUILTIN_MODULES = [
  { id: "role", title: "Di cosa si tratta", icon: "briefcase" },
  { id: "compensation", title: "Compenso e benefit", icon: "gift" },
  { id: "work", title: "Condizioni di lavoro", icon: "location" },
] as const;
export type BuiltinModuleId = typeof BUILTIN_MODULES[number]["id"];
export const MODULE_ICONS = ["briefcase", "gift", "location", "target", "globe", "calendar", "checklist", "note", "sparkles"] as const;
const entry = z.object({
  id: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),
  title: z.string().trim().min(1).max(100),
  icon: z.enum(MODULE_ICONS),
  hidden: z.boolean(),
  body: z.string().max(8000).optional(),
}).strict();
export const overviewLayoutSchema = z.array(entry).min(3).max(15).refine(items =>
  new Set(items.map(x => x.id)).size === items.length &&
  BUILTIN_MODULES.every(b => items.some(x => x.id === b.id && x.body === undefined)) &&
  items.every(x => BUILTIN_MODULES.some(b => b.id === x.id) || (x.id.startsWith("custom-") && typeof x.body === "string")),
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
