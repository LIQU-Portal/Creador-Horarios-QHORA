# Creador de Horarios Lic. Química

**QHORA** es una herramienta para la Licenciatura en Química, diseñada con la estequiometría exacta para reducir huecos y mantener los horarios en equilibrio. Permite cargar oferta desde Google Sheets, Excel o CSV, consultar claves y NRC en SIIAU y construir combinaciones compatibles.

## Funciones

- Carga de Google Sheets públicos, archivos Excel `.xlsx` y CSV.
- Captura manual de claves de materias y NRC. La pestaña **Malla LIQU** permite seleccionar un semestre completo por bloque y añadir materias individuales de cualquier semestre. Para cambiar de bloque, toca de nuevo el encabezado del semestre seleccionado. La primera selección sustituye el ejemplo y conserva las claves y NRC escritos por el usuario. Los módulos y las actividades sin clave aparecen como referencia.
- La pestaña **Oferta de SIIAU** muestra las secciones y cupos por materia. Cada consulta admite hasta 20 claves y 20 NRC.
- Al abrir la página se sugiere el ciclo según la hora de Guadalajara. El 30 de abril comienza la selección del ciclo B del mismo año y el 30 de noviembre la del ciclo A del año siguiente. El ciclo se puede cambiar manualmente.
- Comparación de cupos locales contra SIIAU con cálculo de faltantes. La opción **Solo secciones con cupo** está desmarcada por defecto en las tres pestañas para explorar horarios antes de que se habilite tu agenda. Cuando esté activa, marca la opción y vuelve a verificar los cupos con SIIAU.
- Toca un NRC debajo del horario para copiarlo individualmente. **Copiar todos** copia los NRC de esa propuesta separados por espacios y sin duplicados.
- Generación de combinaciones sin traslapes.
- Primero se generan las combinaciones con menos secciones pendientes de horario. Entre propuestas con el mismo número de pendientes se priorizan menos minutos libres, menos huecos y menos días.
- Filtro matutino si todas las clases empiezan a más tardar a las 11:00 y vespertino si todas empiezan a partir de las 13:00. El turno mixto incluye los demás horarios con clases, también los de mediodía.
- Rango personalizado que verifica el inicio y el fin de cada sesión. La regla de horarios pendientes controla las secciones sin hora publicada.
- En **Reglas**, todos los profesores aparecen seleccionados por defecto. Si se desmarcan todos los de una materia, se debe elegir al menos uno para generar propuestas con ella.
- Cuadrícula semanal con los días en columnas y las horas en filas, también en la descarga PNG. Toca una clase para ver sus detalles.
- Guía rápida sobrepuesta e imprimible.
- Selección de una o varias propuestas y exportación conjunta en CSV, PNG o PDF.

## Claves de la malla

La [revisión de 2027A](revision-malla-2027A.md) enlaza las 43 fichas de LIQU en el catálogo de SIIAU y las compara con los grupos publicados en CUCEI. Si una materia de la malla carece de grupos en el ciclo y centro elegidos, **Oferta de SIIAU** muestra su nombre y el enlace a la ficha verificada.

## Desarrollo

```bash
npm install
npm run dev
```

## Verificación

```bash
npm run check
```

La oferta de SIIAU puede cambiar durante el periodo de movimientos. Los NRC y cupos deben confirmarse antes de realizar cualquier trámite.
