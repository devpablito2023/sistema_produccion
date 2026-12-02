# Casos de uso

Prioridad: **P0** MVP campo usable · **P1** control producción · **P2** gerencia/valor · **P3** endurecimiento

## Actores

- SA = Superadmin  
- EP = Encargado de producción  
- EC = Encargado de campo  
- GE = Gerencia  
- SIST = Sistema (automatismos)

---

## UC-01 — Registrar encargado y cuadrilla (P0)

**Actor:** SA / EP  
**Precondición:** empresa opcional creada  
**Flujo:**
1. Crear encargado (nombre, empresa, PIN campo).
2. Cargar N colaboradores.
3. Sistema fija `capacidad = N (+ encargado si cuenta como recurso)`.

**Postcondición:** cuadrilla disponible para asignación.

---

## UC-02 — Crear proyecto desde cotización y cargar trabajos (P0)

**Actor:** EP  
**Datos:** cotización, cliente, descripción, filas tipo tabla (cod, nomenclatura, descripción, fecha inspección).  
**Flujo:**
1. Alta proyecto/cotización.
2. Importar o cargar lista de trabajos (mezcla multi-cotización permitida en vista global).
3. Generar QR por trabajo.

**Postcondición:** trabajos en `pendiente` con traveler digital.

---

## UC-03 — Subir / versionar planos (P0)

**Actor:** EP  
**Flujo:** subir PDF/imagen, marcar versión vigente, opcionalmente vincular a trabajos.  
**Regla:** versiones anteriores quedan históricas; campo solo ve la vigente.

---

## UC-04 — Asignar trabajo a encargado de campo (P0)

**Actor:** EP  
**Flujo:** seleccionar trabajo(s) → elegir EC → confirmar.  
**Postcondición:** estado `asignado`; EC aparece en su cola.

---

## UC-05 — Escanear QR e identificarse (P0)

**Actor:** EC  
**Flujo:**
1. Escanea QR del contenedor/trabajo.
2. Selecciona su identidad / ingresa PIN.
3. Sistema valida que esté asignado a ese trabajo (o muestra solo lectura si no).

**Postcondición:** sesión de campo activa.

---

## UC-06 — Asignar personal al trabajo respetando capacidad (P0)

**Actor:** EC  
**Flujo:**
1. Ve cupo disponible (`capacidad - ocupados`).
2. Selecciona K colaboradores para el trabajo.
3. Si `ocupados + K > capacidad` → rechazo con detalle de qué trabajos consumen cupo.
4. Opciones: pausar otro trabajo, liberar 1 persona, o reducir K.

**Postcondición:** trabajo pasa a `en_curso` (si aún no lo estaba) con personal asignado.

---

## UC-07 — Abrir / cerrar jornada con fotos (P0)

**Actor:** EC  
**Flujo mañana:**
1. Abrir jornada (ventana desde 06:00).
2. Obligatorio: foto “estado al iniciar” (+ nota opcional).

**Flujo tarde/noche:**
1. Cerrar jornada (hasta 22:00 o al salir).
2. Obligatorio: foto(s) “cómo se deja”.
3. Confirmar personal que trabajó ese día (default = asignados).

**Automatismo SIST (UC-07b):** si no hay cierre → flag `cierre_pendiente`; al día siguiente exige foto de arranque antes de cualquier otra acción.

---

## UC-08 — Reportar incidente / seguimiento (P0)

**Actor:** EC  
**Flujo:** foto + descripción + severidad. Queda en timeline del trabajo.  
**Notifica:** EP (P1).

---

## UC-09 — Pausar / reasignar personal entre trabajos (P0)

**Actor:** EC  
**Motivo:** mover cupo a otro trabajo prioritario.  
**Efecto:** libera capacidad; registra evento de pausa con timestamp.

---

## UC-10 — Solicitar cierre de trabajo (P1)

**Actor:** EC  
**Precondición:** trabajo en curso, sin jornada abierta.  
**Flujo:** “Marcar terminado” + fotos finales.  
**Postcondición:** `por_auditar`; alerta a EP.

---

## UC-11 — Inspección de producción en el día (P1)

**Actor:** EP  
**Flujo:** desde panel o QR → subir fotos de inspección + observaciones.  
**Nota:** no sustituye el reporte del EC; convive en la misma timeline (doble evidencia).

---

## UC-12 — Auditar y cerrar / reabrir (P1)

**Actor:** EP  
**Flujo:**
1. Revisar timeline, fotos, días-hombre.
2. **Cerrar** → estado `cerrado`, genera borrador de informe.
3. **Reabrir / ampliación** → `reabierto` + motivo; EC recupera capacidad al reasignar.

---

## UC-13 — Informe de trazabilidad por trabajo (P1)

**Actor:** EP / GE  
**Contenido:**
- Identificación (cod, nomenclatura, cotización, cliente)
- Encargado y personas por día
- Días invertidos y total persona-días
- Timeline de evidencias (campo + producción)
- Planos usados (versiones)
- Incidentes y resultado de auditoría

---

## UC-14 — Panel gerencia WIP (P2)

**Actor:** GE  
**Vistas:** por cliente, cotización, fecha inspección, encargado, estados.  
**Alertas:** trabajos sin cierre de jornada, retrasados vs fecha inspección, por auditar > N horas.

---

## UC-15 — Backup y administración (P2)

**Actor:** SA  
**Flujo:** usuarios/roles, export DB, integridad storage, rotación de QR, auditoría de accesos.

---

## Matriz de trazabilidad (ejemplo Olsen)

| Trabajo | COD | Nomenclatura | Cotización | UC críticos |
|---|---|---|---|---|
| Caja isotérmica | 604332-8 | OB-02 | 10020261361 | UC-04…UC-13 |
| Blast chiller | 606688-0 | OB-07 | 10020261361 | UC-04…UC-13 |
| Planta modular | 102427-5 | DR01 | 10020261175 | UC-04…UC-13 |
