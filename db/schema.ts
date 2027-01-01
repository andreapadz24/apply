import { foreignKey, index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const workspaces = sqliteTable("career_workspaces", {
  ownerId: text("owner_id").primaryKey(),
});

export const applications = sqliteTable("applications", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull(),
  company: text("company").notNull(),
  role: text("role").notNull(),
  department: text("department"),
  jobUrl: text("job_url"),
  jobDescription: text("job_description"),
  overviewLayout: text("overview_layout"),
  appliedDate: text("applied_date"),
  country: text("country"),
  city: text("city"),
  workMode: text("work_mode"),
  workDetails: text("work_details"),
  employmentType: text("employment_type"),
  salaryKind: text("salary_kind"),
  salaryMin: real("salary_min"),
  salaryMax: real("salary_max"),
  currency: text("currency"),
  bonus: text("bonus"),
  equity: text("equity"),
  benefits: text("benefits"),
  compensationNotes: text("compensation_notes"),
  status: text("status"),
  lastUpdated: text("last_updated"),
  nextStep: text("next_step"),
  interviewAt: text("interview_at"),
  recruiterName: text("recruiter_name"),
  recruiterContact: text("recruiter_contact"),
  followUpDate: text("follow_up_date"),
  notes: text("notes"),
  logoDomain: text("logo_domain"),
  logoKey: text("logo_key"),
  everSent: integer("ever_sent", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at").notNull(),
  revision: integer("revision").notNull().default(0),
}, (table) => [index("applications_owner").on(table.ownerId, table.createdAt),uniqueIndex("applications_owner_id_unique").on(table.ownerId,table.id)]);

export const applicationAnswers = sqliteTable("application_answers", {
 id: text("id").primaryKey(),
 ownerId:text("owner_id").notNull(),
 applicationId:text("application_id").notNull(),
 title:text("title").notNull(),
 answer:text("answer").notNull(),
 state:text("state").notNull(),
 origin:text("origin").notNull(),
 position:integer("position").notNull(),
 createdAt:text("created_at").notNull(),
 updatedAt:text("updated_at").notNull(),
}, table=>[index("application_answers_order").on(table.ownerId,table.applicationId,table.position,table.id),foreignKey({columns:[table.ownerId,table.applicationId],foreignColumns:[applications.ownerId,applications.id]}).onDelete("cascade")]);

export const events = sqliteTable("application_events", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull(),
  applicationId: text("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  title: text("title"),
  note: text("note"),
  happenedAt: text("happened_at").notNull(),
  previousStatus: text("previous_status"),
  status: text("status"),
}, (table) => [index("events_application").on(table.applicationId, table.happenedAt)]);

export const documents = sqliteTable("document_versions", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull(),
  seriesId: text("series_id").notNull(),
  kind: text("kind").notNull(),
  name: text("name").notNull(),
  originalName: text("original_name").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  storageKey: text("storage_key"),
  body: text("body"),
  createdAt: integer("created_at").notNull(),
}, (table) => [index("documents_owner").on(table.ownerId, table.createdAt)]);

export const applicationDocuments = sqliteTable("application_documents", {
  applicationId: text("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
  documentId: text("document_id").notNull().references(() => documents.id, { onDelete: "restrict" }),
  slot: text("slot").notNull(),
}, (table) => [
  primaryKey({ columns: [table.applicationId, table.documentId] }),
  index("application_documents_version").on(table.documentId),
  uniqueIndex("application_documents_single_slot").on(table.applicationId, table.slot).where(sql`slot != 'other'`),
]);


/** Profile settings and portrait are kept per authenticated owner, never static assets. */
export const careerProfiles = sqliteTable("career_profiles", {
  ownerId: text("owner_id").primaryKey(),
  profileJson: text("profile_json").notNull(),
  revision: integer("revision").notNull().default(0),
  updatedAt: text("updated_at").notNull(),
  photoData: text("photo_data"),
  photoMime: text("photo_mime"),
  photoUpdatedAt: text("photo_updated_at"),
});

/** Small private PDF bytes, stored separately from list metadata; owner scope and cascade. */
export const documentInlineFiles = sqliteTable("document_inline_files", {
  documentId: text("document_id").primaryKey().references(() => documents.id, { onDelete:"cascade" }),
  ownerId: text("owner_id").notNull(),
  data: text("data").notNull(),
}, table=>[index("inline_files_owner").on(table.ownerId,table.documentId)]);
