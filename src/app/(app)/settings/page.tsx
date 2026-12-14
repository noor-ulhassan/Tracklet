import type { Metadata } from "next";
import { PageHeader, Panel } from "@/components/app/bits";
import { PasswordForm, ProfileForm } from "@/features/settings/forms";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Settings" description="Your mentors see these details on your profile." />
      <Panel title="Profile" bodyClassName="p-5 sm:p-6">
        <ProfileForm
          initial={{
            name: user.name,
            email: user.email,
            headline: user.headline ?? "",
            github: user.github ?? "",
            linkedin: user.linkedin ?? "",
            phone: user.phone ?? "",
            city: user.city ?? "",
          }}
        />
      </Panel>
      <Panel title="Password" bodyClassName="p-5 sm:p-6">
        <PasswordForm />
      </Panel>
    </div>
  );
}
