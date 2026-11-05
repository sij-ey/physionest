-- CreateEnum
CREATE TYPE "TreatmentPlanStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'DISCONTINUED');

-- CreateEnum
CREATE TYPE "TreatmentGoalStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'ACHIEVED', 'NOT_ACHIEVED');

-- CreateEnum
CREATE TYPE "TreatmentReviewOutcome" AS ENUM ('IMPROVING', 'NO_CHANGE', 'DECLINING', 'GOALS_MET', 'NEEDS_REVISION');

-- CreateTable
CREATE TABLE "TreatmentPlan" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "createdByUserId" TEXT NOT NULL,
    "clinicalAssessmentId" TEXT,
    "title" TEXT NOT NULL,
    "diagnosis" TEXT,
    "description" TEXT,
    "clinicalNotes" TEXT,
    "status" "TreatmentPlanStatus" NOT NULL DEFAULT 'DRAFT',
    "startDate" DATE,
    "targetEndDate" DATE,
    "nextReviewDate" DATE,
    "frequencyPerWeek" INTEGER,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TreatmentPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TreatmentGoal" (
    "id" TEXT NOT NULL,
    "treatmentPlanId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "targetOutcome" TEXT,
    "targetDate" DATE,
    "status" "TreatmentGoalStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "achievedAt" TIMESTAMPTZ(3),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TreatmentGoal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TreatmentIntervention" (
    "id" TEXT NOT NULL,
    "treatmentPlanId" TEXT NOT NULL,
    "interventionType" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "dosage" TEXT,
    "frequency" TEXT,
    "durationMinutes" INTEGER,
    "notes" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TreatmentIntervention_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TreatmentPlanReview" (
    "id" TEXT NOT NULL,
    "treatmentPlanId" TEXT NOT NULL,
    "reviewedByUserId" TEXT NOT NULL,
    "reviewedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "outcome" "TreatmentReviewOutcome" NOT NULL,
    "progressSummary" TEXT NOT NULL,
    "recommendations" TEXT,
    "nextReviewDate" DATE,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TreatmentPlanReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TreatmentPlan_organizationId_patientId_status_idx" ON "TreatmentPlan"("organizationId", "patientId", "status");

-- CreateIndex
CREATE INDEX "TreatmentPlan_createdByUserId_createdAt_idx" ON "TreatmentPlan"("createdByUserId", "createdAt");

-- CreateIndex
CREATE INDEX "TreatmentPlan_clinicalAssessmentId_idx" ON "TreatmentPlan"("clinicalAssessmentId");

-- CreateIndex
CREATE INDEX "TreatmentPlan_nextReviewDate_status_idx" ON "TreatmentPlan"("nextReviewDate", "status");

-- CreateIndex
CREATE INDEX "TreatmentGoal_treatmentPlanId_sortOrder_idx" ON "TreatmentGoal"("treatmentPlanId", "sortOrder");

-- CreateIndex
CREATE INDEX "TreatmentGoal_treatmentPlanId_status_idx" ON "TreatmentGoal"("treatmentPlanId", "status");

-- CreateIndex
CREATE INDEX "TreatmentIntervention_treatmentPlanId_sortOrder_idx" ON "TreatmentIntervention"("treatmentPlanId", "sortOrder");

-- CreateIndex
CREATE INDEX "TreatmentPlanReview_treatmentPlanId_reviewedAt_idx" ON "TreatmentPlanReview"("treatmentPlanId", "reviewedAt");

-- CreateIndex
CREATE INDEX "TreatmentPlanReview_reviewedByUserId_reviewedAt_idx" ON "TreatmentPlanReview"("reviewedByUserId", "reviewedAt");

-- AddForeignKey
ALTER TABLE "TreatmentPlan" ADD CONSTRAINT "TreatmentPlan_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentPlan" ADD CONSTRAINT "TreatmentPlan_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentPlan" ADD CONSTRAINT "TreatmentPlan_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentPlan" ADD CONSTRAINT "TreatmentPlan_clinicalAssessmentId_fkey" FOREIGN KEY ("clinicalAssessmentId") REFERENCES "ClinicalAssessment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentGoal" ADD CONSTRAINT "TreatmentGoal_treatmentPlanId_fkey" FOREIGN KEY ("treatmentPlanId") REFERENCES "TreatmentPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentIntervention" ADD CONSTRAINT "TreatmentIntervention_treatmentPlanId_fkey" FOREIGN KEY ("treatmentPlanId") REFERENCES "TreatmentPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentPlanReview" ADD CONSTRAINT "TreatmentPlanReview_treatmentPlanId_fkey" FOREIGN KEY ("treatmentPlanId") REFERENCES "TreatmentPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentPlanReview" ADD CONSTRAINT "TreatmentPlanReview_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
