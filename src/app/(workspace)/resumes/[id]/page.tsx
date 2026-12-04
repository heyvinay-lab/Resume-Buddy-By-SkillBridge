import { ResumeStudio } from "@/components/resumes/ResumeStudio";

export const metadata = { title: "Resume studio" };

export default async function Page({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  return <ResumeStudio id={id} initialView={query.view === "share" ? "share" : query.view === "preview" ? "preview" : query.view === "suggestions" ? "suggestions" : "content"} />;
}
