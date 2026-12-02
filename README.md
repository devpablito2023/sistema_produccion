# Sistema de Control de Producción

Next.js (admin + campo PWA + API) + PostgreSQL + Prisma. **Todo corre en Docker**; la base y los uploads persisten en volúmenes nombrados.

## Arranque (recomendado)

```bash
docker compose up --build -d
```

| Servicio | URL / puerto |
|---|---|
| App | http://localhost:3015 |
| Postgres (host) | `localhost:5435` → user `sp` / pass `sp_dev` / db `sistema_produccion` |

Volúmenes persistentes:

- `sp_pgdata` — datos Postgres (`docker compose down` **no** los borra)
- `sp_uploads` — evidencias y planos

Para borrar datos: `docker compose down -v` (destructivo).

### Credenciales demo

| Usuario | Password | Rol |
|---|---|---|
| `superadmin@sp.local` | `admin123` | SUPERADMIN |
| `produccion@sp.local` | `admin123` | ENCARGADO_PRODUCCION |
| `gerencia@sp.local` | `admin123` | GERENCIA |

PIN campo (Luis Pablo): `1234`

### Variables útiles

Copia `.env.example` a `.env` en la raíz si quieres override:

- `SEED_ON_START=true` — seed upsert al arrancar (default)
- `AUTH_SECRET` — secreto JWT
- `NEXT_PUBLIC_APP_URL` — URL pública (QR)

### Comandos

```bash
docker compose up --build -d    # levantar
docker compose logs -f web      # logs app
docker compose ps               # estado
docker compose down             # para (mantiene DB)
docker compose down -v          # para y BORRA volúmenes
```

### Dev local (sin contenedor web)

```bash
docker compose up -d db
cd apps/web && cp .env.example .env
# DATABASE_URL → 127.0.0.1:5435
npm install && npx prisma migrate deploy && npm run db:seed && npm run dev
```

Docs: [`docs/`](./docs/)
# sistema_produccion
# sistema_produccion
# sistema_produccion
