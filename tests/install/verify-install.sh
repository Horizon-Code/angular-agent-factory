#!/usr/bin/env bash
# Verifies scripts/install.sh against fresh Angular workspaces.
#   1. Fresh workspace: every expected file is installed.
#   2. Second run: nothing changes (idempotent).
#   3. Workspace with its own .mcp.json, .claude/settings.json hooks and
#      sheriff.config.ts: none of them is overwritten.
# Usage: tests/install/verify-install.sh [workdir]
# Env:   NG_CLI_VERSION (default 22.3.0), checked on 2026-12-01.
set -euo pipefail

FACTORY="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="${1:-$(mktemp -d)}"
mkdir -p "$WORK"
NG_CLI_VERSION="${NG_CLI_VERSION:-22.3.0}"
FAILURES=0

fail() { echo "FAIL: $*" >&2; FAILURES=$((FAILURES + 1)); }
pass() { echo "ok:   $*"; }

new_workspace() {
  local name="$1"
  (cd "$WORK" && npx -y "@angular/cli@$NG_CLI_VERSION" new "$name" \
    --defaults --skip-git --skip-install --ssr=false >/dev/null)
  git -C "$WORK/$name" init -q -b main
  # What `npx degit Horizon-Code/angular-agent-factory .factory` would leave.
  mkdir -p "$WORK/$name/.factory"
  tar -C "$FACTORY" --exclude=.git --exclude=node_modules -cf - . | tar -C "$WORK/$name/.factory" -xf -
}

run_install() {
  (cd "$WORK/$1" && sh .factory/scripts/install.sh </dev/null >"$WORK/$1.install.log" 2>&1) ||
    { fail "install.sh exited non-zero in $1 (log: $WORK/$1.install.log)"; cat "$WORK/$1.install.log" >&2; }
}

tree_hash() {
  (cd "$WORK/$1" && find . -path ./node_modules -prune -o -path ./.git -prune -o -type f -print0 |
    sort -z | xargs -0 sha256sum | sha256sum | cut -d' ' -f1)
}

expect_file() {
  if [ -e "$WORK/$1/$2" ]; then pass "$1: $2"; else fail "$1: missing $2"; fi
}

# shellcheck disable=SC2016  # the JavaScript below is meant to be literal
json_has() {
  node -e '
    const [file, expr] = process.argv.slice(1);
    const data = JSON.parse(require("fs").readFileSync(file, "utf8"));
    process.exit(new Function("d", `return (${expr});`)(data) ? 0 : 1);
  ' "$1" "$2"
}

echo "== Scenario 1: fresh workspace"
new_workspace fresh
run_install fresh
for agent in spec-writer implementer reviewer tester; do expect_file fresh ".claude/agents/$agent.md"; done
# With degit the factory itself is .factory/; these confirm the layout the agents point to.
for f in AGENTS.md WORKFLOW.md knowledge/angular/state.md templates/spec.md templates/pull-request.md; do
  expect_file fresh ".factory/$f"
done
expect_file fresh specs
for f in session-start.mjs stop.mjs guard.mjs factory-lock.mjs lib/state.mjs; do expect_file fresh ".factory/hooks/$f"; done
expect_file fresh factory.checks.json
expect_file fresh sheriff.config.ts
expect_file fresh factory.provocations.json
expect_file fresh .factory/sensors/provoke.mjs
expect_file fresh .factory/sensors/eslint-domain.mjs
expect_file fresh factory.domain.json
expect_file fresh docs/architecture-boundaries.md
for f in factory.federation.json factory.levels.json .factory/sensors/shared-versions.mjs .factory/sensors/eslint-micro-frontends.mjs .factory/sensors/smoke-levels.spec.mjs; do expect_file fresh "$f"; done
expect_file fresh eslint.config.mjs
if json_has "$WORK/fresh/.claude/settings.json" '["SessionStart","Stop","SubagentStop","PreToolUse"].every(e => d.hooks[e].some(g => g.hooks.some(h => h.command.includes(".factory/hooks/"))))'; then
  pass "fresh: settings.json has the stop hook and the guard"
else
  fail "fresh: settings.json lacks the factory hooks"
fi
if grep -qxF '.factory/state/' "$WORK/fresh/.gitignore"; then pass "fresh: .factory/state/ is git-ignored"; else fail "fresh: .factory/state/ not in .gitignore"; fi
if grep -q 'Still to declare by the project:' "$WORK/fresh.install.log" && grep -q 'Failure scenarios' "$WORK/fresh.install.log"; then
  pass "fresh: the report lists what the project still has to declare"
