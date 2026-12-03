DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM "matching_profiles"
        WHERE "student_id" IS NULL
    ) THEN
        RAISE EXCEPTION 'Cannot relate matching profiles with a null student_id.';
    END IF;

    IF EXISTS (
        SELECT "student_id"
        FROM "matching_profiles"
        GROUP BY "student_id"
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Cannot relate duplicate matching profiles for one student.';
    END IF;
END $$;

CREATE TABLE "students" (
    "student_id" UUID NOT NULL,
    "full_name" TEXT,
    "email" TEXT,
    "year" TEXT,
    "concentration" TEXT,
    "linked_in" TEXT,
    "about_me" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "students_pkey" PRIMARY KEY ("student_id")
);

INSERT INTO "students" ("student_id", "created_at", "updated_at")
SELECT DISTINCT "student_id", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "matching_profiles";

ALTER TABLE "matching_profiles"
    ADD CONSTRAINT "matching_profiles_student_id_fkey"
    FOREIGN KEY ("student_id") REFERENCES "students"("student_id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
