import "server-only";

import { fromBuffer, type ZipFile } from "yauzl";
import { ResumeValidationError } from "@/lib/pdf/extract-text";

const MAX_EXPANDED_BYTES = 20 * 1024 * 1024;
const MAX_EXPANDED_ENTRY = 8 * 1024 * 1024;
const MAX_ARCHIVE_ENTRIES = 512;

async function openArchive(buffer: Buffer): Promise<ZipFile> {
  return new Promise((resolve, reject) => {
    fromBuffer(buffer, { lazyEntries: true, validateEntrySizes: true, strictFileNames: true },
      (error, archive) => error ? reject(error) : resolve(archive));
  });
}

export async function validateDocxArchive(bytes: Uint8Array) {
  try {
    const archive = await openArchive(Buffer.from(bytes));
    try {
      await new Promise<void>((resolve, reject) => {
        if (archive.entryCount > MAX_ARCHIVE_ENTRIES) return reject(new Error("Too many entries"));
        const names = new Set<string>();
        let expanded = 0;

        archive.on("error", reject);
        archive.on("end", () => {
          if (names.has("[Content_Types].xml") && names.has("word/document.xml")) resolve();
          else reject(new Error("Missing document parts"));
        });
        archive.on("entry", (entry) => {
          if (names.has(entry.fileName) || entry.uncompressedSize > MAX_EXPANDED_ENTRY ||
              expanded + entry.uncompressedSize > MAX_EXPANDED_BYTES) {
            reject(new Error("Archive limits exceeded"));
            return;
          }

          names.add(entry.fileName);
          expanded += entry.uncompressedSize;
          if (entry.fileName.endsWith("/")) {
            archive.readEntry();
            return;
          }

          archive.openReadStream(entry, (error, stream) => {
            if (error) return reject(error);
            stream.on("error", reject);
            stream.on("end", () => archive.readEntry());
            stream.resume();
          });
        });
        archive.readEntry();
      });
    } finally {
      archive.close();
    }
  } catch {
    throw new ResumeValidationError("This Word document could not be imported safely. Save a new DOCX copy or paste the resume text.", 422);
  }
}
