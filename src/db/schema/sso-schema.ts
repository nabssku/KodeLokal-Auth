import { relations } from "drizzle-orm";
import {
  pgTable,
  text,
  boolean,
  jsonb,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { oauthClient, user } from "./auth-schema";
import {
  DEFAULT_APP_ROLES,
  type AppRoleDefinition,
  type CustomFieldDefinition,
} from "@/lib/custom-fields";

export const appConfig = pgTable("app_configs", {
  clientId: text("client_id")
    .primaryKey()
    .references(() => oauthClient.clientId, { onDelete: "cascade" }),
  slug: text("slug").notNull().unique(),
  tagline: text("tagline"),
  logoUrl: text("logo_url"),
  accentColor: text("accent_color").default("#5BA8DC").notNull(),
  allowSignUp: boolean("allow_sign_up").default(true).notNull(),
  allowGoogleAuth: boolean("allow_google_auth").default(true).notNull(),
  allowEmailPassword: boolean("allow_email_password").default(true).notNull(),
  defaultRole: text("default_role").default("member").notNull(),
  availableRoles: jsonb("available_roles")
    .$type<AppRoleDefinition[]>()
    .default(DEFAULT_APP_ROLES)
    .notNull(),
  customFields: jsonb("custom_fields")
    .$type<CustomFieldDefinition[]>()
    .default([])
    .notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const appUserProfile = pgTable(
  "app_user_profiles",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    clientId: text("client_id")
      .notNull()
      .references(() => oauthClient.clientId, { onDelete: "cascade" }),
    data: jsonb("data")
      .$type<Record<string, string | number | boolean>>()
      .default({})
      .notNull(),
    completedAt: timestamp("completed_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("appUserProfile_userId_clientId_uidx").on(
      table.userId,
      table.clientId,
    ),
    index("appUserProfile_clientId_idx").on(table.clientId),
  ],
);

export const appUserRole = pgTable(
  "app_user_roles",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    clientId: text("client_id")
      .notNull()
      .references(() => oauthClient.clientId, { onDelete: "cascade" }),
    role: text("role").notNull(),
    assignedBy: text("assigned_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("appUserRole_userId_clientId_uidx").on(
      table.userId,
      table.clientId,
    ),
    index("appUserRole_clientId_idx").on(table.clientId),
  ],
);

export const auditLog = pgTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    actorUserId: text("actor_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    clientId: text("client_id"),
    action: text("action").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("auditLog_createdAt_idx").on(table.createdAt),
    index("auditLog_actorUserId_idx").on(table.actorUserId),
  ],
);

export const appConfigRelations = relations(appConfig, ({ one }) => ({
  oauthClient: one(oauthClient, {
    fields: [appConfig.clientId],
    references: [oauthClient.clientId],
  }),
}));

export const appUserProfileRelations = relations(
  appUserProfile,
  ({ one }) => ({
    user: one(user, {
      fields: [appUserProfile.userId],
      references: [user.id],
    }),
    oauthClient: one(oauthClient, {
      fields: [appUserProfile.clientId],
      references: [oauthClient.clientId],
    }),
  }),
);

export const appUserRoleRelations = relations(appUserRole, ({ one }) => ({
  user: one(user, {
    fields: [appUserRole.userId],
    references: [user.id],
  }),
  oauthClient: one(oauthClient, {
    fields: [appUserRole.clientId],
    references: [oauthClient.clientId],
  }),
}));

export const adminApiToken = pgTable(
  "admin_api_tokens",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    prefix: text("prefix").notNull(),
    scopes: text("scopes").array().notNull(),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at").notNull(),
    revokedAt: timestamp("revoked_at"),
    lastUsedAt: timestamp("last_used_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("adminApiToken_createdBy_idx").on(table.createdBy)],
);
