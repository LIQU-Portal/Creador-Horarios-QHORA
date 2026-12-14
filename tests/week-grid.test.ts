import assert from "node:assert/strict";
import test from "node:test";
import { weekGrid, formatClock } from "../lib/week-grid.ts";

function meeting(start: number, end: number, day = "L") {
  return { start, end, day, building: "", room: "", time: "" };
}

test("comparte el eje horario y reparte traslapes sin mover las clases de hora", () => {
  const grid = weekGrid([{
    key: "A", nrc: "1", section: "1", name: "Materia", capacity: 20, available: 2, professors: [],
    meetings: [meeting(720, 780), meeting(420, 535), meeting(480, 570), meeting(535, 600), meeting(720, 795, "I")],
  }]);
  assert.deepEqual(grid.hours.map(formatClock), ["07:00", "08:00", "09:00", "10:00", "11:00", "12:00", "13:00"]);
  assert.equal(grid.end, 840);
  assert.deepEqual(grid.days[0].blocks.map((b) => [b.meeting.start, b.lane, b.lanes]), [[420,0,2],[480,1,2],[535,0,2],[720,0,1]]);
  assert.equal(grid.days[1].blocks.length, 0);
  assert.equal(grid.days[2].blocks[0].meeting.start, 720);
  assert.equal(weekGrid([]).hours.length, 0);
});
