CREATE TABLE "precedent_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"matter_id" uuid NOT NULL,
	"precedent_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"useful" boolean NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "matter_precedents" (
	"matter_id" uuid NOT NULL,
	"precedent_id" uuid NOT NULL,
	"added_by" uuid NOT NULL,
	"note" text,
	"attached_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "matter_precedents_matter_id_precedent_id_pk" PRIMARY KEY("matter_id","precedent_id")
);
--> statement-breakpoint
ALTER TABLE "precedent_feedback" ADD CONSTRAINT "precedent_feedback_matter_id_legal_matters_id_fk" FOREIGN KEY ("matter_id") REFERENCES "public"."legal_matters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "precedent_feedback" ADD CONSTRAINT "precedent_feedback_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matter_precedents" ADD CONSTRAINT "matter_precedents_matter_id_legal_matters_id_fk" FOREIGN KEY ("matter_id") REFERENCES "public"."legal_matters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matter_precedents" ADD CONSTRAINT "matter_precedents_added_by_users_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "precedent_feedback_matter_precedent_user_unique" ON "precedent_feedback" USING btree ("matter_id","precedent_id","user_id");--> statement-breakpoint
CREATE INDEX "precedent_feedback_matter_idx" ON "precedent_feedback" USING btree ("matter_id");--> statement-breakpoint
CREATE INDEX "precedent_feedback_user_idx" ON "precedent_feedback" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "matter_precedents_matter_idx" ON "matter_precedents" USING btree ("matter_id");