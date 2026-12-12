import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { hashPassword } from "better-auth/crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { createDatabase } from "../src/db/client";
import { loadScriptEnv } from "./env-file";
import {
  accounts,
  anomalies,
  attachments,
  authorizations,
  buildings,
  businessUnits,
  checklistItems,
  checklistResponses,
  checklists,
  contacts,
  correctiveActions,
  customers,
  equipment,
  equipmentCategories,
  equipmentDocuments,
  memberships,
  membershipRoles,
  organizations,
  permissions,
  procedurePhases,
  procedureResources,
  procedureRisks,
  procedureSafetyMeasures,
  procedureSteps,
  procedureVersions,
  procedures,
  reports,
  rolePermissions,
  roles,
  signatures,
  sites,
  stopPoints,
  technicalDomains,
  userSiteAssignments,
  users,
  validationRules,
  validations,
  workOrderAssignments,
  workOrderEquipment,
  workOrders,
  zones,
} from "../src/db/schema";
import {
  PERMISSION_DEFINITIONS,
  ROLE_DEFINITIONS,
} from "../src/lib/permissions";

loadScriptEnv();

const connectionString =
  process.env.MIGRATION_DATABASE_URL ??
  process.env.DATABASE_URL_UNPOOLED ??
  process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error(
    "MIGRATION_DATABASE_URL, DATABASE_URL_UNPOOLED ou DATABASE_URL est requis pour le seed.",
  );
}
if (process.env.APP_ENV === "production") {
  throw new Error("Le seed de démonstration refuse de s'exécuter en production.");
}

const { pool, db } = createDatabase(connectionString);

const DEMO_PASSWORD = "Demo!2026";

const uuid = (value: number) =>
  `00000000-0000-4000-8000-${String(value).padStart(12, "0")}`;

function dateOffset(days: number): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function instantOffset(days: number, hour = 9): Date {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date;
}

function atDate(value: string, hour: number): Date {
  return new Date(`${value}T${String(hour).padStart(2, "0")}:00:00`);
}

function atDateOffset(value: string, days: number, hour: number): Date {
  const date = atDate(value, hour);
  date.setDate(date.getDate() + days);
  return date;
}

const ORG_ID = uuid(1);
const BU_NORD_ID = uuid(2);
const BU_SUD_ID = uuid(3);

const USER_IDS = {
  admin: "demo-user-admin",
  qse: "demo-user-qse",
  director: "demo-user-director",
  businessManager: "demo-user-business-manager",
  worksSupervisor: "demo-user-works-supervisor",
  siteManager: "demo-user-site-manager",
  teamLead: "demo-user-team-lead",
  technician: "demo-user-technician",
  verifier: "demo-user-verifier",
  clientRep: "demo-user-client-rep",
} as const;

const DEMO_EMAILS = [
  "admin@demo.local",
  "qse@demo.local",
  "directeur@demo.local",
  "affaires@demo.local",
  "conducteur@demo.local",
  "chantier@demo.local",
  "chef@demo.local",
  "technicien@demo.local",
  "verificateur@demo.local",
  "client@demo.local",
];

const DEMO_USERS = [
  { id: USER_IDS.admin, name: "Camille Rousseau", email: "admin@demo.local", role: "admin", bu: BU_NORD_ID, job: "Administratrice générale" },
  { id: USER_IDS.qse, name: "Nadia Benali", email: "qse@demo.local", role: "qse", bu: BU_NORD_ID, job: "Responsable méthodes / QSE" },
  { id: USER_IDS.director, name: "Marc Delcourt", email: "directeur@demo.local", role: "director", bu: BU_NORD_ID, job: "Directeur d'entité" },
  { id: USER_IDS.businessManager, name: "Sophie Marchand", email: "affaires@demo.local", role: "business_manager", bu: BU_NORD_ID, job: "Responsable d'affaires" },
  { id: USER_IDS.worksSupervisor, name: "Yann Lefèvre", email: "conducteur@demo.local", role: "works_supervisor", bu: BU_NORD_ID, job: "Conducteur de travaux" },
  { id: USER_IDS.siteManager, name: "Karim Haddad", email: "chantier@demo.local", role: "site_manager", bu: BU_SUD_ID, job: "Chef de chantier" },
  { id: USER_IDS.teamLead, name: "Élodie Martin", email: "chef@demo.local", role: "team_lead", bu: BU_NORD_ID, job: "Chef d'équipe" },
  { id: USER_IDS.technician, name: "Thomas Girard", email: "technicien@demo.local", role: "technician", bu: BU_NORD_ID, job: "Technicien de maintenance" },
  { id: USER_IDS.verifier, name: "Inès Moreau", email: "verificateur@demo.local", role: "verifier", bu: BU_NORD_ID, job: "Vérificatrice qualité" },
  { id: USER_IDS.clientRep, name: "Paul Renard", email: "client@demo.local", role: "client_site_rep", bu: BU_SUD_ID, job: "Responsable du site client" },
] as const;

const CUSTOMERS = [
  { id: uuid(10), name: "Laiterie du Val Clair (fictif)", code: "CLI-VALCLAIR", bu: BU_NORD_ID, email: "contact@valclair.fictif", phone: "01 00 00 00 01", address: "12 route de la Vallée, 60000 Beauvais" },
  { id: uuid(11), name: "Résidence Les Tilleuls (fictif)", code: "CLI-TILLEULS", bu: BU_SUD_ID, email: "contact@tilleuls.fictif", phone: "01 00 00 00 02", address: "8 avenue des Tilleuls, 69000 Lyon" },
  { id: uuid(12), name: "Plateforme Logistique Ardennes (fictif)", code: "CLI-ARDENNES", bu: BU_SUD_ID, email: "contact@ardennes.fictif", phone: "01 00 00 00 03", address: "3 zone industrielle, 08000 Charleville-Mézières" },
] as const;

const SITES = [
  { id: uuid(20), customer: CUSTOMERS[0].id, bu: BU_NORD_ID, name: "Site de production Val Clair (fictif)", code: "SITE-VALCLAIR-PROD", city: "Beauvais", postal: "60000", address: "12 route de la Vallée", access: "Accès par le portail fournisseurs, badge à retirer à l'accueil. Prévenir le responsable sécurité." },
  { id: uuid(21), customer: CUSTOMERS[0].id, bu: BU_NORD_ID, name: "Entrepôt frigorifique Val Clair (fictif)", code: "SITE-VALCLAIR-FROID", city: "Beauvais", postal: "60000", address: "14 route de la Vallée", access: "EPI frigorifique obligatoire. Passage par le sas logistique." },
  { id: uuid(22), customer: CUSTOMERS[1].id, bu: BU_SUD_ID, name: "Résidence Les Tilleuls (fictif)", code: "SITE-TILLEULS", city: "Lyon", postal: "69000", address: "8 avenue des Tilleuls", access: "Badge à retirer auprès de la loge. Intervention autorisée de 8 h à 17 h." },
  { id: uuid(23), customer: CUSTOMERS[2].id, bu: BU_SUD_ID, name: "Hub logistique Ardennes (fictif)", code: "SITE-ARDENNES-HUB", city: "Charleville-Mézières", postal: "08000", address: "3 zone industrielle", access: "Présence d'engins. Respect du plan de circulation et port du gilet haute visibilité." },
] as const;

