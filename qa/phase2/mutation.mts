import base from "../vitest.qa.config.mjs";
const config = {
  ...base,
  plugins: [
    {
      name: "disable-domain-check",
      enforce: "pre" as const,
      transform(code: string, id: string) {
        if (!id.endsWith("/evidenceMatcher.ts")) return;
        const start = code.indexOf("  const tb = domainBucket(targetDomain);");
        const end = code.indexOf("\n}", start);
        if (start < 0 || end < 0) throw Error("mutation target missing");
        return code.slice(0, start) + "  return false;" + code.slice(end);
      },
    },
  ],
};

export default config;
