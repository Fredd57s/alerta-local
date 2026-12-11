CREATE TYPE "BulletinHistoryOperation" AS ENUM ('CREATE', 'UPDATE', 'CANCEL');

ALTER TABLE "Bulletin"
  ADD COLUMN "cancelledAt" TIMESTAMPTZ(3),
  ADD COLUMN "cancellationReason" TEXT,
  ADD CONSTRAINT "Bulletin_cancellation_reason_requires_cancelled_at"
    CHECK ("cancellationReason" IS NULL OR "cancelledAt" IS NOT NULL);

CREATE TABLE "BulletinHistory" (
  "id" TEXT NOT NULL,
  "bulletinId" TEXT NOT NULL,
  "operation" "BulletinHistoryOperation" NOT NULL,
  "occurredAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reason" TEXT,
  "oldData" JSONB,
  "newData" JSONB,

  CONSTRAINT "BulletinHistory_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BulletinHistory_bulletinId_fkey"
    FOREIGN KEY ("bulletinId") REFERENCES "Bulletin"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "BulletinHistory_bulletinId_occurredAt_idx"
  ON "BulletinHistory"("bulletinId", "occurredAt");

-- BEGIN CREATE-HISTORY BACKFILL
INSERT INTO "BulletinHistory" (
  "id", "bulletinId", "operation", "occurredAt", "reason", "oldData", "newData"
)
SELECT
  'backfill-create:' || b."id",
  b."id",
  'CREATE',
  b."checkedAt",
  NULL,
  NULL,
  jsonb_build_object(
    'id', b."id",
    'canton', b."canton",
    'title', b."title",
    'hazard', b."hazard",
    'source', b."source",
    'url', b."url",
    'startsAt', to_char(b."startsAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'endsAt', to_char(b."endsAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'checkedAt', to_char(b."checkedAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'cancelledAt', to_char(b."cancelledAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'cancellationReason', b."cancellationReason"
  )
FROM "Bulletin" AS b
WHERE NOT EXISTS (
  SELECT 1
  FROM "BulletinHistory" AS h
  WHERE h."bulletinId" = b."id" AND h."operation" = 'CREATE'
);
-- END CREATE-HISTORY BACKFILL
