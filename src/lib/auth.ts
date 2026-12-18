import "server-only";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { APP_NAME } from "@/lib/brand";
import { sendEmail } from "@/lib/email";
import { timingSafeEqual } from "node:crypto";
import { acceptPendingInvites, hasPendingInvite } from "@/server/membership";

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const adminEmails = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

const openSignup = process.env.OPEN_SIGNUP === "true";
/** Optional shared code. Lets invited people sign up without a personal link, as long as the code matches too. */
const joinCode = (process.env.JOIN_CODE ?? "").trim();


const trustedOrigins = [
  process.env.VERCEL && /localhost|127\.0\.0\.1/.test(process.env.BETTER_AUTH_URL ?? "") ? undefined : process.env.BETTER_AUTH_URL,
  process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`,
  process.env.VERCEL_BRANCH_URL && `https://${process.env.VERCEL_BRANCH_URL}`,
  process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`,
].filter((o): o is string => Boolean(o));

/** Who gets to create an account, and with which workspace role. */
async function resolveSignup(email: string, inviteToken: string | null, code: string | null): Promise<"admin" | "member"> {
  if (adminEmails.includes(email)) return "admin";
  if (openSignup) return "member";
  // Knowing an invited email is not enough: the secret link a mentor shared has to come with it.
  if (inviteToken && (await hasPendingInvite(email, inviteToken))) return "member";
  // Or: the email is on a mentor's list AND the person knows the shared join code.
  if (joinCode && code && safeEqual(code.trim(), joinCode) && (await hasPendingInvite(email))) return "member";
  if (joinCode && code && !safeEqual(code.trim(), joinCode)) {
    throw new APIError("FORBIDDEN", { message: "That join code isn't right. Check it with your mentor." });
  }
  throw new APIError("FORBIDDEN", {
    message: "Accounts are created from the invite link your mentor sent you. Ask them for it, then open it to sign up.",
  });
}

export const auth = betterAuth({
  appName: APP_NAME,
  // A leftover localhost address on a Vercel deploy would break sign-in; let Better Auth detect the host instead.
  baseURL: process.env.VERCEL && /localhost|127\.0\.0\.1/.test(process.env.BETTER_AUTH_URL ?? "") ? undefined : process.env.BETTER_AUTH_URL,
  trustedOrigins,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: `Reset your ${APP_NAME} password`,
        text: `Hi ${user.name},\n\nUse this link to choose a new password. It expires in one hour.\n\n${url}\n\nIf you didn't ask for this, you can ignore this email.`,
      });
    },
  },
  socialProviders:
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          },
        }
      : undefined,
  user: {
    additionalFields: {
      role: { type: "string", required: false, defaultValue: "member", input: false },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
    // Skips a database lookup on most page loads.
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user, ctx) => {
          const email = user.email.trim().toLowerCase();
          const role = await resolveSignup(email, ctx?.request?.headers.get("x-invite-token") ?? ctx?.headers?.get("x-invite-token") ?? null, ctx?.request?.headers.get("x-join-code") ?? ctx?.headers?.get("x-join-code") ?? null);
          return { data: { ...user, email, role } };
        },
        after: async (user) => {
          await acceptPendingInvites(user.id, user.email);
        },
      },
    },
  },
  plugins: [nextCookies()],
});

