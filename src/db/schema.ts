import { pgTable, text, timestamp, uuid, jsonb } from "drizzle-orm/pg-core";

export const projects = pgTable("projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  mcuFamily: text("mcu_family").notNull(),
  mcuPart: text("mcu_part").notNull(),
  boardRevision: text("board_revision").notNull().default("rev-1.0"),
  symptomSummary: text("symptom_summary").notNull(),
  status: text("status").notNull().default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const artifacts = pgTable("artifacts", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // firmware | schematic | datasheet | bus_log
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  contentPreview: text("content_preview").notNull(),
  metadata: jsonb("metadata").$type<Record<string, string | number | boolean>>().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const investigations = pgTable("investigations", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  mode: text("mode").notNull().default("simulated_preview"),
  status: text("status").notNull().default("completed"),
  agentTrace: jsonb("agent_trace")
    .$type<Array<{ agentId: string; stage: string; summary: string; confidenceNote: string }>>()
    .default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const diagnosticReports = pgTable("diagnostic_reports", {
  id: uuid("id").defaultRandom().primaryKey(),
  investigationId: uuid("investigation_id")
    .notNull()
    .references(() => investigations.id, { onDelete: "cascade" }),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  rootCauseTitle: text("root_cause_title").notNull(),
  observedEvidence: jsonb("observed_evidence").$type<string[]>().notNull().default([]),
  inferredHypothesis: text("inferred_hypothesis").notNull(),
  uncertaintyNotes: text("uncertainty_notes").notNull(),
  recommendedCorrection: text("recommended_correction").notNull(),
  verificationProcedure: jsonb("verification_procedure").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const inquiries = pgTable("inquiries", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  organization: text("organization").notNull().default(""),
  mcuFocus: text("mcu_focus").notNull().default("esp32"),
  message: text("message").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
