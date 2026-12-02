# Sprint 5 — Hecho

Fecha: 2026-11-30

## Entregado

- Solicitud de cierre desde campo (`POR_AUDITAR`) con fotos `CIERRE_FINAL` + alerta EP
- Liberación de cupo al solicitar cierre (asignaciones desactivadas)
- Board WIP `/admin/wip` con filtros cotización / encargado / estado / fechas / búsqueda
- Contadores `diasInvertidos` y `personaDias` por trabajo
- Detalle EP `/admin/trabajos/[id]`: timeline, inspección, cerrar / reabrir
- Inspecciones EP (`INSPECCION`) en la misma timeline
- Auditoría `CERRAR` → `CERRADO` / `REABRIR` → `REABIERTO` + motivo

## APIs

- `POST /api/campo/trabajos/[token]/solicitar-cierre`
- `GET /api/wip`
- `GET /api/trabajos/[id]`
- `POST /api/trabajos/[id]/inspeccion`
- `POST /api/trabajos/[id]/auditar`

## Demo

`npm run demo:casos` → D16–D19 (OB-07 solicitar cierre → WIP → inspección → cerrar → reabrir).
