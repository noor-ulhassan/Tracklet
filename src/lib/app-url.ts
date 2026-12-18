import "server-only";
import { headers } from "next/headers";

/**
 * Public address for links we hand out (invites, reset links). Taken from the
 * request itself, so it is always the address the mentor is actually using.
 */
export async function appUrl(path = "") {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  let base: string;
  if (host) {
    const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
    base = `${h.get("x-forwarded-proto") ?? (local ? "http" : "https")}://${host}`;
  } else {
    base = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";
  }
  return `${base.replace(/\/$/, "")}${path}`;
}
