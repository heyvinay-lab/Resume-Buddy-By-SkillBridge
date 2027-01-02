import type { Metadata } from "next";
import { buildPublicMetadata } from "@/lib/seo/metadata";
import { HelpCenterWorkspace } from "@/components/help/HelpCenterWorkspace";
import { JsonLd } from "@/components/seo/JsonLd";
import { EDITORIAL_LAST_MODIFIED, getSupportEmail } from "@/lib/config/site";
import {
  buildBreadcrumbNode,
  buildOrganizationNode,
  buildWebPageNode,
  buildWebsiteNode,
} from "@/lib/seo/schema";

const TITLE = "Help Center";
const DESCRIPTION =
  "Answers on creating resumes, 12-section Career Profile management, file import formats, Smart Auto Fit, PDF/DOCX exports, link privacy, and account deletion.";

export const metadata: Metadata = buildPublicMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/help",
});

export default function HelpCenterPage() {
  const email = getSupportEmail();
  const supportHref = email ? `mailto:${email}` : undefined;

  const schemaGraph = [
    buildOrganizationNode(),
    buildWebsiteNode(),
    buildWebPageNode({
      urlPath: "/help",
      name: TITLE,
      description: DESCRIPTION,
      dateModified: EDITORIAL_LAST_MODIFIED.help,
    }),
    buildBreadcrumbNode("/help", [
      { name: "Home", path: "/" },
      { name: "Help Center", path: "/help" },
    ]),
  ];

  return (
    <>
      <JsonLd data={schemaGraph} />
      <HelpCenterWorkspace supportHref={supportHref} />
    </>
  );
}
