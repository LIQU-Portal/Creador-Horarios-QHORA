import type { Meeting, Section } from "./scheduler";

export const DAYS = ["L", "M", "I", "J", "V", "S"];
export const DAY_LABELS: Record<string, string> = { L: "Lunes", M: "Martes", I: "Miércoles", J: "Jueves", V: "Viernes", S: "Sábado" };

export function formatClock(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

type Block = { section: Section; meeting: Meeting; lane: number; lanes: number };

function positionDay(blocks: Block[]) {
  blocks.sort((a, b) => a.meeting.start - b.meeting.start || a.meeting.end - b.meeting.end);
  const ends: number[] = [];
  let groupStart = 0;
  function finishGroup(end: number) {
    for (let i = groupStart; i < end; i++) blocks[i].lanes = ends.length;
    groupStart = end;
    ends.length = 0;
  }
  blocks.forEach((block, index) => {
    if (ends.every((end) => end <= block.meeting.start)) finishGroup(index);
    const free = ends.findIndex((end) => end <= block.meeting.start);
    block.lane = free < 0 ? ends.length : free;
    ends[block.lane] = block.meeting.end;
  });
  finishGroup(blocks.length);
  return blocks;
}

export function weekGrid(sections: Section[]) {
  const blocks = sections.flatMap((section) => section.meetings
    .filter((m) => m.end > m.start && DAYS.includes(m.day))
    .map((meeting) => ({ section, meeting, lane: 0, lanes: 1 })));
  const start = blocks.length ? Math.floor(Math.min(...blocks.map((b) => b.meeting.start)) / 60) * 60 : 0;
  const end = blocks.length ? Math.ceil(Math.max(...blocks.map((b) => b.meeting.end)) / 60) * 60 : 0;
  const hours = Array.from({ length: (end - start) / 60 }, (_, i) => start + i * 60);
  const days = DAYS.map((day) => ({
    day, blocks: positionDay(blocks.filter((b) => b.meeting.day === day)),
  }));
  return { start, end, hours, days };
}
