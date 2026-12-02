# Benchmark de sistemas similares y potenciación

## 1. ¿Qué tipo de sistema es el nuestro?

Encaja como **híbrido ligero**:

| Familia | Ejemplos | Qué aporta | Qué no necesitamos al inicio |
|---|---|---|---|
| **MES / Job shop** | Partwright, Phasio, ModernMES, Skala, Fabrico | Traveler QR, start/pause/finish, fotos, WIP board | OEE de máquina, MRP, nesting CNC |
| **Field / obra** | Procore, Fieldwire | Offline, planos con revisiones, fotos con contexto | Presupuesto construcción completo |
| **FSM** | Salesforce Field Service, Jobber | Despacho de cuadrillas, movilidad | Rutas geográficas / citas cliente |

**Conclusión:** el núcleo correcto es *digital job traveler + crew capacity + dual evidence*, no un ERP ni un MES completo.

## 2. Validación: lo que el mercado ya demostró que funciona

### A. QR en la pieza / traveler (Partwright, QR Inventory, Skala)

- El papel o etiqueta en el contenedor sigue siendo el ancla física.
- El QR solo abre el trabajo vivo: start, foto, nota.
- **Adoptar:** etiqueta imprimible con COD + nomenclatura + QR; reimpresión con marca de “copia vigente”.

### B. Identidad liviana en piso (Partwright PIN, Skala badge)

- Email/password en patio fracasa (guantes, shared tablets, rotación).
- **Adoptar:** PIN del encargado + sesión de turno. Confirma el requisito de “sin login” de `datos.md` con un control mínimo de identidad.

### C. Evidencia obligatoria por paso (Phasio)

- El sistema exige foto/medición/firma antes de avanzar.
- **Adoptar:** gates de foto en apertura/cierre de jornada y en solicitud de cierre.

### D. Offline-first (Fieldwire, Procore, Skala)

- Patio metálico / contenedores = señal irregular.
- **Adoptar desde Sprint 7:** cola local de fotos y eventos; sync al reconectar. Sin esto, el sistema no sobrevive en campo.

### E. Planos con revisión (Fieldwire, MES fab)

- Trabajar con plano viejo genera retrabajo.
- **Adoptar:** versión vigente visible en el QR; historial para auditoría.

### F. Dual control calidad (inspección in-process + cierre)

- Producción inspecciona; campo reporta; el cierre es un acto formal.
- **Adoptar:** timeline unificada con autor_rol distinto (EC vs EP).

## 3. Lo que nuestro modelo aporta (diferencial)

1. **Capacidad de cuadrilla como hard constraint**  
   Pocos MES/job-shop modelan “tengo 5 personas y ya están repartidas en 3 contenedores; no puedo abrir el cuarto sin pausar”. Eso es el día real del encargado contratista.

2. **Encargado como contratista con pool propio**  
   Más cerca de subcontrato de fabricación que de operario de línea.

3. **Jornada 06–22 con sanción operativa al día siguiente**  
   No solo “olvidó fichar”: bloquea hasta evidenciar el estado matutino.

4. **Doble riel de evidencia (campo + producción)**  
   Reduce “dijo que terminó” vs “producción aún ve pendientes”.

## 4. Cómo potenciar la idea para que sea útil en campo

### Must-have (sin esto no se usa)

| Mejora | Por qué |
|---|---|
| **PWA instalable + cámara nativa** | El encargado no abre un ERP en laptop |
| **Offline + sync visible** | Contenedores y patios matan WiFi |
| **3 toques máximo** para foto de jornada | Si molesta, vuelven al WhatsApp |
| **Watermark en foto** (cod, nomenclatura, hora) | Prueba ante cliente/gerencia |
| **Etiqueta QR resistente** en cada COD contenedor | El traveler físico no se pierde en el chat |
| **Motor de capacidad con mensajes claros** | “No puedes: 2 en OB-01, 2 en OB-02, 1 en OB-03” |

### Should-have (multiplica adopción)

| Mejora | Por qué |
|---|---|
| **Board TV en producción** | Visibilidad social del WIP |
| **Alertas push** a EP: sin cierre / por auditar | Cierra el loop sin perseguir gente |
| **Import CSV** de la tabla de cotizaciones | Evita digitación de 50 filas |
| **Checklist por tipo de trabajo** | Estandariza reefer vs blast vs modular |
| **Modo “inspección rápida”** para EP en recorrido | Foto + OK/Obs en 20 segundos |

### Nice-to-have (después del MVP)

| Mejora | Por qué |
|---|---|
| Etapas internas del trabajo (routing) | Preparación → estructura → aislación → QC |
| Detección de foto inválida (borrosa/oscura) | Menos auditorías inútiles |
| Firma digital en cierre | Pack de auditoría tipo Phasio |
| Integración con cotizador | Proyecto nace solo al confirmar venta |
| Geo-fence suave del patio | Opcional; no bloquear si falla GPS |

## 5. Anti-patrones a evitar

1. **Hacer un ERP completo** antes de tener 10 trabajos reales con fotos diarias.  
2. **Login pesado en campo** (correos corporativos).  
3. **Dependencia online** para cerrar jornada.  
4. **Edición/borrado de evidencias** (rompe confianza).  
5. **UI tipo dashboard genérico** para el encargado: necesita flujo de tarea, no gráficos.  
6. **Ignorar la capacidad**: sin eso, el módulo de colaboradores es solo un listado.

## 6. Posicionamiento recomendado (one-liner)

> **Traveler digital con QR para fabricación de contenedores/módulos, con control de cuadrillas, jornada con evidencia fotográfica y auditoría de cierre por producción.**

## 7. Criterios de éxito a 90 días de uso

- ≥ 80% de trabajos activos con cierre de jornada el mismo día  
- 0 cierres “de palabra” sin auditoría EP  
- Tiempo medio de reporte de incidente < 2 minutos  
- Gerencia consulta WIP sin pedir Excel al EP  
- Al menos 1 informe PDF usado en reunión con cliente o gerencia
