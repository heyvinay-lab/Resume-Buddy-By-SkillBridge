import { handleResumeIngestionRequest } from "@/lib/resume/ingest-handler";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  return handleResumeIngestionRequest(request);
}