const BUILDINGS = [
  { id: uuid(30), site: SITES[0].id, name: "Bâtiment de production (fictif)", code: "BAT-PROD", levels: 3 },
  { id: uuid(31), site: SITES[0].id, name: "Bâtiment administratif (fictif)", code: "BAT-ADMIN", levels: 2 },
  { id: uuid(32), site: SITES[1].id, name: "Entrepôt froid (fictif)", code: "BAT-FROID", levels: 1 },
  { id: uuid(33), site: SITES[2].id, name: "Bâtiment principal (fictif)", code: "BAT-PRINCIPAL", levels: 6 },
  { id: uuid(34), site: SITES[3].id, name: "Cellule logistique A (fictif)", code: "BAT-CELL-A", levels: 1 },
] as const;

const ZONES = [
  { id: uuid(40), building: BUILDINGS[0].id, name: "Atelier de production (fictif)", code: "Z-PROD", type: "risque industriel" },
  { id: uuid(41), building: BUILDINGS[0].id, name: "Local technique sprinkler (fictif)", code: "Z-SPR", type: "local technique" },
  { id: uuid(42), building: BUILDINGS[3].id, name: "Hall d'entrée (fictif)", code: "Z-HALL", type: "circulation" },
  { id: uuid(43), building: BUILDINGS[3].id, name: "Cage d'escalier A (fictif)", code: "Z-ESC-A", type: "désenfumage" },
  { id: uuid(44), building: BUILDINGS[4].id, name: "Quai de chargement (fictif)", code: "Z-QUAI", type: "logistique" },
] as const;

const TECHNICAL_DOMAINS = [
  { id: uuid(120), code: "ssi", label: "Système de sécurité incendie (SSI)", position: 1 },
  { id: uuid(121), code: "sdi", label: "Système de détection incendie (SDI)", position: 2 },
  { id: uuid(122), code: "cmsi", label: "Centralisateur de mise en sécurité incendie (CMSI)", position: 3 },
  { id: uuid(123), code: "desenfumage", label: "Désenfumage", position: 4 },
  { id: uuid(124), code: "pcf", label: "Portes coupe-feu", position: 5 },
  { id: uuid(125), code: "das", label: "Dispositifs actionnés de sécurité (DAS)", position: 6 },
  { id: uuid(126), code: "extinction_auto", label: "Extinction automatique", position: 7 },
  { id: uuid(127), code: "arrosage", label: "Systèmes d'arrosage", position: 8 },
  { id: uuid(128), code: "co2", label: "Installations CO₂ / gaz", position: 9 },
  { id: uuid(129), code: "baes", label: "BAES et éclairage de sécurité", position: 10 },
  { id: uuid(130), code: "alarme", label: "Alarmes et évacuation", position: 11 },
  { id: uuid(131), code: "alimentation", label: "Alimentations électriques et disjoncteurs", position: 12 },
  { id: uuid(132), code: "automatisme", label: "Automatismes et commandes", position: 13 },
  { id: uuid(133), code: "moyens_secours", label: "Moyens de secours", position: 14 },
] as const;

const CATEGORIES = [
  { id: uuid(50), name: "Système de sécurité incendie", code: "SSI", family: "Systèmes de sécurité incendie", domain: "ssi" },
  { id: uuid(51), name: "Sprinkler", code: "SPRINKLER", family: "Sprinkler et extinction automatique", domain: "arrosage" },
  { id: uuid(52), name: "Désenfumage", code: "DESENFUMAGE", family: "Désenfumage", domain: "desenfumage" },
  { id: uuid(53), name: "Portes et clapets coupe-feu", code: "PCF", family: "Portes coupe-feu et DAS", domain: "pcf" },
  { id: uuid(54), name: "RIA / PIA", code: "RIA", family: "Moyens de secours et équipements", domain: "moyens_secours" },
  { id: uuid(55), name: "BAES / éclairage de sécurité", code: "BAES", family: "Moyens de secours et équipements", domain: "baes" },
  { id: uuid(56), name: "Extinction automatique à gaz", code: "GAZ", family: "Sprinkler et extinction automatique", domain: "co2" },
  { id: uuid(57), name: "Extincteurs", code: "EXTINCTEUR", family: "Moyens de secours et équipements", domain: "moyens_secours" },
] as const;

const EQUIPMENT = [
  { id: uuid(60), site: SITES[0].id, building: BUILDINGS[0].id, zone: ZONES[1].id, category: CATEGORIES[1].id, ref: "SPR-VAL-001", brand: "Fictif Protect", model: "PC-200", serial: "SN-SPR-0001", status: "in_service", installed: dateOffset(-900), note: "Poste de contrôle principal, local sprinkler." },
  { id: uuid(61), site: SITES[0].id, building: BUILDINGS[0].id, zone: ZONES[1].id, category: CATEGORIES[1].id, ref: "SPR-VAL-002", brand: "Fictif Protect", model: "PMP-90", serial: "SN-PMP-0002", status: "degraded", installed: dateOffset(-900), note: "Pompe incendie principale. Anomalie de pression signalée." },
  { id: uuid(62), site: SITES[0].id, building: BUILDINGS[0].id, zone: ZONES[0].id, category: CATEGORIES[0].id, ref: "SSI-VAL-001", brand: "Fictif Systems", model: "CMSI-X1", serial: "SN-SSI-0003", status: "degraded", installed: dateOffset(-1200), note: "Centrale SSI de production." },
  { id: uuid(63), site: SITES[0].id, building: BUILDINGS[1].id, category: CATEGORIES[3].id, ref: "PCF-VAL-001", brand: "Fictif Doors", model: "CF-60", serial: "SN-PCF-0004", status: "in_service", installed: dateOffset(-800), note: "Porte coupe-feu du hall administratif." },
  { id: uuid(64), site: SITES[0].id, building: BUILDINGS[0].id, zone: ZONES[0].id, category: CATEGORIES[4].id, ref: "RIA-VAL-001", brand: "Fictif Water", model: "RIA-30", serial: "SN-RIA-0005", status: "in_service", installed: dateOffset(-700), note: "RIA atelier, à proximité de la sortie de secours." },
  { id: uuid(65), site: SITES[0].id, building: BUILDINGS[0].id, zone: ZONES[0].id, category: CATEGORIES[2].id, ref: "DES-VAL-001", brand: "Fictif Air", model: "EX-120", serial: "SN-DES-0006", status: "in_service", installed: dateOffset(-1000), note: "Exutoire de désenfumage de l'atelier." },
  { id: uuid(66), site: SITES[1].id, building: BUILDINGS[2].id, category: CATEGORIES[1].id, ref: "SPR-FROID-001", brand: "Fictif Protect", model: "PC-150", serial: "SN-SPR-0007", status: "in_service", installed: dateOffset(-600), note: "Poste de contrôle entrepôt froid." },
  { id: uuid(67), site: SITES[1].id, building: BUILDINGS[2].id, category: CATEGORIES[6].id, ref: "GAZ-FROID-001", brand: "Fictif Gas", model: "GX-40", serial: "SN-GAZ-0008", status: "in_service", installed: dateOffset(-500), note: "Extinction automatique à gaz, local serveur frigorifique." },
  { id: uuid(68), site: SITES[2].id, building: BUILDINGS[3].id, zone: ZONES[3].id, category: CATEGORIES[2].id, ref: "DES-TIL-001", brand: "Fictif Air", model: "CF-200", serial: "SN-DES-0009", status: "in_service", installed: dateOffset(-1500), note: "Coffret de commande du désenfumage, cage A." },
  { id: uuid(69), site: SITES[2].id, building: BUILDINGS[3].id, zone: ZONES[2].id, category: CATEGORIES[5].id, ref: "BAES-TIL-001", brand: "Fictif Light", model: "BAES-45", serial: "SN-BAES-0010", status: "in_service", installed: dateOffset(-300), note: "BAES du hall d'entrée." },
  { id: uuid(70), site: SITES[2].id, building: BUILDINGS[3].id, category: CATEGORIES[0].id, ref: "SDI-TIL-001", brand: "Fictif Systems", model: "SDI-8", serial: "SN-SDI-0011", status: "in_service", installed: dateOffset(-1500), note: "SDI de la résidence." },
  { id: uuid(71), site: SITES[3].id, building: BUILDINGS[4].id, zone: ZONES[4].id, category: CATEGORIES[1].id, ref: "SPR-ARD-001", brand: "Fictif Protect", model: "PC-250", serial: "SN-SPR-0012", status: "in_service", installed: dateOffset(-400), note: "Poste de contrôle cellule A." },
  { id: uuid(72), site: SITES[3].id, building: BUILDINGS[4].id, zone: ZONES[4].id, category: CATEGORIES[4].id, ref: "RIA-ARD-001", brand: "Fictif Water", model: "RIA-30", serial: "SN-RIA-0013", status: "in_service", installed: dateOffset(-400), note: "RIA du quai de chargement." },
  { id: uuid(73), site: SITES[3].id, building: BUILDINGS[4].id, category: CATEGORIES[0].id, ref: "CMSI-ARD-001", brand: "Fictif Systems", model: "CMSI-2", serial: "SN-CMSI-0014", status: "in_service", installed: dateOffset(-400), note: "CMSI du hub logistique." },
] as const;

