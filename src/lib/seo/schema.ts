import {
  BRAND_NAME,
  ORGANIZATION_NAME,
  PRODUCT_NAME,
  SITE_DESCRIPTION,
  SITE_URL,
  getSupportEmail,
} from "@/lib/config/site";

export type JsonLdNode = Record<string, unknown>;

export function absUrl(path: string): string {
  return new URL(path, SITE_URL).href;
}

export const ORG_ID = absUrl("/#organization");
export const WEBSITE_ID = absUrl("/#website");
export const APPLICATION_ID = absUrl("/#application");

export function serializeJsonLd(payload: JsonLdNode | JsonLdNode[]): string {
  const wrapped = Array.isArray(payload)
    ? { "@context": "https://schema.org", "@graph": payload }
    : { "@context": "https://schema.org", ...payload };
  return JSON.stringify(wrapped).replace(/</g, "\\u003c");
}

export function buildOrganizationNode(): JsonLdNode {
  const supportEmail = getSupportEmail();
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: ORGANIZATION_NAME,
    url: SITE_URL.origin,
    description:
      "SkillBridge builds practical career preparation and resume documentation tools, including Resume Buddy.",
    logo: {
      "@type": "ImageObject",
      url: absUrl("/icon"),
    },
    ...(supportEmail
      ? {
          email: supportEmail,
          contactPoint: [
            {
              "@type": "ContactPoint",
              contactType: "customer support",
              email: supportEmail,
              url: absUrl("/contact"),
            },
          ],
        }
      : {}),
  };
}

export function buildWebsiteNode(): JsonLdNode {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: SITE_URL.origin,
    name: BRAND_NAME,
    inLanguage: "en",
    publisher: { "@id": ORG_ID },
  };
}

export function buildApplicationNode(): JsonLdNode {
  return {
    "@type": "WebApplication",
    "@id": APPLICATION_ID,
    name: BRAND_NAME,
    alternateName: PRODUCT_NAME,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    inLanguage: "en",
    url: SITE_URL.origin,
    description: SITE_DESCRIPTION,
    publisher: { "@id": ORG_ID },
    featureList: [
      "Reusable 12-section Career Profile separated from job-specific resume drafts",
      "PDF, Word DOCX, and plain-text resume import with user confirmation before saving",
      "Evidence-checked job tailoring with side-by-side diffs and missing requirement warnings",
      "Separated deterministic ATS Compatibility and Job Match diagnostics",
      "Smart Auto Fit A4 and US Letter pagination with selectable-text PDF and Word DOCX export",
      "Owner-controlled public resume links that default to noindex with per-field contact visibility and instant revocation",
    ],
  };
}

export function buildWebPageNode(input: {
  urlPath: string;
  name: string;
  description: string;
  type?: "WebPage" | "AboutPage" | "ContactPage" | "CollectionPage";
  dateModified?: string;
}): JsonLdNode {
  const pageUrl = absUrl(input.urlPath);
  return {
    "@type": input.type ?? "WebPage",
    "@id": `${pageUrl}#webpage`,
    url: pageUrl,
    name: input.name,
    description: input.description,
    inLanguage: "en",
    isPartOf: { "@id": WEBSITE_ID },
    about: { "@id": APPLICATION_ID },
    ...(input.dateModified ? { dateModified: input.dateModified } : {}),
  };
}

export function buildBreadcrumbNode(
  urlPath: string,
  items: ReadonlyArray<{ name: string; path: string }>
): JsonLdNode {
  const pageUrl = absUrl(urlPath);
  return {
    "@type": "BreadcrumbList",
    "@id": `${pageUrl}#breadcrumb`,
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: absUrl(item.path),
    })),
  };
}

export function buildFaqNode(
  urlPath: string,
  faqs: ReadonlyArray<{ question: string; answer: string }>
): JsonLdNode {
  const pageUrl = absUrl(urlPath);
  return {
    "@type": "FAQPage",
    "@id": `${pageUrl}#faq`,
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function buildArticleNode(input: {
  urlPath: string;
  headline: string;
  description: string;
  datePublished: string;
  dateModified: string;
  section: string;
}): JsonLdNode {
  const pageUrl = absUrl(input.urlPath);
  return {
    "@type": "Article",
    "@id": `${pageUrl}#article`,
    headline: input.headline,
    description: input.description,
    datePublished: input.datePublished,
    dateModified: input.dateModified,
    articleSection: input.section,
    inLanguage: "en",
    author: {
      "@type": "Organization",
      "@id": ORG_ID,
      name: BRAND_NAME,
    },
    publisher: { "@id": ORG_ID },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${pageUrl}#webpage`,
    },
  };
}
