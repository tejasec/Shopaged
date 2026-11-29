#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const ROOT = process.cwd();
const MAX_SCAN_BYTES = 1024 * 1024;
const IGNORED_DIRS = new Set([
  "node_modules",
  ".next",
  ".git",
  "out",
  "build",
  "coverage",
  ".vercel",
]);
const BINARY_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".ico",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".pdf",
  ".zip",
  ".gz",
  ".mp4",
  ".mov",
]);

const PATTERNS = [
  {
    name: "OpenAI API key",
    regex: /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    name: "GitHub token",
    regex: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g,
  },
  { name: "AWS access key", regex: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: "Google API key", regex: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { name: "Stripe secret key", regex: /\bsk_live_[0-9A-Za-z]{20,}\b/g },
  { name: "Slack token", regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g },
  {
    name: "Private key block",
    regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g,
  },
];

function git(args) {
  try {
    return execFileSync("git", args, {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}

async function walk(dir, files = []) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      await walk(join(dir, entry.name), files);
    } else if (entry.isFile()) {
      if (entry.name.endsWith(".tsbuildinfo") || entry.name === "next-env.d.ts") continue;
      files.push(join(dir, entry.name));
    }
  }
  return files;
}

function redact(value) {
  if (value.length <= 10) return "***";
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}

const tracked = git(["ls-files", "-z"]);
const files = tracked
  ? tracked.split("\0").filter(Boolean)
  : (await walk(ROOT)).map((file) => relative(ROOT, file));

const findings = [];

for (const file of files) {
  const normalized = file.split(sep).join("/");
  if (/(^|\/)\.env(\.|$)/.test(normalized) && !normalized.endsWith(".env.example")) {
    findings.push({ file: normalized, line: 0, name: "Tracked environment file", value: "" });
  }

  const extension = normalized.slice(normalized.lastIndexOf(".")).toLowerCase();
  if (BINARY_EXTENSIONS.has(extension)) continue;

  try {
    const info = await stat(join(ROOT, file));
    if (info.size > MAX_SCAN_BYTES) continue;
    const text = await readFile(join(ROOT, file), "utf8");
    const lines = text.split("\n");

    lines.forEach((line, index) => {
      for (const pattern of PATTERNS) {
        pattern.regex.lastIndex = 0;
        for (const match of line.matchAll(pattern.regex)) {
          findings.push({
            file: normalized,
            line: index + 1,
            name: pattern.name,
            value: redact(match[0]),
          });
        }
      }

      if (/NEXT_PUBLIC_[A-Z0-9_]*(?:KEY|SECRET|TOKEN)/.test(line)) {
        findings.push({
          file: normalized,
          line: index + 1,
          name: "Secret exposed with NEXT_PUBLIC_ prefix",
          value: "",
        });
      }
    });
  } catch {
    // Unreadable or vanished file: skip rather than crash the check.
  }
}

console.log(`Scanned ${files.length} files for hardcoded secrets.`);

if (findings.length === 0) {
  console.log("OK: no hardcoded secrets or tracked .env files found.");
  process.exit(0);
}

console.error(`\nFAIL: ${findings.length} potential secret finding(s):`);
for (const finding of findings) {
  const location = finding.line > 0 ? `${finding.file}:${finding.line}` : finding.file;
  console.error(`  ${location} — ${finding.name}${finding.value ? ` (${finding.value})` : ""}`);
}
process.exit(1);
