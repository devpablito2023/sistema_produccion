# Arquitectura del sistema

## 1. Principios de diseño

1. **Campo primero:** la UX del QR debe resolverse en < 3 toques (identificar → asignar/reportar → foto).
2. **Offline-capable:** patio/taller con señal irregular; cola local + sync.
3. **Evidencia inmutable:** fotos y eventos no se editan; solo se anexan.
4. **Doble canal de verdad:** reportes del encargado de campo + inspecciones de producción.
5. **Capacidad como recurso escaso:** el motor de asignación es parte del core, no un “nice to have”.

## 2. Arquitectura lógica

```
┌─────────────────┐   ┌──────────────────────┐   ┌────────────────────┐
│ Panel Admin Web │   │ App Campo (PWA/móvil)│   │ TV / Board WIP     │
│ Producción      │   │ QR + PIN             │   │ Solo lectura       │
│ Gerencia        │   │ Fotos / jornadas     │   │                    │
│ Superadmin      │   │                      │   │                    │
└────────┬────────┘   └──────────┬───────────┘   └─────────┬──────────┘
         │                       │                         │
         └───────────┬───────────┴─────────────────────────┘
                     ▼
              API / Backend
         (auth, reglas, sync)
                     │
        ┌────────────┼────────────┐
        ▼            ▼            ▼
     Postgres    Object storage   Jobs/cola
     (dominio)   (fotos/planos) (alertas,
                                PDFs, backup)
```

## 3. Módulos funcionales

| Módulo | Responsabilidad |
|---|---|
| **Catálogos** | Empresas, encargados, colaboradores, clientes |
| **Proyectos & cotizaciones** | Alta desde lista de trabajos, vínculo cliente |
| **Trabajos** | CRUD, estados, QR, nomenclatura, fechas inspección |
| **Asignación** | Encargado de producción → encargado de campo |
| **Capacidad** | Pool de personal, pausas, reasignaciones |
| **Jornadas** | Apertura/cierre diario, validaciones 06–22 |
| **Evidencias** | Fotos de avance, inicio/fin, incidentes, inspecciones |
| **Planos** | Versionado, diff de “versión vigente” por trabajo/proyecto |
| **Auditoría & cierre** | Flujo por_auditar → cerrado / reabierto |
| **Informes** | PDF por trabajo: días, personas, timeline, fotos |
| **Gerencia** | KPIs: WIP, retrasos, días-hombre, alertas sin cierre |
| **Superadmin** | Usuarios, backups, auditoría de sistema |

## 4. Stack sugerido (pragmático)

| Capa | Opción recomendada | Por qué |
|---|---|---|
| Frontend admin | Next.js / React | Paneles densos, tablas, dashboards |
| Frontend campo | PWA (mismo monorepo) | Cámara, install en teléfono, offline |
| API | NestJS o FastAPI | Reglas de negocio claras + OpenAPI |
| DB | PostgreSQL | Estados, relaciones, reportes |
| Storage | S3-compatible | Fotos y planos |
| Auth admin | Session/JWT + roles | Gerencia / producción / superadmin |
| Auth campo | Token firmado del QR + PIN del encargado | Sin cuentas pesadas en patio |
| Notificaciones | Push + email interno | Cierre faltante, trabajo por auditar |

## 5. Acceso por QR (flujo técnico)

1. Cada trabajo tiene `qr_token` único (rotado si se reimprime).
2. Escaneo abre `/t/{token}` en PWA.
3. Usuario elige “Soy el encargado asignado” → PIN de 4–6 dígitos.
4. Sesión de campo corta (p.ej. turno) scoped al trabajo o al encargado.
5. Acciones permitidas: ver plano vigente, asignar personal, jornada, foto, incidente, solicitar cierre.
6. Acciones denegadas: cambiar cotización, reasignar encargado, borrar evidencias.

## 6. Estados del trabajo

```
pendiente → asignado → en_curso ⇄ pausado → por_auditar → cerrado
                                              ↓
                                          reabierto → en_curso
```

## 7. Datos mínimos de una evidencia

- `trabajo_id`, `tipo` (inicio_jornada | fin_jornada | avance | incidente | inspeccion | auditoria)
- `autor_rol`, `autor_id`
- `timestamp` servidor + `timestamp` dispositivo
- `geo` opcional
- `url` storage + hash
- `nota` texto corto
- `jornada_id` si aplica

## 8. Seguridad y gobernanza

- Campo **no modifica** maestros (clientes, cotizaciones, planos vigentes).
- Soft-delete + append-only en evidencias.
- Backup diario automatizado (DB + índice de archivos).
- Watermark visual en fotos: fecha/hora + nomenclatura + cod contenedor (útil en disputas).
