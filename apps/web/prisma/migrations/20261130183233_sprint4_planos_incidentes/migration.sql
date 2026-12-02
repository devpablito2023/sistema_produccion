-- CreateEnum
CREATE TYPE "SeveridadIncidente" AS ENUM ('BAJA', 'MEDIA', 'ALTA', 'CRITICA');

-- AlterTable
ALTER TABLE "Evidencia" ADD COLUMN     "severidad" "SeveridadIncidente";

-- CreateTable
CREATE TABLE "Notificacion" (
    "id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "cuerpo" TEXT,
    "leida" BOOLEAN NOT NULL DEFAULT false,
    "destinatarioRol" "RolUsuario",
    "destinatarioId" TEXT,
    "trabajoId" TEXT,
    "evidenciaId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notificacion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Notificacion_leida_createdAt_idx" ON "Notificacion"("leida", "createdAt");

-- CreateIndex
CREATE INDEX "Notificacion_destinatarioRol_leida_idx" ON "Notificacion"("destinatarioRol", "leida");

-- AddForeignKey
ALTER TABLE "Notificacion" ADD CONSTRAINT "Notificacion_evidenciaId_fkey" FOREIGN KEY ("evidenciaId") REFERENCES "Evidencia"("id") ON DELETE SET NULL ON UPDATE CASCADE;
