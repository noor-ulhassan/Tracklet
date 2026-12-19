import { LoadingPage, SkHeader, SkList, SkPanel, SkSplit } from "@/components/app/skeletons";

export default function Loading() {
  return (
    <LoadingPage>
      <SkHeader />
      <SkSplit main={<><SkPanel lines={6} /><SkList rows={4} /></>} side={<SkPanel lines={4} />} />
    </LoadingPage>
  );
}
