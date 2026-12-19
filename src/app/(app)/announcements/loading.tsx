import { LoadingPage, SkHeader, SkPanel } from "@/components/app/skeletons";

export default function Loading() {
  return (
    <LoadingPage>
      <SkHeader action={false} />
      <SkPanel lines={2} />
      <SkPanel lines={4} />
      <SkPanel lines={3} />
    </LoadingPage>
  );
}