const PROCEDURES = [
  { id: uuid(80), category: CATEGORIES[1].id, domain: "arrosage", ref: "PROC-SPR-001", title: "Contrôle périodique d'un poste de contrôle sprinkler (exemple fictif)", type: "periodic_inspection" as const, version: 3, date: dateOffset(-120) },
  { id: uuid(81), category: CATEGORIES[2].id, domain: "desenfumage", ref: "PROC-DES-001", title: "Essai fonctionnel d'un coffret de désenfumage (exemple fictif)", type: "preventive" as const, version: 2, date: dateOffset(-90) },
  { id: uuid(82), category: CATEGORIES[0].id, domain: "ssi", ref: "PROC-SSI-001", title: "Essai fonctionnel d'une installation SSI (exemple fictif)", type: "preventive" as const, version: 4, date: dateOffset(-60) },
  { id: uuid(83), category: CATEGORIES[1].id, domain: "arrosage", ref: "PROC-SPR-QFUEL-001", title: "Maintenance d'un système d'arrosage Q-Fuel (exemple fictif à valider)", type: "preventive" as const, version: 1, date: null },
] as const;

const QFUEL_VERSION_ID = uuid(503);

const WORK_ORDERS = [
  { id: uuid(100), customer: CUSTOMERS[0].id, site: SITES[0].id, bu: BU_NORD_ID, ref: "WO-2026-0001", type: "preventive" as const, status: "in_progress" as const, priority: "high" as const, title: "Maintenance préventive du réseau sprinkler", scheduled: dateOffset(-2), responsible: USER_IDS.worksSupervisor, procedure: 0 },
  { id: uuid(101), customer: CUSTOMERS[0].id, site: SITES[1].id, bu: BU_NORD_ID, ref: "WO-2026-0002", type: "periodic_inspection" as const, status: "pending_validation" as const, priority: "medium" as const, title: "Vérification périodique du poste sprinkler froid", scheduled: dateOffset(-6), responsible: USER_IDS.businessManager, procedure: 0 },
  { id: uuid(102), customer: CUSTOMERS[1].id, site: SITES[2].id, bu: BU_SUD_ID, ref: "WO-2026-0003", type: "preventive" as const, status: "assigned" as const, priority: "high" as const, title: "Essai du désenfumage de la cage A", scheduled: dateOffset(2), responsible: USER_IDS.siteManager, procedure: 1 },
  { id: uuid(103), customer: CUSTOMERS[2].id, site: SITES[3].id, bu: BU_SUD_ID, ref: "WO-2026-0004", type: "preventive" as const, status: "planned" as const, priority: "critical" as const, title: "Contrôle du CMSI du hub logistique", scheduled: dateOffset(5), responsible: USER_IDS.siteManager, procedure: 2 },
  { id: uuid(104), customer: CUSTOMERS[0].id, site: SITES[0].id, bu: BU_NORD_ID, ref: "WO-2026-0005", type: "corrective" as const, status: "in_progress" as const, priority: "critical" as const, title: "Défaut de supervision sur la centrale SSI", scheduled: dateOffset(-1), responsible: USER_IDS.worksSupervisor, procedure: 2 },
  { id: uuid(105), customer: CUSTOMERS[0].id, site: SITES[1].id, bu: BU_NORD_ID, ref: "WO-2026-0006", type: "periodic_inspection" as const, status: "validated" as const, priority: "low" as const, title: "Vérification des portes coupe-feu", scheduled: dateOffset(-15), responsible: USER_IDS.businessManager, procedure: null },
  { id: uuid(106), customer: CUSTOMERS[0].id, site: SITES[0].id, bu: BU_NORD_ID, ref: "WO-2026-0007", type: "preventive" as const, status: "closed" as const, priority: "medium" as const, title: "Contrôle annuel des RIA", scheduled: dateOffset(-40), responsible: USER_IDS.worksSupervisor, procedure: null },
  { id: uuid(107), customer: CUSTOMERS[1].id, site: SITES[2].id, bu: BU_SUD_ID, ref: "WO-2026-0008", type: "preventive" as const, status: "closed" as const, priority: "low" as const, title: "Vérification des BAES de la résidence", scheduled: dateOffset(-60), responsible: USER_IDS.siteManager, procedure: null },
  { id: uuid(108), customer: CUSTOMERS[2].id, site: SITES[3].id, bu: BU_SUD_ID, ref: "WO-2026-0009", type: "works" as const, status: "draft" as const, priority: "medium" as const, title: "Extension du réseau sprinkler cellule B", scheduled: dateOffset(12), responsible: USER_IDS.siteManager, procedure: null },
  { id: uuid(109), customer: CUSTOMERS[0].id, site: SITES[0].id, bu: BU_NORD_ID, ref: "WO-2026-0010", type: "troubleshooting" as const, status: "cancelled" as const, priority: "low" as const, title: "Diagnostic d'un exutoire non motorisé", scheduled: dateOffset(-12), responsible: USER_IDS.worksSupervisor, procedure: 1 },
  { id: uuid(110), customer: CUSTOMERS[1].id, site: SITES[2].id, bu: BU_SUD_ID, ref: "WO-2026-0011", type: "periodic_inspection" as const, status: "pending_validation" as const, priority: "medium" as const, title: "Vérification du SDI de la résidence", scheduled: dateOffset(-4), responsible: USER_IDS.siteManager, procedure: 2 },
  { id: uuid(111), customer: CUSTOMERS[0].id, site: SITES[1].id, bu: BU_NORD_ID, ref: "WO-2026-0012", type: "commissioning" as const, status: "planned" as const, priority: "medium" as const, title: "Mise en service de l'extinction gaz", scheduled: dateOffset(8), responsible: USER_IDS.businessManager, procedure: null },
  { id: uuid(112), customer: CUSTOMERS[0].id, site: SITES[0].id, bu: BU_NORD_ID, ref: "WO-2026-0013", type: "corrective" as const, status: "in_progress" as const, priority: "high" as const, title: "Remplacement d'un déclencheur manuel", scheduled: dateOffset(-1), responsible: USER_IDS.worksSupervisor, procedure: 2 },
  { id: uuid(113), customer: CUSTOMERS[2].id, site: SITES[3].id, bu: BU_SUD_ID, ref: "WO-2026-0014", type: "corrective" as const, status: "assigned" as const, priority: "high" as const, title: "Fuite sur un RIA du quai", scheduled: dateOffset(1), responsible: USER_IDS.siteManager, procedure: null },
];

