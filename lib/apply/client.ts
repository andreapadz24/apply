import {appUrl} from "./mobile-runtime";
import { tr, language } from "./i18n";
import type { DocKind, DocumentDetail, DocumentVersion } from "./model";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, method: string = "GET", data?: object, options?:{expectedRevision?:number}) {
  const multipart = data instanceof FormData;
  let response: Response;
  try {
    response = await fetch(appUrl("api/" + path), {
      method, credentials: "same-origin", cache: "no-store",
      headers: {...(data && !multipart ? { "Content-Type": "application/json" } : {}),...(options?.expectedRevision!==undefined?{"If-Match":String(options.expectedRevision)}:{})},
      body: data ? multipart ? data : JSON.stringify(data) : undefined,
    });
  } catch {
    throw new ApiError(0, tr("Connessione interrotta. Riprova."));
  }
  const result = await response.json().catch(() => null) as { error?: string } | null;
  if (!response.ok || !result) {
    throw new ApiError(response.status, result?.error ? tr(result.error) : (response.status === 401 || response.redirected
      ? tr("La sessione è scaduta. Ricarica la pagina per accedere.") : tr("Si è verificato un problema. Riprova.")));
  }
  if(method!=='GET'&&path!=='agent/check'&&path!=='device-sync/apply'&&typeof window!=='undefined')window.dispatchEvent(new Event('apply-local-change'));
  return result as T;
}

export const errorText = (error: unknown) => error instanceof Error ? tr(error.message) : tr("Si è verificato un problema. Riprova.");

export const appPath = (id: string, rest = "") => "applications/" + encodeURIComponent(id) + rest;
export const docPath = (id: string, rest = "") => "documents/" + encodeURIComponent(id) + rest;
export const docFile = (id: string, download = false) => appUrl("api/" + docPath(id, "/file")) + (download ? "?download=1" : "");

export function storeUpload(file: File, kind: DocKind, name: string, id: string, baseId?: string, master=false) {
  const form = new FormData();
  form.set("file", file);
  form.set("kind", kind);
  form.set("name", name);
  form.set("id", id);
  if (baseId) form.set("baseId", baseId);
  if(master)form.set("master","1");
  return api<DocumentDetail>("documents", "POST", form);
}

export function asVersion({ body: _body, ...doc }: DocumentDetail): DocumentVersion {
  return doc;
}

export async function exportCsv() {
  const response = await fetch(appUrl("api/export"), { credentials: "same-origin", cache: "no-store", headers:{"X-Apply-Locale":language} });
  if (!response.ok || !response.headers.get("content-type")?.startsWith("text/csv")) {
    throw new Error(tr("Impossibile esportare le candidature. Riprova."));
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = response.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "apply-candidature.csv";
  document.documentElement.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
