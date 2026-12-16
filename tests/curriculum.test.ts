import assert from "node:assert/strict";
import test from "node:test";
import { curriculum, catalogCourse, programs, toggleCourses } from "../lib/curriculum.ts";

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

test("el segundo semestre corresponde a las claves de LIQU en CUCEI 202710", () => {
  const second = curriculum.find((term) => term.number === "II");
  assert.deepEqual(second?.courses.map(([key, name]) => [key, name]), [
    ["V7832", "Química de disoluciones"],
    ["IB056", "Álgebra lineal"],
    ["V0710", "Cálculo diferencial e integral"],
    ["V7838", "Hidrocarburos saturados"],
    ["V3686", "Historia de la Tecnología, el Arte y la Sociedad"],
  ]);
});

test("la ficha usa el área del catálogo y distingue las claves ajenas a las mallas", () => {
  for (const [key, area] of [["IB056", "NAEX"], ["V7841", "INTE"], ["V2455", "EDHU"]]) {
    const course = catalogCourse(key);
    assert.ok(course);
    assert.equal(new URL(course.catalogUrl).searchParams.get("subclavep"), `${area},${key},202710`);
  }
  assert.equal(catalogCourse("V7841")?.name, "Equilibrio Químico");
  assert.equal(catalogCourse("IH162"), undefined);
  assert.equal(catalogCourse("V7834"), undefined);
});

test("ICOM separa las materias de semestre de los módulos y las optativas", () => {
  const { semesters, modules } = programs.ICOM;
  assert.deepEqual(semesters.map(({ courses }) => courses.length), [7, 6, 6, 6, 6, 3, 4, 3, 3]);
  assert.deepEqual(modules.map(({ courses }) => courses.length), [3, 3, 3, 3, 3, 6]);
  const courses = [...semesters, ...modules].flatMap((group) => group.courses);
  assert.equal(new Set(courses.map(([key]) => key)).size, 65);
  for (const [key, name, , , area] of courses) {
    const course = catalogCourse(key);
    assert.ok(course);
    assert.equal(course.name, name);
    assert.equal(new URL(course.catalogUrl).searchParams.get("subclavep"), `${area},${key},202710`);
  }
});

test("ICOM usa las claves del catálogo en las materias que se repiten en el mapa de CUCEI", () => {
  const { semesters, modules } = programs.ICOM;
  assert.deepEqual(semesters[1].courses.map(([key]) => key), ["IL352", "IL345", "IL344", "IL343", "IL353", "LT251"]);
  assert.equal(catalogCourse("IL361")?.name, "Fundamentos de inteligencia artificial");
  assert.equal(catalogCourse("IL349")?.name, "Administración");
  assert.equal(catalogCourse("IL362")?.name, "Programación para internet");
  assert.equal(catalogCourse("IL364")?.name, "Redes de computadoras");
  assert.deepEqual(modules[4].courses.map(([key]) => key), ["IL387", "IL388", "IL389"]);
  assert.equal(catalogCourse("IL390")?.name, "Optativa I");
});