async function seed() {
  // Remise à zéro privilégiée : les signatures et revues sont normalement immuables.
  await db.execute(sql`ALTER TABLE signatures DISABLE TRIGGER signatures_immutability`);
  await db.execute(sql`ALTER TABLE procedure_reviews DISABLE TRIGGER procedure_reviews_immutability`);
  try {
    await db.execute(sql`delete from procedure_reviews`);
    await db.execute(sql`delete from signatures`);
  } finally {
    await db.execute(sql`ALTER TABLE signatures ENABLE TRIGGER signatures_immutability`);
    await db.execute(sql`ALTER TABLE procedure_reviews ENABLE TRIGGER procedure_reviews_immutability`);
  }

  const existingOrg = await db
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.slug, "demo-protect"))
    .limit(1);

  if (existingOrg[0]) {
    const orgId = existingOrg[0].id;
    await db.execute(sql`TRUNCATE TABLE audit_logs`);
    await db.execute(sql`ALTER TABLE report_versions DISABLE TRIGGER report_versions_immutability`);
    try {
      await db.execute(
        sql`delete from report_versions where report_id in (select id from reports where organization_id = ${orgId})`,
      );
    } finally {
      await db.execute(sql`ALTER TABLE report_versions ENABLE TRIGGER report_versions_immutability`);
    }
    await db.delete(reports).where(eq(reports.organizationId, orgId));
    await db.execute(sql`ALTER TABLE signatures DISABLE TRIGGER signatures_immutability`);
    await db.execute(sql`ALTER TABLE validations DISABLE TRIGGER validations_transition_guard`);
    try {
      await db.delete(workOrders).where(eq(workOrders.organizationId, orgId));
    } finally {
      await db.execute(sql`ALTER TABLE signatures ENABLE TRIGGER signatures_immutability`);
      await db.execute(sql`ALTER TABLE validations ENABLE TRIGGER validations_transition_guard`);
    }
    await db.delete(anomalies).where(eq(anomalies.organizationId, orgId));
    await db.delete(attachments).where(eq(attachments.organizationId, orgId));
    await db.delete(equipment).where(eq(equipment.organizationId, orgId));
    // Le trigger interdit la suppression d'une version publiée/archivée.
    // La remise à zéro DEMO est une opération privilégiée du rôle migrateur.
    await db.execute(sql`ALTER TABLE procedure_versions DISABLE TRIGGER procedure_versions_no_delete`);
    await db.execute(sql`ALTER TABLE procedure_steps DISABLE TRIGGER procedure_steps_immutability`);
    await db.execute(sql`ALTER TABLE procedure_documents DISABLE TRIGGER procedure_documents_immutability`);
    await db.execute(sql`ALTER TABLE procedure_phases DISABLE TRIGGER procedure_phases_immutability`);
    await db.execute(sql`ALTER TABLE procedure_risks DISABLE TRIGGER procedure_risks_immutability`);
    await db.execute(sql`ALTER TABLE procedure_safety_measures DISABLE TRIGGER procedure_safety_measures_immutability`);
    await db.execute(sql`ALTER TABLE procedure_resources DISABLE TRIGGER procedure_resources_immutability`);
    await db.execute(sql`ALTER TABLE procedure_reviews DISABLE TRIGGER procedure_reviews_immutability`);
    try {
      await db.delete(procedures).where(eq(procedures.organizationId, orgId));
    } finally {
      await db.execute(sql`ALTER TABLE procedure_versions ENABLE TRIGGER procedure_versions_no_delete`);
      await db.execute(sql`ALTER TABLE procedure_steps ENABLE TRIGGER procedure_steps_immutability`);
      await db.execute(sql`ALTER TABLE procedure_documents ENABLE TRIGGER procedure_documents_immutability`);
      await db.execute(sql`ALTER TABLE procedure_phases ENABLE TRIGGER procedure_phases_immutability`);
      await db.execute(sql`ALTER TABLE procedure_risks ENABLE TRIGGER procedure_risks_immutability`);
      await db.execute(sql`ALTER TABLE procedure_safety_measures ENABLE TRIGGER procedure_safety_measures_immutability`);
      await db.execute(sql`ALTER TABLE procedure_resources ENABLE TRIGGER procedure_resources_immutability`);
      await db.execute(sql`ALTER TABLE procedure_reviews ENABLE TRIGGER procedure_reviews_immutability`);
    }
    await db.delete(technicalDomains).where(eq(technicalDomains.organizationId, orgId));
    await db.delete(customers).where(eq(customers.organizationId, orgId));
    await db.delete(organizations).where(eq(organizations.id, orgId));
  }

  await db.delete(users).where(inArray(users.email, DEMO_EMAILS));
  await db.delete(roles);
  await db.delete(permissions);

  const passwordHash = await hashPassword(DEMO_PASSWORD);

  await db.insert(organizations).values({
    id: ORG_ID,
    name: "Démo Protect Incendie (fictif)",
    slug: "demo-protect",
    legalName: "Démo Protect Incendie SAS — société fictive",
    isDemo: true,
  });

  await db.insert(businessUnits).values([
    { id: BU_NORD_ID, organizationId: ORG_ID, name: "Agence Nord (fictive)", code: "NORD" },
    { id: BU_SUD_ID, organizationId: ORG_ID, name: "Agence Sud (fictive)", code: "SUD" },
  ]);

  const roleIds = new Map<string, string>();
  await db.insert(roles).values(
    ROLE_DEFINITIONS.map((role, index) => {
      const id = uuid(200 + index);
      roleIds.set(role.code, id);
      return {
        id,
        code: role.code,
        name: role.name,
        description: role.description,
        level: role.level,
        isSystem: true,
      };
    }),
  );

  const permissionIds = new Map<string, string>();
  await db.insert(permissions).values(
    PERMISSION_DEFINITIONS.map((permission, index) => {
      const id = uuid(300 + index);
      permissionIds.set(permission.code, id);
      return {
        id,
        code: permission.code,
        resource: permission.resource,
        action: permission.action,
        description: permission.description,
      };
    }),
  );

  await db.insert(rolePermissions).values(
    ROLE_DEFINITIONS.flatMap((role) =>
      role.permissions.map((permission) => ({
        roleId: roleIds.get(role.code)!,
        permissionId: permissionIds.get(permission)!,
      })),
    ),
  );

  await db.insert(validationRules).values([
    {
      id: uuid(870),
      organizationId: ORG_ID,
      level: "manager",
      label: "Validation responsable d'affaires",
      position: 1,
      criticalOnly: false,
      isActive: true,
    },
    {
      id: uuid(871),
      organizationId: ORG_ID,
      level: "verification",
      label: "Vérification qualité finale",
      position: 2,
      criticalOnly: true,
      isActive: true,
    },
  ]);

  await db.insert(users).values(
    DEMO_USERS.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: true,
      jobTitle: user.job,
      status: "active" as const,
    })),
  );

  await db.insert(accounts).values(
    DEMO_USERS.map((user) => ({
      id: `account-${user.id}`,
      accountId: user.id,
      providerId: "credential",
      userId: user.id,
      password: passwordHash,
    })),
  );

  const membershipIds = new Map<string, string>();
  await db.insert(memberships).values(
    DEMO_USERS.map((user, index) => {
      const id = uuid(400 + index);
      membershipIds.set(user.id, id);
      return {
        id,
        userId: user.id,
        organizationId: ORG_ID,
        businessUnitId: user.bu,
        isActive: true,
      };
    }),
  );

  await db.insert(membershipRoles).values(
    DEMO_USERS.map((user) => ({
      membershipId: membershipIds.get(user.id)!,
      roleId: roleIds.get(user.role)!,
    })),
  );

  await db.insert(customers).values(
    CUSTOMERS.map((customer) => ({
      id: customer.id,
      organizationId: ORG_ID,
      businessUnitId: customer.bu,
      name: customer.name,
      code: customer.code,
      contactEmail: customer.email,
      contactPhone: customer.phone,
      address: customer.address,
      isDemo: true,
    })),
  );

  await db.insert(sites).values(
    SITES.map((site) => ({
      id: site.id,
      organizationId: ORG_ID,
      businessUnitId: site.bu,
      customerId: site.customer,
      name: site.name,
      code: site.code,
      address: site.address,
      postalCode: site.postal,
      city: site.city,
      accessNotes: site.access,
      isDemo: true,
    })),
  );

  await db.insert(userSiteAssignments).values([
    { userId: USER_IDS.teamLead, siteId: SITES[0].id },
    { userId: USER_IDS.teamLead, siteId: SITES[1].id },
    { userId: USER_IDS.technician, siteId: SITES[0].id },
    { userId: USER_IDS.technician, siteId: SITES[1].id },
    { userId: USER_IDS.clientRep, siteId: SITES[2].id },
  ]);

  await db.insert(buildings).values(
    BUILDINGS.map((building) => ({
      id: building.id,
      siteId: building.site,
      name: building.name,
      code: building.code,
      levels: building.levels,
    })),
  );

  await db.insert(zones).values(
    ZONES.map((zone) => ({
      id: zone.id,
      buildingId: zone.building,
      name: zone.name,
      code: zone.code,
      zoneType: zone.type,
    })),
  );

  await db.insert(contacts).values([
    { customerId: CUSTOMERS[0].id, siteId: SITES[0].id, firstName: "Claire", lastName: "Fontaine", role: "Responsable sécurité site", email: "claire.fontaine@valclair.fictif", phone: "01 00 00 00 11", isPrimary: true },
    { customerId: CUSTOMERS[1].id, siteId: SITES[2].id, firstName: "Paul", lastName: "Renard", role: "Responsable du site client", email: "paul.renard@tilleuls.fictif", phone: "01 00 00 00 12", isPrimary: true },
    { customerId: CUSTOMERS[2].id, siteId: SITES[3].id, firstName: "Sonia", lastName: "Klein", role: "Responsable HSE", email: "sonia.klein@ardennes.fictif", phone: "01 00 00 00 13", isPrimary: true },
  ]);

  const technicalDomainIds = new Map(TECHNICAL_DOMAINS.map((domain) => [domain.code, domain.id]));
  await db.insert(technicalDomains).values(
    TECHNICAL_DOMAINS.map((domain) => ({
      id: domain.id,
      organizationId: ORG_ID,
      code: domain.code,
      label: domain.label,
      position: domain.position,
    })),
  );

  await db.insert(equipmentCategories).values(
    CATEGORIES.map((category) => ({
      id: category.id,
      organizationId: ORG_ID,
      technicalDomainId: technicalDomainIds.get(category.domain) ?? null,
      name: category.name,
      code: category.code,
      family: category.family,
    })),
  );

  await db.insert(equipment).values(
    EQUIPMENT.map((item) => ({
      id: item.id,
      organizationId: ORG_ID,
      siteId: item.site,
      buildingId: item.building,
      zoneId: "zone" in item ? item.zone : null,
      categoryId: item.category,
      internalRef: item.ref,
      serialNumber: item.serial,
      brand: item.brand,
      model: item.model,
      locationNote: item.note,
      installedAt: item.installed,
      status: item.status as "in_service" | "degraded" | "out_of_service" | "decommissioned",
      qrToken: `qr-${item.ref.toLowerCase()}`,
    })),
  );

  await db.insert(procedures).values(
    PROCEDURES.map((procedure) => ({
      id: procedure.id,
      organizationId: ORG_ID,
      reference: procedure.ref,
      title: procedure.title,
      technicalDomainId: technicalDomainIds.get(procedure.domain) ?? null,
      equipmentCategoryId: procedure.category,
      interventionType: procedure.type,
      status: procedure.ref === "PROC-SPR-QFUEL-001" ? ("draft" as const) : ("published" as const),
      createdBy: USER_IDS.qse,
    })),
  );

  const procedureVersionIds = new Map<number, string>();
  const procedureVersionValues = PROCEDURES.map((procedure, index) => {
    const id = uuid(500 + index);
    procedureVersionIds.set(index, id);
    const isQFuel = procedure.ref === "PROC-SPR-QFUEL-001";
    return {
      id,
      procedureId: procedure.id,
      versionNumber: procedure.version,
      status: "draft" as const,
      applicationDate: procedure.date,
      authorId: USER_IDS.qse,
      validatorId: USER_IDS.director,
      summary: isQFuel
        ? "Exemple fictif en brouillon. Aucune séquence de neutralisation universelle n'est fournie."
        : "Exemple fictif – validation métier requise. Les critères et seuils doivent être validés par un expert compétent.",
      ...(isQFuel
        ? {
            objective:
              "Maintenance d'un système d'arrosage Q-Fuel. Objectif et critères à définir par l'expert du site.",
            scope:
              "Périmètre limité à l'installation décrite par la documentation technique du site. Aucune valeur générique n'est fournie.",
            installationType: "Q-Fuel (exemple fictif)",
            prerequisites:
              "Autorisation d'intervention, documentation technique à jour, coordination avec l'exploitant et compétences définies par le site.",
            safetyConditions:
              "Toute neutralisation d'une fonction de sécurité doit être encadrée par une procédure autorisée, une compensation adaptée et une traçabilité. Ne jamais supposer qu'une fonction est neutralisée après une simple désactivation.",
            returnToServiceConditions:
              "Remise en service vérifiée selon la procédure autorisée du site, avec preuve et information de l'exploitant.",
            anomalyManagement:
              "Déclarer toute anomalie selon le workflow existant. Une anomalie critique reste soumise à validation humaine.",
            changeReason: "Création du brouillon de démonstration Q-Fuel.",
          }
        : {}),
    };
  });
  await db.insert(procedureVersions).values(procedureVersionValues);

  const qfuelPhaseIds = new Map<string, string>();
  const qfuelPhases = [
    { key: "preparation", position: 1, title: "Préparation et analyse des interactions" },
    { key: "safety", position: 2, title: "Mise en sécurité et compensations" },
    { key: "execution", position: 3, title: "Exécution de la maintenance" },
    { key: "control", position: 4, title: "Contrôle et validation des résultats" },
    { key: "return_to_service", position: 5, title: "Remise en service et information" },
  ] as const;
  await db.insert(procedurePhases).values(
    qfuelPhases.map((phase, index) => {
      const id = uuid(1000 + index);
      qfuelPhaseIds.set(phase.key, id);
      return {
        id,
        procedureVersionId: QFUEL_VERSION_ID,
        phase: phase.key,
        position: phase.position,
        title: phase.title,
        description:
          "Contenu à compléter à partir de la documentation technique du site et de l'analyse de risques validée.",
      };
    }),
  );

  await db.insert(procedureRisks).values(
    [
      "Séquences automatiques d'arrosage",
      "Déclenchement d'extinction au CO₂",
      "Déclenchement des disjoncteurs de puissance",
      "Automatismes associés et commandes à distance",
      "Asservissements, interverrouillages et alarmes reportées",
      "Conséquences d'une neutralisation temporaire sur la protection incendie",
    ].map((hazard, index) => ({
      id: uuid(1010 + index),
      procedureVersionId: QFUEL_VERSION_ID,
      phaseId: qfuelPhaseIds.get("preparation") ?? null,
      position: index + 1,
      hazard,
      cause: "À analyser à partir de la documentation technique et de l'analyse de risques du site.",
      consequence: "À définir par l'expert compétent. Aucune conséquence générique n'est fournie.",
      severity: "high" as const,
      probability: "medium" as const,
      prevention: "Mesure à définir et valider par l'expert du site.",
      compensatingMeasure:
        "Compensation à définir si une fonction de sécurité est neutralisée, avec autorisation et traçabilité.",
      residualRisk: "À évaluer après validation des mesures.",
      sourceDocument: "Documentation technique du site — à fournir.",
    })),
  );

  await db.insert(procedureSafetyMeasures).values([
    {
      id: uuid(1030),
      procedureVersionId: QFUEL_VERSION_ID,
      phaseId: qfuelPhaseIds.get("safety") ?? null,
      position: 1,
      measureType: "consignation" as const,
      description:
        "Consignation selon la procédure autorisée du site. Aucune séquence universelle n'est fournie.",
      requiresAuthorization: true,
      verification: "Vérification de l'état de sécurité selon le document applicable.",
      restoration: "Remise en service selon la procédure autorisée et vérifiée.",
    },
    {
      id: uuid(1031),
      procedureVersionId: QFUEL_VERSION_ID,
      phaseId: qfuelPhaseIds.get("safety") ?? null,
      position: 2,
      measureType: "coordination" as const,
      description:
        "Coordination avec l'exploitant avant toute action sur les automatismes, alarmes ou commandes à distance.",
      requiresAuthorization: true,
      verification: "Confirmation de l'exploitant et traçabilité de l'accord.",
      restoration: "Information de l'exploitant avant remise en service.",
    },
  ]);

  await db.insert(procedureResources).values([
    {
      id: uuid(1040),
      procedureVersionId: QFUEL_VERSION_ID,
      resourceType: "document" as const,
      label: "Documentation technique du site",
      reference: "À fournir",
      mandatory: true,
      notes: "Schémas, consignes d'exploitation et analyses de risques applicables.",
    },
    {
      id: uuid(1041),
      procedureVersionId: QFUEL_VERSION_ID,
      resourceType: "habilitation" as const,
      label: "Habilitations définies par le site",
      reference: "À définir",
      mandatory: true,
      notes: "Aucune habilitation générique n'est présumée.",
    },
    {
      id: uuid(1042),
      procedureVersionId: QFUEL_VERSION_ID,
      resourceType: "tool" as const,
      label: "Outillage défini par la documentation technique",
      reference: "À définir",
      mandatory: true,
      notes: "Ne pas inventer d'outillage ou de valeur de réglage.",
    },
  ]);

  const stepDefinitions: Record<number, Array<{ title: string; description: string; control: string; measure?: string; photo?: boolean }>> = {
    0: [
      { title: "Contrôle visuel du poste de contrôle", description: "Vérifier l'état général, l'accessibilité et l'absence de fuite.", control: "visual" },
      { title: "Relevé de la pression amont", description: "Relever la pression indiquée sur le manomètre amont.", control: "measurement", measure: "bar" },
      { title: "Essai du dispositif d'alarme", description: "Déclencher l'essai selon la procédure fictive et vérifier la signalisation.", control: "functional" },
      { title: "Contrôle des vannes", description: "Vérifier la position des vannes et l'absence de blocage.", control: "visual", photo: true },
    ],
    1: [
      { title: "Contrôle du coffret de commande", description: "Vérifier l'état du coffret et la signalisation des défauts.", control: "visual" },
      { title: "Essai d'ouverture des exutoires", description: "Commander l'ouverture et vérifier le mouvement complet.", control: "functional", photo: true },
      { title: "Vérification des asservissements", description: "Contrôler le retour d'état et l'arrêt des installations asservies.", control: "functional" },
      { title: "Remise en position de repos", description: "Refermer les exutoires et vérifier le retour au repos.", control: "functional" },
    ],
    2: [
      { title: "Contrôle de l'état de la centrale", description: "Vérifier l'absence de défaut et la présence secteur.", control: "visual" },
      { title: "Essai des déclencheurs manuels", description: "Tester un déclencheur manuel représentatif.", control: "functional" },
      { title: "Essai des alarmes", description: "Vérifier la diffusion de l'alarme générale selon le scénario fictif.", control: "functional" },
      { title: "Remise en service", description: "Réarmer le système et vérifier le retour en veille.", control: "functional", photo: true },
    ],
  };

  const stepValues = PROCEDURES.flatMap((_procedure, index) =>
    (stepDefinitions[index] ?? []).map((step, position) => ({
      id: uuid(600 + index * 10 + position),
      procedureVersionId: procedureVersionIds.get(index)!,
      position: position + 1,
      title: step.title,
      description: step.description,
      controlType: step.control,
      isMandatory: true,
      requiresMeasurement: Boolean(step.measure),
      measurementUnit: step.measure ?? null,
      requiresPhoto: Boolean(step.photo),
      requiresSignature: position === 3,
    })),
  );
  await db.insert(procedureSteps).values(stepValues);

  for (const procedureVersion of procedureVersionValues) {
    if (procedureVersion.id === QFUEL_VERSION_ID) continue;
    await db
      .update(procedureVersions)
      .set({ status: "published", publishedAt: instantOffset(-30, 10) })
      .where(eq(procedureVersions.id, procedureVersion.id));
  }

  await db.insert(workOrders).values(
    WORK_ORDERS.map((order) => ({
      id: order.id,
      organizationId: ORG_ID,
      businessUnitId: order.bu,
      customerId: order.customer,
      siteId: order.site,
      reference: order.ref,
      type: order.type,
      status: order.status,
      priority: order.priority,
      title: order.title,
      description: "Intervention de démonstration entièrement fictive. Aucune donnée client réelle.",
      scheduledDate: order.scheduled,
      startedAt:
        order.status === "in_progress" ||
        order.status === "pending_validation" ||
        order.status === "validated" ||
        order.status === "closed"
          ? atDate(order.scheduled, 8)
          : null,
      completedAt:
        order.status === "validated" || order.status === "closed"
          ? atDate(order.scheduled, 16)
          : null,
      validatedAt:
        order.status === "validated" || order.status === "closed"
          ? atDate(order.scheduled, 17)
          : null,
      closedAt: order.status === "closed" ? atDateOffset(order.scheduled, 1, 9) : null,
      createdBy: USER_IDS.businessManager,
      responsibleId: order.responsible,
      procedureVersionId: order.procedure === null ? null : procedureVersionIds.get(order.procedure) ?? null,
      version: 1,
    })),
  );

  await db.insert(workOrderAssignments).values([
    { workOrderId: WORK_ORDERS[0].id, userId: USER_IDS.technician, roleOnJob: "technician", acknowledgedAt: instantOffset(-3, 8) },
    { workOrderId: WORK_ORDERS[0].id, userId: USER_IDS.teamLead, roleOnJob: "team_lead", acknowledgedAt: instantOffset(-3, 8) },
    { workOrderId: WORK_ORDERS[1].id, userId: USER_IDS.teamLead, roleOnJob: "team_lead", acknowledgedAt: instantOffset(-7, 8) },
    { workOrderId: WORK_ORDERS[4].id, userId: USER_IDS.technician, roleOnJob: "technician", acknowledgedAt: instantOffset(-2, 8) },
    { workOrderId: WORK_ORDERS[5].id, userId: USER_IDS.teamLead, roleOnJob: "team_lead", acknowledgedAt: instantOffset(-16, 8) },
    { workOrderId: WORK_ORDERS[6].id, userId: USER_IDS.technician, roleOnJob: "technician", acknowledgedAt: instantOffset(-41, 8) },
    { workOrderId: WORK_ORDERS[12].id, userId: USER_IDS.technician, roleOnJob: "technician", acknowledgedAt: instantOffset(-2, 8) },
  ]);

  const equipmentLinks = [
    { wo: 0, eq: 0 }, { wo: 0, eq: 1 },
    { wo: 1, eq: 6 },
    { wo: 2, eq: 8 },
    { wo: 3, eq: 13 },
    { wo: 4, eq: 2 },
    { wo: 5, eq: 3 },
    { wo: 6, eq: 4 },
    { wo: 7, eq: 9 },
    { wo: 8, eq: 11 },
    { wo: 9, eq: 5 },
    { wo: 10, eq: 10 },
    { wo: 11, eq: 7 },
    { wo: 12, eq: 2 },
    { wo: 13, eq: 12 },
  ];
  await db.insert(workOrderEquipment).values(
    equipmentLinks.map((link) => ({
      workOrderId: WORK_ORDERS[link.wo].id,
      equipmentId: EQUIPMENT[link.eq].id,
    })),
  );

  const checklistId = uuid(700);
  await db.insert(checklists).values({
    id: checklistId,
    workOrderId: WORK_ORDERS[1].id,
    equipmentId: EQUIPMENT[6].id,
    procedureVersionId: procedureVersionIds.get(0)!,
    status: "completed",
    generatedAt: instantOffset(-7, 8),
    completedAt: instantOffset(-6, 15),
  });
  const checklistItemValues = [
    { id: uuid(701), label: "Contrôle visuel du poste de contrôle", result: "conforme" as const, justification: null, comment: "Aucun défaut visible.", order: 1 },
    { id: uuid(702), label: "Relevé de la pression amont", result: "conforme" as const, justification: null, comment: "Valeur relevée dans la plage fictive de démonstration.", order: 2 },
    { id: uuid(703), label: "Essai du dispositif d'alarme", result: "non_teste" as const, justification: "Essai non réalisé : présence d'activité incompatible avec l'essai.", comment: "À replanifier.", order: 3 },
    { id: uuid(704), label: "Contrôle des vannes", result: "conforme" as const, justification: null, comment: "Vannes accessibles et en position.", order: 4 },
  ];
  await db.insert(checklistItems).values(
    checklistItemValues.map((item) => ({
      id: item.id,
      checklistId,
      procedureStepId: null,
      position: item.order,
      label: item.label,
      isMandatory: true,
      requiresMeasurement: item.order === 2,
      measurementUnit: item.order === 2 ? "bar" : null,
      requiresPhoto: item.order === 4,
      requiresSignature: item.order === 4,
      snapshot: { note: "Exemple fictif – validation métier requise" },
    })),
  );
  await db.insert(checklistResponses).values(
    checklistItemValues.map((item) => ({
      id: uuid(710 + item.order),
      checklistItemId: item.id,
      result: item.result,
      justification: item.justification,
      comment: item.comment,
      respondedBy: USER_IDS.teamLead,
      respondedAt: instantOffset(-6, 14),
    })),
  );

  const technicianChecklistId = uuid(720);
  await db.insert(checklists).values({
    id: technicianChecklistId,
    workOrderId: WORK_ORDERS[12].id,
    equipmentId: EQUIPMENT[2].id,
    procedureVersionId: procedureVersionIds.get(2)!,
    status: "draft",
    generatedAt: instantOffset(-1, 8),
  });
  await db.insert(checklistItems).values(
    (stepDefinitions[2] ?? []).map((step, index) => ({
      id: uuid(730 + index),
      checklistId: technicianChecklistId,
      procedureStepId: null,
      position: index + 1,
      label: step.title,
      isMandatory: true,
      requiresMeasurement: Boolean(step.measure),
      measurementUnit: step.measure ?? null,
      requiresPhoto: Boolean(step.photo),
      requiresSignature: index === 3,
      snapshot: {
        description: step.description,
        criteria: "Exemple fictif – validation métier requise",
        controlType: step.control,
        fictional: true,
      },
    })),
  );

  await db.insert(anomalies).values([
    { id: uuid(800), organizationId: ORG_ID, workOrderId: WORK_ORDERS[4].id, equipmentId: EQUIPMENT[2].id, reference: "ANO-2026-001", title: "Défaut de supervision persistant", description: "La centrale signale un défaut de supervision sur une boucle. Analyse en cours.", severity: "critical", priority: "critical", status: "in_progress", detectedBy: USER_IDS.technician, detectedAt: instantOffset(-2, 11), responsibleId: USER_IDS.worksSupervisor, dueDate: dateOffset(-1) },
    { id: uuid(801), organizationId: ORG_ID, workOrderId: WORK_ORDERS[0].id, equipmentId: EQUIPMENT[1].id, reference: "ANO-2026-002", title: "Pression pompe en dessous de la plage attendue", description: "La pression relevée est inférieure à la plage de démonstration. Seuil fictif à valider par un expert.", severity: "high", priority: "high", status: "action_planned", detectedBy: USER_IDS.technician, detectedAt: instantOffset(-2, 10), responsibleId: USER_IDS.businessManager, dueDate: dateOffset(5) },
    { id: uuid(802), organizationId: ORG_ID, workOrderId: WORK_ORDERS[5].id, equipmentId: EQUIPMENT[3].id, reference: "ANO-2026-003", title: "Fermeture automatique à contrôler", description: "La porte ne se referme pas complètement lors de l'essai. Action corrective réalisée.", severity: "medium", priority: "medium", status: "resolved", detectedBy: USER_IDS.teamLead, detectedAt: instantOffset(-15, 11), responsibleId: USER_IDS.businessManager, dueDate: dateOffset(-8) },
    { id: uuid(803), organizationId: ORG_ID, workOrderId: WORK_ORDERS[6].id, equipmentId: EQUIPMENT[4].id, reference: "ANO-2026-004", title: "Support de RIA à remplacer", description: "Support fissuré, remplacé lors de l'intervention.", severity: "low", priority: "low", status: "closed", detectedBy: USER_IDS.technician, detectedAt: instantOffset(-39, 11), responsibleId: USER_IDS.worksSupervisor, dueDate: dateOffset(-30), resolvedAt: instantOffset(-35, 16), resolutionValidatedBy: USER_IDS.verifier, resolutionEvidence: "PV fictif de remplacement et photo de contrôle." },
    { id: uuid(804), organizationId: ORG_ID, workOrderId: WORK_ORDERS[10].id, equipmentId: EQUIPMENT[8].id, reference: "ANO-2026-005", title: "Coffret de désenfumage sans retour d'état", description: "Le retour d'état du coffret ne remonte pas à la centrale.", severity: "high", priority: "high", status: "open", detectedBy: USER_IDS.siteManager, detectedAt: instantOffset(-3, 15), responsibleId: USER_IDS.siteManager, dueDate: dateOffset(-1) },
    { id: uuid(805), organizationId: ORG_ID, workOrderId: WORK_ORDERS[3].id, equipmentId: EQUIPMENT[13].id, reference: "ANO-2026-006", title: "Batterie de secours CMSI faible", description: "Batterie remplacée et contrôle validé.", severity: "critical", priority: "critical", status: "validated", detectedBy: USER_IDS.siteManager, detectedAt: instantOffset(-20, 10), responsibleId: USER_IDS.siteManager, dueDate: dateOffset(-10), resolvedAt: instantOffset(-12, 16), resolutionValidatedBy: USER_IDS.verifier, resolutionEvidence: "PV fictif de remplacement batterie et essai de maintien." },
  ]);

  await db.insert(correctiveActions).values([
    { id: uuid(820), anomalyId: uuid(800), description: "Analyser la boucle et remplacer le module de supervision défaillant.", ownerId: USER_IDS.worksSupervisor, dueDate: dateOffset(-1), status: "in_progress" },
    { id: uuid(821), anomalyId: uuid(801), description: "Contrôler la pompe et faire vérifier la pression par un technicien habilité.", ownerId: USER_IDS.businessManager, dueDate: dateOffset(5), status: "planned" },
    { id: uuid(822), anomalyId: uuid(802), description: "Réglage du ferme-porte et essai de fermeture.", ownerId: USER_IDS.businessManager, dueDate: dateOffset(-8), status: "done", completedAt: instantOffset(-10, 15) },
    { id: uuid(823), anomalyId: uuid(804), description: "Contrôler le câblage du retour d'état et remplacer le contact si nécessaire.", ownerId: USER_IDS.siteManager, dueDate: dateOffset(-1), status: "planned" },
  ]);

  await db.insert(authorizations).values({
    id: uuid(850),
    organizationId: ORG_ID,
    workOrderId: WORK_ORDERS[4].id,
    equipmentId: EQUIPMENT[2].id,
    operationType: "neutralisation",
    status: "active",
    requestedBy: USER_IDS.worksSupervisor,
    authorizedBy: USER_IDS.director,
    justification: "Neutralisation temporaire d'une boucle pour diagnostiquer le défaut de supervision.",
    compensatingMeasures: "Ronde de surveillance toutes les heures et présence permanente d'un agent formé.",
    startsAt: instantOffset(-1, 8),
    endsAt: instantOffset(1, 18),
    approvedAt: instantOffset(-1, 7),
  });

  await db.insert(stopPoints).values([
    { id: uuid(860), workOrderId: WORK_ORDERS[4].id, authorizationId: uuid(850), label: "Remise en service de la boucle neutralisée", status: "pending", blocking: true },
    { id: uuid(861), workOrderId: WORK_ORDERS[0].id, label: "Confirmation de remise en pression du réseau", status: "released", blocking: true, releasedBy: USER_IDS.worksSupervisor, releasedAt: instantOffset(-1, 17), proof: "Relevé fictif de pression et photo du manomètre." },
  ]);

  await db.insert(validations).values([
    { id: uuid(880), organizationId: ORG_ID, workOrderId: WORK_ORDERS[1].id, level: "manager", label: "Validation responsable d'affaires", position: 1, validationCycle: 1, validatorId: USER_IDS.businessManager, decision: "pending", comment: "En attente de validation du responsable d'affaires.", documentType: "work_order", documentId: WORK_ORDERS[1].id, documentVersion: 1 },
    { id: uuid(881), organizationId: ORG_ID, workOrderId: WORK_ORDERS[5].id, level: "manager", label: "Validation responsable d'affaires", position: 1, validationCycle: 1, validatorId: USER_IDS.businessManager, decision: "approved", comment: "Contrôles conformes, réserve sur la fermeture automatique traitée.", decidedAt: instantOffset(-14, 17), documentType: "work_order", documentId: WORK_ORDERS[5].id, documentVersion: 1 },
    { id: uuid(882), organizationId: ORG_ID, workOrderId: WORK_ORDERS[6].id, level: "manager", label: "Validation responsable d'affaires", position: 1, validationCycle: 1, validatorId: USER_IDS.businessManager, decision: "approved", comment: "Rapport et contrôles vérifiés.", decidedAt: instantOffset(-39, 17), documentType: "work_order", documentId: WORK_ORDERS[6].id, documentVersion: 1 },
    { id: uuid(883), organizationId: ORG_ID, workOrderId: WORK_ORDERS[10].id, level: "manager", label: "Validation responsable d'affaires", position: 1, validationCycle: 1, decision: "pending", comment: "En attente de validation.", documentType: "work_order", documentId: WORK_ORDERS[10].id, documentVersion: 1 },
  ]);

  await db.insert(signatures).values([
    { id: uuid(890), validationId: uuid(881), signerId: USER_IDS.businessManager, signerName: "Sophie Marchand", signerRole: "Responsable d'affaires", signedAt: instantOffset(-14, 17), documentType: "work_order", documentId: WORK_ORDERS[5].id, documentVersion: 1, decision: "approved", comment: "Validation simple de démonstration, non qualifiée.", evidenceHash: createHash("sha256").update("demo-signature-wo-0006").digest("hex") },
    { id: uuid(891), validationId: uuid(882), signerId: USER_IDS.businessManager, signerName: "Sophie Marchand", signerRole: "Responsable d'affaires", signedAt: instantOffset(-39, 17), documentType: "work_order", documentId: WORK_ORDERS[6].id, documentVersion: 1, decision: "approved", comment: "Validation simple de démonstration, non qualifiée.", evidenceHash: createHash("sha256").update("demo-signature-wo-0007").digest("hex") },
  ]);

  const attachmentId = uuid(900);
  const demoDocumentContent =
    "Document fictif de démonstration. Aucune donnée client réelle.\n";
  await db.insert(attachments).values({
    id: attachmentId,
    organizationId: ORG_ID,
    uploadedBy: USER_IDS.teamLead,
    kind: "document",
    fileName: "plan-acces-fictif.txt",
    storageKey: "demo/plan-acces-fictif.txt",
    mimeType: "text/plain",
    sizeBytes: Buffer.byteLength(demoDocumentContent, "utf8"),
    sha256: createHash("sha256").update(demoDocumentContent).digest("hex"),
  });
  await db.insert(equipmentDocuments).values({
    id: uuid(901),
    equipmentId: EQUIPMENT[0].id,
    attachmentId,
    documentType: "plan",
    title: "Plan d'accès fictif du local sprinkler",
  });

  const demoDocumentPath = path.join(process.cwd(), "var", "storage", "demo", "plan-acces-fictif.txt");
  await mkdir(path.dirname(demoDocumentPath), { recursive: true });
  await writeFile(
    demoDocumentPath,
    demoDocumentContent,
    "utf8",
  );

  console.log("Seed DEMO terminé.");
  console.log(`Organisation : Démo Protect Incendie (fictif) — ${WORK_ORDERS.length} interventions, ${ANOMALIES_COUNT} anomalies.`);
  console.log("Comptes : admin@demo.local, technicien@demo.local, client@demo.local⬦");
  console.log(`Mot de passe de démonstration : ${DEMO_PASSWORD}`);
}

const ANOMALIES_COUNT = 6;

seed()
  .catch((error) => {
    console.error("Échec du seed :", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });

