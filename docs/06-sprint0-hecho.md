# Sprint 0 — Hecho

Fecha: 2026-11-30

## Entregado

- Monorepo `apps/web` (Next.js 15 + Prisma 6 + Postgres 16)
- Docker Compose DB en puerto **5435**
- Schema de dominio: usuarios, empresas, encargados, colaboradores, clientes, proyectos, planos, trabajos, asignaciones, jornadas, evidencias
- Seed: cotizaciones `10020261361` (Olsen) y `10020261175` (Driscolls) — 16 trabajos
- Auth cookie JWT: SUPERADMIN / ENCARGADO_PRODUCCION / GERENCIA
- API:
  - `POST /api/auth/login|logout`
  - `GET /api/auth/me`
  - `GET /api/trabajos?cotizacion=`
  - `POST /api/trabajos`
- UI mínima: `/login` + `/admin`

## Criterio de hecho

API crea trabajo y lista por cotización — verificado en arranque local.

## Credenciales

- `produccion@sp.local` / `admin123`
- PIN campo Luis Pablo: `1234`
