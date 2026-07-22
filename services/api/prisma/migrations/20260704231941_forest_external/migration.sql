-- CreateTable
CREATE TABLE "ExternalCampground" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'FORESTTRIP',
    "externalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "region" TEXT,
    "category" TEXT,
    "addr" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "intro" TEXT,
    "imageUrl" TEXT,
    "reserveUrl" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "syncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExternalCampground_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalZone" (
    "id" TEXT NOT NULL,
    "campgroundId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT,
    "totalUnits" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ExternalZone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalAvailability" (
    "id" TEXT NOT NULL,
    "campgroundId" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT '가용',
    "remaining" INTEGER NOT NULL DEFAULT 0,
    "totalUnits" INTEGER NOT NULL DEFAULT 0,
    "reserveUrl" TEXT,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExternalAvailability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ForestWatch" (
    "id" TEXT NOT NULL,
    "campgroundId" TEXT NOT NULL,
    "memberId" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "fromDate" DATE NOT NULL,
    "toDate" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT '대기',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ForestWatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExternalCampground_provider_region_idx" ON "ExternalCampground"("provider", "region");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalCampground_provider_externalId_key" ON "ExternalCampground"("provider", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalZone_campgroundId_name_key" ON "ExternalZone"("campgroundId", "name");

-- CreateIndex
CREATE INDEX "ExternalAvailability_campgroundId_date_idx" ON "ExternalAvailability"("campgroundId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalAvailability_zoneId_date_key" ON "ExternalAvailability"("zoneId", "date");

-- CreateIndex
CREATE INDEX "ForestWatch_campgroundId_fromDate_idx" ON "ForestWatch"("campgroundId", "fromDate");

-- AddForeignKey
ALTER TABLE "ExternalZone" ADD CONSTRAINT "ExternalZone_campgroundId_fkey" FOREIGN KEY ("campgroundId") REFERENCES "ExternalCampground"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalAvailability" ADD CONSTRAINT "ExternalAvailability_campgroundId_fkey" FOREIGN KEY ("campgroundId") REFERENCES "ExternalCampground"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalAvailability" ADD CONSTRAINT "ExternalAvailability_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "ExternalZone"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ForestWatch" ADD CONSTRAINT "ForestWatch_campgroundId_fkey" FOREIGN KEY ("campgroundId") REFERENCES "ExternalCampground"("id") ON DELETE CASCADE ON UPDATE CASCADE;
