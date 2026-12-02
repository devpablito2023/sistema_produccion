# Sprint 6 — Hecho

Fecha: 2026-11-30

## Entregado

- Informe PDF de trazabilidad por trabajo (`GET /api/trabajos/[id]/informe`)
  - Identificación, KPIs, personas/día, planos, timeline + miniaturas
  - `?format=json` para metadatos
- Panel gerencia solo lectura `/admin/gerencia`
  - Multi-cliente / cotización, resumen, link a PDF
- Alertas operativas `GET /api/alertas/operativas`
  - Jornada sin cierre, atraso vs fecha inspección, cola `POR_AUDITAR`
- Rol GERENCIA: nav reducida, sin mutaciones de auditoría/inspección

## Demo

`npm run demo:casos` → D20 (PDF OB-02), D21 (gerencia), D22 (alertas operativas).

Credencial: `gerencia@sp.local` / `admin123`
