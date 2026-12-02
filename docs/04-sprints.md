# Plan de sprints (8 sprints × 2 semanas ≈ 16 semanas)

Hipótesis de equipo: **1–2 devs full-stack**. Cada sprint cierra con demo usable.

---

## Sprint 0 — Fundación (semana 0–1, corto)

**Objetivo:** repo, entorno, modelo de datos, seed con tabla real Olsen/Driscolls.

- Monorepo (admin + PWA campo + API)
- Esquema Postgres: empresas, encargados, colaboradores, proyectos, trabajos, evidencias
- Seed: cotizaciones `10020261361` y `10020261175`
- Auth admin básica (SA / EP)
- Criterio de hecho: API crea trabajo y lista por cotización

---

## Sprint 1 — Catálogos + proyectos + QR (P0)

**Objetivo:** EP carga el mundo real.

- CRUD encargados / colaboradores / capacidad
- Alta proyecto + import CSV/tabla de trabajos
- Generación e impresión de QR (PDF etiqueta)
- Estados: pendiente / asignado
- Demo: cargar 16 trabajos del ejemplo y asignar 3 a un encargado

---

## Sprint 2 — App campo QR + PIN + asignación de personal (P0)

**Objetivo:** Luis Pablo opera sin login admin.

- PWA `/t/{token}`
- PIN encargado + sesión corta
- Motor de capacidad (bloqueo al sobreasignar)
- Pausar trabajo / liberar persona
- Demo: 5 cupos, 3 trabajos, reasignación forzada

---

## Sprint 3 — Jornadas + fotos obligatorias (P0)

**Objetivo:** evidencia diaria realista.

- Abrir/cerrar jornada 06:00–22:00
- Captura cámara + watermark (cod + nomenclatura + datetime)
- Regla “sin cierre → foto de arranque al día siguiente”
- Timeline básica del trabajo
- Demo: simular 2 días en OB-02 con 2 personas

---

## Sprint 4 — Planos versionados + incidentes (P0/P1)

**Objetivo:** trazabilidad documental.

- Upload planos, marcar vigente, historial
- Campo descarga/visualiza solo vigente
- Incidentes con foto + severidad
- Notificación interna a EP (email/push simple)
- Demo: v1 → v2 de plano y incidente en DR01

---

## Sprint 5 — Panel producción + inspección + auditoría (P1)

**Objetivo:** doble evidencia y cierre formal.

- Board WIP para EP (filtros cotización/fecha/encargado)
- Inspecciones EP en timeline
- Flujo por_auditar → cerrado / reabierto
- Contadores: días, persona-días
- Demo: EC solicita cierre → EP audita y cierra OB-07

---

## Sprint 6 — Informes PDF + gerencia (P1/P2)

**Objetivo:** valor para oficina y dirección.

- Informe PDF por trabajo (timeline + fotos miniaturas + KPIs)
- Panel gerencia solo lectura
- Alertas: sin cierre jornada, atraso vs fecha inspección, cola de auditoría
- Demo: informe completo OB-02 + vista gerencia multi-proyecto

---

## Sprint 7 — Offline + endurecimiento campo (P2)

**Objetivo:** útil en patio real.

- Cola offline (IndexedDB): fotos y cierres se sincronizan
- Reintentos, indicador de sync
- Rotación/reimpresión QR con watermark de copia
- Hardening PIN, rate limit, logs de acceso campo
- Prueba en dispositivo real sin WiFi 30 min

---

## Sprint 8 — Superadmin, backup, pulido (P2)

**Objetivo:** operable en producción.

- Roles SA: backups, restore dry-run, usuarios
- Export datos, retención evidencias
- TV board / kanban lectura
- QA UAT con 1 encargado real + EP
- Go-live checklist

---

## Backlog post-MVP (P3)

| Idea | Valor |
|---|---|
| Checklist por tipo de trabajo (reefer / isotérmica / blast / modular) | Estandariza calidad |
| Etapas de routing (corte → soldadura → aislación → QC) | Más MES light |
| Firmas digitales en auditoría | Compliance |
| Integración cotizador / ERP | Menos carga manual |
| App colaborador (check-in propio) | Precisión de horas |
| OCR de códigos de contenedor | Menos errores de escaneo |
| IA: resumen diario / detección foto borrosa | Menos fricción EP |

---

## Definición de MVP listo para campo

1. EP carga cotización + trabajos + asigna encargado.  
2. EC escanea QR, asigna personal sin romper capacidad.  
3. EC sube foto inicio/fin jornada; sistema castiga omisión al día siguiente.  
4. EP inspecciona y cierra con informe.  
5. Gerencia ve WIP sin poder editar.
