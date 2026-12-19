import { LoadingPage, SkHeader, SkPanel, SkTabs } from "@/components/app/skeletons";

export default function Loading() {
  return (
    <LoadingPage>
      <SkHeader action={false} />
      <SkTabs count={5} />
      <SkPanel lines={8} />
    </LoadingPage>
  );
}
