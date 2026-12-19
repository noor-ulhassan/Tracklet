import Link from "next/link";
import { NavProgress } from "@/components/app/nav-progress";
import { APP_NAME, ORG_NAME } from "@/lib/brand";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <NavProgress />
      <div className="flex min-h-dvh flex-col px-6 py-8 sm:px-10 lg:min-h-0">
        <Link href="/" className="flex w-fit items-center gap-2.5 rounded-lg">
          <span className="grid size-10 place-items-center rounded-xl bg-pine text-primary-foreground">
            <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
              <path d="M4 17h5v-5h5V7h6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="leading-tight">
            <span className="block font-heading text-lg font-semibold text-ink">{APP_NAME}</span>
            <span className="block text-xs text-muted-foreground">{ORG_NAME} clans</span>
          </span>
        </Link>
        <div className="flex flex-1 items-center py-12">
          <div className="mx-auto w-full max-w-[400px]">{children}</div>
        </div>
        <p className="text-xs text-muted-foreground">Trouble signing in? Ask your mentor to check your invite.</p>
      </div>

      <aside className="relative hidden overflow-hidden bg-pine-deep text-white lg:block" aria-hidden>
        <svg viewBox="0 0 400 400" className="pointer-events-none absolute -right-20 -bottom-24 h-[560px] text-white/[0.05]">
          <path d="M0 380h120V270h120V160h160" fill="none" stroke="currentColor" strokeWidth="56" strokeLinejoin="round" />
        </svg>
        <div className="relative flex h-full flex-col items-center justify-center gap-7 px-12 text-center">
          <span className="grid size-28 place-items-center rounded-[2rem] bg-white text-pine-deep shadow-[0_20px_60px_-20px_rgba(0,0,0,0.45)]">
            <svg viewBox="0 0 24 24" className="size-14" aria-hidden>
              <path d="M4 17h5v-5h5V7h6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <div className="space-y-3">
            <p className="font-heading text-6xl leading-none font-semibold tracking-[-0.04em]">{APP_NAME}</p>
            <p className="mx-auto max-w-[28ch] text-lg text-white/70">Mentorship for {ORG_NAME} clans, one step at a time.</p>
          </div>
        </div>
      </aside>
    </div>
  );
}
