import { CheckCircle2, RotateCcw, ShieldAlert, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InlineNotice,
} from "@/components/ui";
import { PROCEDURE_STATUS_LABELS, labelFor } from "@/lib/labels";
import {
  archiveProcedureAction,
  decideQseReviewAction,
  decideTechnicalReviewAction,
  liftSuspensionAction,
  publishProcedureAction,
  submitProcedureAction,
  suspendProcedureAction,
} from "@/server/actions/procedure-workflow";

type ReviewRow = {
  level: string;
  reviewCycle: number;
  reviewerId: string | null;
  decision: string;
};

export function ProcedureWorkflowActions({
  versionId,
  status,
  reviewCycle,
  actorId,
  authorId,
  reviews,
  canAuthor,
  canTechnical,
  canQse,
  canPublish,
  canSuspend,
}: {
  versionId: string;
  status: string;
  reviewCycle: number;
  actorId: string;
  authorId: string | null;
  reviews: ReviewRow[];
  canAuthor: boolean;
  canTechnical: boolean;
  canQse: boolean;
  canPublish: boolean;
  canSuspend: boolean;
}) {
  const technical = reviews.find(
    (review) => review.level === "technical" && review.reviewCycle === reviewCycle,
  );
  const qse = reviews.find(
    (review) => review.level === "qse" && review.reviewCycle === reviewCycle,
  );
  const isAuthor = authorId === actorId;

  const actions: ReactNode[] = [];

  if (["draft", "to_correct"].includes(status) && canAuthor) {
    actions.push(
      <form action={submitProcedureAction} key="submit">
        <input type="hidden" name="versionId" value={versionId} />
        <Button type="submit">
          <CheckCircle2 className="size-4" aria-hidden="true" />
          Soumettre à la revue technique
        </Button>
      </form>,
    );
  }

  if (["in_technical_review", "in_review"].includes(status) && canTechnical && !isAuthor) {
    actions.push(
      <form action={decideTechnicalReviewAction} key="technical-approve">
        <input type="hidden" name="versionId" value={versionId} />
        <input type="hidden" name="decision" value="approved" />
        <Button type="submit">
          <CheckCircle2 className="size-4" aria-hidden="true" />
          Approuver la revue technique
        </Button>
      </form>,
      <details key="technical-reject" className="rounded-lg border border-line bg-navy-50/40 p-3">
        <summary className="cursor-pointer text-xs font-bold text-danger-700">
          Refuser la revue technique
        </summary>
        <form action={decideTechnicalReviewAction} className="mt-3 space-y-2">
          <input type="hidden" name="versionId" value={versionId} />
          <input type="hidden" name="decision" value="rejected" />
          <textarea
            name="comment"
            required
            rows={2}
            placeholder="Motif du refus *"
            className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
          />
          <Button type="submit" variant="secondary" size="sm">
            <XCircle className="size-4" aria-hidden="true" />
            Confirmer le refus
          </Button>
        </form>
      </details>,
    );
  }

  if (status === "in_qse_review" && canQse && !isAuthor && technical?.reviewerId !== actorId) {
    actions.push(
      <form action={decideQseReviewAction} key="qse-approve">
        <input type="hidden" name="versionId" value={versionId} />
        <input type="hidden" name="decision" value="approved" />
        <Button type="submit">
          <CheckCircle2 className="size-4" aria-hidden="true" />
          Approuver la revue QSE
        </Button>
      </form>,
      <details key="qse-reject" className="rounded-lg border border-line bg-navy-50/40 p-3">
        <summary className="cursor-pointer text-xs font-bold text-danger-700">
          Refuser la revue QSE
        </summary>
        <form action={decideQseReviewAction} className="mt-3 space-y-2">
          <input type="hidden" name="versionId" value={versionId} />
          <input type="hidden" name="decision" value="rejected" />
          <textarea
            name="comment"
            required
            rows={2}
            placeholder="Motif du refus *"
            className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
          />
          <Button type="submit" variant="secondary" size="sm">
            <XCircle className="size-4" aria-hidden="true" />
            Confirmer le refus
          </Button>
        </form>
      </details>,
    );
  }

  if (
    status === "validated" &&
    canPublish &&
    !isAuthor &&
    technical?.reviewerId !== actorId &&
    qse?.reviewerId !== actorId
  ) {
    actions.push(
      <form action={publishProcedureAction} key="publish">
        <input type="hidden" name="versionId" value={versionId} />
        <Button type="submit">
          <CheckCircle2 className="size-4" aria-hidden="true" />
          Publier la version
        </Button>
      </form>,
    );
  }

  if (status === "published") {
    if (canSuspend) {
      actions.push(
        <details key="suspend" className="rounded-lg border border-line bg-warning-50/60 p-3">
          <summary className="cursor-pointer text-xs font-bold text-warning-700">
            Suspendre le mode opératoire
          </summary>
          <form action={suspendProcedureAction} className="mt-3 space-y-2">
            <input type="hidden" name="versionId" value={versionId} />
            <textarea
              name="reason"
              required
              rows={2}
              placeholder="Motif de suspension *"
              className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
            />
            <Button type="submit" variant="secondary" size="sm">
              <ShieldAlert className="size-4" aria-hidden="true" />
              Confirmer la suspension
            </Button>
          </form>
        </details>,
      );
    }
    if (canPublish) {
      actions.push(
        <form action={archiveProcedureAction} key="archive-published">
          <input type="hidden" name="versionId" value={versionId} />
          <Button type="submit" variant="secondary">
            Archiver la version
          </Button>
        </form>,
      );
    }
  }

  if (status === "suspended") {
    if (canPublish || canSuspend) {
      actions.push(
        <form action={liftSuspensionAction} key="lift">
          <input type="hidden" name="versionId" value={versionId} />
          <Button type="submit">
            <RotateCcw className="size-4" aria-hidden="true" />
            Lever la suspension
          </Button>
        </form>,
      );
    }
    if (canPublish) {
      actions.push(
        <form action={archiveProcedureAction} key="archive-suspended">
          <input type="hidden" name="versionId" value={versionId} />
          <Button type="submit" variant="secondary">
            Archiver la version
          </Button>
        </form>,
      );
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle description="Revue technique, revue QSE, publication et suspension.">
          Workflow de validation
        </CardTitle>
        <div className="flex flex-wrap gap-2">
          <Badge tone="neutral">{labelFor(PROCEDURE_STATUS_LABELS, status)}</Badge>
          <Badge tone="info">Cycle {reviewCycle}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 pt-3">
        {actions.length > 0 ? (
          <div className="flex flex-wrap items-start gap-2">{actions}</div>
        ) : (
          <InlineNotice tone="warning" title="Aucune action disponible">
            Cette étape doit être traitée par un autre rôle ou la version n’est plus modifiable.
          </InlineNotice>
        )}
        <div className="grid gap-2 text-xs text-muted sm:grid-cols-2">
          <p>
            Revue technique :{" "}
            <span className="font-semibold text-navy-900">
              {technical
                ? `${technical.decision === "approved" ? "approuvée" : "refusée"} (cycle ${technical.reviewCycle})`
                : "en attente"}
            </span>
          </p>
          <p>
            Revue QSE :{" "}
            <span className="font-semibold text-navy-900">
              {qse
                ? `${qse.decision === "approved" ? "approuvée" : "refusée"} (cycle ${qse.reviewCycle})`
                : "en attente"}
            </span>
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
