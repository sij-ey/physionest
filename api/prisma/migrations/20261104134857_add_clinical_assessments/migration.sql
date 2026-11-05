-- CreateEnum
CREATE TYPE "ClinicalAssessmentType" AS ENUM ('INITIAL', 'FOLLOW_UP');

-- CreateEnum
CREATE TYPE "MeasurementSide" AS ENUM ('LEFT', 'RIGHT', 'NOT_APPLICABLE');

-- CreateEnum
CREATE TYPE "MovementType" AS ENUM ('ACTIVE', 'PASSIVE');

-- CreateTable
CREATE TABLE "ClinicalAssessment" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "therapistUserId" TEXT NOT NULL,
    "assessmentType" "ClinicalAssessmentType" NOT NULL,
    "assessedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "subjectiveNotes" TEXT,
    "objectiveNotes" TEXT,
    "painScore" INTEGER,
    "painLocation" TEXT,
    "painDescription" TEXT,
    "functionalLimitations" TEXT,
    "clinicalImpression" TEXT,
    "treatmentRecommendations" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ClinicalAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RangeOfMotionMeasurement" (
    "id" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "bodyRegion" TEXT NOT NULL,
    "movement" TEXT NOT NULL,
    "side" "MeasurementSide" NOT NULL,
    "movementType" "MovementType" NOT NULL,
    "measurementDegrees" DOUBLE PRECISION NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RangeOfMotionMeasurement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ClinicalAssessment_organizationId_patientId_assessedAt_idx" ON "ClinicalAssessment"("organizationId", "patientId", "assessedAt");

-- CreateIndex
CREATE INDEX "ClinicalAssessment_therapistUserId_assessedAt_idx" ON "ClinicalAssessment"("therapistUserId", "assessedAt");

-- CreateIndex
CREATE INDEX "RangeOfMotionMeasurement_assessmentId_idx" ON "RangeOfMotionMeasurement"("assessmentId");

-- AddForeignKey
ALTER TABLE "ClinicalAssessment" ADD CONSTRAINT "ClinicalAssessment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalAssessment" ADD CONSTRAINT "ClinicalAssessment_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalAssessment" ADD CONSTRAINT "ClinicalAssessment_therapistUserId_fkey" FOREIGN KEY ("therapistUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RangeOfMotionMeasurement" ADD CONSTRAINT "RangeOfMotionMeasurement_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "ClinicalAssessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
