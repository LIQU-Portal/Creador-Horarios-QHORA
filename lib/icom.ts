import type { Course, Semester } from "./curriculum.ts";

// Orden de la malla interactiva del CUCEI. Ver revision-icom-2027A.md.
export const computing: Semester[] = [
  { number: "I", courses: [
    ["I5288", "Fundamentos de programación", 8, "software", "SOAD"],
    ["I5247", "Lógica matemática", 8, "math", "SOAD"],
    ["IG738", "Precálculo", 8, "math", "INTE"],
    ["IL340", "Fundamentos de física", 8, "math", "INTE"],
    ["IL342", "Introducción a la ingeniería", 8, "society", "INTE"],
    ["IL341", "Ética y legislación", 8, "society", "INTE"],
    ["V2455", "Análisis de problemas globales del siglo XXI", 0, "society", "EDHU"],
  ] },
  { number: "II", courses: [
    ["IL352", "Programación estructurada", 10, "software", "INTE"],
    ["IL345", "Matemáticas discretas", 8, "math", "INTE"],
    ["IL344", "Cálculo diferencial e integral", 9, "math", "INTE"],
    ["IL343", "Mecánica", 8, "math", "INTE"],
    ["IL353", "Administración de proyectos tecnológicos", 8, "society", "INTE"],
    ["LT251", "Expresión oral y escrita", 6, "society", "LETR"],
  ] },
  { number: "III", courses: [
    ["I5289", "Programación orientada a objetos", 8, "software", "SOAD"],
    ["IB056", "Álgebra lineal", 8, "math", "NAEX"],
    ["IL347", "Ecuaciones diferenciales", 8, "math", "INTE"],
    ["IL346", "Circuitos electrónicos y electromagnetismo", 8, "hardware", "INTE"],
    ["IL363", "Sistemas digitales", 8, "hardware", "INTE"],
    ["IL350", "Liderazgo y emprendimiento", 7, "society", "INTE"],
  ] },
  { number: "IV", courses: [
    ["IL354", "Estructuras de datos", 10, "software", "INTE"],
    ["IB067", "Probabilidad y estadística", 8, "math", "NAEX"],
    ["IL348", "Métodos numéricos", 8, "math", "INTE"],
    ["IL365", "Arquitectura de computadoras", 8, "hardware", "INTE"],
    ["IL361", "Fundamentos de inteligencia artificial", 8, "software", "INTE"],
    ["IL349", "Administración", 8, "society", "INTE"],
  ] },
  { number: "V", courses: [
    ["IL355", "Análisis de algoritmos", 8, "software", "INTE"],
    ["IL362", "Programación para internet", 7, "software", "INTE"],
    ["IL367", "Interacción humano computadora", 8, "software", "INTE"],
    ["IL366", "Sistemas operativos", 10, "hardware", "INTE"],
    ["IL364", "Redes de computadoras", 8, "hardware", "INTE"],
    ["IL369", "Seminario de integración · protocolo", 4, "lab", "INTE"],
  ] },
  { number: "VI", courses: [
    ["IL356", "Bases de datos", 10, "software", "INTE"],
    ["IL351", "Innovación y tecnología", 8, "society", "INTE"],
    ["IL358", "Programación de bajo nivel", 8, "hardware", "INTE"],
  ], activities: ["Servicio social", "Inglés B1"] },
  { number: "VII", courses: [
    ["CB224", "Ingeniería de software", 8, "software", "CIBA"],
    ["IL357", "Teoría de la computación", 8, "software", "INTE"],
    ["IL372", "Laboratorio abierto · diseño", 7, "lab", "INTE"],
    ["IL370", "Seminario de integración · desarrollo", 6, "lab", "INTE"],
  ], activities: ["Prácticas profesionales"] },
  { number: "VIII", courses: [
    ["IL359", "Compiladores", 8, "software", "INTE"],
    ["IL368", "Seguridad en la información", 8, "hardware", "INTE"],
    ["IL373", "Laboratorio abierto · construcción", 7, "lab", "INTE"],
  ] },
  { number: "IX", courses: [
    ["IL360", "Programación paralela y concurrente", 8, "software", "INTE"],
    ["IL371", "Seminario de integración · comunicación", 4, "lab", "INTE"],
    ["IL374", "Laboratorio abierto · pruebas", 7, "lab", "INTE"],
  ], activities: ["Proyecto modular", "Capacitación EGEL"] },
];

export const computingModules: { name: string; courses: Course[] }[] = [
  { name: "Redes", courses: [
    ["IL378", "Administración de redes", 8, "module", "INTE"],
    ["IL379", "Programación de aplicaciones de redes", 8, "module", "INTE"],
    ["IL380", "Interconexión de redes", 8, "module", "INTE"],
  ] },
  { name: "Software de sistemas", courses: [
    ["IL375", "Programación paralela y en tiempo real", 8, "module", "INTE"],
    ["IL376", "Programación de sistemas embebidos", 8, "module", "INTE"],
    ["IL377", "Programación de sistemas avanzados", 8, "module", "INTE"],
  ] },
  { name: "Sistemas inteligentes", courses: [
    ["IL381", "Aprendizaje máquina", 8, "module", "INTE"],
    ["IL382", "Algoritmos metaheurísticos", 8, "module", "INTE"],
    ["IL383", "Redes neuronales artificiales y aprendizaje profundo", 8, "module", "INTE"],
  ] },
  { name: "Desarrollo de videojuegos", courses: [
    ["IL384", "Diseño de videojuegos", 8, "module", "INTE"],
    ["IL385", "Programación de gráficos 3D", 8, "module", "INTE"],
    ["IL386", "Videojuegos en red", 8, "module", "INTE"],
  ] },
  { name: "Temas emergentes", courses: [
    ["IL387", "Selectiva I", 8, "module", "INTE"],
    ["IL388", "Selectiva II", 8, "module", "INTE"],
    ["IL389", "Selectiva III", 8, "module", "INTE"],
  ] },
  { name: "Optativas y formación integral", courses: [
    ["IL390", "Optativa I", 8, "module", "INTE"],
    ["IL391", "Optativa II", 8, "module", "INTE"],
    ["IL392", "Optativa III", 8, "module", "INTE"],
    ["IL393", "Optativa IV", 8, "module", "INTE"],
    ["IL394", "Optativa V", 8, "module", "INTE"],
    ["IL395", "Formación integral", 4, "society", "INTE"],
  ] },
];
