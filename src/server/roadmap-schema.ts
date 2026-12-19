import { z } from "zod";
import { TASK_KINDS } from "@/db/schema";
import { zOptionalText } from "@/server/action-utils";

/** One link on a roadmap step. */
export const roadmapLinkInput = z.object({
  label: z.string().trim().min(1, "Give every link a name.").max(120),
  url: z
    .string()
    .trim()
    .url("One of the links isn't a full web address. Start it with https://")
    .refine((v) => /^https?:\/\//i.test(v), "Links need to start with http:// or https://"),
});

/** What a roadmap step holds. Used when saving a step and when a mentor edits one just for an assignment. */
export const roadmapStepFields = z.object({
  title: z.string().trim().min(2, "Give the step a title.").max(140),
  kind: z.enum(TASK_KINDS),
  pace: zOptionalText(80),
  brief: zOptionalText(4000),
  deliverable: zOptionalText(600),
  links: z.array(roadmapLinkInput).max(20, "Keep it to 20 links or fewer.").default([]),
});
