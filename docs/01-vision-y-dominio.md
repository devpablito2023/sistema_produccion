# Sistema de Control de Producción / Fabricación

## 1. Visión

Digitalizar el ciclo completo de **trabajos de fabricación** (contenedores / módulos / equipos) ligados a una cotización, desde la asignación a un encargado de campo hasta el cierre auditado por producción, con evidencia fotográfica, control de capacidad de personal y trazabilidad de planos.

**Diferenciador clave:** no es un ERP ni un MES pesado. Es un **job traveler digital + control de cuadrillas + doble evidencia** (encargado de campo ↔ encargado de producción), optimizado para uso en taller/patio con QR y mínima fricción.

## 2. Problema que resuelve

| Hoy (implícito en `datos.md`) | Con el sistema |
|---|---|
| Lista de trabajos mezclada entre cotizaciones | Vista por proyecto / cotización / lote de inspección |
| Asignación verbal de personal | Capacidad en tiempo real: no se sobreasigna la cuadrilla |
| Avance sin evidencia estructurada | Fotos inicio/fin de jornada + incidentes + inspecciones |
| Planos sin control de versión | Repositorio versionado por cotización/proyecto |
| Cierre “de palabra” | Flujo: solicitud de cierre → auditoría → cerrado / reabierto |
| Gerencia sin visibilidad | Panel en vivo de WIP, días-hombre y alertas |

## 3. Roles

| Rol | Acceso | Puede |
|---|---|---|
| **Superadmin** | Login | CRUD total, backups, catálogos, empresas, usuarios |
| **Gerencia** | Login | Solo lectura consolidada: proyectos, WIP, costos tiempo, alertas |
| **Encargado de producción** | Login | Asignar trabajos a encargados, inspeccionar, auditar cierres, planos |
| **Encargado de campo** | QR + identidad/PIN (sin login administrativo) | Asignar colaboradores a trabajos propios, reportar jornada, fotos, incidentes |
| **Colaborador** | Opcional (futuro) | Solo aparece como recurso; no opera el sistema en v1 |

## 4. Modelo de dominio

```
Empresa (opcional)
  └── Encargado (capacidad = N colaboradores + él mismo)
        └── Colaboradores[]

Cliente
  └── Cotización (nro. cotización)
        └── Proyecto
              ├── Planos[] (versión, archivo, fecha, autor)
              └── Trabajos[]
                    ├── cod_contenedor (pieza física)
                    ├── nomenclatura (OB-01, DR01…)
                    ├── descripcion_trabajo
                    ├── fecha_inspeccion_planificada
                    ├── encargado_asignado
                    ├── asignaciones_personal[] (día / colaborador)
                    ├── jornadas[] (inicio/fin, fotos, estado)
                    ├── evidencias[] (foto, tipo, autor, timestamp)
                    ├── incidentes[]
                    └── estado: pendiente | asignado | en_curso | pausado | por_auditar | cerrado | reabierto
```

### Regla de capacidad (núcleo de negocio)

Para un encargado con cupo `C` (él + colaboradores activos):

```
suma(personas_asignadas en trabajos NO pausados/cerrados) ≤ C
```

Para liberar cupo: pausar trabajo, reducir personal, o marcar trabajo terminado (pasa a `por_auditar`).

### Regla de jornada

- Ventana operativa: **06:00 – 22:00**.
- Todo trabajo `en_curso` exige cierre de jornada con foto(s) de estado al final del día.
- Si no hubo cierre: al día siguiente el sistema **bloquea avance** hasta foto de “cómo se encuentra al iniciar”.

## 5. Entidades principales (glosario)

| Término | Significado |
|---|---|
| **Cotización** | Identificador comercial (ej. `10020261361`) |
| **Proyecto** | Agrupa trabajos + planos de una cotización/cliente |
| **Trabajo** | Unidad ejecutable: un `COD DE CONTENEDOR` + descripción de fabricación |
| **Nomenclatura** | Alias de obra (OB-01, DR05…) |
| **Traveler / QR** | Identidad física del trabajo en campo |
| **Jornada** | Bloque diario de avance sobre un trabajo |
| **Inspección** | Visita/evidencia del encargado de producción |
| **Auditoría de cierre** | Aprobación o reapertura tras “terminé” |

## 6. Ejemplo real (seed de referencia)

- Cotización `10020261361` — ZGROUP USA / OLSEN — trabajos OB-01…OB-07
- Cotización `10020261175` — ZGROUP USA / DRISCOLLS — trabajos DR01…DR09
- Encargado ejemplo: Luis Pablo Marcelo Perea — empresa “Estructuras Metálicas SAC” — 5 personas a cargo
