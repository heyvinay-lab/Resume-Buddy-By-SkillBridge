import { permanentRedirect } from "next/navigation";

export default function TemplatesRedirectPage() {
  permanentRedirect("/preview");
}
