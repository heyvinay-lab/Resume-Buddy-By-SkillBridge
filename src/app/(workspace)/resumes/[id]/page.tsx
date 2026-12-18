import { ResumeStudio } from "@/components/resumes/ResumeStudio";

export const metadata = { title: "Resume studio" };

export default async function Page({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const viewParam = query.view;
  const initialView =
    viewParam === "share" ||
    viewParam === "preview" ||
    viewParam === "suggestions" ||
    viewParam === "design" ||
    viewParam === "analysis"
      ? viewParam
      : "content";
  return <ResumeStudio id={id} initialView={initialView} />;
}
