import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { database } from "./database/index";
import { user, session, account, verification } from "./database/schema";
import { env } from "cloudflare:workers";

// PBKDF2 via Web Crypto API — fast enough for Cloudflare Workers' CPU limits
async function hashPassword(password: string): Promise<string> {
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 50000, hash: "SHA-256" }, key, 256);
  const combined = new Uint8Array(16 + 32);
  combined.set(salt);
  combined.set(new Uint8Array(bits), 16);
  return btoa(String.fromCharCode(...combined));
}

async function verifyPassword({ hash, password }: { hash: string; password: string }): Promise<boolean> {
  const enc = new TextEncoder();
  const combined = Uint8Array.from(atob(hash), c => c.charCodeAt(0));
  const salt = combined.slice(0, 16);
  const stored = combined.slice(16);
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 50000, hash: "SHA-256" }, key, 256);
  const derived = new Uint8Array(bits);
  return stored.length === derived.length && stored.every((b, i) => b === derived[i]);
}

export const auth = betterAuth({
  database: drizzleAdapter(database, {
    provider: "sqlite",
    schema: { user, session, account, verification },
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    password: {
      hash: hashPassword,
      verify: verifyPassword,
    },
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
