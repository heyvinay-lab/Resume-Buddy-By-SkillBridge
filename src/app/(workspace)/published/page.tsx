import { ResumeDashboard } from "@/components/resumes/ResumeDashboard";

export const metadata = { title: "Published Resumes" };

export default function Page() {
  return <ResumeDashboard publishedOnly />;
}
