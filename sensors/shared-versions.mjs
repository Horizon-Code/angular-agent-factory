#!/usr/bin/env node
// Shared packages agree across independently built micro-frontends.
//
// Native Federation shares Angular, RxJS, NgRx… as singletons. If two builds pin
// different versions, the runtime may load two copies and "singletons" split
// silently. This sensor compares the versions each build declares, following the
// strategy the project chose in factory.federation.json:
//   "versionStrategy": "exact"          every build resolves the same version
//   "versionStrategy": "semver-major"   same major version everywhere
//   "packageJsonFiles": ["package.json", "apps/x/package.json"]   one per independent build
//   "shared": ["@angular/core", "rxjs", "@ngrx/signals"]          packages to compare
// In a single-workspace monorepo with one package.json the check is trivially
// true; it earns its keep when builds live in separate packages or repositories.
//
// Usage (workspace root): node .factory/sensors/shared-versions.mjs
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/** The version a package.json resolves for a package: from the lock file if present, else the declared range. */
export function resolvedVersion(packageJsonPath, name) {
  const dir = dirname(packageJsonPath);
  const lock = join(dir, 'package-lock.json');
  if (existsSync(lock)) {
    const data = JSON.parse(readFileSync(lock, 'utf8'));
    const v = data.packages?.[`node_modules/${name}`]?.version;
    if (v) return { version: v, source: 'lock' };
  }
  const pkg = JSON.parse(readFileSync(packageJsonPath, 'utf8'));
  const range = pkg.dependencies?.[name] ?? pkg.devDependencies?.[name] ?? pkg.peerDependencies?.[name];
  return range ? { version: range.replace(/^[\^~=v\s]+/, ''), source: 'range' } : null;
}

const major = (v) => v.split('.')[0];

/** Returns [{ name, versions: { file: version } }] for every disagreement. */
export function disagreements(root, declaration) {
  const strategy = declaration.versionStrategy ?? 'exact';
  if (!['exact', 'semver-major'].includes(strategy)) throw new Error(`versionStrategy must be "exact" or "semver-major", not "${strategy}".`);
  const files = (declaration.packageJsonFiles ?? ['package.json']).map((f) => resolve(root, f));
  const out = [];
  for (const name of declaration.shared ?? []) {
    const versions = {};
    for (const file of files) {
      const r = resolvedVersion(file, name);
      if (r) versions[file.slice(root.length + 1) || file] = r.version;
    }
    const values = Object.values(versions).map((v) => (strategy === 'exact' ? v : major(v)));
    if (new Set(values).size > 1) out.push({ name, versions });
  }
  return out;
}

if (process.argv[1] && resolve(process.argv[1]).endsWith('shared-versions.mjs')) {
  const root = process.cwd();
  const file = join(root, 'factory.federation.json');
  if (!existsSync(file)) {
    console.error('No factory.federation.json: declare versionStrategy, packageJsonFiles and shared.');
    process.exit(1);
  }
  const declaration = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(declaration.shared) || declaration.shared.length === 0) {
    console.error('factory.federation.json declares no "shared" packages: nothing to compare.');
    process.exit(1);
  }
  const bad = disagreements(root, declaration);
  for (const d of bad) console.error(`✗ ${d.name}: ${Object.entries(d.versions).map(([f, v]) => `${f} → ${v}`).join(' · ')}`);
  if (bad.length) {
    console.error(`${bad.length} shared package(s) disagree under the "${declaration.versionStrategy ?? 'exact'}" strategy.`);
    process.exit(1);
  }
  console.log(`Shared versions agree (${declaration.shared.length} packages, ${(declaration.packageJsonFiles ?? ['package.json']).length} build(s)).`);
}
