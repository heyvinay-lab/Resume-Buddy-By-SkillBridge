import type { Metadata } from "next";
import { buildPublicMetadata } from "@/lib/seo/metadata";
import { TemplatePreview } from "@/components/resume/TemplatePreview";
import { JsonLd } from "@/components/seo/JsonLd";
import { DEFAULT_RESUME_TEMPLATE_ID } from "@/components/templates/registry";
import { resolveValidTemplateId } from "@/lib/auth/return-path";
import { EDITORIAL_LAST_MODIFIED } from "@/lib/config/site";
import {
  buildApplicationNode,
  buildBreadcrumbNode,
  buildOrganizationNode,
  buildWebPageNode,
  buildWebsiteNode,
} from "@/lib/seo/schema";

const TITLE = "Resume Layout Preview";
const DESCRIPTION =
  "Preview Resume Buddy's Portfolio Classic A4 resume layout with Smart Auto Fit, US Letter sizing, grayscale verification, selectable PDF, and Word (.docx) export.";

export const metadata: Metadata = buildPublicMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/preview",
});

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ template?: string }>;
}) {
  const { template } = await searchParams;
  const selected = resolveValidTemplateId(template) ?? DEFAULT_RESUME_TEMPLATE_ID;

  const schemaGraph = [
    buildOrganizationNode(),
    buildWebsiteNode(),
    buildApplicationNode(),
    buildWebPageNode({
      urlPath: "/preview",
      name: TITLE,
      description: DESCRIPTION,
      dateModified: EDITORIAL_LAST_MODIFIED.preview,
    }),
    buildBreadcrumbNode("/preview", [
      { name: "Home", path: "/" },
      { name: "Templates Preview", path: "/preview" },
    ]),
  ];

  return (
    <>
      <JsonLd data={schemaGraph} />
      <TemplatePreview initialTemplate={selected} />
    </>
  );
}
