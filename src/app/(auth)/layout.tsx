import Link from "next/link";
import { APP_NAME, ORG_NAME } from "@/lib/brand";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-[400px]">
          <Link href="/" className="mb-10 flex items-center gap-2.5">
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
          {children}
        </div>
      </div>
    </div>
  );
}
