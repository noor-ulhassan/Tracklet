import type { Metadata } from "next";
import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { clan, invite, membership, user } from "@/db/schema";
import { googleEnabled } from "@/lib/safe-next";
import { getCurrentUser } from "@/server/session";
import { SignupForm } from "../../forms";
import { JoinButton, SignOutButton } from "./join-button";

export const metadata: Metadata = { title: "Join your clan" };

export default async function InvitePage({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const [row] = await db
    .select({ invite, clanName: clan.name, track: clan.track, inviter: user.name })
    .from(invite)
    .innerJoin(clan, eq(clan.id, invite.clanId))
    .leftJoin(user, eq(user.id, invite.invitedById))
    .where(eq(invite.token, token));

  if (!row) {
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink">This invite isn&apos;t valid anymore</h1>
        <p className="mt-3 text-[0.95rem] text-muted-foreground">
          It may have been removed or replaced. Ask your mentor to send you a fresh link.
        </p>
        <p className="mt-6 text-sm">
          <Link href="/login" className="font-medium text-pine hover:underline">
            Go to sign in
          </Link>
        </p>
      </>
    );
  }

  const current = await getCurrentUser();
  const intro = (
    <>
      <p className="text-sm text-muted-foreground">
        {row.inviter ? `${row.inviter} invited you` : "You're invited"} as a {row.invite.role}
      </p>
      <h1 className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-ink">Join {row.clanName}</h1>
      {row.track ? <p className="mt-1 text-[0.95rem] text-muted-foreground">{row.track}</p> : null}
    </>
  );

  if (current) {
    const [already] = await db
      .select({ id: membership.id })
      .from(membership)
      .where(and(eq(membership.clanId, row.invite.clanId), eq(membership.userId, current.id)));
    if (already) {
      return (
        <>
          {intro}
          <Link href="/home" className="mt-6 inline-block font-medium text-pine hover:underline">
            You&apos;re already in this clan. Go to your home.
          </Link>
        </>
      );
    }
    if (current.email.toLowerCase() !== row.invite.email) {
      return (
        <>
          {intro}
          <p className="mt-6 text-[0.95rem] text-muted-foreground">
            This invite is for another email address, and you&apos;re signed in as{" "}
            <span className="font-medium text-ink">{current.email}</span>. Sign out, then open the link again with the
            email your mentor added.
          </p>
          <SignOutButton />
        </>
      );
    }
    return (
      <>
        {intro}
        {row.invite.acceptedAt ? (
          <p className="mt-6 text-[0.95rem] text-muted-foreground">
            This invite was already used. Ask your mentor to add you again.
          </p>
        ) : (
          <>
            <div className="mt-7 mb-4 rounded-xl border bg-card p-4 text-sm">
              Signed in as <span className="font-medium text-ink">{current.email}</span>
            </div>
            <JoinButton token={token} clanName={row.clanName} />
          </>
        )}
      </>
    );
  }

  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, row.invite.email));
  if (existing) {
    return (
      <>
        {intro}
        <p className="mt-6 text-[0.95rem] text-muted-foreground">
          You already have an account with <span className="font-medium text-ink">{row.invite.email}</span>.
        </p>
        <Link
          href={`/login?next=${encodeURIComponent(`/invite/${token}`)}`}
          className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-lg bg-pine text-[0.95rem] font-medium text-primary-foreground hover:bg-pine-deep"
        >
          Sign in to join
        </Link>
      </>
    );
  }

  return (
    <>
      {intro}
      <div className="mt-7">
        <SignupForm next="/home" google={googleEnabled} lockedEmail={row.invite.email} />
      </div>
    </>
  );
}
