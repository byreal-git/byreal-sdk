import { readFileSync, writeFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const target = new URL("../src/version.ts", import.meta.url);
const content = `// Generated from package.json by scripts/generate-version.mjs.\nexport const VERSION = ${JSON.stringify(version)};\n`;

let existing;
try {
  existing = readFileSync(target, "utf8");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
if (existing !== content) writeFileSync(target, content);
