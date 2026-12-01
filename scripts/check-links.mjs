#!/usr/bin/env node
// Checks relative links in Markdown files: every [text](path) and [text](path#anchor)
// that points inside the repository must resolve to an existing file or folder.
// External links (http, https, mailto) are not fetched: they make CI flaky and
// are reviewed by hand. Reference-style links and #anchors are not checked.
// Usage: node scripts/check-links.mjs [root]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist', '.angular']);

export function markdownFiles(root) {
  const out = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(entry.name)) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.md')) out.push(full);
    }
  };
  walk(root);
  return out.sort();
}

/** Returns the link targets of a Markdown text, ignoring fenced and inline code. */
export function linkTargets(markdown) {
  const withoutCode = markdown.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  const targets = [];
  const re = /\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
  let m;
  while ((m = re.exec(withoutCode)) !== null) targets.push(m[1]);
  return targets;
}

export function isExternal(target) {
  return /^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('//');
}

/** Returns [{ file, target }] for every relative link that does not resolve. */
export function brokenLinks(root) {
  const broken = [];
  for (const file of markdownFiles(root)) {
    for (const target of linkTargets(readFileSync(file, 'utf8'))) {
      if (isExternal(target) || target.startsWith('#')) continue;
      let path = target.split('#')[0];
      try {
        path = decodeURIComponent(path);
      } catch {
        /* a stray % : check the raw path */
      }
      const resolved = path.startsWith('/') ? join(root, path) : resolve(dirname(file), path);
      if (!existsSync(resolved)) broken.push({ file: relative(root, file), target });
    }
  }
  return broken;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(process.argv[2] ?? '.');
  const broken = brokenLinks(root);
  for (const { file, target } of broken) console.error(`${file}: broken link -> ${target}`);
  if (broken.length > 0) {
    console.error(`${broken.length} broken link(s).`);
    process.exit(1);
  }
  console.log(`Links OK in ${markdownFiles(root).length} Markdown files.`);
}
