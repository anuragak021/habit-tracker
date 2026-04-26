import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { database } from "./database/index";
import { user, session, account, verification } from "./database/schema";
import { env } from "cloudflare:workers";

export const auth = betterAuth({
  database: drizzleAdapter(database, {
    provider: "sqlite",
    schema: { user, session, account, verification },
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },
  socialProviders: {
    google: {
      clientId: (env as any).GOOGLE_CLIENT_ID || "",
      clientSecret: (env as any).GOOGLE_CLIENT_SECRET || "",
    },
  },
  trustedOrigins: ["*"],
  secret: (env as any).BETTER_AUTH_SECRET || "habit-tracker-secret-key-change-in-prod",
  baseURL: (env as any).BETTER_AUTH_URL || undefined,
  basePath: "/api/auth",
});

export type Auth = typeof auth;
