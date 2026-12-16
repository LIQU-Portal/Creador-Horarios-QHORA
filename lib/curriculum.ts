import { computing, computingModules } from "./icom.ts";

export const areas = {
  structure: "Estructura y reactividad de compuestos inorgánicos",
  physical: "Química física",
  synthesis: "Síntesis, purificación y caracterización",
  analytical: "Instrumentación química analítica y quimiometría",
  society: "Gestión y sociedad",
  lab: "Laboratorios abiertos e integración",
};

const computingAreas = {
  software: "Programación y software",
  math: "Matemáticas y física",
  hardware: "Hardware, sistemas y redes",
  society: "Gestión y sociedad",
  lab: "Laboratorios e integración",
  module: "Módulos y optativas",
};

type CatalogArea = "INTE" | "NAEX" | "EDHU" | "SOAD" | "CIBA" | "LETR";
export type Course = [key: string, name: string, credits: number, area: keyof typeof areas | keyof typeof computingAreas, catalogArea: CatalogArea];
export type Semester = { number: string; courses: Course[]; activities?: string[] };

// LIQU · CUCEI. El área de SIIAU permite consultar la ficha aun sin secciones.
// Fuentes y fecha de verificación en revision-malla-2027A.md.
export const curriculum: Semester[] = [
  { number: "I", courses: [
    ["V7681", "Fundamentos de Química", 8, "physical", "NAEX"],
    ["V3684", "Inducción Universitaria", 5, "society", "INTE"],
    ["IG738", "Precálculo", 8, "physical", "INTE"],
    ["V7682", "Estructura Molecular", 7, "structure", "NAEX"],
    ["V2455", "Análisis de problemas globales del siglo XXI", 0, "society", "EDHU"],
    ["IL340", "Fundamentos de física", 8, "physical", "INTE"],
  ], activities: ["Capacitación Inglés"] },
  { number: "II", courses: [
    ["V7832", "Química de disoluciones", 10, "physical", "NAEX"],
    ["IB056", "Álgebra lineal", 8, "physical", "NAEX"],
    ["V0710", "Cálculo diferencial e integral", 8, "physical", "INTE"],
    ["V7838", "Hidrocarburos saturados", 8, "synthesis", "INTE"],
    ["V3686", "Historia de la Tecnología, el Arte y la Sociedad", 3, "society", "INTE"],
  ], activities: ["Formación Integral"] },
  { number: "III", courses: [
    ["V7841", "Equilibrio Químico", 8, "analytical", "INTE"],
    ["V7840", "Química de las Estructuras Cristalinas", 8, "structure", "INTE"],
    ["V7839", "Métodos de Aislamiento y Purificación", 5, "synthesis", "INTE"],
    ["V7843", "Hidrocarburos Insaturados", 8, "synthesis", "NAEX"],
  ] },
  { number: "IV", courses: [
    ["V7842", "Química Ácido-Base", 8, "analytical", "INTE"],
    ["V7833", "Química Física", 8, "physical", "NAEX"],
    ["V7844", "Química de los Elementos Representativos", 8, "structure", "NAEX"],
    ["V7845", "Compuestos Carbonílicos", 8, "synthesis", "NAEX"],
    ["V7846", "Métodos de Activación de Reacciones", 5, "synthesis", "NAEX"],
    ["V7835", "Ciencia y Sustentabilidad", 5, "society", "INTE"],
  ] },
  { number: "V", courses: [
    ["V7847", "Química Redox", 10, "analytical", "NAEX"],
    ["V7848", "Equilibrio de Fases y Cinética Química", 8, "physical", "NAEX"],
    ["V7850", "Química Cuántica", 8, "physical", "NAEX"],
    ["V7849", "Química de Coordinación", 8, "structure", "NAEX"],
    ["V3635", "Administración de Negocios", 5, "society", "INTE"],
  ] },
  { number: "VI", courses: [
    ["V7853", "Métodos Espectroscópicos Analíticos", 10, "analytical", "NAEX"],
    ["V7852", "Electroquímica", 8, "physical", "NAEX"],
    ["V7854", "Fundamentos de Espectroscopia", 7, "physical", "NAEX"],
    ["V0733", "Seminario de Integración · Protocolo", 4, "lab", "INTE"],
    ["V7851", "Química Biológica", 8, "synthesis", "NAEX"],
    ["V7836", "Innovación Tecnológica y Emprendimiento", 5, "society", "INTE"],
  ], activities: ["Servicio Social", "Acreditación Inglés"] },
  { number: "VII", courses: [
    ["V7856", "Métodos de Separación Analítica", 10, "analytical", "NAEX"],
    ["V7861", "Laboratorio Abierto · Diseño", 3, "lab", "NAEX"],
    ["V7855", "Caracterización de Compuestos Orgánicos", 7, "synthesis", "NAEX"],
  ], activities: ["Prácticas Profesionales"] },
  { number: "VIII", courses: [
    ["V7857", "Quimiometría", 10, "analytical", "NAEX"],
    ["V5926", "Laboratorio Abierto · Construcción", 3, "lab", "INTE"],
    ["V0734", "Seminario de Integración · Desarrollo", 6, "lab", "INTE"],
    ["V7858", "Métodos de Síntesis de Compuestos de Coordinación", 5, "structure", "NAEX"],
  ], activities: ["Prácticas Profesionales"] },
  { number: "IX", courses: [
    ["V7860", "Evaluación de Métodos Analíticos", 7, "analytical", "NAEX"],
    ["V5927", "Laboratorio Abierto · Pruebas", 3, "lab", "INTE"],
    ["V0735", "Seminario de Integración · Comunicación", 4, "lab", "INTE"],
    ["V7859", "Análisis Químico de Matrices Complejos", 5, "analytical", "NAEX"],
  ], activities: ["Proyecto Modular"] },
];

export const programs = {
  LIQU: { name: "Licenciatura en Química", semesters: curriculum, areas, modules: [] },
  ICOM: { name: "Ingeniería en Computación", semesters: computing, areas: computingAreas, modules: computingModules },
};
export type Program = keyof typeof programs;

const coursesByKey = new Map<string, Course>();
for (const program of Object.values(programs)) {
  for (const group of [...program.semesters, ...program.modules]) {
    for (const course of group.courses) coursesByKey.set(course[0], course);
  }
}

export function catalogCourse(key: string) {
  const course = coursesByKey.get(key);
  if (!course) return;
  const [, name, , , catalogArea] = course;
  // La ficha corresponde al ciclo de verificación del plan, incluso si se consulta otro ciclo.
  const catalogUrl = `https://siiauescolar.siiau.udg.mx/wal/scpcata.detmate?subclavep=${catalogArea},${key},202710&pEntra=OAP`;
  return { name, catalogUrl };
}

export function toggleCourses(manual: string, keys: string[]) {
  const tokens = new Set(manual.toUpperCase().split(/[\s,;]+/).filter(Boolean));
  const remove = keys.every((key) => tokens.has(key));
  for (const key of keys) {
    if (remove) tokens.delete(key);
    else tokens.add(key);
  }
  return [...tokens].join("\n");
}
