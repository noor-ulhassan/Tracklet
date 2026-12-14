# Tracklet

Mentorship workspace for Dev Weekends clans. Mentors assign tasks, review submissions, take attendance and keep notes on mentees. Mentees see what's next, log daily progress and send work for review.

## Commands

- `npm run dev`: starts Next.js. Without `DATABASE_URL` it uses embedded PGlite in `.data/` and migrates on boot.
- `npm run db:generate`: writes a SQL migration to `drizzle/` after changing `src/db/schema.ts`.
- `npm run db:migrate`: applies migrations to `DATABASE_URL` (runs automatically in the Vercel build).
- `npm run db:seed`: demo clan with mentors, mentees, tasks and sessions (local PGlite or `DATABASE_URL`). Stop the dev server first when using PGlite.
- `npx tsc --noEmit` and `npm run lint` before committing.

## Layout

- `src/db/schema.ts`: all tables. Roles: `user.role` is workspace-wide (`admin` | `member`); `membership.role` is per clan (`mentor` | `mentee`). Admins act as mentors in every clan.
- `src/server/session.ts`: `getViewer()`, `requireClan()`, `requireMentorPage()`, `requireAdminPage()` for pages; `assertClanRole()`, `assertAdmin()`, `assertSignedIn()` for actions.
- `src/server/actions/*`: every mutation. Each is a `"use server"` function wrapped in `run()` from `action-utils.ts`, validates input with zod, then checks access by loading the row and calling `assertClanRole` on its clan. Never trust a clan id or user id from the client without that check.
- `src/server/queries/*`: reads. `stats.ts` holds the shared vocabulary (buckets, overdue, attendance rate).
- `src/features/<role>/*`: page bodies. `src/app/(app)/*/page.tsx` stays thin: resolve the viewer, pick the feature component.
- `src/components/app/bits.tsx`: PageHeader, Panel, EmptyState, StatusPill, BucketPill, KindIcon, Avatar, Stat.
- `src/components/ui/*`: shadcn (radix-nova). Edit freely, they are ours.
- `src/lib/dates.ts`: everything date related. Due dates and log days are `YYYY-MM-DD` strings in the clan timezone (`APP_TIMEZONE`, default Asia/Karachi). Session times are real timestamps shown with `formatMeetingTime`.
- `src/lib/use-action.ts`: client hook to call an action with a pending flag and toast.

## Vocabulary

Assignment status → what people see:
`todo` "Not started", `in_progress` "In progress" (both in the "To do" bucket), `submitted` "With mentor", `changes_requested` "Needs another look", `done` "Done". Colours: mint, iris, coral, butter. Overdue is red (`text-late`).

Attendance: present, late (counts as attended), excused (left out of the rate), absent.

## UI rules

- Server components by default. Client components only for interaction, and they receive plain serialisable props.
- Type: headings use `font-heading` (Bricolage Grotesque), everything else Onest. Numbers use the `tabular` utility.
- Surfaces: page background is `paper`; content sits in `Panel` (white, border, `rounded-2xl`). Controls are `rounded-lg`. Prefer borders to shadows.
- Colour carries meaning only: pine for primary actions and current location, status tints for status. No gradients.
- Copy: sentence case, plain verbs, from the reader's side. Buttons say what happens ("Save attendance", "Send for review") and the toast echoes it ("Attendance saved"). Errors say how to fix the problem. Empty states say what will appear and how to make it happen.
- Don't: ALL-CAPS labels, emoji, exclamation marks, `→` appended to links, numbered markers on things that aren't steps, decorative motion.
- Responsive down to 360px. Every interactive element is reachable by keyboard with a visible focus ring.
