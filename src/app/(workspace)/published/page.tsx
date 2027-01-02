import { redirect } from "next/navigation";

export default function PublishedRedirectPage() {
  redirect("/dashboard?filter=published");
}
