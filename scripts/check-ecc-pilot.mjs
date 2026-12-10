import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const opencode = path.join(root, ".opencode");
const failures = [];

const readOnlyAgents = [
  "uxello-reviewer",
  "uxello-security",
  "uxello-database",
  "uxello-architect",
  "uxello-control-auditor",
  "uxello-qse",
  "uxello-ssi-expert",
];
const limitedWriteAgents = {
  "uxello-tester": "tests/**",
  "uxello-developer": "src/**",
};
const commands = [
  "uxello-review",
  "uxello-security",
  "uxello-test-plan",
  "uxello-db-review",
  "uxello-design",
  "uxello-control-audit",
  "uxello-implement",
  "uxello-write-tests",
  "uxello-qse",
  "uxello-ssi-review",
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

function assert(condition, message) {
  if (!condition) failures.push(message);
}

for (const agent of readOnlyAgents) {
  const file = path.join(opencode, "agents", `${agent}.md`);
  assert(existsSync(file), `Agent manquant : ${agent}`);
  if (!existsSync(file)) continue;
  const content = readFileSync(file, "utf8");
  assert(content.includes("mode: subagent"), `${agent} : mode subagent absent`);
  assert(content.includes("edit: deny"), `${agent} : edit non bloqué`);
  assert(content.includes("webfetch: deny"), `${agent} : webfetch non bloqué`);
  assert(content.includes("task: deny"), `${agent} : task non bloqué`);
}

for (const [agent, allowedPath] of Object.entries(limitedWriteAgents)) {
  const file = path.join(opencode, "agents", `${agent}.md`);
  assert(existsSync(file), `Agent manquant : ${agent}`);
  if (!existsSync(file)) continue;
  const content = readFileSync(file, "utf8");
  assert(content.includes("mode: subagent"), `${agent} : mode subagent absent`);
  assert(content.includes('"*": deny'), `${agent} : edit par défaut non bloqué`);
  assert(content.includes(`"${allowedPath}": allow`), `${agent} : chemin ${allowedPath} non autorisé`);
  assert(content.includes("webfetch: deny"), `${agent} : webfetch non bloqué`);
  assert(content.includes("task: deny"), `${agent} : task non bloqué`);
  assert(content.includes('"git push*": deny'), `${agent} : git push non bloqué`);
  assert(content.includes('"git commit*": deny'), `${agent} : git commit non bloqué`);
}

for (const skill of skills) {
  assert(
    existsSync(path.join(opencode, "skills", skill, "SKILL.md")),
    `Skill manquante : ${skill}`,
  );
}

for (const command of commands) {
  assert(
    existsSync(path.join(opencode, "commands", `${command}.md`)),
    `Commande manquante : ${command}`,
  );
}

const qse = path.join(opencode, "agents", "uxello-qse.md");
if (existsSync(qse)) {
  const content = readFileSync(qse, "utf8");
  assert(content.includes("Ne jamais valider"), "uxello-qse : garde-fou de validation absent");
  assert(
    content.includes("Ne jamais inventer une norme"),
    "uxello-qse : garde-fou réglementaire absent",
  );
}

const ssi = path.join(opencode, "agents", "uxello-ssi-expert.md");
if (existsSync(ssi)) {
  const content = readFileSync(ssi, "utf8");
  assert(
    content.includes("Ne jamais inventer une norme, un seuil, une périodicité"),
    "uxello-ssi-expert : garde-fou métier absent",
  );
  assert(content.includes("non vérifié"), "uxello-ssi-expert : statut non vérifié absent");
}

for (const forbidden of ["plugins", "plugin", "memory", "mcp"]) {
  assert(
    !existsSync(path.join(opencode, forbidden)),
    `Élément interdit : .opencode/${forbidden}`,
  );
}

const vendor = path.join(opencode, "vendor", "ECC_SOURCE.md");
assert(existsSync(vendor), "Manifeste de vendorisation absent");
if (existsSync(vendor)) {
  const content = readFileSync(vendor, "utf8");
  assert(
    content.includes("4adeee6732a12d1540f49a4d50a38ce8c97f9a53"),
    "Commit ECC épinglé absent du manifeste",
  );
}

assert(existsSync(path.join(opencode, "opencode.json")), "Configuration .opencode/opencode.json absente");

if (failures.length > 0) {
  console.error("ECC Phase 3 : ÉCHEC");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("ECC Phase 3 : OK");
console.log(`- ${readOnlyAgents.length} agents lecture seule`);
console.log(`- ${Object.keys(limitedWriteAgents).length} agents à écriture limitée`);
console.log(`- ${skills.length} skills vendorisées`);
console.log(`- ${commands.length} commandes`);
console.log("- aucun plugin, hook, mémoire ou MCP");
