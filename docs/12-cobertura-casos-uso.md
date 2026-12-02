# Cobertura de casos de uso (verificación)

Fecha: 2026-11-30 · Código en `apps/web` · Alcance planificado hasta Sprint 8

Leyenda: **OK** completo · **PARCIAL** falta detalle · **NO** no implementado (sprint futuro)

| UC | Nombre | Prioridad | Estado | Evidencia en código | Gap |
|---|---|---|---|---|---|
| UC-01 | Registrar encargado y cuadrilla | P0 | **OK** | `POST /api/encargados`, `/admin/encargados`, capacidad | — |
| UC-02 | Proyecto + trabajos (+ import/QR) | P0 | **OK** | `/admin/proyectos`, `/admin/import`, `/api/trabajos`, QR/etiquetas | — |
| UC-03 | Subir / versionar planos | P0 | **PARCIAL** | `/admin/planos`, vigente, campo ve vigente | No hay vínculo opcional plano↔trabajo (solo proyecto) |
| UC-04 | Asignar trabajo a encargado | P0 | **OK** | `POST /api/trabajos/asignar`, UI admin | — |
| UC-05 | QR + PIN campo | P0 | **OK** | `/t/[token]`, `POST /api/campo/auth` | Vista sin PIN es info básica (no “solo lectura” rica) |
| UC-06 | Asignar personal + capacidad | P0 | **OK** | `PUT .../personal`, motor `capacidad.ts`, UI campo | — |
| UC-07 | Abrir/cerrar jornada + fotos | P0 | **PARCIAL** | abrir/cerrar + watermark + ventana 06–22 | No UI para “confirmar personal del día” (usa asignados activos) |
| UC-07b | Cierre pendiente → foto arranque | P0 | **OK** | `cierrePendiente`, `bloqueaHastaAbrir` | — |
| UC-08 | Incidente / seguimiento | P0 | **OK** | evidencias AVANCE/INCIDENTE + severidad + alerta EP | — |
| UC-09 | Pausar / reasignar cupo | P0 | **OK** | pausar/reanudar/liberar + UI | Evento de pausa = cambio estado (sin tabla de eventos aparte) |
| UC-10 | Solicitar cierre de trabajo | P1 | **OK** | `POST .../solicitar-cierre`, UI campo, alerta `CIERRE_SOLICITADO` | — |
| UC-11 | Inspección producción | P1 | **OK** | `POST /api/trabajos/[id]/inspeccion`, UI detalle EP | — |
| UC-12 | Auditar cerrar / reabrir | P1 | **OK** | `POST .../auditar`, WIP + detalle, motivo reapertura | Informe PDF borrador → Sprint 6 |
| UC-13 | Informe trazabilidad | P1 | **OK** | `GET .../informe` PDF+JSON, link en detalle/WIP/gerencia | — |
| UC-14 | Panel gerencia WIP | P2 | **OK** | `/admin/gerencia`, `/api/gerencia/resumen`, alertas operativas | — |
| UC-15 | Backup / superadmin | P2 | **OK** | usuarios, backup, storage, TV, golive | — |

## Resumen

| Grupo | Resultado |
|---|---|
| P0 (UC-01…09 + 07b) | **9 OK · 2 PARCIAL · 0 NO** |
| P1 (UC-10…13) | **4 OK · 0 PARCIAL · 0 NO** |
| P2 (UC-14…15) | **2 OK · 0 PARCIAL · 0 NO** |
| **Total 15 UC** | **14 OK · 2 PARCIAL · 0 NO** |

Los demos `npm run demo:casos` (D01–D28) cubren sprints 0–8. Parciales: UC-03 (plano↔trabajo), UC-07 (confirmar personal del día).
