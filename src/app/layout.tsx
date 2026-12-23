import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Onest } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { APP_NAME, ORG_NAME } from "@/lib/brand";
import "./globals.css";

const onest = Onest({ variable: "--font-onest", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: `Tasks, reviews and attendance for ${ORG_NAME} clans.`,
};

export const viewport: Viewport = {
  themeColor: "#0e5a4e",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${onest.variable} ${bricolage.variable} h-full antialiased`}>
      <body className="min-h-full">
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
        {/* On top, so a message never covers the save bars at the bottom of a page. */}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
