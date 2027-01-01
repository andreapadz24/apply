import { tr, intlLocale } from "./i18n";
export const STATUS = {
  draft: { get label(){return tr("Da candidarsi");}, tone: "gray" },
  sent: { get label(){return tr("Candidatura inviata");}, tone: "blue" },
  review: { get label(){return tr("In valutazione");}, tone: "lilac" },
  assessment: { get label(){return tr("Test o assessment");}, tone: "orange" },
  interview: { get label(){return tr("Colloquio");}, tone: "sky" },
  offer: { get label(){return tr("Offerta ricevuta");}, tone: "green" },
  rejected: { get label(){return tr("Rifiutata");}, tone: "red" },
  withdrawn: { get label(){return tr("Ritirata");}, tone: "slate" },
} as const;

export type Status = keyof typeof STATUS;
export const STATUSES = Object.keys(STATUS) as Status[];
export const ACTIVE: Status[] = ["sent", "review", "assessment", "interview"];
export const SENT: Status[] = [...ACTIVE, "offer", "rejected"];
export const CLOSED: Status[] = ["offer", "rejected", "withdrawn"];

export const WORK = { get remote(){return tr("Full remote");}, get hybrid(){return tr("Ibrido");}, get onsite(){return tr("In presenza");} } as const;
export type WorkMode = keyof typeof WORK;
export const WORK_MODES = Object.keys(WORK) as WorkMode[];

export const DOC_TYPES = { get cv(){return tr("Curriculum");}, get cover(){return tr("Cover letter");}, get other(){return tr("Altro documento");} } as const;
export type DocKind = keyof typeof DOC_TYPES;
export const DOC_KINDS = Object.keys(DOC_TYPES) as DocKind[];

export const EVENT_TYPES = {
  get sent(){return tr("Invio candidatura");},
  get reply(){return tr("Risposta ricevuta");},
  get assessment(){return tr("Assessment");},
  get interview(){return tr("Colloquio");},
  get follow_up(){return tr("Follow-up");},
  get offer(){return tr("Offerta di lavoro");},
  get note(){return tr("Nota");},
} as const;
export type EventKind = keyof typeof EVENT_TYPES;
export const EVENT_KINDS = Object.keys(EVENT_TYPES) as EventKind[];

export const CURRENCY_CODES = ["EUR", "USD", "GBP", "CHF", "CAD", "AUD", "SEK", "DKK", "NOK", "PLN", "JPY", "INR", "SGD", "AED", "NZD", "CZK", "HKD", "MXN", "BRL", "ZAR", "CNY", "RON", "HUF", "ILS", "KRW", "SAR", "TRY"] as const;
export const FILE_LIMIT = 15 * 1024 * 1024;
export const LOGO_LIMIT = 2 * 1024 * 1024;
export const FOLLOW_UP_DAYS = 7;

export const APPLICATION_FIELDS = [
  "company", "role", "department", "jobUrl", "jobDescription", "overviewLayout", "appliedDate",
  "country", "city", "workMode", "workDetails", "employmentType",
  "salaryKind", "salaryMin", "salaryMax", "currency", "bonus", "equity", "benefits",
  "compensationNotes", "status", "nextStep", "interviewAt", "recruiterName",
  "recruiterContact", "followUpDate", "notes", "logoDomain",
] as const;
export type ApplicationField = typeof APPLICATION_FIELDS[number];

export type ApplicationInput = {
  company: string;
  role: string;
  department: string | null;
  jobUrl: string | null;
  jobDescription: string | null;
  overviewLayout: string | null;
  appliedDate: string | null;
  country: string | null;
  city: string | null;
  workMode: WorkMode | null;
  workDetails: string | null;
  employmentType: string | null;
  salaryKind: "unknown" | "single" | "range" | null;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string | null;
  bonus: string | null;
  equity: string | null;
  benefits: string | null;
  compensationNotes: string | null;
  status: Status | null;
  nextStep: string | null;
  interviewAt: string | null;
  recruiterName: string | null;
  recruiterContact: string | null;
  followUpDate: string | null;
  notes: string | null;
  logoDomain: string | null;
};

export type Attachment = { id: string; kind: DocKind };
export type Application = ApplicationInput & {
  id: string;
  lastUpdated: string | null;
  createdAt: number;
  revision: number;
  everSent: boolean;
  hasLogo: boolean;
  attachments: Attachment[];
};
export type ApplicationSummary = Omit<Application, "jobDescription" | "notes" | "benefits" | "overviewLayout">;
export const isOpportunity = (a: Pick<ApplicationSummary,"everSent"|"appliedDate">) => !a.everSent && !a.appliedDate;
export function opportunityRank(a: Pick<ApplicationSummary,"nextStep">) { const m = a.nextStep?.match(/^Priorità (\d+) · /); return m ? Number(m[1]) : 999; }

