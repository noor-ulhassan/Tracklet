import type { TaskKind } from "@/db/schema";

/**
 * The Dev Weekends fellowship roadmaps, following the fellowship document section by section.
 * The database is filled from this list; after that mentors edit steps in the app.
 * Item ids are saved on tasks, so keep them stable.
 *
 * Estimates: where the document gives a range in days, that range is used as written.
 * Where it gives none, the range comes from the measured video length, at about 2.5 hours
 * of study a day, with extra time for practice (courses) or building along (projects).
 */
export type RoadmapItem = {
  id: string;
  section: string;
  title: string;
  kind: TaskKind;
  /** A timing note from the roadmap, such as "Semester 1 to 2". */
  pace?: string;
  /** Expected time in days. */
  minDays?: number;
  maxDays?: number;
  /** Total length of the linked videos, measured from the resources. */
  videoHours?: number;
  brief?: string;
  deliverable?: string;
  links: { label: string; url: string }[];
};

export type Roadmap = {
  id: string;
  title: string;
  summary: string;
  items: RoadmapItem[];
};

/**
 * Bump when DEFAULT_ROADMAPS changes, so live databases pick up the new content.
 * Steps listed here are rewritten to match; steps mentors added themselves are kept.
 */
export const ROADMAPS_VERSION = 2;

/** Steps that moved to another roadmap. Tasks already assigned from them follow the move. */
export const MOVED_STEPS: Record<string, string> = {
  "beyond-mern/nextjs": "backend/nextjs",
  "beyond-mern/lms-nextjs": "backend/lms-nextjs",
  "beyond-mern/devops-l0": "backend/devops-l0",
  "beyond-mern/devops-l1": "backend/devops-l1",
  "beyond-mern/react-native": "backend/react-native",
  "beyond-mern/nestjs": "backend/nestjs",
  "beyond-mern/portfolio": "backend/portfolio",
  "beyond-mern/db-design": "backend/db-design",
};

/** Roadmaps that are not in the document any more. Their steps moved, see MOVED_STEPS. */
export const RETIRED_ROADMAPS = ["beyond-mern"];

const yt = (id: string) => `https://www.youtube.com/watch?v=${id}`;
const list = (id: string) => `https://www.youtube.com/playlist?list=${id}`;
const JS_URDU = "https://www.youtube.com/watch?v=Hr5iLG7sUa0&list=PLu71SKxNbfoBuX3f4EOACle2y-tRC5Q37";
const NODE_FCC = "https://www.youtube.com/watch?v=ohIAiuHMKMI&list=PLinedj3B30sDby4Al-i13hQJGQoRQDfPo";
const TS_BASICS = "https://youtu.be/BCg4U1FzODs";
const DEVOPS = list("PL_yEmchnldCPbxySt5lOA-aUvSAYDMQN4");
const PYTHON = "https://www.youtube.com/watch?v=eykoKxsYtow&list=PLeo1K3hjS3uv5U-Lmlnucd7gqF-3ehIh0";
const REPO_AND_DEPLOY = "Repo link and a deployed link.";
const DW_JS = [
  { label: "Dev Weekends series, part 1", url: "https://youtu.be/0XIweja6F6c" },
  { label: "Dev Weekends series, part 2", url: "https://youtu.be/Xn7RDl-kPi0" },
  { label: "JS visualization", url: "https://www.youtube.com/@theavocoder/videos" },
  { label: "CoderDost notes", url: "https://coderdost.github.io/" },
];
const DP_BRIEF =
  "Fibonacci as a loop, then with recursion, then DP, then bottom up, then bottom up with optimised space. Then backtracking.";

/** One DSA topic. The document plans one topic a week. */
function dsa(level: 0 | 1, id: string, title: string, week: string, weeks = 1, note?: string): RoadmapItem {
  return {
    id: `l${level}-${id}`,
    section: `Level ${level}`,
    title,
    kind: "assignment",
    pace: week,
    minDays: 7 * weeks,
    maxDays: 7 * weeks,
    brief: [
      note,
      "Focus on using the data structure, not implementing it. Jump to problems, keep notes, and spend five minutes on any math trick or pattern behind them (modulo, remainders, binary basics).",
    ]
      .filter(Boolean)
      .join("\n\n"),
    deliverable: "Links to the problems you solved this week, with a line on the pattern each one used.",
    links: [],
  };
}

