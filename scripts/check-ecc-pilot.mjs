import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const opencode = path.join(root, ".opencode");
const failures = [];

const agents = [
  "uxello-reviewer",
  "uxello-security",
  "uxello-tester",
  "uxello-database",
];
const skills = [
  "coding-standards",
  "security-review",
  "tdd-workflow",
  "e2e-testing",
  "verification-loop",
  "nextjs-turbopack",
  "postgres-patterns",
  "database-migrations",
];

for (const agent of agents) {
  const file = path.join(opencode, "agents", `${agent}.md`);
  if (!existsSync(file)) {
    failures.push(`Agent manquant : ${agent}`);
    continue;
  }
  const content = readFileSync(file, "utf8");
  if (!content.includes("mode: subagent")) failures.push(`${agent} : mode subagent absent`);
  if (!content.includes("edit: deny")) failures.push(`${agent} : edit non bloqué`);
  if (!content.includes("webfetch: deny")) failures.push(`${agent} : webfetch non bloqué`);
  if (!content.includes("task: deny")) failures.push(`${agent} : task non bloqué`);
}

for (const skill of skills) {
  const file = path.join(opencode, "skills", skill, "SKILL.md");
  if (!existsSync(file)) failures.push(`Skill manquante : ${skill}`);
}

for (const forbidden of ["plugins", "plugin", "memory", "mcp"]) {
  if (existsSync(path.join(opencode, forbidden))) {
    failures.push(`Élément interdit en Phase 1 : .opencode/${forbidden}`);
  }
}

const vendor = path.join(opencode, "vendor", "ECC_SOURCE.md");
if (!existsSync(vendor)) {
  failures.push("Manifeste de vendorisation absent");
} else {
  const content = readFileSync(vendor, "utf8");
  if (!content.includes("4adeee6732a12d1540f49a4d50a38ce8c97f9a53")) {
    failures.push("Commit ECC épinglé absent du manifeste");
  }
}

if (!existsSync(path.join(opencode, "opencode.json"))) {
  failures.push("Configuration .opencode/opencode.json absente");
}

if (failures.length > 0) {
  console.error("ECC Phase 1 : ÉCHEC");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("ECC Phase 1 : OK");
console.log(`- ${agents.length} agents lecture seule`);
console.log(`- ${skills.length} skills vendorisées`);
console.log("- aucun plugin, hook, mémoire ou MCP");
