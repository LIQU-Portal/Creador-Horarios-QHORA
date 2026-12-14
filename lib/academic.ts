export const EXAMPLE_SUBJECT_KEYS = "I6921\nI6922\nI7501";

export const UNIVERSITY_CENTERS = [
  { value: "D", acronym: "CUCEI" },
  { value: "A", acronym: "CUAAD" },
  { value: "B", acronym: "CUCBA" },
  { value: "C", acronym: "CUCEA" },
  { value: "E", acronym: "CUCS" },
  { value: "F", acronym: "CUCSH" },
  { value: "4", acronym: "CUGDL" },
  { value: "G", acronym: "CUALTOS" },
  { value: "6", acronym: "CUCHAPALA" },
  { value: "H", acronym: "CUCIÉNEGA" },
  { value: "I", acronym: "CUCOSTA" },
  { value: "J", acronym: "CUCSUR" },
  { value: "U", acronym: "CULAGOS" },
  { value: "N", acronym: "CUNORTE" },
  { value: "K", acronym: "CUSUR" },
  { value: "3", acronym: "CUTLAJOMULCO" },
  { value: "5", acronym: "CUTLAQUEPAQUE" },
  { value: "Z", acronym: "CUTONALÁ" },
  { value: "M", acronym: "CUVALLES" },
  { value: "O", acronym: "CUCEI · VALLES" },
  { value: "P", acronym: "CUCSUR · VALLES" },
  { value: "Q", acronym: "CUCEI · NORTE" },
  { value: "R", acronym: "CUALTOS · NORTE" },
  { value: "S", acronym: "CUCOSTA · NORTE" },
  { value: "T", acronym: "SEDE TLAJOMULCO" },
  { value: "W", acronym: "CUCEA · VALLE" },
  { value: "X", acronym: "UDGVIRTUAL" },
  { value: "Y", acronym: "INCORPORADAS" },
] as const;

const localDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit",
});

function calendarDate(date: Date) {
  const parts = Object.fromEntries(localDate.formatToParts(date).map(({ type, value }) => [type, Number(value)]));
  return { year: parts.year, monthDay: parts.month * 100 + parts.day };
}

export function currentAcademicCycle(date = new Date()) {
  const { year, monthDay } = calendarDate(date);
  if (monthDay >= 1130) return `${year + 1}A`;
  return `${year}${monthDay >= 430 ? "B" : "A"}`;
}

export function toSiiauCycle(cycle: string): string {
  const normalized = cycle.trim().toUpperCase();
  const readable = normalized.match(/^(\d{4})(A|B)$/);
  if (readable) return `${readable[1]}${readable[2] === "A" ? "10" : "20"}`;
  return /^\d{6}$/.test(normalized) ? normalized : toSiiauCycle(currentAcademicCycle());
}

export function academicCycles(date = new Date()) {
  const { year } = calendarDate(date);
  return [year + 1, year, year - 1, year - 2].flatMap((y) => [`${y}B`, `${y}A`]);
}
