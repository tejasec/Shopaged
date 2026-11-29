#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readdir, stat } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const ROOT = process.cwd();
const LIMIT_BYTES = 10 * 1024 * 1024;
const IGNORED_DIRS = new Set([
  "node_modules",
  ".next",
  ".git",
  "out",
  "build",
  "coverage",
  ".vercel",
]);

function human(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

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

const tracked = git(["ls-files", "-z"]);
const files = tracked
  ? tracked.split("\0").filter(Boolean)
  : (await walk(ROOT)).map((file) => relative(ROOT, file));

const sized = [];
for (const file of files) {
  try {
    const info = await stat(join(ROOT, file));
    sized.push({ file: file.split(sep).join("/"), bytes: info.size });
  } catch {
    // A tracked file can disappear between listing and stat; skip it.
  }
}

sized.sort((a, b) => b.bytes - a.bytes);
const total = sized.reduce((sum, entry) => sum + entry.bytes, 0);

console.log("ShopSense repository compliance");
console.log(`  Files:  ${sized.length}`);
console.log(`  Size:   ${human(total)} (${total} bytes)`);
console.log(`  Limit:  ${human(LIMIT_BYTES)}`);
console.log("  Largest files:");
for (const entry of sized.slice(0, 8)) {
  console.log(`    ${human(entry.bytes).padStart(9)}  ${entry.file}`);
}

let failed = false;

if (total >= LIMIT_BYTES) {
  console.error(`\nFAIL: repository is ${human(total)}, at or above the 10 MB limit.`);
  failed = true;
} else {
  console.log(`\nOK: ${human(total)} is under the 10 MB limit.`);
}

const branches = git(["branch", "--format=%(refname:short)"]);
const head = git(["symbolic-ref", "--short", "HEAD"]);
if (branches !== null) {
  const list = branches.split("\n").filter(Boolean);
  if (list.length === 0 && head === "main") {
    console.log("OK: on main (first commit not created yet).");
  } else if (list.length !== 1 || list[0] !== "main") {
    console.error(
      `FAIL: expected exactly one branch named main, found: ${list.join(", ") || "none"}.`,
    );
    failed = true;
  } else {
    console.log("OK: exactly one branch (main).");
  }
}

const remote = git(["remote", "get-url", "origin"]);
if (remote === null) {
  console.log("NOTE: no origin remote configured yet.");
} else if (!remote.endsWith(".git")) {
  console.error(`FAIL: origin URL must end in .git, found: ${remote}`);
  failed = true;
} else {
  console.log(`OK: origin URL ends in .git (${remote}).`);
}

process.exit(failed ? 1 : 0);
