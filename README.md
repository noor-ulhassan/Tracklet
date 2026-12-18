# Tracklet

A small mentorship workspace for Dev Weekends clans. Mentors set tasks, review what comes back, take attendance at sessions and keep notes on each mentee. Mentees see what's due this week, log a line of progress each day and send their work for review.

Built because we needed somewhere to run our clan while Pathment couldn't host it. It covers the parts we actually use, and nothing else.

## What's in it

**For mentors**

- Overview of the clan: what's waiting for review, who is behind, who has gone quiet, what's due this week
- Tasks (assignment, reading, video, course, project) for the whole clan or picked mentees, with a brief, due date, points and a resource link
- Review queue: approve with points and feedback, or ask for changes
- Mentee records: tasks, daily logs, attendance history and private notes only mentors can read
- Sessions with a register (present, late, excused, absent) that works well on a phone
- Announcements for the clan, or for every clan when posted by an admin
- Invites by email, plus reset links you can hand to a mentee who is locked out

**For mentees**

- This week: what's next, the week ahead, and where each task stands
- A task page with the brief, a daily progress log and a conversation with mentors
- Progress: points, tasks done, on-time rate, attendance and a 16-week activity grid
- Sessions, the clan roster and announcements

**Roles.** A workspace has admins, who can create clans and act as a mentor in all of them. Inside a clan, each person is a mentor or a mentee. Signup is invite only: a mentor adds an email to the clan, and that person can then create an account (or joins straight away if they already have one).

## Run it locally

Needs Node 22 or newer. No database server: without `DATABASE_URL`, Tracklet uses an embedded Postgres (PGlite) stored in `.data/`.

```bash
npm install
cp .env.example .env.local   # then set BETTER_AUTH_SECRET
npm run db:seed              # optional demo data
npm run dev
```

Open http://localhost:3000. With the demo data, every account's password is `tracklet123`:

| Email | Role |
| --- | --- |
| `noor@demo.test` | Admin, mentor in Happy Hash Clan |
| `ayesha@demo.test` | Mentor |
| `areeba@demo.test` | Mentee |

Stop `npm run dev` before running `npm run db:seed` locally, since PGlite allows one process at a time. Seeding wipes the local database.

## Deploy on Vercel

1. Import this repository in Vercel.
2. In the project's **Storage** tab, add a **Neon** Postgres database and connect it to the project. This sets `DATABASE_URL`.
3. In **Settings > Environment Variables**, add:
   - `BETTER_AUTH_SECRET`: a long random string (`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`)
   - `ADMIN_EMAILS`: your mentors' emails, comma separated. Only these emails can become admins, and nobody else can sign up without the personal invite link a mentor generated for them.
4. Deploy. The build runs the database migrations first (`npm run vercel-build`).
5. Sign up with one of the admin emails, create your clan, then add mentors and mentees from the Mentees page.

Admin access is never given to a stranger: with `ADMIN_EMAILS` empty, only people a mentor has invited can sign up, so nobody could set up the first clan. Sign up with an admin email as soon as the site is live.

Using a custom domain? Set `BETTER_AUTH_URL` to it, for example `https://tracklet.devweekends.com`.

## Configuration

| Variable | Needed | What it does |
| --- | --- | --- |
| `DATABASE_URL` | On Vercel | Postgres connection string. Empty locally means embedded PGlite. |
| `BETTER_AUTH_SECRET` | Yes | Signs sessions. |
| `BETTER_AUTH_URL` | Custom domains | Public address of the site. Detected on Vercel otherwise. |
| `ADMIN_EMAILS` | Yes | The only emails that can become workspace admins. |
| `JOIN_CODE` | No | One shared code you post in the group. People a mentor added can sign up at `/signup` with their email plus this code, with no personal link needed. |
| `OPEN_SIGNUP` | No | `true` lets anyone sign up without an invite. |
| `RESEND_API_KEY`, `EMAIL_FROM` | No | Sends invite and password reset emails through Resend. Without them, Tracklet shows links for mentors to share. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | No | Adds "Continue with Google". Redirect URI: `<site>/api/auth/callback/google`. |
| `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_ORG_NAME` | No | Names shown in the app. Default Tracklet and Dev Weekends. |
| `NEXT_PUBLIC_APP_TIMEZONE` | No | Timezone for due dates and session times. Default `Asia/Karachi`. |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run lint`, `npm run typecheck` | ESLint and TypeScript |
| `npm run db:generate` | Writes a new SQL migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Applies migrations to `DATABASE_URL` (or local PGlite) |
| `npm run db:seed` | Demo data. Refuses to touch `DATABASE_URL` unless you add `-- --force`. |

## Stack

Next.js 16 (App Router, server actions), Postgres with Drizzle ORM, Better Auth, Tailwind CSS 4 and shadcn/ui. Conventions for working on the code are in [CLAUDE.md](CLAUDE.md).
