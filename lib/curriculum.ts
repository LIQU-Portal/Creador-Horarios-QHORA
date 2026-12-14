export const areas = {
  structure: "Estructura y reactividad de compuestos inorgánicos",
  physical: "Química física",
  synthesis: "Síntesis, purificación y caracterización",
  analytical: "Instrumentación química analítica y quimiometría",
  society: "Gestión y sociedad",
  lab: "Laboratorios abiertos e integración",
};

type Course = [key: string, name: string, credits: number, area: keyof typeof areas];
type Semester = { number: string; courses: Course[]; activities?: string[] };

// Malla LIQI. Las unidades de los módulos se eligen después y no tienen clave en la imagen.
export const curriculum: Semester[] = [
  { number: "I", courses: [
    ["V7681", "Fundamentos de Química", 8, "physical"],
    ["V3684", "Inducción Universitaria", 5, "society"],
    ["IG738", "Precálculo", 8, "physical"],
    ["V7682", "Estructura Molecular", 7, "structure"],
    ["V2455", "Análisis de problemas globales del siglo XXI", 0, "society"],
    ["IL340", "Fundamentos de física", 8, "physical"],
  ], activities: ["Capacitación Inglés"] },
  { number: "II", courses: [
    ["V7832", "Química de disoluciones", 10, "physical"],
    ["IB056", "Álgebra lineal", 8, "physical"],
    ["IH162", "Cálculo diferencial e integral", 8, "physical"],
    ["V7838", "Hidrocarburos saturados", 8, "synthesis"],
    ["V7834", "Historia de la Tecnología, el Arte y la Sociedad", 3, "society"],
  ], activities: ["Formación Integral"] },
  { number: "III", courses: [
    ["V7841", "Equilibrio Químico", 8, "analytical"],
    ["V7840", "Química de las Estructuras Cristalinas", 8, "structure"],
    ["V7839", "Métodos de Aislamiento y Purificación", 5, "synthesis"],
    ["V7843", "Hidrocarburos Insaturados", 8, "synthesis"],
  ] },
  { number: "IV", courses: [
    ["V7842", "Química Ácido-Base", 8, "analytical"],
    ["V7833", "Química Física", 8, "physical"],
    ["V7844", "Química de los Elementos Representativos", 8, "structure"],
    ["V7845", "Compuestos Carbonílicos", 8, "synthesis"],
    ["V7846", "Métodos de Activación de Reacciones", 5, "synthesis"],
    ["V7835", "Ciencia y Sustentabilidad", 5, "society"],
  ] },
  { number: "V", courses: [
    ["V7847", "Química Redox", 10, "analytical"],
    ["V7848", "Equilibrio de Fases y Cinética Química", 8, "physical"],
    ["V7850", "Química Cuántica", 8, "physical"],
    ["V7849", "Química de Coordinación", 8, "structure"],
    ["V3635", "Administración de Negocios", 5, "society"],
  ] },
  { number: "VI", courses: [
    ["V7853", "Métodos Espectroscópicos Analíticos", 10, "analytical"],
    ["V7852", "Electroquímica", 8, "physical"],
    ["V7854", "Fundamentos de Espectroscopia", 7, "physical"],
    ["V0733", "Seminario de Integración · Protocolo", 4, "lab"],
    ["V7851", "Química Biológica", 8, "synthesis"],
    ["V7836", "Innovación Tecnológica y Emprendimiento", 5, "society"],
  ], activities: ["Servicio Social", "Acreditación Inglés"] },
  { number: "VII", courses: [
    ["V7856", "Métodos de Separación Analítica", 10, "analytical"],
    ["V7861", "Laboratorio Abierto · Diseño", 3, "lab"],
    ["V7855", "Caracterización de Compuestos Orgánicos", 7, "synthesis"],
  ], activities: ["Prácticas Profesionales"] },
  { number: "VIII", courses: [
    ["V7857", "Quimiometría", 10, "analytical"],
    ["V5926", "Laboratorio Abierto · Construcción", 3, "lab"],
    ["V0734", "Seminario de Integración · Desarrollo", 6, "lab"],
    ["V7858", "Métodos de Síntesis de Compuestos de Coordinación", 5, "structure"],
  ], activities: ["Prácticas Profesionales"] },
  { number: "IX", courses: [
    ["V7860", "Evaluación de Métodos Analíticos", 7, "analytical"],
    ["V5927", "Laboratorio Abierto · Pruebas", 3, "lab"],
    ["V0735", "Seminario de Integración · Comunicación", 4, "lab"],
    ["V7859", "Análisis Químico de Matrices Complejos", 5, "analytical"],
  ], activities: ["Proyecto Modular"] },
];

export function toggleCourses(manual: string, keys: string[]) {
  const tokens = new Set(manual.toUpperCase().split(/[\s,;]+/).filter(Boolean));
  const remove = keys.every((key) => tokens.has(key));
  for (const key of keys) {
    if (remove) tokens.delete(key);
    else tokens.add(key);
  }
  return [...tokens].join("\n");
}
