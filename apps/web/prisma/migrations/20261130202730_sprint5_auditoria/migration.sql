-- AlterEnum
ALTER TYPE "TipoEvidencia" ADD VALUE 'CIERRE_FINAL';

-- AlterTable
ALTER TABLE "Trabajo" ADD COLUMN     "auditadoPorId" TEXT,
ADD COLUMN     "cerradoAt" TIMESTAMP(3),
ADD COLUMN     "motivoReapertura" TEXT,
ADD COLUMN     "reabiertoAt" TIMESTAMP(3),
ADD COLUMN     "solicitadoCierreAt" TIMESTAMP(3);

-- AddForeignKey
ALTER TABLE "Trabajo" ADD CONSTRAINT "Trabajo_auditadoPorId_fkey" FOREIGN KEY ("auditadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
