export type Bindings = {
	DB: D1Database;
	FCM_SERVER_KEY?: string; // Legacy, can be removed later
	FIREBASE_PROJECT_ID: string;
	FIREBASE_CLIENT_EMAIL: string;
	FIREBASE_PRIVATE_KEY: string;
	JWT_SECRET: string;
};

export type Variables = {
	userId: string;
};

export type AppEnv = { Bindings: Bindings; Variables: Variables };
