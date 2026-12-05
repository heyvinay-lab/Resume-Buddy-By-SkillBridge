import { StartWorkspace } from "@/components/resume/StartWorkspace";

export const metadata = { title: "Create a resume" };

export default async function CreatePage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const params = await searchParams;
  const mode = params.mode === "blank" || params.mode === "import" || params.mode === "tailor" ? params.mode : undefined;
  return <StartWorkspace mode={mode} />;
}