export const DEFAULT_ROADMAPS: Roadmap[] = [
  {
    id: "frontend",
    title: "Frontend",
    summary: "HTML, CSS, JavaScript, Git and GitHub, then React with two warm-up projects.",
    items: [
      {
        id: "html-css",
        section: "HTML, CSS, JavaScript, Git and GitHub",
        title: "HTML and CSS",
        kind: "course",
        pace: "Semester 1 to 2, level 0",
        minDays: 3,
        maxDays: 4,
        videoHours: 4.2,
        brief:
          "Learn the structure of a page and how to style it. English track: the HTML and CSS playlist. Urdu/Hindi track: the HTML tutorial, then the two CSS crash courses in the next step.",
        deliverable: "A static page you built while following along, pushed to GitHub.",
        links: [
          { label: "HTML and CSS playlist (English)", url: list("PL4cUxeGkcC9ivBf_eKCPIAYXWzLlPAm6G") },
          {
            label: "HTML tutorial with notes and code (Urdu/Hindi)",
            url: "https://www.youtube.com/watch?v=HcOc7P5BMi4&list=PLfqMhTWNBTe0PY9xunOzsP5kmYIz2Hu7i&index=1&t=4065s",
          },
        ],
      },
      {
        id: "css-layout",
        section: "HTML, CSS, JavaScript, Git and GitHub",
        title: "CSS crash courses: flexbox and grid",
        kind: "video",
        minDays: 1,
        maxDays: 2,
        videoHours: 1,
        brief:
          "Part of the Urdu/Hindi track. The first video covers styling elements, positioning (absolute and relative), margin and padding, and the flexbox layout. The second covers grid.",
        links: [
          { label: "CSS crash course", url: yt("K1naz9wBwKU") },
          { label: "CSS grid crash course", url: yt("9zBsdzdE4sM") },
        ],
      },
      {
        id: "git-github",
        section: "HTML, CSS, JavaScript, Git and GitHub",
        title: "Git and GitHub",
        kind: "video",
        minDays: 1,
        maxDays: 2,
        videoHours: 1.4,
        brief: "Commit, branch and push. Every task from here on gets handed in as a GitHub link.",
        deliverable: "A GitHub repo with at least five meaningful commits.",
        links: [{ label: "Git and GitHub crash course", url: "https://youtu.be/mAFoROnOfHs" }],
      },
      {
        id: "js-basic",
        section: "HTML, CSS, JavaScript, Git and GitHub",
        title: "Basic and intermediate JavaScript (first 35 videos)",
        kind: "course",
        minDays: 7,
        maxDays: 15,
        videoHours: 12.4,
        brief:
          "Urdu/Hindi track: the first 35 videos of the playlist. English track: the JavaScript course for beginners. Check the list of JS topics a mentee should know before moving on.",
        deliverable: "Notes or small practice files for each topic, in a GitHub repo.",
        links: [
          { label: "JavaScript playlist, videos 1 to 35 (Urdu/Hindi)", url: JS_URDU },
          { label: "JavaScript course for beginners (English)", url: "https://youtu.be/Zi-Q0t4gMC8" },
          { label: "JS topics a mentee should know", url: "https://drive.google.com/file/d/1ymt2cQD8Wcz56KNPV5VLje6zeotLmFEq/view?usp=drive_link" },
        ],
      },
      {
        id: "js-advanced",
        section: "HTML, CSS, JavaScript, Git and GitHub",
        title: "Advanced JavaScript (videos 36 to 51)",
        kind: "course",
        minDays: 5,
        maxDays: 7,
        videoHours: 7.6,
        brief: "Continue the same Urdu/Hindi playlist from video 36 to 51.",
        links: [{ label: "JavaScript playlist, videos 36 to 51", url: JS_URDU }],
      },
      {
        id: "js-fcc",
        section: "HTML, CSS, JavaScript, Git and GitHub",
        title: "JavaScript with DSA (freeCodeCamp certificate)",
        kind: "course",
        pace: "Level 1, 10 to 15 hours of content",
        minDays: 4,
        maxDays: 6,
        brief: "Finish the JavaScript Algorithms and Data Structures course and earn the freeCodeCamp certificate.",
        deliverable: "A link to the certificate.",
        links: [{ label: "freeCodeCamp course", url: "https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures" }],
      },
      {
        id: "react-course",
        section: "React",
        title: "React tutorials (beginner to intermediate)",
        kind: "course",
        minDays: 10,
        maxDays: 15,
        videoHours: 11,
        brief:
          "Option 1: the first 15 videos of the playlist (about 11 hours). Option 2, for international students only: the English course (about 15.7 hours).",
        links: [
          { label: "Option 1: React playlist, first 15 videos", url: list("PLu71SKxNbfoDqgPchmvIsL4hTnJIrtige") },
          { label: "Option 2: React course (international students)", url: "https://youtu.be/x4rFhThSX04" },
        ],
      },
      {
        id: "react-masterclass",
        section: "React",
        title: "React JS master class",
        kind: "course",
        minDays: 10,
        maxDays: 15,
        videoHours: 10.8,
        brief: "Share the context API and Redux separately.",
        links: [{ label: "React JS master class playlist", url: list("PLSsAz5wf2lkKm0BG9wUWWSgYWBzDa-dFs") }],
      },
      {
        id: "react-project-0",
        section: "React projects",
        title: "Project 0: tour and travel website",
        kind: "project",
        pace: "For mentees who finished the course but don't know the material yet",
        minDays: 2,
        maxDays: 3,
        videoHours: 3.3,
        brief: "A simple static tour application. Highly focused on components, props and CSS.",
        deliverable: REPO_AND_DEPLOY,
        links: [{ label: "Responsive tour and travel website", url: "https://youtu.be/0dOSLhPzSGI" }],
      },
      {
        id: "react-project-1",
        section: "React projects",
        title: "Project 1: hooks-based projects",
        kind: "project",
        minDays: 2,
        maxDays: 3,
        brief:
          "Highly focused on hooks. Build the first six projects in the video, then the weather app (5:19:12) and the food recipe app (5:48:24).",
        deliverable: "Repo link for each project.",
        links: [
          { label: "Build 25 React projects", url: "https://youtu.be/5ZdHfJVAY-s" },
          { label: "Weather app (5:19:12)", url: "https://www.youtube.com/watch?v=5ZdHfJVAY-s&t=19152s" },
          { label: "Food recipe app (5:48:24)", url: "https://www.youtube.com/watch?v=5ZdHfJVAY-s&t=20904s" },
        ],
      },
    ],
  },
  {
    id: "backend",
    title: "Backend and MERN",
    summary: "Node, Express and MongoDB, then mega projects from basic to advanced, with Next.js and DevOps.",
    items: [
      {
        id: "node-l0",
        section: "MERN basics",
        title: "Node.js, level 0",
        kind: "course",
        pace: "Semester 1 to 3",
        minDays: 4,
        maxDays: 5,
        videoHours: 10.1,
        brief:
          "Option 1: the first 31 videos of the freeCodeCamp Node.js playlist. Option 2, for the Hathora group: the Traversy, Mosh or Dipesh Malvia crash courses.",
        links: [
          { label: "Option 1: Node.js playlist, first 31 videos", url: NODE_FCC },
          { label: "Option 2: Node.js crash course (Traversy)", url: yt("32M1al-Y6Ag") },
          { label: "Option 2: Node.js and Express (Dipesh Malvia)", url: yt("H9M02of22z4") },
        ],
      },
      {
        id: "node-l1",
        section: "MERN basics",
        title: "Node, Express and MongoDB, level 1",
        kind: "course",
        minDays: 4,
        maxDays: 5,
        videoHours: 6,
        brief: "Continue the same playlist from video 32 to the end.",
        links: [{ label: "Node.js playlist, from video 32", url: NODE_FCC }],
      },
      {
        id: "mern-crud",
        section: "MERN basics",
        title: "MERN basic CRUD operations",
        kind: "video",
        minDays: 1,
        maxDays: 2,
        videoHours: 0.9,
        deliverable: "A CRUD app repo.",
        links: [{ label: "MERN CRUD tutorial", url: "https://youtu.be/enOsPhp2Z6Q" }],
      },
      {
        id: "ecommerce-backend",
        section: "MERN basics",
        title: "Node.js project: e-commerce backend (first 4 hours)",
        kind: "project",
        minDays: 3,
        maxDays: 4,
        videoHours: 4,
        brief: "Follow the first 4 hours of the backend. The link opens at 3:36:21, where the backend starts.",
        deliverable: "Repo link with the API you built.",
        links: [{ label: "E-commerce backend, from 3:36:21", url: "https://www.youtube.com/watch?v=AN3t-OmdyKA&t=12981s" }],
      },
      {
        id: "mega-real-estate",
        section: "Mega basic projects (choose one)",
        title: "Real estate marketplace",
        kind: "project",
        minDays: 8,
        maxDays: 10,
        videoHours: 11,
        brief:
          "MERN with JWT and Redux Toolkit. Firebase can be upgraded at no cost, it only needs billing details verified. The second video covers image uploads with Cloudinary.",
        deliverable: REPO_AND_DEPLOY,
        links: [
          { label: "Real estate marketplace tutorial", url: "https://youtu.be/VAaUy_Moivw" },
          { label: "Image uploads with Cloudinary", url: yt("ScR8ShNG9CU") },
        ],
      },
      {
        id: "mega-grocery",
        section: "Mega basic projects (choose one)",
        title: "Grocery delivery e-commerce website",
        kind: "project",
        minDays: 8,
        maxDays: 10,
        videoHours: 10.6,
        deliverable: REPO_AND_DEPLOY,
        links: [{ label: "Grocery delivery tutorial", url: "https://youtu.be/PaQX0pktLnw" }],
      },
      {
        id: "mega-hotel",
        section: "Mega basic projects (choose one)",
        title: "Hotel booking website",
        kind: "project",
        minDays: 8,
        maxDays: 10,
        videoHours: 10.8,
        deliverable: REPO_AND_DEPLOY,
        links: [{ label: "Hotel booking tutorial", url: "https://youtu.be/ubM9cX8G_gk" }],
      },
      {
        id: "mega-own-backend",
        section: "Mega basic projects (choose one)",
        title: "Build your own backend project",
        kind: "project",
        minDays: 7,
        maxDays: 12,
        brief: "Pick one: an art share project, a fitness tracking project or a nearby parks finder. Design the API yourself.",
        deliverable: "Repo link, API documentation and a short write-up of the choices you made.",
        links: [
          { label: "Art share project brief", url: "https://docs.google.com/document/d/1ZVh_WXVAxKxMV0Mtiq-9vWQoVJJxqQDghG_jBJqwWgs/edit?usp=sharing" },
          { label: "Find nearby parks brief", url: "https://docs.google.com/document/d/1PKKVLBAbjLQVrB-5ogFM8KHPimtCka-Q6TIKsY3Hg6U/edit?usp=sharing" },
        ],
      },
      {
        id: "mid-movie",
        section: "Mega intermediate projects (choose one)",
        title: "Movie ticket booking",
        kind: "project",
        minDays: 10,
        maxDays: 15,
        videoHours: 10.4,
        deliverable: REPO_AND_DEPLOY,
        links: [{ label: "Movie ticket booking tutorial", url: yt("Pez37wmUaQM") }],
      },
      {
        id: "mid-doctor",
        section: "Mega intermediate projects (choose one)",
        title: "Doctor booking system",
        kind: "project",
        minDays: 10,
        maxDays: 15,
        videoHours: 15.9,
        deliverable: REPO_AND_DEPLOY,
        links: [{ label: "Doctor booking tutorial", url: "https://youtu.be/eRTTlS0zaW8" }],
      },
      {
        id: "mid-school",
        section: "Mega intermediate projects (choose one)",
        title: "School management (recommended)",
        kind: "project",
        minDays: 10,
        maxDays: 15,
        videoHours: 11.6,
        brief:
          "Built with Next.js, so the mentee should have four or five multi-vendor level projects done before starting. Do Prisma and basic TypeScript first, then the front end and back end videos.",
        deliverable: REPO_AND_DEPLOY,
        links: [
          { label: "Prisma crash course", url: yt("CYH04BJzamo") },
          { label: "TypeScript crash course", url: TS_BASICS },
          { label: "Front end", url: yt("myYlGLFxZas") },
          { label: "Back end", url: yt("6sfiAyKy8Jo") },
        ],
      },
      {
        id: "mid-food",
        section: "Mega intermediate projects (choose one)",
        title: "Food ordering web app",
        kind: "project",
        minDays: 10,
        maxDays: 12,
        videoHours: 16.9,
        brief: "Start with basic TypeScript, then the food ordering platform.",
        deliverable: REPO_AND_DEPLOY,
        links: [
          { label: "TypeScript crash course", url: TS_BASICS },
          { label: "Food ordering platform tutorial", url: yt("ardeKHEN1j4") },
        ],
      },
      {
        id: "adv-multivendor",
        section: "Mega advanced projects",
        title: "Multi-vendor MERN e-commerce",
        kind: "project",
        minDays: 18,
        maxDays: 30,
        videoHours: 33.5,
        brief:
          "Follow the four video parts. The Google Drive folder has every tutorial, including parts deleted from YouTube. Write a case study when you finish.",
        deliverable: "Repo link, a deployed link and a case study.",
        links: [
          { label: "Part 1", url: yt("XxnUSZOgMLY") },
          { label: "Part 2", url: yt("5ZodHXPAJCQ") },
          { label: "Part 3", url: yt("LfI7H8zZSpg") },
          { label: "Part 4", url: yt("x2kwp-_m17I") },
          { label: "All videos (Google Drive)", url: "https://drive.google.com/drive/folders/1VMYrWmM_WZNsfjOiMBkNU1M-JKUPAidc" },
          { label: "Reference repo", url: "https://github.com/shahriarsajeeb/Eshop-tutorial/tree/master" },
        ],
      },
      {
        id: "adv-case-study",
        section: "Mega advanced projects",
        title: "Write a case study for your project",
        kind: "assignment",
        minDays: 1,
        maxDays: 2,
        brief: "After completing the project, write a case study with a proper structure. Follow the reference document.",
        deliverable: "A link to your case study document.",
        links: [
          { label: "Case study structure", url: "https://docs.google.com/document/d/14rKVfuyAj6exQCTdvm_ioThmAbxAnpxNuDQ3oMlU6lY/edit?usp=sharing" },
          { label: "Example project", url: "https://github.com/hassaansaleem28/Multi-Vendor-Ecommerce-App" },
        ],
      },
      {
        id: "lms-nextjs",
        section: "Mega advanced projects",
        title: "Learning management system",
        kind: "project",
        pace: "Needs Next.js. The document lists 15 to 20 days, revised to 7.",
        minDays: 7,
        maxDays: 20,
        videoHours: 8.9,
        deliverable: REPO_AND_DEPLOY,
        links: [{ label: "LMS tutorial", url: yt("kf6yyxMck8Y") }],
      },
      {
        id: "devops-l0",
        section: "Mega advanced projects",
        title: "Dev Weekends DevOps series, level 0",
        kind: "video",
        minDays: 4,
        maxDays: 6,
        videoHours: 7.3,
        brief: "Watch videos 1, 2, 5 and 6 of the series.",
        links: [{ label: "DevOps series", url: DEVOPS }],
      },
      {
        id: "devops-l1",
        section: "Mega advanced projects",
        title: "Dev Weekends DevOps series, level 1",
        kind: "video",
        minDays: 3,
        maxDays: 4,
        videoHours: 4.1,
        brief: "Watch videos 3, 4 and 6 of the series.",
        links: [{ label: "DevOps series", url: DEVOPS }],
      },
      {
        id: "react-native",
        section: "Mega advanced projects",
        title: "Microservices or React Native",
        kind: "course",
        minDays: 12,
        maxDays: 18,
        videoHours: 14.9,
        brief: "For React Native: the playlist first (about 5 hours), then build the car booking app (about 10 hours).",
        deliverable: "Repo link for the app.",
        links: [
          { label: "React Native playlist", url: list("PL4cUxeGkcC9hNTz3sxqGTfxAwU-DIHJd2") },
          { label: "Then: real-time car booking app", url: "https://youtu.be/4aS7g8OYHbg" },
        ],
      },
      {
        id: "nextjs",
        section: "Mega advanced projects",
        title: "Next.js",
        kind: "course",
        minDays: 10,
        maxDays: 15,
        videoHours: 7.1,
        links: [{ label: "Next.js playlist", url: "https://youtube.com/playlist?list=PLC3y8-rFHvwhIEc4I4YsRz5C7GOBnxSJY" }],
      },
      {
        id: "portfolio",
        section: "Mega advanced projects",
        title: "Portfolio website",
        kind: "project",
        minDays: 2,
        maxDays: 3,
        brief: "Start from a template and make it yours. List your best projects with links.",
        deliverable: REPO_AND_DEPLOY,
        links: [{ label: "Portfolio templates on GitHub", url: "https://github.com/topics/portfolio-template" }],
      },
      {
        id: "nestjs",
        section: "Mega advanced projects",
        title: "NestJS",
        kind: "video",
        minDays: 1,
        maxDays: 1,
        videoHours: 0.4,
        links: [{ label: "NestJS crash course", url: yt("2gtiffE3__U") }],
      },
      {
        id: "db-design",
        section: "Good to have in a resume",
        title: "Database design and management",
        kind: "course",
        minDays: 11,
        maxDays: 16,
        videoHours: 18.2,
        brief: "Reconsider one mega project with a properly designed database.",
        links: [{ label: "Database design playlist", url: "https://www.youtube.com/watch?v=eYpXCdvKwEQ&list=PLDzeHZWIZsTpukecmA2p5rhHM14bl2dHU" }],
      },
    ],
  },
  {
    id: "python-ai",
    title: "Python and AI",
    summary: "Python fundamentals, then prompt engineering, LLMs, RAG, LangChain, LangGraph, MCP and agents.",
    items: [
      {
        id: "python-core",
        section: "Python",
        title: "Python fundamentals",
        kind: "course",
        minDays: 4,
        maxDays: 6,
        videoHours: 6.6,
        brief: [
          "Topics a mentee should know when Python is their main language:",
          "- Variables, numbers, strings",
          "- Lists, dictionaries, sets, tuples",
          "- If conditions and for loops",
          "- Functions and lambda functions",
          "- Modules (pip, poetry, uv)",
          "- Reading and writing files",
          "- Exception handling",
          "- Classes and objects",
        ].join("\n"),
        links: [{ label: "Complete Python 3 tutorials for beginners", url: PYTHON }],
      },
      {
        id: "python-dsa",
        section: "Python",
        title: "Data structures and algorithms in Python",
        kind: "assignment",
        minDays: 7,
        maxDays: 10,
        brief: [
          "- Data structure basics and Big O notation",
          "- Arrays, linked lists, hash tables, stacks, queues",
          "- Trees and graphs",
          "- Binary search, bubble sort, quick sort, merge sort",
          "- Recursion",
        ].join("\n"),
        links: [{ label: "Complete Python 3 tutorials for beginners", url: PYTHON }],
      },
      {
        id: "python-advanced",
        section: "Python",
        title: "Advanced Python",
        kind: "course",
        minDays: 3,
        maxDays: 4,
        brief: ["- Inheritance, generators, iterators", "- List comprehensions and decorators", "- Multithreading and multiprocessing"].join("\n"),
        links: [{ label: "Complete Python 3 tutorials for beginners", url: PYTHON }],
      },
      {
        id: "prompt-engineering",
        section: "LLMs",
        title: "Prompt engineering for developers",
        kind: "course",
        minDays: 1,
        maxDays: 1,
        videoHours: 1.5,
        brief: "Short course from DeepLearning.AI.",
        links: [
          { label: "ChatGPT prompt engineering for developers", url: "https://www.deeplearning.ai/short-courses/chatgpt-prompt-engineering-for-developers/" },
        ],
      },
      {
        id: "llm-basics",
        section: "LLMs",
        title: "LLM fundamentals",
        kind: "video",
        minDays: 1,
        maxDays: 2,
        videoHours: 2.2,
        brief:
          "How LLMs work, then the level 0 and level 1 Gen AI sessions. For the core of LLMs and reasoning, the extra playlist goes much deeper (about 16 hours).",
        links: [
          { label: "How LLMs work: overview", url: yt("K45s2PgywvI") },
          { label: "Level 0 and level 1 Gen AI sessions", url: "https://www.youtube.com/watch?v=qRzK8P_SnaE&list=PL_yEmchnldCO_VfdcNaH85f7WNSlWpSZe" },
          { label: "Optional: core of LLMs and reasoning", url: list("PLoROMvodv4rOCXd21gf0CF4xr35yINeOy") },
        ],
      },
      {
        id: "rag",
        section: "RAG and vector databases",
        title: "RAG and vector databases",
        kind: "video",
        minDays: 2,
        maxDays: 3,
        videoHours: 2.8,
        brief: "Learn RAG from scratch, then study the architecture of a scalable RAG system.",
        links: [
          { label: "Learn RAG from scratch", url: "https://www.youtube.com/watch?v=sVcwVQRHIc8&t=8033s" },
          { label: "Scalable RAG architecture", url: yt("4KiiKQ9RVvA") },
        ],
      },
      {
        id: "langchain",
        section: "LangChain",
        title: "LangChain series and project",
        kind: "course",
        minDays: 14,
        maxDays: 20,
        videoHours: 22.4,
        brief: "Finish the series, then build one project: the RAG pipeline with Chroma and FAISS, or the semantic book recommender.",
        deliverable: "Repo link for the project.",
        links: [
          { label: "LangChain series", url: "https://youtube.com/playlist?list=PLKnIA16_RmvaTbihpo4MtzVm4XOQa0ER0" },
          { label: "Project: RAG pipeline with Chroma and FAISS", url: yt("9Thc6hRw2Gs") },
          { label: "Project: semantic book recommender", url: "https://youtu.be/Q7mS1VHm3Yw" },
        ],
      },
      {
        id: "langgraph",
        section: "Agents",
        title: "LangGraph",
        kind: "course",
        minDays: 5,
        maxDays: 7,
        videoHours: 8.7,
        links: [{ label: "LangGraph playlist", url: "https://www.youtube.com/watch?v=WPgG_PlOsYs&list=PLNIQLFWpQMRXmns-7UarmPIR6DN7bgEzZ" }],
      },
      {
        id: "mcp",
        section: "Agents",
        title: "MCP: overview and building a server in Python",
        kind: "video",
        minDays: 2,
        maxDays: 3,
        videoHours: 1.6,
        brief: "Watch what MCP is, then build an MCP server in Python end to end.",
        deliverable: "Repo link for your MCP server.",
        links: [
          { label: "What is MCP?", url: "https://www.youtube.com/watch?v=eur8dUO9mvE" },
          { label: "How to build MCP servers in Python", url: "https://www.youtube.com/watch?v=U0boR8cqYqQ&list=PL_pAv_JZgZkHSmG_xFDavWmNXK9oneEM9" },
        ],
      },
      {
        id: "agent-sdk",
        section: "Agents",
        title: "Agent SDK",
        kind: "course",
        minDays: 3,
        maxDays: 4,
        videoHours: 4.2,
        links: [{ label: "Agent SDK playlist", url: "https://youtube.com/playlist?list=PLinedj3B30sA-XUqy01s8yrZ0r0QZMpQT" }],
      },
      {
        id: "a2a",
        section: "Agents",
        title: "A2A crash course",
        kind: "course",
        minDays: 2,
        maxDays: 3,
        videoHours: 3.4,
        links: [{ label: "A2A crash course", url: "https://youtube.com/playlist?list=PL_pAv_JZgZkFuG9kUlImMzcBOyx0Nres9" }],
      },
    ],
  },
  {
    id: "open-source",
    title: "Open source",
    summary: "From a first contribution to applying for paid programs like GSoC.",
    items: [
      {
        id: "os-alpha-extension",
        section: "Open source alpha",
        title: "Contribute to the extension",
        kind: "assignment",
        minDays: 3,
        maxDays: 5,
        brief: "Make a first contribution to the Dev Weekends extension. Wajahat leads open source alpha and will point you to an issue.",
        deliverable: "Link to your pull request.",
        links: [],
      },
      {
        id: "os-alpha-website",
        section: "Open source alpha",
        title: "Contribute to the website",
        kind: "assignment",
        minDays: 3,
        maxDays: 5,
        brief: "Make a first contribution to the Dev Weekends website.",
        deliverable: "Link to your pull request.",
        links: [],
      },
      {
        id: "os-pre-gsoc",
        section: "Pre-GSoC and post-GSoC",
        title: "Contribute to Expensify, AppFlowy or Cal.com",
        kind: "project",
        minDays: 14,
        maxDays: 28,
        brief:
          "Pick one of the three. Read their contributor guide, set the project up locally and send a pull request. AppFlowy runs a paid mentorship program, see its guidance.",
        deliverable: "Links to your merged or open pull requests.",
        links: [
          {
            label: "AppFlowy mentorship program guidance",
            url: "https://docs.appflowy.io/docs/appflowy/community/appflowy-mentorship-program/contributor-guidance#program-schedule",
          },
          { label: "How to contribute to AppFlowy", url: "https://docs.appflowy.io/docs/documentation/appflowy/draft-how-to-contribute-to-appflowy" },
          { label: "Expensify on GitHub", url: "https://github.com/Expensify/App" },
          { label: "Cal.com on GitHub", url: "https://github.com/calcom/cal.com" },
        ],
      },
      {
        id: "os-programs",
        section: "Paid programs",
        title: "Shortlist fellowship and mentorship programs",
        kind: "reading",
        minDays: 1,
        maxDays: 2,
        brief:
          "Read how each program works and when applications open. Join their Slack or Discord two to three months before applications and send small PRs to show interest. Beginners aim for five to eight applications, intermediate mentees ten to fifteen, advanced fifteen to twenty.",
        deliverable: "A short list of the programs you will apply to, with their deadlines.",
        links: [
          { label: "Google Summer of Code", url: "https://summerofcode.withgoogle.com" },
          { label: "Outreachy", url: "https://www.outreachy.org" },
          { label: "LFX Mentorship", url: "https://lfx.linuxfoundation.org" },
          { label: "CNCF mentoring", url: "https://github.com/cncf/mentoring" },
        ],
      },
    ],
  },
  {
    id: "dsa",
    title: "DSA",
    summary: "Problem solving by pattern, one topic a week. Level 0 for beginners, level 1 at a faster pace.",
    items: [
      {
        id: "prerequisites",
        section: "Prerequisites",
        title: "Data structures prerequisites",
        kind: "course",
        minDays: 7,
        maxDays: 14,
        brief:
          "Fill the gaps before the weekly topics: Pep-coding, DSA by Faraz, STL basics (STL in one shot) and My Code School for understanding data structures. Pick only what the mentee is missing.",
        links: [{ label: "Pep-coding playlist", url: list("PL-Jc9J83PIiFj7YSPl2ulcpwy-mwj1SSk") }],
      },
      dsa(0, "sim-array", "Simulation: arrays", "Week 1"),
      dsa(0, "sim-string", "Simulation: strings", "Week 2"),
      dsa(0, "hashmap", "Hashmap", "Week 3"),
      dsa(0, "two-pointers", "Two pointers", "Week 4"),
      dsa(0, "linked-list", "Linked list, fast and slow pointers (in place)", "Week 5"),
      dsa(0, "sliding-window", "Sliding window", "Week 6"),
      dsa(0, "recursion-ll", "Recursion on linked lists", "Week 7"),
      dsa(0, "trees", "Trees", "Week 8"),
      dsa(0, "binary-search", "Modified binary search", "Week 9"),
      dsa(0, "stack-queue", "Stack and queue", "Week 10"),
      dsa(0, "k-way-merge", "K-way merge (heaps)", "After week 10"),
      dsa(0, "top-k", "Top K elements (heaps)", "After week 10"),
      dsa(0, "greedy", "Greedy", "After week 10"),
      dsa(0, "dp", "Recursion to DP and backtracking", "After week 10", 2, DP_BRIEF),
      dsa(0, "graph", "Graph", "After week 10"),
      dsa(0, "math", "Math, combinatorics and probability", "After week 10", 1, "Especially useful for Codeforces."),
      dsa(0, "prefix-sum", "Prefix sum", "After week 10"),
      dsa(0, "bitwise", "Bitwise", "After week 10"),
      dsa(1, "array-hashmap", "Simulation (arrays) and hashmap", "Week 1"),
      dsa(1, "pointers-window", "Two pointers and sliding window", "Week 2"),
      dsa(1, "linked-list", "Linked list, fast and slow pointers (in place)", "Week 3"),
      dsa(1, "recursion-trees", "Recursion and trees", "Week 4"),
      dsa(1, "binary-search", "Modified binary search", "Week 5"),
      dsa(1, "stack-queue", "Stack and queue", "Week 6"),
      dsa(1, "k-way-merge", "K-way merge (heaps)", "Week 7"),
      dsa(1, "top-k-intervals", "Top K elements and merge intervals (heaps)", "Week 8"),
      dsa(1, "greedy", "Greedy", "Week 9"),
      dsa(1, "dp", "Recursion to DP and backtracking", "Weeks 10 and 11", 2, DP_BRIEF),
      dsa(1, "graph", "Graph", "Week 12"),
      dsa(1, "topo-tries", "Topological sort and tries", "Week 13"),
      dsa(1, "math", "Math, combinatorics and probability", "Week 14", 1, "Especially useful for Codeforces."),
      dsa(1, "prefix-sum", "Prefix sum", "Week 15"),
      dsa(1, "bitwise", "Bitwise", "Week 16"),
    ],
  },
  {
    id: "js-grind",
    title: "JS grind",
    summary: "JavaScript interview preparation in two levels.",
    items: [
      {
        id: "level-0",
        section: "Level 0",
        title: "JS grind, level 0",
        kind: "course",
        minDays: 6,
        maxDays: 9,
        videoHours: 10.4,
        brief:
          "Work through the JS playlist (about 7 hours), then the two Dev Weekends interview episodes. Use the visualizations and the CoderDost notes alongside.",
        deliverable: "Your notes, and answers to the interview questions your mentor shares.",
        links: [{ label: "JS level 0 playlist", url: list("PLinedj3B30sDFRdgPYvjnBs2JsDdHPIMv") }, ...DW_JS],
      },
      {
        id: "level-1",
        section: "Level 1",
        title: "JS grind, level 1",
        kind: "assignment",
        minDays: 3,
        maxDays: 5,
        videoHours: 3.2,
        brief:
          "The two Dev Weekends interview episodes, then practise explaining the event loop, closures, promises, this, hoisting and prototypes out loud.",
        deliverable: "Your notes, and answers to the interview questions your mentor shares.",
        links: DW_JS,
      },
    ],
  },
];

/** "frontend/html-css" -> the roadmap and item it points to, in the given list. */
export function findByRef(roadmaps: Roadmap[], ref: string | null) {
  if (!ref) return null;
  const [roadmapId, itemId] = ref.split("/");
  const roadmap = roadmaps.find((r) => r.id === roadmapId);
  const item = roadmap?.items.find((i) => i.id === itemId);
  return roadmap && item ? { roadmap, item } : null;
}
