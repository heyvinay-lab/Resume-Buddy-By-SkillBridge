import { crc32 } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import type { ParsedResumeDraft } from "@/lib/ai/schemas";
import {
  ParsedResumeDraftSchema,
  ResumeRawTextIngestSchema,
} from "@/lib/ai/schemas";
import { verifyImportedDraft } from "@/lib/ai/verify-import";
import type { AuthenticatedUser } from "@/lib/auth/verify";
import { sanitizeDraftForPersistence } from "@/lib/master-bank/persist";
import {
  detectResumeFileKind,
  extractResumeTextFromFile,
  MAX_RAW_TEXT_CHARS,
  normalizeAndValidateRawText,
  ResumeValidationError,
  validateDocxUpload,
} from "@/lib/resume/extract-text";
import { handleResumeIngestionRequest } from "@/lib/resume/ingest-handler";
import type { MasterBankItem, Profile } from "@/types/resume";

/**
 * Builds a standards-compliant uncompressed (STORE) ZIP archive in memory so
 * tests exercise `mammoth.extractRawText` directly on real OpenXML `.docx` bytes.
 */
function createZipArchive(
  files: Array<{ name: string; content: string }>
): Uint8Array<ArrayBuffer> {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, "utf8");
    const dataBuf = Buffer.from(file.content, "utf8");
    const checksum = crc32(dataBuf) >>> 0;

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // local file header signature
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0, 6); // flags
    localHeader.writeUInt16LE(0, 8); // compression method 0 (STORE)
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0, 12); // mod date
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra len

    localChunks.push(localHeader, nameBuf, dataBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // central dir signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0, 8); // flags
    centralHeader.writeUInt16LE(0, 10); // method 0
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralChunks.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralSize = centralChunks.reduce((sum, b) => sum + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  const combined = Buffer.concat([...localChunks, ...centralChunks, eocd]);
  const out = new Uint8Array(new ArrayBuffer(combined.byteLength));
  out.set(combined);
  return out;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildMinimalDocxBuffer(paragraphs: string[]): Uint8Array<ArrayBuffer> {
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const bodyXml = paragraphs
    .map((p) => `<w:p><w:r><w:t>${escapeXml(p)}</w:t></w:r></w:p>`)
    .join("");

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${bodyXml}</w:body>
</w:document>`;

  return createZipArchive([
    { name: "[Content_Types].xml", content: contentTypes },
    { name: "_rels/.rels", content: rels },
    { name: "word/document.xml", content: documentXml },
  ]);
}

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const BASE_PROFILE: Profile = {
  id: "user-123",
  email: "alex@example.com",
  full_name: "Alex Example",
  phone: null,
  location: null,
  linkedin_url: null,
  github_url: null,
  portfolio_url: null,
  summary: null,
  languages: [],
  is_guest: false,
  created_at: "2026-12-02T00:00:00.000Z",
  updated_at: "2026-12-02T00:00:00.000Z",
};

const SAMPLE_DRAFT: ParsedResumeDraft = {
  profile: {
    full_name: "Alex Example",
    email: "not-a-valid-email",
    phone: "+1 202-555-0142",
    location: "Chicago, IL",
    linkedin_url: "https://linkedin.com/in/example-developer",
    github_url: "https://github.com/example-developer",
    portfolio_url: "https://portfolio.example.test",
    summary: "Full-stack engineer building Next.js and Kotlin apps.",
    languages: [{ name: "English", proficiency: "Fluent" }],
  },
  items: [
    {
      item_type: "project",
      title: "Offline Gallery",
      subtitle: "Android Media Manager",
      location: null,
      start_date: "2025",
      end_date: "Present",
      is_current: true,
      bullets: [
        "Built offline gallery cleaner with Kotlin and Jetpack Compose.",
        "   ",
      ],
      tags: ["Kotlin", "Jetpack Compose", "Kotlin"],
      metadata: { live_url: "https://gallery.example.test" },
      sort_order: 0,
    },
    {
      item_type: "skill",
      title: "   ",
      subtitle: null,
      location: null,
      start_date: null,
      end_date: null,
      is_current: false,
      bullets: [],
      tags: ["Rust"],
      metadata: {},
      sort_order: 1,
    },
  ],
};

describe("Multi-Format Resume Extraction (DOCX + Raw Text)", () => {
  it("extracts text cleanly from a valid .docx buffer using mammoth", async () => {
    const docxBytes = buildMinimalDocxBuffer([
      "Alex Example — Software Engineer",
      "Built Offline Gallery using Kotlin, Jetpack Compose, TypeScript, Next.js, and Supabase Postgres.",
      "Education: B.Tech Computer Science, Example Technical College (2023 - 2027).",
    ]);

    const extracted = await extractResumeTextFromFile(
      { name: "resume.docx", type: DOCX_MIME, size: docxBytes.byteLength },
      docxBytes
    );

    expect(extracted.sourceType).toBe("docx");
    expect(extracted.totalPages).toBeNull();
    expect(extracted.nonWhitespaceChars).toBeGreaterThanOrEqual(80);
    expect(extracted.text).toContain("Offline Gallery");
    expect(extracted.text).toContain("Jetpack Compose");
  });

  it("rejects images, legacy .doc, bad DOCX signatures, and near-empty .docx (422)", async () => {
    expect(() =>
      detectResumeFileKind({ name: "scan.jpg", type: "image/jpeg" })
    ).toThrowError(ResumeValidationError);

    expect(() =>
      detectResumeFileKind({ name: "legacy.doc", type: "application/msword" })
    ).toThrowError(ResumeValidationError);

    const bogusBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
    expect(() =>
      validateDocxUpload(
        { name: "fake.docx", type: DOCX_MIME, size: bogusBytes.byteLength },
        bogusBytes
      )
    ).toThrowError(ResumeValidationError);

    const tinyDocx = buildMinimalDocxBuffer(["Hi"]);
    await expect(
      extractResumeTextFromFile(
        { name: "empty-scan.docx", type: DOCX_MIME, size: tinyDocx.byteLength },
        tinyDocx
      )
    ).rejects.toMatchObject({ name: "ResumeValidationError", status: 422 });
  });

  it("validates pasted raw_text length bounds and normalization", () => {
    expect(() => normalizeAndValidateRawText("   ")).toThrowError(
      expect.objectContaining({ status: 400 })
    );

    expect(() =>
      normalizeAndValidateRawText("Too short resume snippet")
    ).toThrowError(expect.objectContaining({ status: 422 }));

    expect(() =>
      normalizeAndValidateRawText("a".repeat(MAX_RAW_TEXT_CHARS + 1))
    ).toThrowError(expect.objectContaining({ status: 413 }));

    const normalized = normalizeAndValidateRawText(
      "Alex Example\r\nFull-Stack Engineer\u0000\n\n\n\nExperience: Built production Next.js + TypeScript apps and Kotlin Jetpack Compose apps."
    );
    expect(normalized.text).not.toContain("\u0000");
    expect(normalized.text).not.toContain("\r\n");
    expect(normalized.nonWhitespaceChars).toBeGreaterThanOrEqual(80);

    const schemaParsed = ResumeRawTextIngestSchema.parse({
      raw_text: normalized.text,
      auto_save: true,
    });
    expect(schemaParsed.auto_save).toBe(true);
  });
});

function toSavedItem(
  id: string,
  item: ParsedResumeDraft["items"][number]
): MasterBankItem {
  return {
    id,
    user_id: BASE_PROFILE.id,
    item_type: item.item_type,
    title: item.title,
    subtitle: item.subtitle ?? null,
    location: item.location ?? null,
    start_date: item.start_date ?? null,
    end_date: item.end_date ?? null,
    is_current: item.is_current ?? false,
    bullets: item.bullets ?? [],
    tags: item.tags ?? [],
    metadata: item.metadata ?? {},
    sort_order: item.sort_order ?? 0,
    created_at: "2026-12-02T00:00:00.000Z",
    updated_at: "2026-12-02T00:00:00.000Z",
  };
}

describe("Auto-Save Sanitization & Unified Ingestion Endpoint", () => {
  it("sanitizes parsed drafts without wiping populated profile fields or crashing on malformed email", () => {
    const result = sanitizeDraftForPersistence(SAMPLE_DRAFT, BASE_PROFILE, 5);

    // Existing non-guest email & full_name stay untouched; valid fields update cleanly
    expect(result.profileUpdates?.email).toBeUndefined();
    expect(result.profileUpdates?.full_name).toBeUndefined();
    expect(result.profileUpdates?.summary).toBe(SAMPLE_DRAFT.profile.summary);
    expect(result.profileUpdates?.phone).toBe(SAMPLE_DRAFT.profile.phone);

    // Blank-title item dropped; blank bullet dropped; duplicate tag deduplicated; sort_order preserved
    expect(result.items).toHaveLength(1);
    expect(result.items[0].title).toBe("Offline Gallery");
    expect(result.items[0].bullets).toEqual([
      "Built offline gallery cleaner with Kotlin and Jetpack Compose.",
    ]);
    expect(result.items[0].tags).toEqual(["Kotlin", "Jetpack Compose"]);
    expect(result.items[0].sort_order).toBe(5);

    // Empty full_name gets backfilled from parsed full_name; invalid email ignored
    const blankNameResult = sanitizeDraftForPersistence(SAMPLE_DRAFT, {
      ...BASE_PROFILE,
      email: null,
      full_name: "",
    });
    expect(blankNameResult.profileUpdates?.full_name).toBe("Alex Example");
    expect(blankNameResult.profileUpdates?.email).toBeUndefined(); // invalid email ignored
  });

  it("handles raw_text ingestion with auto_save=false vs auto_save=true cleanly", async () => {
    const authUser: AuthenticatedUser = {
      uid: BASE_PROFILE.id,
      email: BASE_PROFILE.email,
      name: BASE_PROFILE.full_name,
      profile: BASE_PROFILE,
    };
    const saveDraftSpy = vi.fn(async () => ({
      profile: {
        ...BASE_PROFILE,
        summary: SAMPLE_DRAFT.profile.summary,
      },
      items: [
        toSavedItem("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", SAMPLE_DRAFT.items[0]),
      ],
    }));

    const sampleResumeText =
      "Alex Example - Software Engineer. Built Offline Gallery offline gallery manager in Kotlin & Jetpack Compose, plus Next.js TypeScript web apps.";

    // Case 1: Preview mode (auto_save: false) does not call saveDraft
    const previewRes = await handleResumeIngestionRequest(
      new Request("http://localhost/api/ingest-resume", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ raw_text: sampleResumeText, auto_save: false }),
      }),
      {
        authenticate: async () => authUser,
        generateDraft: async () => ({
          data: SAMPLE_DRAFT,
          provider: "gemini",
          model: "gemini-3.5-flash-lite",
        }),
        saveDraft: saveDraftSpy,
      }
    );

    expect(previewRes.status).toBe(200);
    const previewJson = (await previewRes.json()) as {
      source_type: string;
      auto_saved: boolean;
      saved_items?: unknown[];
    };
    expect(previewJson.source_type).toBe("raw_text");
    expect(previewJson.auto_saved).toBe(false);
    expect(previewJson.saved_items).toBeUndefined();
    expect(saveDraftSpy).not.toHaveBeenCalled();

    // Case 2: Auto-save mode persists Profile + Items immediately
    const autoSaveRes = await handleResumeIngestionRequest(
      new Request("http://localhost/api/ingest-resume", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ raw_text: sampleResumeText, auto_save: true }),
      }),
      {
        authenticate: async () => authUser,
        generateDraft: async () => ({
          data: SAMPLE_DRAFT,
          provider: "groq",
          model: "openai/gpt-oss-120b",
        }),
        saveDraft: saveDraftSpy,
      }
    );

    expect(autoSaveRes.status).toBe(200);
    const autoSaveJson = (await autoSaveRes.json()) as {
      source_type: string;
      auto_saved: boolean;
      provider_used: string;
      saved_items: MasterBankItem[];
      profile: Profile;
    };
    expect(autoSaveJson.source_type).toBe("raw_text");
    expect(autoSaveJson.auto_saved).toBe(true);
    expect(autoSaveJson.provider_used).toBe("groq");
    expect(autoSaveJson.saved_items).toHaveLength(1);
    expect(saveDraftSpy).toHaveBeenCalledTimes(1);
  });

  it("handles multipart .docx upload with auto_save=true and returns 422 on empty .docx", async () => {
    const authUser: AuthenticatedUser = {
      uid: BASE_PROFILE.id,
      email: BASE_PROFILE.email,
      name: BASE_PROFILE.full_name,
      profile: BASE_PROFILE,
    };

    const validDocxBytes = buildMinimalDocxBuffer([
      "Alex Example - Full-Stack & Android Engineer",
      "Offline Gallery: Built offline media organizer with Kotlin, Jetpack Compose, Room, and Media3.",
    ]);
    const formData = new FormData();
    formData.append(
      "file",
      new File([validDocxBytes], "example-resume.docx", { type: DOCX_MIME })
    );
    formData.append("auto_save", "true");

    const okRes = await handleResumeIngestionRequest(
      new Request("http://localhost/api/ingest-resume", {
        method: "POST",
        body: formData,
      }),
      {
        authenticate: async () => authUser,
        generateDraft: async () => ({
          data: SAMPLE_DRAFT,
          provider: "gemini",
          model: "gemini-3.5-flash-lite",
        }),
        saveDraft: async ({ draft }) => ({
          profile: BASE_PROFILE,
          items: [
            toSavedItem("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", draft.items[0]),
          ],
        }),
      }
    );

    expect(okRes.status).toBe(200);
    const okJson = (await okRes.json()) as {
      source_type: string;
      auto_saved: boolean;
      saved_items: MasterBankItem[];
    };
    expect(okJson.source_type).toBe("docx");
    expect(okJson.auto_saved).toBe(true);
    expect(okJson.saved_items).toHaveLength(1);

    // Near-empty DOCX rejected with 422
    const tinyDocx = buildMinimalDocxBuffer(["Hi"]);
    const emptyForm = new FormData();
    emptyForm.append(
      "file",
      new File([tinyDocx], "scanned.docx", { type: DOCX_MIME })
    );

    const errRes = await handleResumeIngestionRequest(
      new Request("http://localhost/api/ingest-resume", {
        method: "POST",
        body: emptyForm,
      }),
      {
        authenticate: async () => authUser,
      }
    );
    expect(errRes.status).toBe(422);
  });

  it("normalizes bare resume URLs, nullable arrays, and fallback model keys while preserving grounding", () => {
    const rawGroqStyle = {
      profile: {
        full_name: "Alex Example",
        email: "mailto:alex@example.com",
        linkedin_url: "linkedin.com/in/alex-example",
        github_url: "www.github.com/alexexample",
        portfolio_url: "alex.dev",
        summary: "Software engineer building TypeScript tools.",
        languages: null,
      },
      items: [
        {
          item_type: "Experience",
          title: "Software Engineer",
          company: "Acme Corp",
          start_year: "2023",
          end_year: "Present",
          is_current: true,
          details: ["Built resume parser.", "   "],
          tags: ["TypeScript", ""],
          metadata: null,
        },
        {
          item_type: "project",
          title: "Resume Buddy",
          live_url: "app.example.dev",
          github_url: "javascript:alert(1)",
          bullets: ["Shipped PDF importer."],
        },
      ],
    };

    const parsed = ParsedResumeDraftSchema.parse(rawGroqStyle);
    expect(parsed.profile.linkedin_url).toBe("https://linkedin.com/in/alex-example");
    expect(parsed.profile.github_url).toBe("https://www.github.com/alexexample");
    expect(parsed.profile.portfolio_url).toBe("https://alex.dev/");
    expect(parsed.profile.email).toBe("alex@example.com");
    expect(parsed.profile.languages).toEqual([]);
    expect(parsed.items).toHaveLength(2);
    expect(parsed.items[0].subtitle).toBe("Acme Corp");
    expect(parsed.items[0].bullets).toEqual(["Built resume parser."]);
    expect(parsed.items[1].metadata.live_url).toBe("https://app.example.dev/");
    expect(parsed.items[1].metadata.github_url).toBeUndefined();

    const verified = verifyImportedDraft(
      parsed,
      "Alex Example alex@example.com linkedin.com/in/alex-example www.github.com/alexexample alex.dev Software engineer building TypeScript tools. Software Engineer Acme Corp 2023 Present Built resume parser. TypeScript Resume Buddy app.example.dev Shipped PDF importer."
    );
    expect(verified.profile.linkedin_url).toBe("https://linkedin.com/in/alex-example");
    expect(verified.profile.github_url).toBe("https://www.github.com/alexexample");
    expect(verified.profile.portfolio_url).toBe("https://alex.dev/");
    expect(verified.items[1].metadata.live_url).toBe("https://app.example.dev/");

    // Preserves is_current=true when Gemini leaves end_date null for "2025 - Present" entries
    const withNullPresent = ParsedResumeDraftSchema.parse({
      profile: { full_name: "Priya Nair", languages: [] },
      items: [
        {
          item_type: "project",
          title: "TransitPulse",
          start_date: "2025",
          end_date: null,
          is_current: true,
          bullets: ["Built GTFS search."],
          tags: [],
        },
        {
          item_type: "experience",
          title: "Old Role",
          start_date: "2021",
          end_date: "2022",
          is_current: true, // stale flag should NOT stay true when closed end_date=2022
          bullets: ["Maintained APIs."],
          tags: [],
        },
      ],
    });
    const verifiedPresent = verifyImportedDraft(
      withNullPresent,
      "Priya Nair TransitPulse 2025 - Present Built GTFS search. Old Role 2021 - 2022 Maintained APIs."
    );
    expect(verifiedPresent.items[0].is_current).toBe(true);
    expect(verifiedPresent.items[1].is_current).toBe(false);

    // Unrelated payloads lacking both profile and items still fail schema validation
    expect(() => ParsedResumeDraftSchema.parse({ unexpected: true })).toThrow();
  });
});
