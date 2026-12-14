/** Product name shown across the app. Change it here to rename everything. */
export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME ?? "Tracklet";
/** The community running the clans. */
export const ORG_NAME = process.env.NEXT_PUBLIC_ORG_NAME ?? "Dev Weekends";
/** Dates and session times render in this zone, not the server's. */
export const APP_TIMEZONE = process.env.NEXT_PUBLIC_APP_TIMEZONE ?? "Asia/Karachi";

export function appUrl(path = "") {
  const base =
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000");
  return `${base.replace(/\/$/, "")}${path}`;
}
