import type { Meeting, Section } from "./scheduler";

export const DAYS = ["L", "M", "I", "J", "V", "S"];
export const DAY_LABELS: Record<string, string> = { L: "Lunes", M: "Martes", I: "Miércoles", J: "Jueves", V: "Viernes", S: "Sábado" };

export function formatClock(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

// The shortest label fits one line in a six-day phone grid.
const courseLabels: Record<string, [string, string]> = {
  I6921: ["QG I", "Quím. Gen. I"],
  I6922: ["LQG I", "Lab. QG I"],
  I7501: ["LEQ I", "Lab. EQ I"],
  V7681: ["Fund. Q", "Fund. Quím."],
  V3684: ["Induc.", "Induc. Univ."],
  IG738: ["Precál.", "Precál."],
  V7682: ["E. Mol.", "Estr. Mol."],
  V2455: ["Global", "Prob. glob."],
  IL340: ["Física", "Fund. Física"],
  V7832: ["Disol.", "Quím. disol."],
  IB056: ["Álg.", "Álg. lineal"],
  V0710: ["Cálc.", "Cálc. D.I."],
  V7838: ["HC sat.", "Hidroc. sat."],
  V3686: ["Hist.", "Hist. tecn."],
  V7841: ["Equil.", "Equil. quím."],
  V7840: ["Crist.", "Estr. crist."],
  V7839: ["Purif.", "Aisl. y purif."],
  V7843: ["HC ins.", "Hidroc. insat."],
  V7842: ["Ác-Bas", "Ácido base"],
  V7833: ["Q. Fís.", "Quím. física"],
  V7844: ["Elem.", "Elem. repr."],
  V7845: ["Carb.", "Comp. carb."],
  V7846: ["Activ.", "Activ. reacc."],
  V7835: ["Sust.", "Cien. sust."],
  V7847: ["Redox", "Quím. redox"],
  V7848: ["Fases", "Fases y cin."],
  V7850: ["Cuánt.", "Quím. cuánt."],
  V7849: ["Coord.", "Quím. coord."],
  V3635: ["Adm.", "Adm. neg."],
  V7853: ["Mét. E.", "Mét. espect."],
  V7852: ["Elec. Q", "Elec. quím."],
  V7854: ["Espec.", "Fund. espect."],
  V0733: ["Prot.", "Sem. prot."],
  V7851: ["Q. Bio.", "Quím. biol."],
  V7836: ["Innov.", "Innov. tecn."],
  V7856: ["Sep.", "Sep. anal."],
  V7861: ["Lab D", "Lab. diseño"],
  V7855: ["Carac.", "Carac. org."],
  V7857: ["Quimiom.", "Quimiom."],
  V5926: ["Lab C", "Lab. constr."],
  V0734: ["Desar.", "Sem. des."],
  V7858: ["Sínt.", "Sínt. coord."],
  V7860: ["Eval.", "Eval. anal."],
  V5927: ["Lab P", "Lab. prueb."],
  V0735: ["Com.", "Sem. com."],
  V7859: ["Matric.", "Anál. matr."],
};

export function courseLabel(key: string, name: string): [string, string] {
  if (Object.hasOwn(courseLabels, key)) return courseLabels[key];
  const words = name.toLocaleLowerCase("es").split(/[^\p{L}\d]+/u)
    .filter((word) => word && !["de", "del", "la", "las", "los", "en", "y"].includes(word));
  if (!words.length) return ["S/N", "S/N"];
  const short = words.map((word) => {
    if (/^[ivx]+$/.test(word)) return word.toUpperCase();
    const title = word[0].toUpperCase() + word.slice(1);
    return title.length > 6 ? title.slice(0, 4) + "." : title;
  });
  if (short.length === 1) return [short[0], short[0]];
  const suffix = /^[IVX\d]+$/.test(short[short.length - 1]) ? short.pop() : "";
  const compact = short.length > 1 ? short.map((word) => word[0]).slice(0, 4).join("") : short[0];
  return [[compact, suffix].join(" ").trim(), [...short.slice(0, 2), suffix].join(" ").trim()];
}

const SUBJECT_TONES = [
  { color: "#5630a8", background: "#eee9fb" },
  { color: "#16738a", background: "#e3f5f7" },
  { color: "#a43b76", background: "#fde9f4" },
  { color: "#1c7958", background: "#e5f5ef" },
  { color: "#a45c08", background: "#fff2d8" },
  { color: "#2855a0", background: "#e5efff" },
  { color: "#9b3f55", background: "#fde8ef" },
  { color: "#526514", background: "#eff6d9" },
];

type Block = { tone: typeof SUBJECT_TONES[number]; section: Section; meeting: Meeting; lane: number; lanes: number };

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
  const blocks = sections.flatMap((section, index) => section.meetings
    .filter((m) => m.end > m.start && DAYS.includes(m.day))
    .map((meeting) => ({ section, meeting, lane: 0, lanes: 1, tone: SUBJECT_TONES[index % SUBJECT_TONES.length] })));
  const start = blocks.length ? Math.floor(Math.min(...blocks.map((b) => b.meeting.start)) / 60) * 60 : 0;
  const end = blocks.length ? Math.ceil(Math.max(...blocks.map((b) => b.meeting.end)) / 60) * 60 : 0;
  const hours = Array.from({ length: (end - start) / 60 }, (_, i) => start + i * 60);
  const days = DAYS.map((day) => ({
    day, blocks: positionDay(blocks.filter((b) => b.meeting.day === day)),
  }));
  return { start, end, hours, days };
}
