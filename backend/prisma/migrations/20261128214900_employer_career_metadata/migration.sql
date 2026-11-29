ALTER TABLE "companies"
    ADD COLUMN "careers_url" VARCHAR(2048),
    ADD COLUMN "source_url" VARCHAR(2048),
    ADD COLUMN "source_type" VARCHAR(80),
    ADD COLUMN "verification_status" VARCHAR(40) NOT NULL DEFAULT 'unverified',
    ADD COLUMN "last_verified_at" TIMESTAMPTZ(6);

ALTER TABLE "roles"
    ADD COLUMN "source_url" VARCHAR(2048),
    ADD COLUMN "source_type" VARCHAR(80),
    ADD COLUMN "source_page" TEXT,
    ADD COLUMN "external_job_id" VARCHAR(120),
    ADD COLUMN "verification_status" VARCHAR(40) NOT NULL DEFAULT 'unverified',
    ADD COLUMN "last_verified_at" TIMESTAMPTZ(6),
    ADD COLUMN "posting_status" VARCHAR(40) NOT NULL DEFAULT 'unknown',
    ADD COLUMN "matching_mode" VARCHAR(40) NOT NULL DEFAULT 'provisional',
    ADD COLUMN "matching_data_note" TEXT;
