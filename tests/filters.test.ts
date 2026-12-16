import assert from "node:assert/strict";
import test from "node:test";
import { defaultSettings, filterIssue, professorOptions, timeFilter } from "../lib/filters.ts";
import type { Section } from "../lib/scheduler.ts";

const group: Section = {
  key: "IB056", name: "Álgebra lineal", section: "D01", nrc: "12345", capacity: 25, available: 3,
  professors: ["Zapata", "Ávila"], meetings: [],
};
const options = professorOptions([
  { key: group.key, name: group.name, sections: [group, { ...group, professors: ["Zapata"] }, { ...group, professors: [] }] },
  { key: "V7841", name: "Equilibrio químico", sections: [] },
]);

test("la vista rápida permite todos los profesores y evita traslapes por defecto", () => {
  assert.equal(defaultSettings.avoidOverlaps, true);
  assert.equal(defaultSettings.pendingHours, "include");
  assert.deepEqual(timeFilter(defaultSettings), { mode: "todos" });
  assert.deepEqual(defaultSettings.professors, {});
  assert.deepEqual(options, [{ key: "IB056", name: group.name, names: ["Ávila", "Por asignar", "Zapata"] }]);
  assert.equal(filterIssue(defaultSettings, options), "");
});

test("evita generar si la selección de profesores queda vacía o ya no está en la oferta", () => {
  for (const names of [[], ["Otro"]]) {
    assert.match(filterIssue({ ...defaultSettings, professors: { IB056: names } }, options), /IB056/);
  }
  assert.equal(filterIssue({ ...defaultSettings, professors: { IB056: ["Zapata"] } }, options), "");
});

test("valida el rango personalizado salvo al consultar únicamente grupos sin horario", () => {
  const custom = { ...defaultSettings, mode: "personalizado" as const, from: "08:30", to: "16:15" };
  assert.deepEqual(timeFilter(custom), { mode: "personalizado", start: 510, end: 975 });
  for (const to of ["", "08:30", "07:30"]) assert.ok(filterIssue({ ...custom, to }, []));
  const only = { ...custom, pendingHours: "only" as const, to: "" };
  assert.equal(filterIssue(only, []), "");
  assert.deepEqual(timeFilter(only), { mode: "sin-horario" });
});
