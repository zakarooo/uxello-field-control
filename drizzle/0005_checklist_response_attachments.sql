CREATE TABLE "checklist_response_attachments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"checklist_response_id" uuid NOT NULL,
	"attachment_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "checklist_response_attachments" ADD CONSTRAINT "checklist_response_attachments_checklist_response_id_checklist_responses_id_fk" FOREIGN KEY ("checklist_response_id") REFERENCES "public"."checklist_responses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checklist_response_attachments" ADD CONSTRAINT "checklist_response_attachments_attachment_id_attachments_id_fk" FOREIGN KEY ("attachment_id") REFERENCES "public"."attachments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "checklist_response_attachments_unique" ON "checklist_response_attachments" USING btree ("checklist_response_id","attachment_id");--> statement-breakpoint
CREATE INDEX "checklist_response_attachments_response_idx" ON "checklist_response_attachments" USING btree ("checklist_response_id");