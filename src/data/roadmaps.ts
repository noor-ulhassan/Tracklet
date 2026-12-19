import type { TaskKind } from "@/db/schema";

/**
 * The Dev Weekends fellowship roadmaps. Mentors pick items from here when they
 * assign work; each item becomes a normal task with its links attached.
 * Item ids are stable: they are saved on tasks so we can show what was already assigned.
 */
export type RoadmapItem = {
  id: string;
  section: string;
  title: string;
  kind: TaskKind;
  /** How long it usually takes. Mentors pick the pace per mentee. */
  pace?: string;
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

const yt = (id: string) => `https://www.youtube.com/watch?v=${id}`;
const list = (id: string) => `https://www.youtube.com/playlist?list=${id}`;
const JS_URDU = "https://www.youtube.com/watch?v=Hr5iLG7sUa0&list=PLu71SKxNbfoBuX3f4EOACle2y-tRC5Q37";
const NODE_FCC = "https://www.youtube.com/watch?v=ohIAiuHMKMI&list=PLinedj3B30sDby4Al-i13hQJGQoRQDfPo";
const TS_BASICS = "https://youtu.be/BCg4U1FzODs";

export const ROADMAPS: Roadmap[] = [
  {
    id: "frontend",
    title: "Frontend",
    summary: "HTML, CSS, JavaScript and Git, then React with two warm-up projects.",
    items: [
      {
        id: "html-css",
        section: "Level 0: web basics",
        title: "HTML and CSS",
        kind: "course",
        pace: "Semester 1 to 2",
        brief: "Learn the structure of a page and how to style it. Pick the English or the Urdu/Hindi track.",
        deliverable: "A static page you built while following along, pushed to GitHub.",
        links: [
          { label: "HTML and CSS playlist (English)", url: list("PL4cUxeGkcC9ivBf_eKCPIAYXWzLlPAm6G") },
          {
            label: "HTML tutorial with notes (Urdu/Hindi)",
            url: "https://www.youtube.com/watch?v=HcOc7P5BMi4&list=PLfqMhTWNBTe0PY9xunOzsP5kmYIz2Hu7i&index=1",
          },
        ],
      },
      {
        id: "css-layout",
        section: "Level 0: web basics",
        title: "CSS crash courses: layout, flexbox and grid",
        kind: "video",
        brief: "Positioning (absolute and relative), margin and padding, flexbox, then grid.",
        links: [
          { label: "CSS crash course", url: yt("K1naz9wBwKU") },
          { label: "CSS grid crash course", url: yt("9zBsdzdE4sM") },
        ],
      },
      {
        id: "git-github",
        section: "Level 0: web basics",
        title: "Git and GitHub",
        kind: "video",
        brief: "Commit, branch and push. Every task from here on gets handed in as a GitHub link.",
        deliverable: "A GitHub repo with at least five meaningful commits.",
        links: [{ label: "Git and GitHub tutorial", url: "https://youtu.be/mAFoROnOfHs" }],
      },
      {
        id: "js-basic",
        section: "JavaScript",
        title: "JavaScript basic and intermediate (first 35 videos)",
        kind: "course",
        pace: "7 to 15 days, depending on the mentee",
        brief: "Go through the first 35 videos of the Urdu/Hindi playlist, or the English basics video.",
        deliverable: "Notes or small practice files for each topic, in a GitHub repo.",
        links: [
          { label: "JavaScript playlist (Urdu/Hindi)", url: JS_URDU },
          { label: "JavaScript basics (English)", url: "https://youtu.be/Zi-Q0t4gMC8" },
        ],
      },
      {
        id: "js-advanced",
        section: "JavaScript",
        title: "Advanced JavaScript (videos 36 to 51)",
        kind: "course",
        brief: "Continue the same playlist from video 36 to 51.",
        links: [{ label: "JavaScript playlist (Urdu/Hindi)", url: JS_URDU }],
      },
      {
        id: "js-fcc",
        section: "JavaScript",
        title: "JavaScript algorithms and data structures (freeCodeCamp)",
        kind: "course",
        pace: "10 to 15 hours of content",
        brief: "Level 1. Finish the course and earn the freeCodeCamp certificate.",
        deliverable: "A link to the certificate.",
        links: [{ label: "freeCodeCamp course", url: "https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures" }],
      },
      {
        id: "react-course",
        section: "React",
        title: "React course (beginner to intermediate)",
        kind: "course",
        pace: "10 to 15 days, depending on the mentee",
        brief:
          "Option 1: the first 15 videos of the playlist. Option 2, for international students: the English course.",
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
        pace: "10 to 15 days, depending on the mentee",
        brief: "Share context API and Redux separately, after they have the basics.",
        links: [{ label: "React JS master class playlist", url: list("PLSsAz5wf2lkKm0BG9wUWWSgYWBzDa-dFs") }],
      },
      {
        id: "react-project-0",
        section: "React projects",
        title: "Project 0: tour and travel website",
        kind: "project",
        pace: "2 to 3 days",
        brief: "A simple static tour app. Focus on components, props and CSS.",
        deliverable: "Repo link and a deployed link.",
        links: [{ label: "Responsive tour and travel website", url: "https://youtu.be/0dOSLhPzSGI" }],
      },
      {
        id: "react-project-1",
        section: "React projects",
        title: "Project 1: hooks-based projects",
        kind: "project",
        pace: "2 to 3 days",
        brief: "Build the first six projects from the video, plus the weather app (5:19:12) and the food recipe app (5:48:24).",
        deliverable: "Repo link for each project.",
        links: [{ label: "React projects video", url: "https://youtu.be/5ZdHfJVAY-s" }],
      },
    ],
  },
  {
    id: "backend",
    title: "Backend and MERN",
    summary: "Node, Express and MongoDB, then projects that grow from basic to advanced.",
    items: [
      {
        id: "node-l0",
        section: "Basics",
        title: "Node.js, level 0",
        kind: "course",
        pace: "4 to 5 days",
        brief: "The first 31 videos of the freeCodeCamp Node.js course.",
        links: [{ label: "Node.js course (freeCodeCamp)", url: NODE_FCC }],
      },
      {
        id: "node-l1",
        section: "Basics",
        title: "Node, Express and MongoDB, level 1",
        kind: "course",
        pace: "4 to 5 days",
        brief: "Continue the same course through video 32.",
        links: [{ label: "Node.js course (freeCodeCamp)", url: NODE_FCC }],
      },
      {
        id: "mern-crud",
        section: "Basics",
        title: "MERN basic CRUD operations",
        kind: "video",
        pace: "1 to 2 days",
        deliverable: "A CRUD app repo.",
        links: [{ label: "MERN CRUD tutorial", url: "https://youtu.be/enOsPhp2Z6Q" }],
      },
      {
        id: "ecommerce-backend",
        section: "Basics",
        title: "E-commerce backend (first 4 hours)",
        kind: "video",
        links: [{ label: "Node.js e-commerce backend", url: "https://www.youtube.com/watch?v=AN3t-OmdyKA&t=12981s" }],
      },
      {
        id: "mega-real-estate",
        section: "Mega basic projects (choose one)",
        title: "Real estate marketplace",
        kind: "project",
        pace: "8 to 10 days",
        brief: "MERN with JWT and Redux Toolkit. Firebase can be upgraded at no cost if billing details are verified.",
        deliverable: "Repo link and a deployed link.",
        links: [
          { label: "Real estate marketplace tutorial", url: "https://youtu.be/VAaUy_Moivw" },
          { label: "Alternative tutorial", url: yt("ScR8ShNG9CU") },
        ],
      },
      {
        id: "mega-grocery",
        section: "Mega basic projects (choose one)",
        title: "Grocery delivery e-commerce website",
        kind: "project",
        pace: "8 to 10 days",
        deliverable: "Repo link and a deployed link.",
        links: [{ label: "Grocery delivery tutorial", url: "https://youtu.be/PaQX0pktLnw" }],
      },
      {
        id: "mega-hotel",
        section: "Mega basic projects (choose one)",
        title: "Hotel booking website",
        kind: "project",
        pace: "8 to 10 days",
        deliverable: "Repo link and a deployed link.",
        links: [{ label: "Hotel booking tutorial", url: "https://youtu.be/ubM9cX8G_gk" }],
      },
      {
        id: "mega-own-backend",
        section: "Mega basic projects (choose one)",
        title: "Build your own backend project",
        kind: "project",
        pace: "7 to 12 days",
        brief: "Pick an idea, such as an art sharing app, a fitness tracker or a nearby parks finder, and design the API yourself.",
        deliverable: "Repo link, API documentation and a short write-up of the choices you made.",
        links: [],
      },
      {
        id: "mid-movie",
        section: "Mega intermediate projects (choose one)",
        title: "Movie ticket booking",
        kind: "project",
        pace: "10 to 15 days",
        deliverable: "Repo link and a deployed link.",
        links: [{ label: "Movie ticket tutorial", url: yt("Pez37wmUaQM") }],
      },
      {
        id: "mid-doctor",
        section: "Mega intermediate projects (choose one)",
        title: "Doctor booking system",
        kind: "project",
        pace: "10 to 15 days",
        deliverable: "Repo link and a deployed link.",
        links: [{ label: "Doctor booking tutorial", url: "https://youtu.be/eRTTlS0zaW8" }],
      },
      {
        id: "mid-school",
        section: "Mega intermediate projects (choose one)",
        title: "School management (recommended)",
        kind: "project",
        pace: "10 to 15 days",
        brief:
          "Uses Next.js, so they should already have four or five multi-vendor level projects behind them. TypeScript and Prisma come first.",
        deliverable: "Repo link and a deployed link.",
        links: [
          { label: "Prisma", url: yt("CYH04BJzamo") },
          { label: "TypeScript basics", url: TS_BASICS },
          { label: "Front end", url: yt("myYlGLFxZas") },
          { label: "Back end", url: yt("6sfiAyKy8Jo") },
        ],
      },
      {
        id: "mid-food",
        section: "Mega intermediate projects (choose one)",
        title: "Food ordering web app",
        kind: "project",
        pace: "10 to 12 days",
        deliverable: "Repo link and a deployed link.",
        links: [
          { label: "TypeScript basics", url: TS_BASICS },
          { label: "Food ordering tutorial", url: yt("ardeKHEN1j4") },
        ],
      },
      {
        id: "adv-multivendor",
        section: "Mega advanced projects",
        title: "Multi-vendor MERN e-commerce",
        kind: "project",
        pace: "18 to 30 days",
        brief: "The biggest project on the roadmap. Follow the four video parts, then write a case study.",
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
        brief: "Every finished mega project needs a case study with a proper structure. Use the reference document for the layout.",
        deliverable: "A link to your case study document.",
        links: [
          { label: "Case study structure", url: "https://docs.google.com/document/d/14rKVfuyAj6exQCTdvm_ioThmAbxAnpxNuDQ3oMlU6lY/edit?usp=sharing" },
          { label: "Complete example", url: "https://github.com/hassaansaleem28/Multi-Vendor-Ecommerce-App" },
        ],
      },
    ],
  },
  {
    id: "beyond-mern",
    title: "Next.js, DevOps and mobile",
    summary: "What comes after the MERN projects: Next.js, deployment, React Native and a portfolio.",
    items: [
      {
        id: "nextjs",
        section: "Next.js",
        title: "Next.js course",
        kind: "course",
        pace: "10 to 15 days",
        links: [{ label: "Next.js playlist", url: "https://youtube.com/playlist?list=PLC3y8-rFHvwhIEc4I4YsRz5C7GOBnxSJY" }],
      },
      {
        id: "lms-nextjs",
        section: "Next.js",
        title: "Learning management system (Next.js)",
        kind: "project",
        pace: "7 to 20 days",
        deliverable: "Repo link and a deployed link.",
        links: [{ label: "LMS tutorial", url: yt("kf6yyxMck8Y") }],
      },
      {
        id: "devops-l0",
        section: "DevOps",
        title: "Dev Weekends DevOps series, level 0",
        kind: "video",
        brief: "Watch videos 1, 2, 5 and 6 of the series.",
        links: [{ label: "DevOps series", url: list("PL_yEmchnldCPbxySt5lOA-aUvSAYDMQN4") }],
      },
      {
        id: "devops-l1",
        section: "DevOps",
        title: "Dev Weekends DevOps series, level 1",
        kind: "video",
        brief: "Watch videos 3, 4 and 6 of the series.",
        links: [{ label: "DevOps series", url: list("PL_yEmchnldCPbxySt5lOA-aUvSAYDMQN4") }],
      },
      {
        id: "react-native",
        section: "Mobile",
        title: "React Native",
        kind: "course",
        brief: "Start with the playlist, then continue with the second video.",
        links: [
          { label: "React Native playlist", url: list("PL4cUxeGkcC9hNTz3sxqGTfxAwU-DIHJd2") },
          { label: "Then this", url: "https://youtu.be/4aS7g8OYHbg" },
        ],
      },
      {
        id: "nestjs",
        section: "Backend frameworks",
        title: "NestJS crash course",
        kind: "video",
        pace: "1 day",
        brief: "Good to have in a resume.",
        links: [{ label: "NestJS crash course", url: yt("2gtiffE3__U") }],
      },
      {
        id: "portfolio",
        section: "Show your work",
        title: "Portfolio website",
        kind: "project",
        pace: "2 to 3 days",
        brief: "Start from a template and make it yours. List your best projects with links.",
        deliverable: "Repo link and a deployed link.",
        links: [{ label: "Portfolio templates on GitHub", url: "https://github.com/topics/portfolio-template" }],
      },
      {
        id: "db-design",
        section: "Show your work",
        title: "Database design and management",
        kind: "video",
        links: [{ label: "Database design playlist", url: "https://www.youtube.com/watch?v=eYpXCdvKwEQ&list=PLDzeHZWIZsTpukecmA2p5rhHM14bl2dHU" }],
      },
    ],
  },
  {
    id: "python-ai",
    title: "Python and AI",
    summary: "Python fundamentals, then LLMs, RAG, LangChain, agents and MCP.",
    items: [
      {
        id: "python-core",
        section: "Python",
        title: "Python fundamentals",
        kind: "course",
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
        links: [],
      },
      {
        id: "python-dsa",
        section: "Python",
        title: "Data structures and algorithms in Python",
        kind: "course",
        brief: [
          "- Big O notation",
          "- Arrays, linked lists, hash tables, stacks, queues",
          "- Trees and graphs",
          "- Binary search, bubble sort, quick sort, merge sort",
          "- Recursion",
        ].join("\n"),
        links: [],
      },
      {
        id: "python-advanced",
        section: "Python",
        title: "Advanced Python",
        kind: "course",
        brief: [
          "- Inheritance, generators, iterators",
          "- List comprehensions and decorators",
          "- Multithreading and multiprocessing",
        ].join("\n"),
        links: [],
      },
      {
        id: "prompt-engineering",
        section: "LLMs",
        title: "Prompt engineering for developers",
        kind: "course",
        pace: "Short course",
        links: [{ label: "ChatGPT prompt engineering for developers", url: "https://www.deeplearning.ai/short-courses/chatgpt-prompt-engineering-for-developers/" }],
      },
      {
        id: "llm-basics",
        section: "LLMs",
        title: "LLM fundamentals",
        kind: "video",
        brief: "How LLMs work, then the Level 0 and Level 1 Gen AI sessions. For the core of LLMs and reasoning, add the extra playlist.",
        links: [{ label: "Core of LLMs and reasoning", url: list("PLoROMvodv4rOCXd21gf0CF4xr35yINeOy") }],
      },
      {
        id: "rag",
        section: "RAG and agents",
        title: "RAG and vector databases",
        kind: "video",
        brief: "Learn RAG from scratch, then study the architecture of a scalable RAG system.",
        links: [],
      },
      {
        id: "langchain",
        section: "RAG and agents",
        title: "LangChain series and project",
        kind: "course",
        brief: "Finish the series, then build the RAG pipeline with Chroma and FAISS, or the semantic book recommender.",
        deliverable: "Repo link for the project.",
        links: [{ label: "LangChain series", url: "https://youtube.com/playlist?list=PLKnIA16_RmvaTbihpo4MtzVm4XOQa0ER0" }],
      },
      {
        id: "langgraph",
        section: "RAG and agents",
        title: "LangGraph",
        kind: "course",
        links: [{ label: "LangGraph playlist", url: list("PLNIQLFWpQMRXmns-7UarmPIR6DN7bgEzZ") }],
      },
      {
        id: "mcp",
        section: "RAG and agents",
        title: "MCP: overview and building a server in Python",
        kind: "video",
        brief: "Watch what MCP is, then build an MCP server in Python end to end.",
        deliverable: "Repo link for your MCP server.",
        links: [],
      },
      {
        id: "agent-sdk",
        section: "RAG and agents",
        title: "Agent SDK",
        kind: "course",
        links: [{ label: "Agent SDK playlist", url: list("PLinedj3B30sA-XUqy01s8yrZ0r0QZMpQT") }],
      },
      {
        id: "a2a",
        section: "RAG and agents",
        title: "A2A crash course",
        kind: "course",
        links: [{ label: "A2A crash course", url: list("PL_pAv_JZgZkFuG9kUlImMzcBOyx0Nres9") }],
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
        brief: "Make a first contribution to the Dev Weekends extension. Your mentor will point you to an issue.",
        deliverable: "Link to your pull request.",
        links: [],
      },
      {
        id: "os-alpha-website",
        section: "Open source alpha",
        title: "Contribute to the website",
        kind: "assignment",
        brief: "Make a first contribution to the Dev Weekends website.",
        deliverable: "Link to your pull request.",
        links: [],
      },
      {
        id: "os-pre-gsoc",
        section: "Pre-GSoC and post-GSoC",
        title: "Contribute to a pre-GSoC organisation",
        kind: "project",
        brief: "Pick one of Expensify, AppFlowy or Cal.com. Read their contributor guide, set the project up and send a pull request.",
        deliverable: "Links to your merged or open pull requests.",
        links: [
          { label: "AppFlowy docs", url: "https://docs.appflowy.io" },
          { label: "Cal.com on GitHub", url: "https://github.com/calcom/cal.com" },
          { label: "Expensify on GitHub", url: "https://github.com/Expensify/App" },
        ],
      },
      {
        id: "os-programs",
        section: "Paid programs",
        title: "Shortlist fellowship and mentorship programs",
        kind: "reading",
        brief:
          "Read how each program works and when applications open. Beginners should aim for five to eight applications, intermediate mentees ten to fifteen.",
        deliverable: "A short list of the programs you will apply to, with their deadlines.",
        links: [
          { label: "Google Summer of Code", url: "https://summerofcode.withgoogle.com" },
          { label: "Outreachy", url: "https://www.outreachy.org" },
          { label: "LFX Mentorship", url: "https://mentorship.lfx.linuxfoundation.org" },
          { label: "MLH Fellowship", url: "https://fellowship.mlh.io" },
        ],
      },
    ],
  },
];

export function getRoadmapItem(roadmapId: string, itemId: string) {
  const roadmap = ROADMAPS.find((r) => r.id === roadmapId);
  const item = roadmap?.items.find((i) => i.id === itemId);
  return roadmap && item ? { roadmap, item } : null;
}

/** "frontend/html-css" -> the roadmap and item it points to. */
export function findByRef(ref: string | null) {
  if (!ref) return null;
  const [roadmapId, itemId] = ref.split("/");
  return getRoadmapItem(roadmapId, itemId);
}
