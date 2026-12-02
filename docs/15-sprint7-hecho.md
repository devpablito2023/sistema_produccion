# Sprint 7 — Hecho

Fecha: 2026-11-30

## Entregado

- Cola offline IndexedDB (`src/lib/offline-queue.ts`) para fotos de jornada / evidencias / cierre
- Barra de sync en traveler (`CampoSyncBar`) con reintentos al reconectar
- Rate limit PIN (5 fallos / 15 min) + logs `AccesoCampo` (`GET /api/campo/accesos`)
- Rotación / reimpresión QR con watermark **COPIA** (SVG)
- Service worker `public/sw.js` + registro en `/t/[token]`
- Manifest PWA ya enlazado en layout

## Demo

`npm run demo:casos` → D23 (PIN/logs), D24 (rotar QR), D25 (SW/manifest).

Nota: la cola offline se valida en UI (modo avión); D23–D25 cubren el endurecimiento API/PWA.
