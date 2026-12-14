/**
 * Demo data: two clans, mentors, mentees, tasks in every state, daily logs,
 * reviews, sessions with registers, announcements. Dates are relative to today
 * so the demo always looks current. Every account's password is "tracklet123".
 *
 *   npm run db:seed            (local PGlite; stop the dev server first)
 *   npm run db:seed -- --force (against DATABASE_URL: wipes that database)
 */
import { hashPassword } from "better-auth/crypto";
import { sql } from "drizzle-orm";
import { db } from "../src/db";
import { runMigrations } from "../src/db/migrate";
import * as s from "../src/db/schema";
import { addDays, today, zonedToDate } from "../src/lib/dates";
import { newId, newToken } from "../src/lib/id";

const PASSWORD = "tracklet123";
const T = today();
const day = (offset: number) => addDays(T, offset);
const NOW = Date.now();
// Past events can't land later today than right now.
const at = (offset: number, time = "12:00") => {
  const d = zonedToDate(`${day(offset)}T${time}`);
  return offset <= 0 && d.getTime() > NOW ? new Date(NOW - 45 * 60_000) : d;
};

// Small deterministic random so every seed run looks the same.
let state = 42;
const rand = () => ((state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];

async function main() {
  if (process.env.DATABASE_URL && !process.argv.includes("--force")) {
    console.error("DATABASE_URL is set. Seeding wipes that database. Re-run with --force if you mean it.");
    process.exit(1);
  }
  await runMigrations();
  await db.execute(sql`truncate table "user", "session", "account", "verification", "clan", "notification" cascade`);

  const hash = await hashPassword(PASSWORD);
  async function person(
    name: string,
    email: string,
    extra: Partial<typeof s.user.$inferInsert> = {},
  ) {
    const id = newId(24);
    await db.insert(s.user).values({ id, name, email, emailVerified: true, createdAt: at(-40), ...extra });
    await db.insert(s.account).values({ id: newId(24), accountId: id, providerId: "credential", userId: id, password: hash });
    return { id, name };
  }

  /* ---------------------------------------------------------- people -- */
  const noor = await person("Noor ul Hassan", "noor@demo.test", {
    role: "admin",
    headline: "Mentor, Dev Weekends",
    github: "noor-ulhassan",
    city: "Lahore",
  });
  const ayesha = await person("Ayesha Khan", "ayesha@demo.test", { headline: "Frontend engineer", github: "ayeshakhan", city: "Karachi" });
  const hamza = await person("Hamza Ali", "hamza@demo.test", { headline: "Backend engineer, open source maintainer", city: "Islamabad" });
  const fahad = await person("Fahad Qureshi", "fahad@demo.test", { headline: "Platform engineer", city: "Lahore" });

  const menteeData: [string, string, string, string][] = [
    ["Areeba Fatima", "areeba@demo.test", "BSCS, FAST Lahore, 6th semester", "areebaf"],
    ["Bilal Ahmed", "bilal@demo.test", "Self-taught, moving from support to dev", "bilal-dev"],
    ["Zainab Noor", "zainab@demo.test", "BSSE, NUST, final year", "zainabnoor"],
    ["Usman Tariq", "usman@demo.test", "Junior developer at a Lahore agency", "usmantariq"],
    ["Hira Siddiqui", "hira@demo.test", "BSCS, UET, 4th semester", "hiras"],
    ["Saad Malik", "saad@demo.test", "BS Data Science, ITU", "saadmalik"],
  ];
  const mentees: { id: string; name: string }[] = [];
  for (const [name, email, headline, github] of menteeData) {
    mentees.push(await person(name, email, { headline, github, city: pick(["Lahore", "Karachi", "Islamabad", "Faisalabad"]) }));
  }
  const [areeba, bilal, zainab, usman, hira, saad] = mentees;

  const bandits: { id: string; name: string }[] = [];
  for (const [name, email] of [
    ["Maryam Javed", "maryam@demo.test"],
    ["Ali Raza", "ali@demo.test"],
    ["Sana Iqbal", "sana@demo.test"],
  ]) {
    bandits.push(await person(name, email, { headline: "Backend track mentee" }));
  }

  /* ----------------------------------------------------------- clans -- */
  const [hash1] = await db
    .insert(s.clan)
    .values({
      name: "Happy Hash Clan",
      slug: "happy-hash-clan",
      track: "Full Stack AI Engineering",
      description:
        "Weekend fellowship for full stack developers moving into AI engineering. We ship one real project a month and meet every Saturday at 8 pm.",
      createdById: noor.id,
      createdAt: at(-40),
    })
    .returning();
  const [byte] = await db
    .insert(s.clan)
    .values({
      name: "Byte Bandits",
      slug: "byte-bandits",
      track: "Backend Engineering",
      description: "APIs, databases and deployment, from first endpoint to production.",
      createdById: noor.id,
      createdAt: at(-30),
    })
    .returning();

  const join = (clanId: string, userId: string, role: s.ClanRole) =>
    db.insert(s.membership).values({ clanId, userId, role, joinedAt: at(-35) });
  for (const m of [noor, ayesha, hamza]) await join(hash1.id, m.id, "mentor");
  for (const m of mentees) await join(hash1.id, m.id, "mentee");
  await join(byte.id, fahad.id, "mentor");
  for (const m of bandits) await join(byte.id, m.id, "mentee");

  await db.insert(s.invite).values({
    clanId: hash1.id,
    email: "newmentee@demo.test",
    role: "mentee",
    token: newToken(),
    invitedById: ayesha.id,
    createdAt: at(-1),
  });

  /* ----------------------------------------------------------- tasks -- */
  async function addTask(
    clanId: string,
    data: Omit<typeof s.task.$inferInsert, "clanId">,
    dueOffset: number,
    plans: [ { id: string; name: string }, s.AssignmentStatus ][],
    reviewer: { id: string },
  ) {
    const created = at(dueOffset - 10, "10:00");
    const [t] = await db
      .insert(s.task)
      .values({ ...data, clanId, dueDate: day(dueOffset), createdById: reviewer.id, createdAt: created })
      .returning();

    for (const [mentee, status] of plans) {
      const started = status !== "todo" ? at(dueOffset - 9 + Math.floor(rand() * 2), "21:00") : null;
      const sentOffset = Math.min(dueOffset + (rand() < 0.15 ? 1 : -1), 0);
      const submitted = status === "submitted" || status === "changes_requested" || status === "done" ? at(sentOffset, "23:10") : null;
      const completed = status === "done" ? at(Math.min(sentOffset + 1, 0), "11:30") : null;
      const repo = `https://github.com/${mentee.name.split(" ")[0].toLowerCase()}/${t.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "")}`;
      const [a] = await db
        .insert(s.assignment)
        .values({
          taskId: t.id,
          menteeId: mentee.id,
          status,
          createdAt: created,
          startedAt: started,
          submittedAt: submitted,
          completedAt: completed,
          submissionUrl: submitted && (t.kind === "assignment" || t.kind === "project") ? repo : null,
          submissionNote: submitted ? pick(SUBMIT_NOTES) : null,
          pointsAwarded: status === "done" ? t.points - (rand() < 0.3 ? 2 : 0) : null,
          reviewedById: status === "done" || status === "changes_requested" ? reviewer.id : null,
          reviewedAt: completed ?? (status === "changes_requested" ? at(sentOffset + 1, "12:00") : null),
        })
        .returning();

      if (started) {
        await db.insert(s.activity).values({ assignmentId: a.id, authorId: mentee.id, kind: "started", createdAt: started });
        // A few days of logs between starting and sending (or today).
        const first = dueOffset - 9;
        const last = submitted ? sentOffset : 0;
        for (let d = first; d <= last; d++) {
          if (rand() < 0.55) {
            await db
              .insert(s.progressLog)
              .values({ assignmentId: a.id, day: day(d), note: pick(LOG_NOTES), minutes: pick([30, 45, 60, 90, 120]), createdAt: at(d, "22:00") })
              .onConflictDoNothing();
          }
        }
      }
      if (submitted) {
        await db.insert(s.activity).values({ assignmentId: a.id, authorId: mentee.id, kind: "submitted", body: a.submissionNote, createdAt: submitted });
      }
      if (status === "changes_requested") {
        await db.insert(s.activity).values({
          assignmentId: a.id,
          authorId: reviewer.id,
          kind: "changes_requested",
          body: "Good start. The layout breaks below 400px and the contact form doesn't validate emails. Fix those two and send it again.",
          createdAt: at(sentOffset + 1, "12:00"),
        });
        await db.insert(s.activity).values({
          assignmentId: a.id,
          authorId: mentee.id,
          kind: "comment",
          body: "Thanks, on it. Should I use a library for validation or write it myself?",
          createdAt: at(sentOffset + 1, "15:40"),
        });
      }
      if (status === "done") {
        await db.insert(s.activity).values({
          assignmentId: a.id,
          authorId: reviewer.id,
          kind: "approved",
          body: pick(APPROVALS),
          createdAt: completed!,
        });
      }
    }
    return t;
  }

  const all = (status: s.AssignmentStatus) => mentees.map((m) => [m, status] as [typeof m, s.AssignmentStatus]);

  await addTask(
    hash1.id,
    {
      title: "Git and GitHub workflow",
      kind: "reading",
      points: 5,
      estimateHours: 2,
      resourceUrl: "https://docs.github.com/en/get-started/using-git/about-git",
      brief: "- Read about branches, commits and pull requests\n- Set up SSH keys on your machine\n- Practise a feature branch and open a PR on your own repo",
      deliverable: "A short note on what you practised",
    },
    -12,
    [...all("done").slice(0, 5), [saad, "in_progress"]],
    hamza,
  );

  await addTask(
    hash1.id,
    {
      title: "TypeScript basics",
      kind: "video",
      points: 10,
      estimateHours: 3,
      resourceUrl: "https://www.typescriptlang.org/docs/handbook/typescript-in-5-minutes.html",
      brief: "Watch the walkthrough and code along.\n\n- Types, interfaces and unions\n- Narrowing\n- Generics with a small example of your own",
      deliverable: "A gist with your practice file",
    },
    -5,
    [[areeba, "done"], [bilal, "done"], [zainab, "done"], [usman, "submitted"], [hira, "in_progress"], [saad, "todo"]],
    ayesha,
  );

  await addTask(
    hash1.id,
    {
      title: "Portfolio site v1",
      kind: "assignment",
      points: 20,
      estimateHours: 8,
      brief:
        "Build a one-page portfolio you'd be happy to send a recruiter.\n\n- About section in your own words\n- Two projects with links and screenshots\n- Contact form that validates input\n- Works on a phone",
      deliverable: "Deployed link and the GitHub repo",
    },
    -2,
    [[areeba, "submitted"], [bilal, "changes_requested"], [zainab, "done"], [usman, "in_progress"], [hira, "submitted"], [saad, "todo"]],
    ayesha,
  );

  await addTask(
    hash1.id,
    {
      title: "ReactJS reading: Thinking in React",
      kind: "reading",
      points: 10,
      estimateHours: 2,
      resourceUrl: "https://react.dev/learn/thinking-in-react",
      brief: "Read it once end to end, then rebuild the example without looking.",
      deliverable: "Three things that changed how you think about components",
    },
    2,
    [[areeba, "in_progress"], [bilal, "todo"], [zainab, "submitted"], [usman, "todo"], [hira, "todo"], [saad, "todo"]],
    noor,
  );

  await addTask(
    hash1.id,
    {
      title: "GSoC x 8h",
      kind: "assignment",
      points: 10,
      estimateHours: 4,
      brief:
        "- Go through the OWASP cvl-lite CLI and get it running locally\n- Pick an organization from last year's GSoC list and read its contributor guide\n- Find one good first issue you could take",
      deliverable: "A short write-up in a gist: the org, the issue, and your plan",
    },
    6,
    [[areeba, "todo"], [bilal, "in_progress"], [zainab, "todo"], [usman, "todo"], [hira, "todo"], [saad, "todo"]],
    hamza,
  );

  await addTask(
    hash1.id,
    {
      title: "AI engineering: build a RAG chatbot",
      kind: "project",
      points: 40,
      estimateHours: 12,
      brief:
        "Build a chatbot that answers questions from a set of documents you choose.\n\n- Chunk and embed the documents\n- Retrieve the top matches for each question\n- Cite which document each answer came from\n- Write down where it fails",
      deliverable: "GitHub repo with a README and a two-minute demo video",
    },
    13,
    [[areeba, "todo"], [bilal, "todo"], [zainab, "in_progress"], [usman, "todo"], [hira, "todo"], [saad, "todo"]],
    noor,
  );

  const banditsAll = (status: s.AssignmentStatus) => bandits.map((m) => [m, status] as [typeof m, s.AssignmentStatus]);
  await addTask(
    byte.id,
    { title: "SQL joins practice", kind: "assignment", points: 10, estimateHours: 3, brief: "- Inner, left and full joins\n- Write ten queries against the sample schema", deliverable: "A repo with your queries" },
    -1,
    [[bandits[0], "done"], [bandits[1], "submitted"], [bandits[2], "in_progress"]],
    fahad,
  );
  await addTask(
    byte.id,
    { title: "REST API with Express and Postgres", kind: "project", points: 30, estimateHours: 10, brief: "CRUD API for a reading list with validation and tests.", deliverable: "Deployed API and the repo" },
    4,
    banditsAll("todo"),
    fahad,
  );

  /* -------------------------------------------------------- sessions -- */
  // Weekly sync on Saturdays at 8 pm, clan time. Today minus 2 is the latest Saturday in the demo.
  const syncs = [-23, -16, -9, -2];
  const register: Record<string, s.AttendanceStatus[]> = {
    [areeba.id]: ["present", "present", "present", "present"],
    [bilal.id]: ["present", "late", "present", "present"],
    [zainab.id]: ["present", "present", "excused", "present"],
    [usman.id]: ["late", "present", "absent", "present"],
    [hira.id]: ["present", "absent", "present", "late"],
    [saad.id]: ["absent", "present", "absent", "absent"],
  };
  for (const [i, offset] of syncs.entries()) {
    const [m] = await db
      .insert(s.meeting)
      .values({
        clanId: hash1.id,
        title: "Weekly sync",
        startsAt: at(offset, "20:00"),
        durationMinutes: 60,
        location: "https://meet.google.com/abc-defg-hij",
        agenda: "- Wins from the week\n- Blockers, one minute each\n- Walkthrough of one mentee's project",
        createdById: ayesha.id,
      })
      .returning();
    if (offset === -2) continue; // the latest register hasn't been taken yet
    for (const mentee of mentees) {
      await db.insert(s.attendance).values({
        meetingId: m.id,
        userId: mentee.id,
        status: register[mentee.id][i],
        note: register[mentee.id][i] === "excused" ? "University exam" : null,
        markedById: ayesha.id,
        markedAt: at(offset, "21:05"),
      });
    }
  }
  await db.insert(s.meeting).values([
    {
      clanId: hash1.id,
      title: "Workshop: prompt engineering basics",
      startsAt: at(2, "21:00"),
      durationMinutes: 90,
      location: "https://meet.google.com/xyz-abcd-efg",
      agenda: "Hamza walks through prompting patterns for the RAG project. Bring one question you couldn't answer.",
      createdById: hamza.id,
    },
    {
      clanId: hash1.id,
      title: "Weekly sync",
      startsAt: at(5, "20:00"),
      durationMinutes: 60,
      location: "https://meet.google.com/abc-defg-hij",
      agenda: "- Portfolio demos\n- GSoC org picks",
      createdById: ayesha.id,
    },
    {
      clanId: byte.id,
      title: "Code review hour",
      startsAt: at(3, "19:00"),
      durationMinutes: 60,
      location: "Discord, #byte-bandits",
      createdById: fahad.id,
    },
  ]);

  /* --------------------------------------------------- announcements -- */
  await db.insert(s.announcement).values([
    {
      clanId: null,
      authorId: noor.id,
      title: "Winter fellowship is underway",
      body: "Welcome to everyone who joined this intake. Keep your daily progress logs going: mentors read them every evening, and they're how we spot when you're stuck.",
      pinned: true,
      createdAt: at(-20),
    },
    {
      clanId: hash1.id,
      authorId: hamza.id,
      title: "GSoC prep resources",
      body: "Start here before picking an org:\n\n- https://google.github.io/gsocguides/student/\n- https://summerofcode.withgoogle.com/archive\n\nBring your shortlist to Saturday's sync.",
      createdAt: at(-3),
    },
    {
      clanId: hash1.id,
      authorId: ayesha.id,
      title: "Portfolio reviews this week",
      body: "I'm reviewing portfolio submissions on Tuesday and Wednesday evening. If yours is still in progress, send what you have so far.",
      createdAt: at(-1),
    },
  ]);

  /* ------------------------------------------------ notes and inboxes -- */
  await db.insert(s.menteeNote).values([
    { clanId: hash1.id, menteeId: saad.id, authorId: ayesha.id, body: "Missed two syncs in a row. Said he has mid-terms until the 20th. Check in after that.", createdAt: at(-8) },
    { clanId: hash1.id, menteeId: bilal.id, authorId: noor.id, body: "Strong on fundamentals, rushes the last 10%. Push him on testing and edge cases.", createdAt: at(-15) },
  ]);

  await db.insert(s.notification).values([
    { userId: areeba.id, title: "New task: AI engineering: build a RAG chatbot", href: "/tasks", createdAt: at(-1, "10:00") },
    { userId: areeba.id, title: "Portfolio reviews this week", body: "I'm reviewing portfolio submissions on Tuesday and Wednesday evening.", href: "/announcements", createdAt: at(-1, "18:00") },
    { userId: noor.id, title: "Areeba Fatima sent Portfolio site v1 for review", href: "/reviews", createdAt: at(-2, "23:10") },
  ]);

  console.log("Seeded two clans, 4 mentors, 9 mentees.");
  console.log(`Sign in with any demo account, password "${PASSWORD}":`);
  console.log("  admin + mentor  noor@demo.test");
  console.log("  mentor          ayesha@demo.test");
  console.log("  mentee          areeba@demo.test");
  process.exit(0);
}

const SUBMIT_NOTES = [
  "Done. I wasn't sure about the folder structure, would like your take on that.",
  "Finished it. The deploy took longer than expected because of env vars.",
  "Here it is. I added a dark mode too.",
  "Submitted. I followed the brief but skipped the bonus part.",
];
const LOG_NOTES = [
  "Went through the docs and set up the project.",
  "Got the basic version working. Stuck on deployment for a bit.",
  "Refactored the components and fixed the mobile layout.",
  "Watched half of the material and took notes.",
  "Wrote tests for the form validation.",
  "Read the contributor guide and set up the repo locally.",
  "Paired with a friend on the tricky part, it clicked.",
];
const APPROVALS = [
  "Clean work. Good commit messages too.",
  "Nicely done. Next time add a short README section on how to run it.",
  "Solid. Your notes were the best part.",
];

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
