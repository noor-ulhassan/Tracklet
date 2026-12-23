import "server-only";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { APP_NAME } from "@/lib/brand";
import { sendEmail } from "@/lib/email";
import { acceptPendingInvites, hasPendingInvite } from "@/server/membership";

const adminEmails = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

const openSignup = process.env.OPEN_SIGNUP === "true";


const trustedOrigins = [
  process.env.VERCEL && /localhost|127\.0\.0\.1/.test(process.env.BETTER_AUTH_URL ?? "") ? undefined : process.env.BETTER_AUTH_URL,
  process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`,
  process.env.VERCEL_BRANCH_URL && `https://${process.env.VERCEL_BRANCH_URL}`,
  process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`,
].filter((o): o is string => Boolean(o));

/** Who gets to create an account, and with which workspace role. */
async function resolveSignup(email: string): Promise<"admin" | "member"> {
  if (adminEmails.includes(email)) return "admin";
  // Only emails a mentor has added can sign up.
  if (openSignup || (await hasPendingInvite(email))) return "member";
  throw new APIError("FORBIDDEN", {
    message: "This email hasn't been added to a clan yet. Ask your mentor to add it, then try again.",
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
    // Skips a database lookup on most page loads. The app renews it while it is open.
    cookieCache: { enabled: true, maxAge: 15 * 60 },
  },
  databaseHooks: {
    session: {
      create: {
        // Someone added to ADMIN_EMAILS after they signed up becomes an admin the next time they sign in.
        after: async (session) => {
          const [u] = await db.select().from(schema.user).where(eq(schema.user.id, session.userId));
          if (u && u.role !== "admin" && adminEmails.includes(u.email.toLowerCase())) {
            await db.update(schema.user).set({ role: "admin" }).where(eq(schema.user.id, u.id));
          }
        },
      },
    },
    user: {
      create: {
        before: async (user) => {
          const email = user.email.trim().toLowerCase();
          const role = await resolveSignup(email);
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

