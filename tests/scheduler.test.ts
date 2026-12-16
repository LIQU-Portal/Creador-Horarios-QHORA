import assert from "node:assert/strict";
import test from "node:test";
import { buildCombinations, calculateCompactness, classifyShift, type Section, type SubjectResult } from "../lib/scheduler.ts";

function section(key: string, nrc: string, starts: Array<[string, number, number]>, available = 10): Section {
  return { key, nrc, name: key, section: "A", capacity: 30, available, professors: [], meetings: starts.map(([day, start, end]) => ({ day, start, end, time: `${start}-${end}`, building: "", room: "" })) };
}

test("clasifica horarios matutinos, vespertinos y mixtos por hora de inicio", () => {
  assert.equal(classifyShift([section("A", "1", [["L", 420, 480], ["M", 660, 720]])]), "matutino");
  assert.equal(classifyShift([section("A", "1", [["L", 661, 720]])]), "mixto");
  assert.equal(classifyShift([section("A", "1", [["L", 540, 600]]), section("B", "2", [["M", 780, 840]])]), "mixto");
});

test("calcula únicamente los huecos entre clases del mismo día", () => {
  const compactness = calculateCompactness([section("A", "1", [["L", 540, 660]]), section("B", "2", [["L", 780, 900]]), section("C", "3", [["M", 900, 960]])]);
  assert.deepEqual(compactness, { gapMinutes: 120, gapCount: 1, activeDays: 2 });
});

test("descarta traslapes y ordena primero la combinación más compacta", () => {
  const subjects: SubjectResult[] = [
    { key: "A", name: "A", sections: [section("A", "1", [["L", 420, 480]]), section("A", "2", [["L", 600, 660]])] },
    { key: "B", name: "B", sections: [section("B", "3", [["L", 480, 540]]), section("B", "4", [["L", 450, 510]])] },
  ];
  const result = buildCombinations(subjects, { requireSeats: true, avoidOverlaps: true, allowUnscheduled: true });
  assert.equal(result.combinations.length, 3);
  assert.equal(result.combinations[0].gapMinutes, 0);
  assert.equal(result.combinations.some((item) => item.sections.map((value) => value.nrc).sort().join(",") === "1,4"), false);
});

test("mantiene materias pendientes sin bloquear las combinaciones restantes", () => {
  const result = buildCombinations([{ key: "A", name: "A", sections: [section("A", "1", [["L", 420, 480]])] }, { key: "P", name: "Pendiente", sections: [] }], { requireSeats: true, avoidOverlaps: true, allowUnscheduled: true });
  assert.equal(result.combinations.length, 1);
  assert.equal(result.pending[0].key, "P");
});


const rules = { requireSeats: true, avoidOverlaps: true, allowUnscheduled: true };
const options = [
  section("A", "1", [["L", 660, 795]]),
  section("A", "2", [["M", 779, 840]]),
  section("A", "3", [["I", 780, 900]]),
  section("A", "4", [["J", 540, 620], ["V", 780, 890]]),
  section("A", "5", []),
];
const subjects = [{ key: "A", name: "A", sections: options }];

test("aplica el turno a todas las sesiones antes del límite de propuestas", () => {
  for (const [mode, expected] of [["matutino", ["1"]], ["vespertino", ["3"]], ["mixto", ["2", "4"]], ["sin-horario", ["5"]]] as const) {
    const result = buildCombinations(subjects, { ...rules, timeFilter: { mode } });
    assert.deepEqual(result.combinations.map((c) => c.sections[0].nrc), expected);
    assert.ok(result.combinations.every((c) => c.shift === mode));
  }
  const first = buildCombinations(subjects, { ...rules, timeFilter: { mode: "mixto" }, maximum: 1 });
  assert.equal(first.combinations[0].sections[0].nrc, "2");
  assert.equal(first.limited, true);
});

test("el rango incluye sus límites y descarta sesiones que terminan tarde o empiezan antes", () => {
  const range = (start: number, end: number) => buildCombinations(subjects, {
    ...rules, allowUnscheduled: false, timeFilter: { mode: "personalizado", start, end },
  }).combinations.map((c) => c.sections[0].nrc);
  assert.deepEqual(range(660, 795), ["1"]);
  assert.deepEqual(range(661, 794), []);
  assert.deepEqual(range(780, 900), ["3"]);
  assert.deepEqual(range(900, 780), []);
});

test("filtra por materia, respeta equipos docentes y no sustituye un NRC fijo", () => {
  const data = [
    { key: "A", name: "A", sections: [{ ...options[0], professors: ["Ana", "Eva"] }, { ...options[1], professors: ["Luis"] }] },
    { key: "B", name: "B", sections: [section("B", "6", [["J", 780, 840]])] },
  ];
  const withProfessor = { ...rules, professors: { A: ["Eva"] } };
  const result = buildCombinations(data, { ...withProfessor, timeFilter: { mode: "mixto" } });
  assert.deepEqual(result.combinations[0].sections.map((s) => s.nrc), ["1", "6"]);
  assert.equal(buildCombinations(data, { ...withProfessor, fixedNrcs: ["2"] }).blocked[0].key, "A");
});

test("todos los profesores participan por defecto y una selección vacía bloquea la materia", () => {
  const data = [{ key: "A", name: "A", sections: [{ ...options[0], professors: ["Ana"] }, { ...options[1], professors: ["Leo"] }] }];
  assert.equal(buildCombinations(data, { ...rules, professors: {} }).total, 2);
  assert.equal(buildCombinations(data, { ...rules, professors: { A: [] } }).total, 0);
});

test("prioriza Álgebra con horario incluso si el grupo pendiente aparenta menos huecos", () => {
  const data = [
    { key: "V7832", name: "Química", sections: [section("V7832", "1", [["M", 420, 535]])] },
    { key: "IB056", name: "Álgebra lineal", sections: [section("IB056", "2", []), section("IB056", "3", [["M", 780, 895]])] },
  ];
  const ranked = buildCombinations(data, rules);
  assert.deepEqual(ranked.combinations.map((c) => [c.uncertain, c.gapMinutes]), [[0, 245], [1, 0]]);
  const limited = buildCombinations(data, { ...rules, maximum: 1 });
  assert.equal(limited.combinations[0].sections[1].nrc, "3");
  assert.equal(limited.limited, true);
  assert.equal(buildCombinations(data, { ...rules, fixedNrcs: ["2"] }).combinations[0].uncertain, 1);
});

test("conserva secciones pendientes obligatorias y no duplica propuestas al combinar varias materias", () => {
  const data = ["A", "B", "C"].map((key, index) => ({
    key, name: key, sections: [
      section(key, key + "1", []),
      ...(index ? [section(key, key + "2", [[index === 1 ? "L" : "M", 420, 535]])] : []),
    ],
  }));
  const ranked = buildCombinations(data, rules);
  assert.deepEqual(ranked.combinations.map((c) => c.uncertain), [1, 2, 2, 3]);
  assert.equal(new Set(ranked.combinations.map((c) => c.sections.map((s) => s.nrc).join(","))).size, 4);
  assert.equal(buildCombinations(data, { ...rules, allowUnscheduled: false }).total, 0);
});
