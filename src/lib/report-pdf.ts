import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import {
  PRIORITY_LABELS,
  PROCEDURE_PHASE_LABELS,
  RISK_PROBABILITY_LABELS,
  SAFETY_MEASURE_TYPE_LABELS,
  labelFor,
} from "@/lib/labels";
import type { ReportSnapshot } from "@/server/services/reports";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 46;
const BOTTOM = 70;

const RESULT_LABELS: Record<string, string> = {
  conforme: "Conforme",
  non_conforme: "Non conforme",
  non_applicable: "Non applicable",
  non_teste: "Non testé",
  pending: "Non renseigné",
};

function clean(value: unknown): string {
  return String(value ?? "")
    .replace(/[\u202f\u00a0]/g, " ")
    .replace(/[^\x00-\xFF]/g, "?");
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export async function buildReportPdf(snapshot: ReportSnapshot): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.setTitle(`Rapport ${snapshot.reportNumber}`);
  document.setAuthor("Vision FIELD CONTROL — démonstration fictive");
  document.setSubject(`Rapport d'intervention ${snapshot.workOrder.reference}`);

  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(0.08, 0.14, 0.25);
  const muted = rgb(0.35, 0.4, 0.48);
  const brand = rgb(0.08, 0.35, 0.62);
  const danger = rgb(0.72, 0.15, 0.2);
  const success = rgb(0.12, 0.45, 0.28);

  let page: PDFPage = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;
  let pageNumber = 1;

  function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
    const words = clean(text).split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= width) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines.length > 0 ? lines : [""];
  }

  function drawFooter() {
    page.drawLine({
      start: { x: MARGIN, y: 48 },
      end: { x: PAGE_WIDTH - MARGIN, y: 48 },
      thickness: 0.5,
      color: rgb(0.8, 0.83, 0.88),
    });
    page.drawText(
      "Document fictif de démonstration — non contractuel. Signature simple non qualifiée.",
      { x: MARGIN, y: 34, size: 6.5, font: regular, color: muted },
    );
    page.drawText(`Page ${pageNumber}`, {
      x: PAGE_WIDTH - MARGIN - 38,
      y: 34,
      size: 7,
      font: regular,
      color: muted,
    });
  }

  function drawHeader() {
    page.drawRectangle({
      x: 0,
      y: PAGE_HEIGHT - 34,
      width: PAGE_WIDTH,
      height: 34,
      color: navy,
    });
    page.drawText("Vision FIELD CONTROL", {
      x: MARGIN,
      y: PAGE_HEIGHT - 22,
      size: 10,
      font: bold,
      color: rgb(1, 1, 1),
    });
    page.drawText(clean(snapshot.reportNumber), {
      x: PAGE_WIDTH - MARGIN - 110,
      y: PAGE_HEIGHT - 22,
      size: 9,
      font: bold,
      color: rgb(1, 1, 1),
    });
    y = PAGE_HEIGHT - 48;
  }

  function newPage() {
    drawFooter();
    page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    pageNumber += 1;
    drawHeader();
  }

  function ensureSpace(height: number) {
    if (y - height < BOTTOM) newPage();
  }

  function write(
    text: string,
    options?: {
      size?: number;
      font?: PDFFont;
      color?: ReturnType<typeof rgb>;
      gap?: number;
      indent?: number;
    },
  ) {
    const size = options?.size ?? 9;
    const font = options?.font ?? regular;
    const color = options?.color ?? navy;
    const indent = options?.indent ?? 0;
    const lines = wrap(text, font, size, PAGE_WIDTH - MARGIN * 2 - indent);
    for (const line of lines) {
      ensureSpace(size + 3);
      page.drawText(line, { x: MARGIN + indent, y, size, font, color });
      y -= size + 2.4;
    }
    y -= options?.gap ?? 3;
  }

  function heading(text: string) {
    ensureSpace(28);
    y -= 6;
    page.drawRectangle({
      x: MARGIN,
      y: y - 3,
      width: PAGE_WIDTH - MARGIN * 2,
      height: 17,
      color: rgb(0.93, 0.96, 0.99),
    });
    page.drawText(clean(text), {
      x: MARGIN + 6,
      y: y + 1,
      size: 10,
      font: bold,
      color: brand,
    });
    y -= 24;
  }

  function field(label: string, value: string) {
    write(`${label} : ${value}`, { size: 8.5, gap: 1.5 });
  }

  drawHeader();

  page.drawText("RAPPORT D'INTERVENTION", {
    x: MARGIN,
    y,
    size: 20,
    font: bold,
    color: navy,
  });
  y -= 26;
  page.drawText(clean(snapshot.reportNumber), {
    x: MARGIN,
    y,
    size: 13,
    font: bold,
    color: brand,
  });
  y -= 20;
  page.drawText("Document de démonstration fictif — validation métier requise", {
    x: MARGIN,
    y,
    size: 8.5,
    font: regular,
    color: danger,
  });
  y -= 22;

  heading("Intervention");
  field("Référence", snapshot.workOrder.reference);
  field("Titre", snapshot.workOrder.title);
  field("Client", snapshot.workOrder.customerName);
  field("Site", snapshot.workOrder.siteName);
  field("Entité", snapshot.workOrder.businessUnitName ?? "—");
  field("Type", snapshot.workOrder.type);
  field("Statut", snapshot.workOrder.status);
  field("Priorité", snapshot.workOrder.priority);
  field("Date planifiée", formatDate(snapshot.workOrder.scheduledDate));
  field("Responsable", snapshot.workOrder.responsibleName ?? "—");
  field("Techniciens", snapshot.workOrder.technicians.join(", ") || "—");
  field("Généré le", formatDateTime(snapshot.generatedAt));
  field("Généré par", snapshot.generatedByName);

  heading("Synthèse des contrôles");
  field("Contrôles", String(snapshot.summary.total));
  field("Conformes", String(snapshot.summary.conforme));
  field("Non conformes", String(snapshot.summary.nonConforme));
  field("Non applicables", String(snapshot.summary.nonApplicable));
  field("Non testés", String(snapshot.summary.nonTeste));
  field("Non renseignés", String(snapshot.summary.pending));
  field(
    "Taux de conformité des contrôles évalués",
    `${Math.round(snapshot.summary.conformityRate * 1000) / 10} %`,
  );

  if (snapshot.checklists.length === 0) {
    write("Aucune checklist générée pour cette intervention.", { color: muted });
  }

  for (const checklist of snapshot.checklists) {
    heading(`Équipement ${checklist.equipmentRef}`);
    field("Famille", checklist.categoryName);
    field("Procédure", `${checklist.procedureReference} — v${checklist.versionNumber}`);
    field("Statut checklist", checklist.status);

    const mode = checklist.modeOperatoire;
    if (mode.objective) field("Objectif du mode opératoire", mode.objective);
    if (mode.scope) field("Périmètre", mode.scope);
    if (mode.installationType) field("Type d'installation", mode.installationType);
    if (mode.prerequisites) field("Prérequis", mode.prerequisites);
    if (mode.safetyConditions) field("Conditions de mise en sécurité", mode.safetyConditions);
    if (mode.returnToServiceConditions) {
      field("Conditions de remise en service", mode.returnToServiceConditions);
    }
    if (mode.anomalyManagement) field("Gestion des anomalies", mode.anomalyManagement);
    if (mode.phases.length > 0) {
      write("Phases :", { size: 8.5, font: bold, gap: 1 });
      for (const phase of mode.phases) {
        write(
          `${phase.position}. ${labelFor(PROCEDURE_PHASE_LABELS, phase.phase)} — ${phase.title}`,
          { size: 8, indent: 10, gap: 1 },
        );
      }
    }
    if (mode.risks.length > 0) {
      write("Analyse des risques :", { size: 8.5, font: bold, gap: 1 });
      for (const risk of mode.risks) {
        write(
          `${risk.position}. ${risk.hazard} — gravité ${labelFor(PRIORITY_LABELS, risk.severity)} · probabilité ${labelFor(RISK_PROBABILITY_LABELS, risk.probability)}`,
          { size: 8, indent: 10, gap: 1 },
        );
        if (risk.prevention) {
          write(`Prévention : ${risk.prevention}`, { size: 7.5, indent: 20, gap: 1 });
        }
      }
    }
    if (mode.safetyMeasures.length > 0) {
      write("Mise en sécurité :", { size: 8.5, font: bold, gap: 1 });
      for (const measure of mode.safetyMeasures) {
        write(
          `${measure.position}. ${labelFor(SAFETY_MEASURE_TYPE_LABELS, measure.measureType)} — ${measure.description}${
            measure.requiresAuthorization ? " (autorisation requise)" : ""
          }`,
          { size: 8, indent: 10, gap: 1 },
        );
      }
    }

    for (const item of checklist.items) {
      ensureSpace(18);
      const color =
        item.result === "non_conforme"
          ? danger
          : item.result === "conforme"
            ? success
            : navy;
      const phaseLabel = item.phaseKey
        ? ` [${labelFor(PROCEDURE_PHASE_LABELS, item.phaseKey)}]`
        : "";
      const holdPoint = item.isHoldPoint ? " [Point d'arrêt]" : "";
      write(`${item.position}. ${item.label}${phaseLabel}${holdPoint} — ${RESULT_LABELS[item.result ?? "pending"] ?? item.result}`, {
        size: 8.5,
        font: bold,
        color,
        gap: 1,
      });
      if (item.justification) write(`Justification : ${item.justification}`, { size: 8, indent: 10, gap: 1 });
      if (item.comment) write(`Commentaire : ${item.comment}`, { size: 8, indent: 10, gap: 1 });
      for (const measurement of item.measurements) {
        write(
          `Mesure : ${measurement.value ?? "—"} ${measurement.unit} — ${measurement.result}${
            measurement.instrument ? ` — ${measurement.instrument}` : ""
          }`,
          { size: 8, indent: 10, gap: 1 },
        );
      }
      if (item.photos.length > 0) {
        write(`Pièces jointes : ${item.photos.join(", ")}`, { size: 8, indent: 10, gap: 1 });
      }
    }
  }

  heading("Anomalies");
  if (snapshot.anomalies.length === 0) {
    write("Aucune anomalie rattachée.", { color: muted });
  } else {
    for (const anomaly of snapshot.anomalies) {
      write(`${anomaly.reference} — ${anomaly.title}`, { size: 8.5, font: bold, gap: 1 });
      write(
        `Gravité ${anomaly.severity} · Priorité ${anomaly.priority} · Statut ${anomaly.status}${
          anomaly.dueDate ? ` · Échéance ${formatDate(anomaly.dueDate)}` : ""
        }`,
        { size: 8, indent: 10, gap: 1 },
      );
      if (anomaly.description) write(anomaly.description, { size: 8, indent: 10, gap: 2 });
    }
  }

  heading("Actions correctives");
  if (snapshot.correctiveActions.length === 0) {
    write("Aucune action corrective.", { color: muted });
  } else {
    for (const action of snapshot.correctiveActions) {
      write(`${action.anomalyReference} — ${action.description}`, { size: 8.5, gap: 1 });
      write(
        `Statut ${action.status} · Responsable ${action.ownerName ?? "—"} · Échéance ${formatDate(action.dueDate)}`,
        { size: 8, indent: 10, gap: 2 },
      );
    }
  }

  heading("Validations et signatures");
  if (snapshot.validations.length === 0) {
    write("Aucune validation enregistrée.", { color: muted });
  } else {
    for (const validation of snapshot.validations) {
      write(
        `Cycle ${validation.cycle} · ${validation.label ?? validation.level} — ${validation.decision}`,
        { size: 8.5, font: bold, gap: 1 },
      );
      if (validation.validatorName) {
        write(`Validateur : ${validation.validatorName} · ${formatDateTime(validation.decidedAt)}`, {
          size: 8,
          indent: 10,
          gap: 1,
        });
      }
      if (validation.comment) {
        write(`Commentaire : ${validation.comment}`, { size: 8, indent: 10, gap: 1 });
      }
      if (validation.signature) {
        write(
          `Signature simple : ${validation.signature.signerName} (${validation.signature.signerRole}) · ${formatDateTime(validation.signature.signedAt)}`,
          { size: 8, indent: 10, gap: 1 },
        );
        write(`Empreinte : ${validation.signature.evidenceHash}`, {
          size: 6.5,
          font: regular,
          color: muted,
          indent: 10,
          gap: 1,
        });
      }
    }
  }

  heading("Conclusion");
  write(
    snapshot.conclusion ||
      "Rapport généré automatiquement à partir des données saisies. Les résultats non testés ou non applicables ne valent pas conformité.",
    { size: 8.5 },
  );

  drawFooter();
  return document.save();
}
