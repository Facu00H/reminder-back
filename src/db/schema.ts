import { relations } from "drizzle-orm";
import {
	index,
	integer,
	primaryKey,
	sqliteTable,
	text,
} from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
	id: text("id").primaryKey(),
	email: text("email").notNull().unique(),
	name: text("name"),
	passwordHash: text("password_hash").notNull(),
	createdAt: text("created_at"),
});

export const families = sqliteTable("families", {
	id: text("id").primaryKey(),
	name: text("name").notNull(),
	createdAt: text("created_at"),
});

export const familyMembers = sqliteTable(
	"family_members",
	{
		userId: text("user_id")
			.notNull()
			.references(() => users.id),
		familyId: text("family_id")
			.notNull()
			.references(() => families.id),
		role: text("role").default("MEMBER"), // OWNER, ADMIN, MEMBER
		joinedAt: text("joined_at"),
	},
	(table) => [
		primaryKey({ columns: [table.userId, table.familyId] }),
		index("idx_members_user").on(table.userId),
		index("idx_members_family").on(table.familyId),
	],
);

export const invitations = sqliteTable(
	"invitations",
	{
		id: text("id").primaryKey(),
		familyId: text("family_id")
			.notNull()
			.references(() => families.id),
		email: text("email").notNull(),
		code: text("code").notNull().unique(),
		status: text("status").default("PENDING"), // PENDING, ACCEPTED, REJECTED
		expiresAt: text("expires_at").notNull(),
		createdAt: text("created_at"),
	},
	(table) => [
		index("idx_invitations_code").on(table.code),
		index("idx_invitations_email").on(table.email),
	],
);

export const profiles = sqliteTable(
	"profiles",
	{
		id: text("id").primaryKey(),
		familyId: text("family_id")
			.notNull()
			.references(() => families.id),
		name: text("name").notNull(),
		relation: text("relation"), // Relation to the family context (e.g. "Dad", "Mom")
		createdAt: text("created_at"),
	},
	(table) => [index("idx_profiles_family").on(table.familyId)],
);

export const documents = sqliteTable(
	"documents",
	{
		id: text("id").primaryKey(),
		profileId: text("profile_id")
			.notNull()
			.references(() => profiles.id),
		title: text("title").notNull(),
		docType: text("doc_type"),
		number: text("number"),
		issueDate: text("issue_date"),
		expirationDate: text("expiration_date").notNull(),
		daysBeforeNotify: integer("days_before_notify").default(30).notNull(),
		lastNotifiedAt: text("last_notified_at"),
		notifyHourLocal: integer("notify_hour_local"), // 0-23
		notifyTimezone: text("notify_timezone"),
		createdAt: text("created_at"),
		updatedAt: text("updated_at"),
	},
	(table) => [
		index("idx_documents_profile").on(table.profileId),
		index("idx_documents_exp").on(table.expirationDate),
	],
);

export const pushSubscriptions = sqliteTable(
	"push_subscriptions",
	{
		id: text("id").primaryKey(),
		userId: text("user_id")
			.notNull()
			.references(() => users.id),
		fcmToken: text("fcm_token").notNull(),
		platform: text("platform"),
		deviceName: text("device_name"),
		createdAt: text("created_at"),
		updatedAt: text("updated_at"),
	},
	(table) => [
		index("idx_push_user").on(table.userId),
		index("idx_push_token").on(table.fcmToken),
	],
);

// RELATIONS

export const usersRelations = relations(users, ({ many }) => ({
	familyMemberships: many(familyMembers),
	pushSubscriptions: many(pushSubscriptions),
}));

export const familiesRelations = relations(families, ({ many }) => ({
	members: many(familyMembers),
	profiles: many(profiles),
	invitations: many(invitations),
}));

export const familyMembersRelations = relations(familyMembers, ({ one }) => ({
	user: one(users, {
		fields: [familyMembers.userId],
		references: [users.id],
	}),
	family: one(families, {
		fields: [familyMembers.familyId],
		references: [families.id],
	}),
}));

export const invitationsRelations = relations(invitations, ({ one }) => ({
	family: one(families, {
		fields: [invitations.familyId],
		references: [families.id],
	}),
}));

export const profilesRelations = relations(profiles, ({ one, many }) => ({
	family: one(families, {
		fields: [profiles.familyId],
		references: [families.id],
	}),
	documents: many(documents),
}));

export const documentsRelations = relations(documents, ({ one }) => ({
	profile: one(profiles, {
		fields: [documents.profileId],
		references: [profiles.id],
	}),
}));

export const pushSubscriptionsRelations = relations(
	pushSubscriptions,
	({ one }) => ({
		user: one(users, {
			fields: [pushSubscriptions.userId],
			references: [users.id],
		}),
	}),
);