else
  fail "fresh: no 'still to declare' report"
fi
if grep -q 'NO checks' "$WORK/fresh.install.log"; then
  pass "fresh: warns that no checks were found (ng new has no lint script)"
else
  fail "fresh: no warning about an empty checks list"
fi
expect_file fresh .claude/skills/angular-developer/SKILL.md
for skill in ng-review-architecture ng-security ng-accessibility ng-signal-store ng-verify-feature reviewing-mfe-boundaries hierarchical-micro-frontends; do
  expect_file fresh ".claude/skills/$skill/SKILL.md"
done
expect_file fresh .claude/skills/hierarchical-micro-frontends/references/state-between-micro-frontends.md
[ -e "$WORK/fresh/.claude/skills/ng-security/SKILL.md" ] || { echo "--- install log ---" >&2; cat "$WORK/fresh.install.log" >&2; }
# Upstream drift is reported, not failed: it is outside the PR author's control.
grep -E 'NOTE: .*changed upstream|match the revision' "$WORK/fresh.install.log" || true
if json_has "$WORK/fresh/.mcp.json" 'd.mcpServers["angular-cli"].args.includes("mcp")'; then
  pass "fresh: .mcp.json has the angular-cli server"
else
  fail "fresh: .mcp.json has no angular-cli server"
fi

echo "== Scenario 2: second run is idempotent"
before="$(tree_hash fresh)"
run_install fresh
after="$(tree_hash fresh)"
if [ "$before" = "$after" ]; then pass "fresh: second run changed nothing"; else fail "fresh: second run changed files"; fi

echo "== Scenario 3: existing configuration is preserved"
new_workspace existing
mkdir -p "$WORK/existing/.claude"
cat >"$WORK/existing/.mcp.json" <<'JSON'
{ "mcpServers": { "own-server": { "command": "own-mcp" } } }
JSON
cat >"$WORK/existing/.claude/settings.json" <<'JSON'
{ "hooks": { "PostToolUse": [ { "matcher": "Edit", "hooks": [ { "type": "command", "command": "own-formatter" } ] } ] } }
JSON
printf '%s\n' "export default [];" >"$WORK/existing/eslint.config.js"
printf '%s\n' "// project-owned sheriff config" "export const config = { depRules: {} };" >"$WORK/existing/sheriff.config.ts"
sheriff_before="$(sha256sum "$WORK/existing/sheriff.config.ts")"
echo '{ "checks": [ { "name": "Own", "command": "npm run own" } ] }' >"$WORK/existing/factory.checks.json"
checks_before="$(sha256sum "$WORK/existing/factory.checks.json")"
run_install existing
existing_once="$(tree_hash existing)"
run_install existing
if [ "$existing_once" = "$(tree_hash existing)" ]; then pass "existing: second run changed nothing"; else fail "existing: second run changed files"; fi
if json_has "$WORK/existing/.mcp.json" 'd.mcpServers["own-server"].command === "own-mcp" && d.mcpServers["angular-cli"]'; then
  pass "existing: .mcp.json keeps own-server and gains angular-cli"
else
  fail "existing: .mcp.json lost its own server or did not gain angular-cli"
fi
if json_has "$WORK/existing/.claude/settings.json" 'd.hooks.PostToolUse.some(g => g.hooks.some(h => h.command === "own-formatter")) && d.hooks.Stop.length === 1'; then
  pass "existing: settings.json keeps its own hooks and has the factory hooks once"
else
  fail "existing: settings.json lost its own hooks or duplicated the factory hooks"
fi
if [ "$checks_before" = "$(sha256sum "$WORK/existing/factory.checks.json")" ]; then
  pass "existing: factory.checks.json untouched"
else
  fail "existing: factory.checks.json was modified"
fi
if [ ! -e "$WORK/existing/eslint.config.mjs" ]; then
  pass "existing: no second ESLint config next to the project's own"
else
  fail "existing: created eslint.config.mjs although eslint.config.js existed"
fi
if [ "$sheriff_before" = "$(sha256sum "$WORK/existing/sheriff.config.ts")" ]; then
  pass "existing: sheriff.config.ts untouched"
else
  fail "existing: sheriff.config.ts was modified"
fi

if [ "$FAILURES" -gt 0 ]; then
  echo "$FAILURES check(s) failed." >&2
  exit 1
fi
echo "All install checks passed."
