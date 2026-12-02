Se requiere hacer un sistema de Control de Produccion/Fabricacion 

Tenemos un modulo de Encargados, donde estan todas las personas encargadas que pueden estar o no ligados a una empresa .

Tenemos en modulo colaboradores , que son los empleados de los encargados y son su recurso para los proyectos asignados .

Tenemos en modulo Proyectos , que estan ligados a una cotizacion de un cliente y un proyecto puede requerir uno o varios trabajos de produccion .

tenemos en modulo trabajos , que son los trabajos a realizar y que son asignados a un enecragdo que tiene un grupo para trabjarlos .

el proyecto con cotizacion tiene un plano o varia smodiifcaciones d eplanos que debne tener trazabilidad 
ejemplo :

El area de produccion tiene un proyecto con la cotizacion 10020261361 || cliente : ZGROUP USA - OLSEN BROTHERS RANCHES || descripcion : VENTA DE ZSTORE 5XL + BLAST CHILLER 5TK 2XL CON PISOS PLANOS, LUMINARIAS, 1 PUERTA HIGH SPEED ROLL UP. 

Lista de trabajos  , mesclada con eld e otras cotizaciones : 

| COD DE CONTENEDOR | NOMENCLATURA | COTIZACION | CLIENTE | DESCRIPCION | INSPECCION |
|---|---|---|---|---|---|
| 606450-5 | OB-01 | 10020261361 | ZGROUP USA LLC // OLSEN BROTHERS RANCHES | CONTENEDOR REEFER 40 RH CON MAQUINA NUEVA XL - R - FF | 15/05/2026 |
| 604332-8 | OB-02 | 10020261361 | ZGROUP USA LLC // OLSEN BROTHERS RANCHES | CAJA ISOTERMICA 40 RH XL - LR - FF | 15/05/2026 |
| 452040-7 | OB-03 | 10020261361 | ZGROUP USA LLC // OLSEN BROTHERS RANCHES | CONTENEDOR REEFER 40 RH CON MAQUINA NUEVA XL - LR - FF | 15/05/2026 |
| 606688-0 | OB-07 | 10020261361 | ZGROUP USA LLC // OLSEN BROTHERS RANCHES | BLAST CHILLER 5TK | 15/05/2026 |
| 102427-5 | DR01 | 10020261175 | ZGROUP USA - DRISCOLLS | PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL | 15/05/2026 |
| 605090-2 | DR02 | 10020261175 | ZGROUP USA - DRISCOLLS | PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL | 15/05/2026 |
| 602480-0 | DR05 | 10020261175 | ZGROUP USA - DRISCOLLS | PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL | 15/05/2026 |
| 683301-5 | DR06 | 10020261175 | ZGROUP USA - DRISCOLLS | PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL | 15/05/2026 |
| 607073-0 | DR03 | 10020261175 | ZGROUP USA - DRISCOLLS | PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL | 16/05/2026 |
| 015488-5 | DR07 | 10020261175 | ZGROUP USA - DRISCOLLS | PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL | 16/05/2026 |
| 020177-6 | DR08 | 10020261175 | ZGROUP USA - DRISCOLLS | PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL | 16/05/2026 |
| 483174-09 | OB-04 | 10020261361 | ZGROUP USA LLC // OLSEN BROTHERS RANCHES | CAJA ISOTERMICA 40 RH XL - LR - FF | 18/05/2026 |
| 532123-0 | OB-05 | 10020261361 | ZGROUP USA LLC // OLSEN BROTHERS RANCHES | CONTENEDOR REEFER 40 RH CON MAQUINA NUEVA XL - L - FF | 18/05/2026 |
| 005357-6 | DR04 | 10020261175 | ZGROUP USA - DRISCOLLS | PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL | 18/05/2026 |
| 007498-5 | OB-06 | 10020261361 | ZGROUP USA LLC // OLSEN BROTHERS RANCHES | CAJA ISOTERMICA 40 RH XL - LR - FF | 19/05/2026 |
| 808021-2 | DR09 | 10020261175 | ZGROUP USA - DRISCOLLS | PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL | 19/05/2026 |



el COD DE CONTENEDOR es la pieza que va requerir trabajo y la descripcion es el trabajo , ejemplo el cod de cotenedor 604332-8 es la tarea  CAJA ISOTERMICA 40 RH XL - LR - FF , una vez se teien las tareas , se procede a asignar a uno de los encargados ejemplo Luis Pablo Marcelo Perea , que es represtante de la empresa "Estructuras emetalicas sac" y tine 5 perosnas a su cargo.


entonces el decide asignar a 2 de los 5 perosnas que teien a su cargo en el avance de ese trabajo y asi puede asignar a las personas que ocnsidere en los trabajos que se se asigna , sin embargo si tien 5 trabajos y ya asigno 2 auno y 2 a otro y 1 a otro junto con el serian 6 . ya no puede asignara mas personal a otros proyectos  , salvo que decida poner en pausa un trabajo que tiene 2 personas y mover esaas personas a otros proyecto o quitrale un perosnal a un trabajo para ponerlo a otro , o decir que ya termino con el trabajo .

Entonces un dia comnun en enacrago Luis Pablo , va al sistema que no tiene login , que tiene cargado sus datos y de sus personal y va al proyecto en cuestion , estos trabajos  tienen un qr que al ser escaneados te dan acceso a auna interfaz donde puedes poner que eres el encargado dle poryecto asignar el perosnal , tomar foto de como estas empezando y como lo estas dejasdo al final del dia , o ingresar fotos o descripciones de seguiientos o incidentes . entonces asignas el eprsonal y el proyecto s epone en marcha .

importante los proyectos aperturan su jornada a las 06:00 horas y terminan a las 22:00 , y si el eencargado no puse un seguimiento de jornandafinalizada para subir fotos , le exigue al encraagdo al dia siguuente poner foro de como esta empezando la jornada el trabajo . 

la idea es que se tenga cauntos dias se invirtio en un traajo y cuantos personas estuvieron por dias y durante todo su proceso . pruebas de foro dle avance , repositorio de plano .

ahora el encargado de produccion de asigna  los trabajos a los encargados , tiene un panel donde adminstra estos trabajos y puede inspeccionar a lo largo dle dia y subir las fotos corresponidnetes d esu inspeccion , observaciones e incidentes d etal forma que se tenga una trazabilidad compelta con los que sube el encragado y con los que comprueba el encragado de produccion , cuando un encaragdo dice que termino un trabajo , le aprec eun aviso , va y lo audita para darlo por cerrado o lo apertura si requiere una ampiacion y al final se tien un informe de cada trabajo y su trabalizabilidad , lod e qduro y tood lo que se hizo . hay un aparte para gerencia que vee todo los proyectos y los que se esta haciendo . hay un parate dle superadmin que gestion atoda la inormaicon backup . los que teien acceso son gerencia , encargado d eproduccion suoeradmin por login para modificar y adminstrar lso trabajos .los que hacen los trabajos no modifican datos solo rpeortan que etsan trabajando y que esta pasando si es que pasa algun incidente , siempre con foto d eocmo estan avanzado 
