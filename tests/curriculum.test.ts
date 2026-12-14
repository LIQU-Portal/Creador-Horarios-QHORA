import assert from "node:assert/strict";
import test from "node:test";
import { curriculum, toggleCourses } from "../lib/curriculum.ts";

test("la malla contiene nueve semestres y 43 claves únicas compatibles con SIIAU", () => {
  const keys = curriculum.flatMap((term) => term.courses.map(([key]) => key));
  assert.deepEqual(curriculum.map((term) => term.courses.length), [6, 5, 4, 6, 5, 6, 3, 4, 4]);
  assert.equal(new Set(keys).size, 43);
  for (const key of keys) assert.match(key, /^[A-Z]{1,3}\d{3,5}$/);
});

test("completa o retira un semestre sin perder otras claves ni NRC", () => {
  const keys = curriculum[0].courses.map(([key]) => key);
  const full = toggleCourses("I6921; 43720, v7681", keys);
  assert.deepEqual(full.split("\n"), ["I6921", "43720", "V7681", "V3684", "IG738", "V7682", "V2455", "IL340"]);
  assert.equal(toggleCourses(full, keys), "I6921\n43720");
  assert.equal(toggleCourses(full, ["V7681"]).includes("V7681"), false);
});
