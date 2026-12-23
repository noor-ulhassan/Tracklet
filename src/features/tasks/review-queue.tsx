import { dayKey, formatShortDate, timeAgo } from "@/lib/dates";
import { getReviewBoard, type ReviewBoardItem } from "@/server/queries/mentor";
import { ReviewWorkbench, type WorkbenchItem } from "./review-workbench";

function minutesLabel(m: number) {
  if (!m) return null;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return [h ? `${h} h` : null, rest ? `${rest} min` : null].filter(Boolean).join(" ");
}

function toItem(it: ReviewBoardItem, now: Date): WorkbenchItem {
  const sent = it.submittedAt ? new Date(it.submittedAt) : null;
  return {
    id: it.id,
    sentAt: sent?.toISOString() ?? null,
    menteeId: it.menteeId,
    menteeName: it.menteeName,
    menteeImage: it.menteeImage,
    taskTitle: it.taskTitle,
    kind: it.kind,
    points: it.points,
    pointsAwarded: it.pointsAwarded,
    sent: sent ? timeAgo(sent, now) : null,
    waitingDays: sent ? Math.floor((now.getTime() - sent.getTime()) / 86_400_000) : 0,
    late: !!(sent && it.dueDate && dayKey(sent) > it.dueDate),
    due: it.dueDate ? `Due ${formatShortDate(it.dueDate)}` : null,
    reviewed: it.reviewedAt ? timeAgo(new Date(it.reviewedAt), now) : null,
    submissionUrl: it.submissionUrl,
    submissionNote: it.submissionNote,
    logCount: it.logCount,
    logTime: minutesLabel(it.logMinutes),
    recentLogs: it.recentLogs.map((l) => ({ day: formatShortDate(l.day), note: l.note, time: minutesLabel(l.minutes ?? 0) })),
  };
}

/** `openId` opens that submission straight away, for links from the home page and profiles. */
export async function ReviewQueue({ clanId, openId }: { clanId: string; openId?: string }) {
  const board = await getReviewBoard(clanId);
  const now = new Date();
  return (
    <ReviewWorkbench
      startOpen={openId}
      waiting={board.waiting.map((i) => toItem(i, now))}
      sentBack={board.sentBack.map((i) => toItem(i, now))}
      reviewed={board.reviewed.map((i) => toItem(i, now))}
    />
  );
}
