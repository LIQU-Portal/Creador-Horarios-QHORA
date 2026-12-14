# Creador de Horarios Lic. Química

**QHORA** es una herramienta para la Licenciatura en Química, diseñada con la estequiometría exacta para reducir huecos y mantener los horarios en equilibrio. Permite cargar oferta desde Google Sheets, Excel o CSV, consultar claves y NRC en SIIAU y construir combinaciones compatibles.

## Funciones

- Carga de Google Sheets públicos, archivos Excel `.xlsx` y CSV.
- Captura manual de claves de materias y NRC.
- Comparación de cupos locales contra SIIAU con cálculo de faltantes.
- Generación de combinaciones sin traslapes.
- Priorización por compactación: menos minutos libres, menos huecos y menos días.
- Filtro matutino si todas las clases empiezan a más tardar a las 11:00 y vespertino si todas empiezan a partir de las 13:00. El turno mixto incluye los demás horarios con clases, también los de mediodía.
- Rango personalizado que verifica el inicio y el fin de cada sesión. La regla de horarios pendientes controla las secciones sin hora publicada.
- Elección de uno o varios profesores por materia al cargar la oferta. Las materias sin selección aceptan cualquier profesor.
- Cuadrícula semanal con los días en columnas y las horas en filas, también en la descarga PNG. Toca una clase para ver sus detalles.
- Guía rápida sobrepuesta e imprimible.
- Selección de una o varias propuestas y exportación conjunta en CSV, PNG o PDF.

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
