CREATE TABLE "Bulletin" (
  "id" TEXT PRIMARY KEY,
  "canton" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "hazard" TEXT NOT NULL CHECK ("hazard" IN ('rain','flood','sinkhole')),
  "source" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "startsAt" TIMESTAMPTZ(3) NOT NULL,
  "endsAt" TIMESTAMPTZ(3) NOT NULL,
  "checkedAt" TIMESTAMPTZ(3) NOT NULL,
  CHECK ("startsAt" < "endsAt")
);
CREATE INDEX "Bulletin_canton_endsAt_idx" ON "Bulletin" ("canton", "endsAt");
