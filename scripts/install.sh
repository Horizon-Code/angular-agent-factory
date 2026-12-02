#!/usr/bin/env sh
# Installs the Angular Agent Factory into the current Angular workspace.
# Usage (from the workspace root): .factory/scripts/install.sh
set -eu

SRC="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$(pwd)"

if [ "$SRC" = "$DEST" ]; then
  echo "Run this from the root of the target workspace, not from the factory itself." >&2
  exit 1
fi

mkdir -p "$DEST/.claude/agents" "$DEST/specs"
cp "$SRC"/agents/*.md "$DEST/.claude/agents/"

if [ "$SRC" != "$DEST/.factory" ]; then
  mkdir -p "$DEST/.factory"
  cp -R "$SRC/knowledge" "$SRC/templates" "$SRC/hooks" "$SRC/sensors" "$SRC/skills" "$SRC/AGENTS.md" "$SRC/WORKFLOW.md" "$DEST/.factory/"
fi

# Stop hook (sensor) and guard (guardrail): merged into .claude/settings.json without
# touching existing hooks; the project's checks are proposed once from package.json.
if command -v node >/dev/null 2>&1; then
  node "$SRC/scripts/merge-settings.mjs" "$DEST" || echo "Could not add the factory hooks to .claude/settings.json." >&2
  node "$SRC/scripts/propose-checks.mjs" "$DEST" || echo "Could not create factory.checks.json." >&2
else
  echo "node not found: factory hooks and factory.checks.json were not installed." >&2
fi
# Architecture table (Sheriff) and its provoked violations: templates, never overwritten.
for f in sheriff.config.ts factory.provocations.json factory.domain.json factory.federation.json factory.levels.json; do
  if [ -e "$DEST/$f" ]; then
    echo "$f already exists; left unchanged."
  else
    cp "$SRC/templates/$f" "$DEST/$f"
    echo "Created $f from the factory template: replace the EXAMPLE parts with your own decisions."
  fi
done
if [ -f "$DEST/package.json" ] && ! grep -q '"@softarc/sheriff-core"' "$DEST/package.json"; then
  echo "To declare: npm i -D @softarc/sheriff-core and a \"lint:arch\": \"sheriff verify\" script in package.json."
fi
echo "Add to your CI: node .factory/sensors/provoke.mjs (provoked violations), node .factory/sensors/shared-versions.mjs (shared packages agree), and, with your apps running, npx playwright test .factory/sensors/smoke-levels.spec.mjs (smoke test of the levels)."

# Architecture rules on demand: the boundaries document agents read before touching structure.
if [ -e "$DEST/docs/architecture-boundaries.md" ]; then
  echo "docs/architecture-boundaries.md already exists; left unchanged."
else
  mkdir -p "$DEST/docs"
  cp "$SRC/templates/architecture-boundaries.md" "$DEST/docs/architecture-boundaries.md"
  echo "Created docs/architecture-boundaries.md: replace the EXAMPLE parts and link it from your AGENTS.md."
fi

# Domain purity lint: an ESLint config only if the workspace has none.
if ls "$DEST"/eslint.config.* >/dev/null 2>&1 || ls "$DEST"/.eslintrc* >/dev/null 2>&1; then
  echo "ESLint config found; add the domain-purity block yourself: import { domainPurity } from './.factory/sensors/eslint-domain.mjs' (see .factory/templates/eslint.config.mjs)."
else
  cp "$SRC/templates/eslint.config.mjs" "$DEST/eslint.config.mjs"
  echo "Created eslint.config.mjs with the domain-purity lint. To declare: npm i -D eslint typescript-eslint, and a \"lint\": \"eslint .\" script."
fi

# The hooks' runtime state (attempt counter, block, evidence) stays out of git.
if ! grep -qxF '.factory/state/' "$DEST/.gitignore" 2>/dev/null; then
  if [ -s "$DEST/.gitignore" ] && [ "$(tail -c 1 "$DEST/.gitignore")" != "" ]; then echo >> "$DEST/.gitignore"; fi
  echo '.factory/state/' >> "$DEST/.gitignore"
fi

# Layer 2: official Angular skill and the Angular CLI MCP server (adopted, not duplicated).
if command -v npx >/dev/null 2>&1; then
  npx -y skills add https://github.com/angular/skills --skill angular-developer -p -y -a claude-code </dev/null || \
    echo "Could not install the official angular-developer skill; run: npx skills add https://github.com/angular/skills" >&2
fi
# Layer 3: Alexander Thalhammer's ng-agentic-skills (Angular Architects; MIT, ng-verify-feature
# Apache-2.0), installed by name, not copied. Only skills that the official Angular skill or the
# factory's sensors do not already cover; the reasons are in the README. NOT pinned: the skills
# CLI clones by branch or tag and upstream has no tags. check-skill-drift.mjs warns when the
# installed SKILL.md differs from the revision the factory reviewed (cad26a3).
if command -v npx >/dev/null 2>&1; then
  for skill in ng-review-architecture ng-security ng-accessibility ng-signal-store ng-verify-feature; do
    npx -y skills add https://github.com/L-X-T/ng-agentic-skills --skill "$skill" -p -y -a claude-code </dev/null || \
      echo "Could not install the $skill skill; run: npx skills add https://github.com/L-X-T/ng-agentic-skills --skill $skill" >&2
  done
  # Layer 4 builds on Luca Mezzalira's boundary rules (mfe-skills, MIT): installed by name too.
  npx -y skills add https://github.com/lucamezzalira/mfe-skills --skill reviewing-mfe-boundaries -p -y -a claude-code </dev/null || \
    echo "Could not install reviewing-mfe-boundaries; run: npx skills add https://github.com/lucamezzalira/mfe-skills --skill reviewing-mfe-boundaries" >&2
  if command -v node >/dev/null 2>&1; then node "$SRC/scripts/check-skill-drift.mjs" "$DEST" || true; fi
fi

# Layer 4: the factory's own skill (hierarchical micro-frontends). Factory-owned: refreshed on every run.
mkdir -p "$DEST/.claude/skills"
rm -rf "$DEST/.claude/skills/hierarchical-micro-frontends"
cp -R "$SRC/skills/hierarchical-micro-frontends" "$DEST/.claude/skills/hierarchical-micro-frontends"
MCP_HINT='add to .mcp.json under "mcpServers": "angular-cli": { "command": "npx", "args": ["-y", "@angular/cli", "mcp"] }'
if [ ! -f "$DEST/.mcp.json" ]; then
  cat > "$DEST/.mcp.json" <<'JSON'
{
  "mcpServers": {
    "angular-cli": { "command": "npx", "args": ["-y", "@angular/cli", "mcp"] }
  }
}
JSON
elif command -v node >/dev/null 2>&1; then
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

echo "Installed agents into .claude/agents, knowledge and hooks into .factory/, the angular-developer skill, .mcp.json (ng mcp) and the stop hook + guard in .claude/settings.json"
echo "Review factory.checks.json: it lists the checks the stop hook runs when an agent says it is done."
echo "Add a line to your AGENTS.md or CLAUDE.md: 'Follow .factory/AGENTS.md and .factory/WORKFLOW.md.'"
