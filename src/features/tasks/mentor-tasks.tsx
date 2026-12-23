import Link from "next/link";
import { ClipboardList, Plus, Route } from "lucide-react";
import { EmptyState, KIND_META, KindIcon, PageHeader, Panel, bucketMark } from "@/components/app/bits";
import { buttonVariants } from "@/components/ui/button";
import { AssignDrawer } from "@/features/tasks/assign-drawer";
import { dueLabel, formatShortDate, today } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Viewer } from "@/server/session";
import { getTaskBoard, type TaskBoardRow } from "@/server/queries/mentor";
import { BUCKET_LABEL, type Bucket } from "@/server/queries/stats";

const ORDER: Bucket[] = ["done", "waiting", "again", "todo"];

function NewTaskLink({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex flex-wrap gap-2", className)}>
      <AssignDrawer className={buttonVariants({ variant: "outline" })}>
        <Route /> From a roadmap
      </AssignDrawer>
      <AssignDrawer startOn="own" className={buttonVariants()}>
        <Plus /> New task
      </AssignDrawer>
    </span>
  );
}

export async function MentorTasks({ viewer }: { viewer: Viewer & { clan: NonNullable<Viewer["clan"]> } }) {
  const board = await getTaskBoard(viewer.clan.id);
  const todayKey = today();
  const open = board
    .filter((t) => !t.dueDate || t.dueDate >= todayKey)
    .sort((a, b) => (a.dueDate && b.dueDate ? a.dueDate.localeCompare(b.dueDate) : a.dueDate ? -1 : b.dueDate ? 1 : 0));
  const past = board.filter((t) => t.dueDate && t.dueDate < todayKey);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Tasks"
        description="What you've assigned and how far along each one is."
        className="pb-0"
        actions={<NewTaskLink />}
      />
      {board.length === 0 ? (
        <Panel>
          <EmptyState icon={ClipboardList} title="No tasks yet" action={<NewTaskLink />}>
            Create a task and it shows up here with how each mentee is getting on.
          </EmptyState>
        </Panel>
      ) : (
        <>
          <TaskSection title="Open" rows={open} todayKey={todayKey} empty="No open tasks. Everything has passed its due date." />
          {past.length > 0 ? <TaskSection title="Past due date" rows={past} todayKey={todayKey} /> : null}
        </>
      )}
    </div>
  );
}

function TaskSection({
  title,
  rows,
  todayKey,
  empty,
}: {
  title: string;
  rows: TaskBoardRow[];
  todayKey: string;
  empty?: string;
}) {
  return (
    <Panel title={title} action={<span className="text-sm text-muted-foreground tabular">{rows.length}</span>}>
      {rows.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y">
          {rows.map((t) => (
            <li key={t.id}>
              <TaskRow task={t} todayKey={todayKey} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function TaskRow({ task, todayKey }: { task: TaskBoardRow; todayKey: string }) {
  // The task itself is never "late"; mentees are. Past dates read as "Was due".
  const due = task.dueDate && task.dueDate < todayKey ? `Was due ${formatShortDate(task.dueDate)}` : dueLabel(task.dueDate, todayKey);
  const audience = task.audience === "clan" ? "Whole clan" : `${task.assigned} ${task.assigned === 1 ? "mentee" : "mentees"}`;
  return (
    <Link
      href={`/tasks/${task.id}`}
      className="flex items-center gap-4 px-5 py-3.5 outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted/60"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
        <KindIcon kind={task.kind} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-ink">{task.title}</span>
        <span className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-muted-foreground">
          <span>{KIND_META[task.kind].label}</span>
          <span>{audience}</span>
          <span>{due ?? "No due date"}</span>
        </span>
      </span>
      <span className="hidden w-52 shrink-0 sm:block">
        {task.assigned === 0 ? (
          <span className="block text-right text-sm text-muted-foreground">No mentees yet</span>
        ) : (
          <>
            <span
              role="img"
              aria-label={ORDER.map((b) => `${task.counts[b]} ${BUCKET_LABEL[b].toLowerCase()}`).join(", ")}
              className="flex h-1.5 overflow-hidden rounded-full bg-muted"
            >
              {ORDER.map((b) =>
                b !== "todo" && task.counts[b] > 0 ? (
                  <span key={b} className={bucketMark(b)} style={{ width: `${(task.counts[b] / task.assigned) * 100}%` }} />
                ) : null,
              )}
            </span>
            <span className="mt-1.5 flex justify-between text-xs text-muted-foreground tabular">
              <span>
                {task.counts.done} of {task.assigned} done
              </span>
              {task.overdue > 0 ? <span className="font-medium text-late">{task.overdue} overdue</span> : null}
            </span>
          </>
        )}
      </span>
    </Link>
  );
}
