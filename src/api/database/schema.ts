import { sqliteTable, integer, text, index } from "drizzle-orm/sqlite-core";

// ── Auth tables (better-auth managed) ─────────────────────────────────────────
export const user = sqliteTable("user", {
  id:            text("id").primaryKey(),
  name:          text("name").notNull(),
  email:         text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image:         text("image"),
  createdAt:     integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt:     integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const session = sqliteTable("session", {
  id:             text("id").primaryKey(),
  expiresAt:      integer("expires_at", { mode: "timestamp" }).notNull(),
  token:          text("token").notNull().unique(),
  createdAt:      integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt:      integer("updated_at", { mode: "timestamp" }).notNull(),
  ipAddress:      text("ip_address"),
  userAgent:      text("user_agent"),
  userId:         text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
});

export const account = sqliteTable("account", {
  id:                   text("id").primaryKey(),
  accountId:            text("account_id").notNull(),
  providerId:           text("provider_id").notNull(),
  userId:               text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken:          text("access_token"),
  refreshToken:         text("refresh_token"),
  idToken:              text("id_token"),
  accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp" }),
  refreshTokenExpiresAt:integer("refresh_token_expires_at", { mode: "timestamp" }),
  scope:                text("scope"),
  password:             text("password"),
  createdAt:            integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt:            integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const verification = sqliteTable("verification", {
  id:         text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value:      text("value").notNull(),
  expiresAt:  integer("expires_at", { mode: "timestamp" }).notNull(),
  createdAt:  integer("created_at", { mode: "timestamp" }),
  updatedAt:  integer("updated_at", { mode: "timestamp" }),
});

// ── App tables ─────────────────────────────────────────────────────────────────
export const habits = sqliteTable("habits", {
  id:        text("id").primaryKey(),
  userId:    text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  name:      text("name").notNull(),
  emoji:     text("emoji").default(""),
  order:     integer("order").notNull().default(0),
  targetMonths: text("target_months"), // JSON array of "YYYY-MM" or null for all
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
}, (t) => [index("habits_user_idx").on(t.userId)]);

export const habitLogs = sqliteTable("habit_logs", {
  id:      text("id").primaryKey(),
  userId:  text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  habitId: text("habit_id").notNull().references(() => habits.id, { onDelete: "cascade" }),
  date:    text("date").notNull(), // "2026-03-25"
  done:    integer("done", { mode: "boolean" }).notNull().default(false),
}, (t) => [
  index("habit_logs_user_date_idx").on(t.userId, t.date),
  index("habit_logs_habit_date_idx").on(t.habitId, t.date),
]);

export const todos = sqliteTable("todos", {
  id:        text("id").primaryKey(),
  userId:    text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  date:      text("date").notNull(),   // "2026-03-25"
  text:      text("text").notNull(),
  done:      integer("done", { mode: "boolean" }).notNull().default(false),
  order:     integer("order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (t) => [index("todos_user_date_idx").on(t.userId, t.date)]);
