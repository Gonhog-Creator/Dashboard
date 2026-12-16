-- CreateTable
CREATE TABLE "FitnessDay" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" TEXT NOT NULL,
    "restingHr" INTEGER,
    "minHr" INTEGER,
    "maxHr" INTEGER,
    "stressAvg" INTEGER,
    "stressMax" INTEGER,
    "bodyBatteryHigh" INTEGER,
    "bodyBatteryLow" INTEGER,
    "sleepScore" INTEGER,
    "sleepSeconds" INTEGER,
    "deepSleepSeconds" INTEGER,
    "lightSleepSeconds" INTEGER,
    "remSleepSeconds" INTEGER,
    "awakeSleepSeconds" INTEGER,
    "sleepStart" TEXT,
    "sleepEnd" TEXT,
    "steps" INTEGER,
    "calories" REAL,
    "intensityMinutes" INTEGER,
    "syncedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "FitnessActivity" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "garminId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "startTime" TEXT,
    "durationSec" REAL,
    "distanceM" REAL,
    "avgHr" INTEGER,
    "maxHr" INTEGER,
    "calories" REAL,
    "elevationM" REAL,
    "avgSpeed" REAL,
    "syncedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "FitnessDay_date_key" ON "FitnessDay"("date");

-- CreateIndex
CREATE INDEX "FitnessDay_date_idx" ON "FitnessDay"("date");

-- CreateIndex
CREATE UNIQUE INDEX "FitnessActivity_garminId_key" ON "FitnessActivity"("garminId");

-- CreateIndex
CREATE INDEX "FitnessActivity_startTime_idx" ON "FitnessActivity"("startTime");
