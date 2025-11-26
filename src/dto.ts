import { z } from "zod";

// --- Auth ---

export const RegisterSchema = z.object({
	email: z.string().email(),
	password: z.string().min(6),
	name: z.string().optional(),
});

export const LoginSchema = z.object({
	email: z.string().email(),
	password: z.string(),
});

export type RegisterDTO = z.infer<typeof RegisterSchema>;
export type LoginDTO = z.infer<typeof LoginSchema>;

// --- Families ---

export const FamilyCreateSchema = z.object({
	name: z.string().min(1),
});

export const InvitationCreateSchema = z.object({
	email: z.string().email(),
});

export const InvitationAcceptSchema = z.object({
	code: z.string().min(1),
});

export type FamilyCreateDTO = z.infer<typeof FamilyCreateSchema>;
export type InvitationCreateDTO = z.infer<typeof InvitationCreateSchema>;

// --- Profiles ---

export const ProfileCreateSchema = z.object({
	familyId: z.string().uuid(),
	name: z.string().min(1),
	relation: z.string().optional(),
});

export type ProfileCreateDTO = z.infer<typeof ProfileCreateSchema>;

// --- Documents ---

export const DocumentCreateSchema = z.object({
	profileId: z.string().uuid(),
	title: z.string().min(1),
	docType: z.string().optional(),
	number: z.string().optional(),
	issueDate: z.string().optional(), // ISO date string
	expirationDate: z.string(), // ISO date string
	daysBeforeNotify: z.number().int().optional(),
	notifyHourLocal: z.number().int().min(0).max(23).optional(),
	notifyTimezone: z.string().optional(),
});

export const DocumentUpdateSchema = z.object({
	title: z.string().optional(),
	docType: z.string().optional(),
	number: z.string().optional(),
	issueDate: z.string().optional(),
	expirationDate: z.string().optional(),
	daysBeforeNotify: z.number().int().optional(),
	notifyHourLocal: z.number().int().min(0).max(23).optional(),
	notifyTimezone: z.string().optional(),
});

export type DocumentCreateDTO = z.infer<typeof DocumentCreateSchema>;
export type DocumentUpdateDTO = z.infer<typeof DocumentUpdateSchema>;

// --- Push ---

export const PushSubscriptionSchema = z.object({
	fcmToken: z.string().min(1),
	platform: z.string().optional(),
	deviceName: z.string().optional(),
});

export type PushSubscriptionDTO = z.infer<typeof PushSubscriptionSchema>;

// --- Params ---

export const ParamIdSchema = z.object({
	id: z.string(),
});

export const ParamProfileIdSchema = z.object({
	profileId: z.string(),
});

export const ParamFamilyIdSchema = z.object({
	familyId: z.string(),
});
