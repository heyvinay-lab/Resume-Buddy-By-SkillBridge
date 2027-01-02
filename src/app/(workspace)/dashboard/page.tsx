import { ResumeDashboard } from "@/components/resumes/ResumeDashboard";
import { parseDashboardFilter } from "@/lib/resume/dashboard-filter";

export const metadata = { title: "My Resumes" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const { filter } = await searchParams;
  return <ResumeDashboard initialFilter={parseDashboardFilter(filter)} />;
}
