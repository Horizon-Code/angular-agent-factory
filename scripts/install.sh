#!/usr/bin/env sh
# Installs the Angular Agent Factory into the current Angular workspace.
# Usage (from the workspace root): .factory/scripts/install.sh
set -eu

SRC="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$(pwd)"

# Final report: what was installed, what was left alone, what the project still has to declare.
REPORT="$(mktemp)"
trap 'rm -f "$REPORT"' EXIT
installed() { printf 'I\t%s\n' "$1" >>"$REPORT"; }
skipped() { printf 'S\t%s\n' "$1" >>"$REPORT"; }
todo() { printf 'T\t%s\n' "$1" >>"$REPORT"; }

if [ "$SRC" = "$DEST" ]; then
  echo "Run this from the root of the target workspace, not from the factory itself." >&2
  exit 1
fi

mkdir -p "$DEST/.claude/agents" "$DEST/specs"
cp "$SRC"/agents/*.md "$DEST/.claude/agents/"
installed "agents → .claude/agents/ (spec-writer, implementer, reviewer, tester; factory-owned, refreshed on every run)"

if [ "$SRC" != "$DEST/.factory" ]; then
  mkdir -p "$DEST/.factory"
  cp -R "$SRC/knowledge" "$SRC/templates" "$SRC/hooks" "$SRC/sensors" "$SRC/skills" "$SRC/AGENTS.md" "$SRC/WORKFLOW.md" "$DEST/.factory/"
fi
installed "house rules, workflow, knowledge, templates, hooks and sensors → .factory/"

# Stop hook (sensor) and guard (guardrail): merged into .claude/settings.json without
# touching existing hooks; the project's checks are proposed once from package.json.
if command -v node >/dev/null 2>&1; then
  if node "$SRC/scripts/merge-settings.mjs" "$DEST"; then installed "stop hook, guard and session baseline → .claude/settings.json (existing hooks kept)"
  else todo "add the factory hooks to .claude/settings.json by hand (see .factory/WORKFLOW.md, step 2)"; fi
  if [ -e "$DEST/factory.checks.json" ]; then skipped "factory.checks.json (already there)"
  elif node "$SRC/scripts/propose-checks.mjs" "$DEST"; then installed "factory.checks.json (proposed from package.json: review it)"
  else echo "Could not create factory.checks.json." >&2; fi
else
  echo "node not found: factory hooks and factory.checks.json were not installed." >&2
  todo "install Node.js, then run this script again (hooks and checks need it)"
fi
# Architecture table (Sheriff) and its provoked violations: templates, never overwritten.
for f in sheriff.config.ts factory.provocations.json factory.domain.json factory.federation.json factory.levels.json; do
  if [ -e "$DEST/$f" ]; then
    skipped "$f (already there)"
  else
    cp "$SRC/templates/$f" "$DEST/$f"
    installed "$f (template: replace the EXAMPLE parts with your own decisions)"
  fi
done

# Architecture rules on demand: the boundaries document agents read before touching structure.
if [ -e "$DEST/docs/architecture-boundaries.md" ]; then
  skipped "docs/architecture-boundaries.md (already there)"
else
  mkdir -p "$DEST/docs"
  cp "$SRC/templates/architecture-boundaries.md" "$DEST/docs/architecture-boundaries.md"
  installed "docs/architecture-boundaries.md (template)"
fi

# Domain purity lint: an ESLint config only if the workspace has none.
if ls "$DEST"/eslint.config.* >/dev/null 2>&1 || ls "$DEST"/.eslintrc* >/dev/null 2>&1; then
  skipped "ESLint config (yours is kept)"
  if ! grep -qs 'domainPurity' "$DEST"/eslint.config.*; then
    todo "add microFrontendRules and domainPurity (in that order) to your ESLint config — see .factory/templates/eslint.config.mjs"
  fi
else
  cp "$SRC/templates/eslint.config.mjs" "$DEST/eslint.config.mjs"
  installed "eslint.config.mjs (micro-frontend rules + domain purity)"
fi

# The hooks' runtime state (attempt counter, block, evidence) stays out of git.
if ! grep -qxF '.factory/state/' "$DEST/.gitignore" 2>/dev/null; then
  if [ -s "$DEST/.gitignore" ] && [ "$(tail -c 1 "$DEST/.gitignore")" != "" ]; then echo >> "$DEST/.gitignore"; fi
  echo '.factory/state/' >> "$DEST/.gitignore"
fi

# Layer 2: official Angular skill and the Angular CLI MCP server (adopted, not duplicated).
command -v npx >/dev/null 2>&1 || todo "install npx (Node.js), then run this script again: the Angular, Angular Architects and Mezzalira skills were not installed"
if command -v npx >/dev/null 2>&1; then
  if npx -y skills add https://github.com/angular/skills --skill angular-developer -p -y -a claude-code </dev/null; then
    installed "skill angular-developer (Angular team)"
  else
    todo "install the official skill: npx skills add https://github.com/angular/skills --skill angular-developer"
  fi
fi
# Layer 3: Alexander Thalhammer's ng-agentic-skills (Angular Architects; MIT, ng-verify-feature
# Apache-2.0), installed by name, not copied. Only skills that the official Angular skill or the
# factory's sensors do not already cover; the reasons are in the README. NOT pinned: the skills
# CLI clones by branch or tag and upstream has no tags. check-skill-drift.mjs warns when the
# installed SKILL.md differs from the revision the factory reviewed (cad26a3).
if command -v npx >/dev/null 2>&1; then
  for skill in ng-review-architecture ng-security ng-accessibility ng-signal-store ng-verify-feature; do
    if npx -y skills add https://github.com/L-X-T/ng-agentic-skills --skill "$skill" -p -y -a claude-code </dev/null; then
      installed "skill $skill (Thalhammer, Angular Architects)"
    else
      todo "install the skill: npx skills add https://github.com/L-X-T/ng-agentic-skills --skill $skill"
    fi
  done
  # Layer 4 builds on Luca Mezzalira's boundary rules (mfe-skills, MIT): installed by name too.
  if npx -y skills add https://github.com/lucamezzalira/mfe-skills --skill reviewing-mfe-boundaries -p -y -a claude-code </dev/null; then
    installed "skill reviewing-mfe-boundaries (Mezzalira)"
  else
    todo "install the skill: npx skills add https://github.com/lucamezzalira/mfe-skills --skill reviewing-mfe-boundaries"
  fi
  if command -v node >/dev/null 2>&1; then node "$SRC/scripts/check-skill-drift.mjs" "$DEST" || true; fi
fi

# Layer 4: the factory's own skill (hierarchical micro-frontends). Factory-owned: refreshed on every run.
mkdir -p "$DEST/.claude/skills"
rm -rf "$DEST/.claude/skills/hierarchical-micro-frontends"
cp -R "$SRC/skills/hierarchical-micro-frontends" "$DEST/.claude/skills/hierarchical-micro-frontends"
installed "skill hierarchical-micro-frontends (the factory's layer 4; factory-owned, refreshed on every run)"
MCP_HINT='add to .mcp.json under "mcpServers": "angular-cli": { "command": "npx", "args": ["-y", "@angular/cli", "mcp"] }'
if [ ! -f "$DEST/.mcp.json" ]; then
  cat > "$DEST/.mcp.json" <<'JSON'
{
  "mcpServers": {
    "angular-cli": { "command": "npx", "args": ["-y", "@angular/cli", "mcp"] }
  }
}
JSON
  installed ".mcp.json with the Angular CLI MCP server (ng mcp)"
elif command -v node >/dev/null 2>&1; then
  skipped ".mcp.json (yours is kept; the angular-cli server is added if missing)"
  # Existing .mcp.json: add the Angular CLI server without touching the others.
  node - "$DEST/.mcp.json" <<'NODE' || echo "Could not update .mcp.json; $MCP_HINT" >&2
const fs = require('fs');
const file = process.argv[2];
let config;
try {
  config = JSON.parse(fs.readFileSync(file, 'utf8'));
} catch {
  console.error(`${file} is not valid JSON; left unchanged.`);
  process.exit(1);
}
config.mcpServers ??= {};
if (config.mcpServers['angular-cli']) {
  console.log('.mcp.json already has the angular-cli server; left unchanged.');
} else {
  config.mcpServers['angular-cli'] = { command: 'npx', args: ['-y', '@angular/cli', 'mcp'] };
  fs.writeFileSync(file, JSON.stringify(config, null, 2) + '\n');
  console.log('Added the angular-cli server to the existing .mcp.json.');
}
NODE
else
  echo "Found .mcp.json but no node to update it; $MCP_HINT" >&2
fi

# What the project still has to declare. The factory requires the decisions to exist; it does not make them.
has_script() { grep -q "\"$1\"[[:space:]]*:" "$DEST/package.json" 2>/dev/null; }
has_dep() { grep -q "\"$1\"" "$DEST/package.json" 2>/dev/null; }
if command -v node >/dev/null 2>&1 && [ -f "$DEST/factory.checks.json" ] && \
   node -e 'process.exit(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).checks.length ? 0 : 1)' "$DEST/factory.checks.json" 2>/dev/null; then :; else
  todo "declare the checks the stop hook runs in factory.checks.json (lint, architecture, fast tests)"
fi
has_dep "@softarc/sheriff-core" || todo "npm i -D @softarc/sheriff-core, and a \"lint:arch\": \"sheriff verify\" script"
{ has_dep "eslint" && has_dep "typescript-eslint"; } || todo "npm i -D eslint typescript-eslint, and a \"lint\": \"eslint .\" script"
has_script "lint" || todo "add a \"lint\" script (the domain-purity and micro-frontend rules run through it)"
grep -q '<' "$DEST/factory.levels.json" 2>/dev/null && todo "fill factory.levels.json (levels, paths, texts, the bundle pattern of @angular/core)"
grep -q 'EXAMPLE' "$DEST/docs/architecture-boundaries.md" 2>/dev/null && todo "replace the EXAMPLE parts of docs/architecture-boundaries.md and link it from your AGENTS.md"
grep -q 'EXAMPLE' "$DEST/sheriff.config.ts" 2>/dev/null && todo "replace the EXAMPLE rules of sheriff.config.ts with your own, each with its origin"
if ! grep -qs '\.factory/AGENTS.md' "$DEST/AGENTS.md" "$DEST/CLAUDE.md"; then
  todo "add to your AGENTS.md or CLAUDE.md: 'Follow .factory/AGENTS.md and .factory/WORKFLOW.md.'"
fi
if ! grep -qs 'Failure scenarios' "$DEST/AGENTS.md" "$DEST/CLAUDE.md"; then
  todo "add a 'Failure scenarios' section to your AGENTS.md: how tests provoke server errors, rejections, slow and empty responses"
fi
todo "add to your CI: the checks of factory.checks.json, node .factory/sensors/provoke.mjs, node .factory/sensors/shared-versions.mjs and, with the apps running, npx playwright test .factory/sensors/smoke-levels.spec.mjs"
todo "protect main so those CI checks are required (GitHub: Settings › Branches)"

print_section() {
  title="$1"; tag="$2"
  if grep -q "^$tag	" "$REPORT"; then
    printf '\n%s\n' "$title"
    grep "^$tag	" "$REPORT" | cut -f2- | sed 's/^/  - /'
  fi
}
printf '\n== angular-agent-factory ==\n'
print_section "Installed:" I
print_section "Left alone (already there):" S
print_section "Still to declare by the project:" T
