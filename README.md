# QHORA · Horarios CUCEI

**QHORA** permite elegir materias de la Licenciatura en Química (LIQU) e Ingeniería en Computación (ICOM), consultar SIIAU y construir horarios compatibles.

## Flujo rápido

1. Confirma carrera, ciclo y centro. Elige un semestre o materias individuales.
2. Selecciona un turno en **Reglas** o deja **Cualquier turno**.
3. Pulsa **Generar horarios**. QHORA consulta SIIAU y te lleva a los resultados. La consulta previa en **Oferta de SIIAU** es opcional.

## Funciones

- La primera pestaña, **Mallas**, abre Química por defecto. Se puede cambiar de carrera sin perder la selección manual de cada plan durante la sesión. Toca el encabezado de un solo semestre y añade materias individuales de cualquier semestre. Para cambiar de bloque, toca de nuevo el encabezado seleccionado.
- En celular, los números romanos permiten ver otro semestre sin seleccionarlo. Los módulos de ICOM se eligen por materia debajo de la malla.
- **Google Sheets, Excel o CSV** reúne la carga desde un enlace público y la importación de archivos. **Claves o NRC** permite editar las claves de la malla y añadir NRC.
- La pestaña **Oferta de SIIAU** muestra las secciones y cupos por materia. Cada consulta admite hasta 20 claves y 20 NRC.
- Al abrir la página se sugiere el ciclo según la hora de Guadalajara. El 30 de abril comienza la selección del ciclo B del mismo año y el 30 de noviembre la del ciclo A del año siguiente. El ciclo se puede cambiar manualmente.
- Comparación de cupos locales contra SIIAU con cálculo de faltantes. La opción **Solo secciones con cupo** está desmarcada por defecto para explorar horarios antes de que se habilite tu agenda. Cuando esté activa, marca la opción y vuelve a verificar los cupos con SIIAU.
- Cada NRC aparece junto a su materia, clave y sección. Toca la materia para copiar únicamente el número. **Copiar todos** copia los NRC de esa propuesta separados por espacios y sin duplicados.
- Generación de combinaciones sin traslapes.
- Primero se generan las combinaciones con menos secciones pendientes de horario. Entre propuestas con el mismo número de pendientes se priorizan menos minutos libres, menos huecos y menos días.
- Filtro matutino si todas las clases empiezan a más tardar a las 11:00 y vespertino si todas empiezan a partir de las 13:00. El turno mixto incluye los demás horarios con clases, también los de mediodía.
- Rango personalizado que verifica el inicio y el fin de cada sesión. En **Más opciones** puedes cambiar la regla de traslapes y decidir si quieres incluir al final, excluir o ver únicamente los grupos sin horario.
- Al abrir **Profesores por materia** en **Reglas**, QHORA usa la oferta disponible o la consulta sin salir de la pestaña. Todos los profesores están seleccionados por defecto. Si se desmarcan todos los de una materia, se debe elegir al menos uno para generar propuestas con ella.
- Cuadrícula semanal con los días en columnas y las horas en filas, también en la descarga PNG. Toca una clase para ver sus detalles.
- Guía rápida sobrepuesta e imprimible.
- Selección de una o varias propuestas y exportación conjunta en CSV, PNG o PDF.

## Claves de las mallas

Las revisiones de [LIQU](revision-malla-2027A.md) e [ICOM](revision-icom-2027A.md) enlazan las 43 y 65 fichas de SIIAU, respectivamente, y las comparan con los grupos publicados en CUCEI para 2027A. Si una materia de la malla carece de grupos en el ciclo y centro elegidos, **Oferta de SIIAU** muestra su nombre y el enlace a la ficha verificada.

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
