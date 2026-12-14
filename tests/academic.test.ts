import assert from "node:assert/strict";
import test from "node:test";
import { academicCycles, currentAcademicCycle, toSiiauCycle, UNIVERSITY_CENTERS } from "../lib/academic.ts";

test("calcula automáticamente el ciclo A o B del año actual", () => {
  assert.equal(currentAcademicCycle(new Date(2027, 0, 15)), "2027A");
  assert.equal(currentAcademicCycle(new Date(2027, 7, 15)), "2027B");
});

test("convierte el ciclo legible al formato requerido por SIIAU", () => {
  assert.equal(toSiiauCycle("2027A"), "202710");
  assert.equal(toSiiauCycle("2026B"), "202620");
  assert.equal(toSiiauCycle("202620"), "202620");
});

test("CUCEI usa la clave D y aparece como centro predeterminado", () => {
  assert.deepEqual(UNIVERSITY_CENTERS[0], { value: "D", acronym: "CUCEI" });
});

test("permite consultar 2027A desde diciembre de 2026", () => {
  const cycles = academicCycles(new Date(2026, 11, 14));
  assert.ok(cycles.includes("2027A"));
  assert.ok(cycles.includes("2026B"));
});

test("cambia al comenzar el último día de abril y noviembre en Guadalajara", () => {
  for (const [instant, cycle] of [
    ["2026-11-30T05:59:59Z", "2026B"],
    ["2026-11-30T06:00:00Z", "2027A"],
    ["2026-12-14T12:00:00Z", "2027A"],
    ["2027-04-30T05:59:59Z", "2027A"],
    ["2027-04-30T06:00:00Z", "2027B"],
    ["2027-11-30T06:00:00Z", "2028A"],
  ]) {
    const date = new Date(instant);
    assert.equal(currentAcademicCycle(date), cycle);
    assert.ok(academicCycles(date).includes(cycle));
  }
});
