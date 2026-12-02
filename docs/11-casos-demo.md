# Casos demo (Sprints 0–8)

Ejecutar con la app levantada:

```bash
cd apps/web
npm run demo:casos
# o
BASE_URL=http://127.0.0.1:3015 npm run demo:casos
```

Credenciales: `produccion@sp.local` / `admin123` · PIN campo Luis Pablo: `1234`

| ID | Caso | Funcionalidad |
|---|---|---|
| D01 | Login EP | Auth admin |
| D02 | Listar Olsen | Trabajos por cotización |
| D03 | Capacidad Luis | Encargados / cupo |
| D04 | Import CSV | Upsert trabajos |
| D05 | Planos v1→v2 | Versionado + vigente |
| D06 | Asignar a Luis | EP → encargado campo |
| D07 | QR OB-02 | Traveler digital |
| D08 | PIN + plano vigente | App campo |
| D09 | 2+2+2 cupo lleno | Motor capacidad |
| D10 | Sobreasignación | Bloqueo hard |
| D11 | Pausar y mover | Liberar cupo |
| D12 | Jornada completa | Abrir/avance/cerrar + fotos |
| D13 | Cierre pendiente | Foto arranque día siguiente |
| D14 | Incidente ALTA | Alerta EP |
| D15 | Timeline | Evidencias |
| D16 | Cierre OB-07 | Solicitar → POR_AUDITAR |
| D17 | Board WIP | Filtros + KPIs |
| D18 | Inspección + cerrar | UC-11 / UC-12 |
| D19 | Reabrir con motivo | Ampliación |
| D20 | Informe PDF OB-02 | UC-13 trazabilidad |
| D21 | Login gerencia | Panel multi-proyecto |
| D22 | Alertas operativas | Atraso / jornada / cola |
| D23 | Rate limit PIN | Logs AccesoCampo |
| D24 | Rotar QR + COPIA | Watermark reimpresión |
| D25 | SW + manifest | PWA campo |
| D26 | SUPERADMIN usuarios | CRUD roles |
| D27 | Backup + dry-run | Export JSON |
| D28 | Storage + TV + retención | Operación SA |

UI manual sugerida tras el script:

- `/admin` — board trabajos  
- `/admin/wip` — cola auditoría / filtros  
- `/admin/gerencia` — vista dirección (`gerencia@sp.local`)  
- `/admin/sistema` — backup / storage (`superadmin@sp.local`)  
- `/admin/golive` — checklist go-live  
- `/tv` — kanban planta  
- `/admin/trabajos/{id}` — detalle + PDF  
- `/admin/planos` — historial Driscolls  
- `/admin/alertas` — inbox + operativas  
- `/t/{token}` — traveler OB-02 / OB-07 / DR01  
