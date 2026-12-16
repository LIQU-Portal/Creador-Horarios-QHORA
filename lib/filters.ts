import { sectionProfessors, type ProfessorFilter, type SubjectResult, type TimeFilter } from "./scheduler.ts";

export type FilterSettings = {
  mode: Exclude<TimeFilter["mode"], "sin-horario">;
  from: string;
  to: string;
  professors: ProfessorFilter;
  avoidOverlaps: boolean;
  pendingHours: "include" | "exclude" | "only";
};

export const defaultSettings: FilterSettings = {
  mode: "todos", from: "07:00", to: "21:00", professors: {}, avoidOverlaps: true, pendingHours: "include",
};

export type ProfessorOption = { key: string; name: string; names: string[] };

export function professorOptions(subjects: SubjectResult[]): ProfessorOption[] {
  return subjects.filter((subject) => subject.sections.length).map((subject) => ({
    key: subject.key, name: subject.name,
    names: [...new Set(subject.sections.flatMap(sectionProfessors))].sort((a, b) => a.localeCompare(b, "es")),
  }));
}

export function filterIssue({ mode, from, to, professors, pendingHours }: FilterSettings, options: ProfessorOption[]) {
  if (pendingHours !== "only" && mode === "personalizado" && (!from || !to || from >= to)) {
    return "Elige una hora final posterior a la inicial.";
  }
  const empty = options.find(({ key, names }) => professors[key] && !names.some((name) => professors[key].includes(name)));
  return empty ? `Elige al menos un profesor para ${empty.key} en Reglas.` : "";
}

function minutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

export function timeFilter({ mode, from, to, pendingHours }: FilterSettings): TimeFilter {
  if (pendingHours === "only") return { mode: "sin-horario" };
  return mode === "personalizado" ? { mode, start: minutes(from), end: minutes(to) } : { mode };
}