export type DocumentVersion = {
  id: string;
  seriesId: string;
  kind: DocKind;
  name: string;
  originalName: string;
  mime: string;
  size: number;
  createdAt: number;
  written: boolean;
  usedBy: string[];
};
export type DocumentDetail = DocumentVersion & { body: string | null };

export type TimelineEvent = {
  id: string;
  type: EventKind | "status";
  title: string | null;
  note: string | null;
  happenedAt: string;
  previousStatus: Status | null;
  status: Status | null;
};
export type AnswerState = "draft" | "submitted" | "unknown";
export type ApplicationAnswer = {id:string;title:string;answer:string;state:AnswerState;origin:"manual"|"agent";position:number;createdAt:string;updatedAt:string};
export type ApplicationDetail = { application: Application; events: TimelineEvent[]; answers: ApplicationAnswer[] };
export type Workspace = { applications: ApplicationSummary[]; documents: DocumentVersion[] };
export type Profile = { name: string; email: string };

export const STATUS_NONE = { get label(){return tr("Senza stato");}, tone: "gray" } as const;
export const statusInfo = (value: Status | null) => (value ? STATUS[value] : null) ?? STATUS_NONE;

const wallClock = new Intl.DateTimeFormat("en-CA", {
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

// Legacy helper name; the standalone edition uses the local OS timezone.
export function romeNow(value = new Date()) {
  const part = Object.fromEntries(wallClock.formatToParts(value).map(({ type, value }) => [type, value]));
  return `${part.year}-${part.month}-${part.day}T${part.hour}:${part.minute}`;
}

const shortDate = () => new Intl.DateTimeFormat(intlLocale(), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fullDate = () => new Intl.DateTimeFormat(intlLocale(), { weekday: "long", day: "numeric", month: "long", year: "numeric" });

export function formatDay(value: string | null) {
  if (!value) return "—";
  const date=new Date(value.slice(0,10)+"T12:00:00Z");
  return Number.isFinite(date.getTime())?shortDate().format(date):"—";
}
export function formatMoment(value: string) {
  const parsed = value.endsWith("Z") ? new Date(value) : null;
  if(parsed && !Number.isFinite(parsed.getTime()))return "—";
  const wall = parsed ? romeNow(parsed) : value;
  return wall.length > 10 ? formatDay(wall) + " · " + wall.slice(11, 16) : formatDay(wall);
}
export function todayLabel(date: Date) {
  const value = fullDate().format(date);
  return value.charAt(0).toUpperCase() + value.slice(1);
}
export function daysSince(value: string, today: string) {
  const date = value.endsWith("Z") ? romeNow(new Date(value)) : value;
  return (Date.parse(today.slice(0, 10)) - Date.parse(date.slice(0, 10))) / 86400000;
}

type Salary = Pick<ApplicationInput, "salaryKind" | "salaryMin" | "salaryMax" | "currency">;

export function formatSalary({ salaryKind, salaryMin, salaryMax, currency }: Salary) {
  if (salaryKind === "unknown" || (salaryMin == null && salaryMax == null)) return tr("RAL non dichiarata");
  const fmt = new Intl.NumberFormat(intlLocale(), { maximumFractionDigits: 2 });
  const symbol = currency === "EUR" ? "€" : currency === "USD" ? "$" : currency === "GBP" ? "£" : currency;
  const amount = (value: number) => fmt.format(value);
  const number = salaryMin != null && salaryMax != null && salaryMin !== salaryMax
    ? amount(salaryMin) + "–" + amount(salaryMax)
    : amount(salaryMin ?? salaryMax!);
  const modifier = (salaryKind === "range" && salaryMin == null) ? tr("Fino a ") : (salaryKind === "range" && salaryMax == null) ? tr("Da ") : "";
  return modifier + (symbol ? symbol + " " : "") + number;
}

export function workLabel(app: Pick<ApplicationInput, "workMode" | "workDetails">, long = false) {
  return long && app.workDetails ? app.workDetails : app.workMode ? WORK[app.workMode] : app.workDetails || tr("Modalità non indicata");
}

export function fileLabel(doc: Pick<DocumentVersion, "mime" | "originalName">) {
  const extension = doc.originalName.split(".").pop()?.toUpperCase();
  return doc.mime === "application/pdf" ? "PDF" : extension && extension.length <= 6 ? extension : tr("File");
}

export function fileSize(bytes: number) {
  const format = new Intl.NumberFormat(intlLocale(), { maximumFractionDigits: 1 });
  return bytes >= 1024 * 1024 ? format.format(bytes / (1024 * 1024)) + " MB" : format.format(Math.max(0.1, bytes / 1024)) + " KB";
}
