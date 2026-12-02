-- AlterTable
ALTER TABLE "Trabajo" ADD COLUMN     "qrCopiaCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "qrRotatedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "AccesoCampo" (
    "id" TEXT NOT NULL,
    "qrToken" TEXT NOT NULL,
    "trabajoId" TEXT,
    "encargadoId" TEXT,
    "ok" BOOLEAN NOT NULL,
    "motivo" TEXT NOT NULL,
    "ip" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccesoCampo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AccesoCampo_qrToken_createdAt_idx" ON "AccesoCampo"("qrToken", "createdAt");

-- CreateIndex
CREATE INDEX "AccesoCampo_encargadoId_createdAt_idx" ON "AccesoCampo"("encargadoId", "createdAt");

-- CreateIndex
CREATE INDEX "AccesoCampo_ok_createdAt_idx" ON "AccesoCampo"("ok", "createdAt");
