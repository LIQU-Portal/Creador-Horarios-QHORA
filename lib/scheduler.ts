export type Shift = "matutino" | "vespertino" | "mixto" | "sin-horario";

export type Meeting = {
  day: string;
  time: string;
  start: number;
  end: number;
  building: string;
  room: string;
  period?: string;
};

export type Section = {
  nrc: string;
  key: string;
  name: string;
  section: string;
  credits?: string;
  capacity: number;
  available: number;
  localAvailable?: number;
  liveAvailable?: number;
  missingSeats?: number;
  meetings: Meeting[];
  professors: string[];
  source?: "archivo" | "siiau" | "combinado";
};

export type SubjectResult = { key: string; name: string; sections: Section[] };

export type Combination = {
  id: number;
  sections: Section[];
  hasConflict: boolean;
  minimumSeats: number;
  gapMinutes: number;
  gapCount: number;
  activeDays: number;
  shift: Shift;
  uncertain: number;
};

export type TimeFilter = { mode: "todos" | Shift } | { mode: "personalizado"; start: number; end: number };
export type ProfessorFilter = Record<string, string[]>;

export type BuildOptions = {
  timeFilter?: TimeFilter;
  professors?: ProfessorFilter;
  requireSeats: boolean;
  avoidOverlaps: boolean;
  allowUnscheduled: boolean;
  fixedNrcs?: string[];
  maximum?: number;
};

const MORNING_LIMIT = 11 * 60;
const AFTERNOON_START = 13 * 60;

export function sectionProfessors(section: Section) {
  return section.professors.length ? section.professors : ["Por asignar"];
}

function fitsTime(section: Section, filter?: TimeFilter) {
  if (!filter) return true;
  switch (filter.mode) {
    case "sin-horario": return section.meetings.length === 0;
    case "matutino": return section.meetings.every((m) => m.start <= MORNING_LIMIT);
    case "vespertino": return section.meetings.every((m) => m.start >= AFTERNOON_START);
    case "personalizado": return filter.start < filter.end && section.meetings.every((m) => m.start >= filter.start && m.end <= filter.end);
    default: return true;
  }
}

export function sectionsConflict(a: Section, b: Section) {
  return a.meetings.some((left) => b.meetings.some((right) =>
    left.day === right.day && left.start < right.end && right.start < left.end,
  ));
}

export function combinationHasConflict(sections: Section[]) {
  for (let index = 0; index < sections.length; index += 1) {
    for (let other = index + 1; other < sections.length; other += 1) {
      if (sectionsConflict(sections[index], sections[other])) return true;
    }
  }
  return false;
}

export function classifyShift(sections: Section[]): Shift {
  const starts = sections.flatMap((section) => section.meetings.map((meeting) => meeting.start));
  if (starts.length === 0) return "sin-horario";
  if (starts.every((start) => start <= MORNING_LIMIT)) return "matutino";
  if (starts.every((start) => start >= AFTERNOON_START)) return "vespertino";
  return "mixto";
}

export function calculateCompactness(sections: Section[]) {
  const byDay = new Map<string, Meeting[]>();
  for (const meeting of sections.flatMap((section) => section.meetings)) {
    byDay.set(meeting.day, [...(byDay.get(meeting.day) ?? []), meeting]);
  }

  let gapMinutes = 0;
  let gapCount = 0;
  for (const meetings of byDay.values()) {
    const ordered = [...meetings].sort((left, right) => left.start - right.start || left.end - right.end);
    let latestEnd = ordered[0]?.end ?? 0;
    for (const meeting of ordered.slice(1)) {
      const gap = meeting.start - latestEnd;
      if (gap > 0) {
        gapMinutes += gap;
        gapCount += 1;
      }
      latestEnd = Math.max(latestEnd, meeting.end);
    }
  }
  return { gapMinutes, gapCount, activeDays: byDay.size };
}

export function buildCombinations(subjects: SubjectResult[], options: BuildOptions) {
  const maximum = options.maximum ?? 2500;
  const fixed = new Set((options.fixedNrcs ?? []).map((nrc) => nrc.trim()).filter(Boolean));
  const pending = subjects.filter((subject) => subject.sections.length === 0);
  const active = subjects.filter((subject) => subject.sections.length > 0);
  const blocked: SubjectResult[] = [];

  const choices = active.map((subject) => {
    const fixedForSubject = subject.sections.filter((section) => fixed.has(section.nrc));
    const base = fixedForSubject.length > 0 ? fixedForSubject : subject.sections;
    const professors = options.professors?.[subject.key];
    const usable = base.filter((section) =>
      (!professors || sectionProfessors(section).some((name) => professors.includes(name))) &&
      fitsTime(section, options.timeFilter) &&
      (!options.requireSeats || section.available > 0) &&
      (options.allowUnscheduled || section.meetings.length > 0),
    );
    if (usable.length === 0) blocked.push(subject);
    return usable.sort((left, right) => right.available - left.available);
  });

  if (active.length === 0 || choices.some((sections) => sections.length === 0)) {
    return { combinations: [] as Combination[], total: 0, limited: false, pending, blocked };
  }

  const combinations: Combination[] = [];
  const chosen: Section[] = [];
  let total = 0;
  let stoppedEarly = false;

  // A mixed schedule needs a start after 11:00 and a start before 13:00.
  // Discard impossible branches before enumerating every combination.
  const mode = options.timeFilter?.mode;
  const remaining = Array.from({ length: choices.length + 1 }, () => ({ early: false, late: false, minUnknown: 0, maxUnknown: 0 }));
  for (let i = choices.length - 1; i >= 0; i--) {
    const unknown = choices[i].filter((section) => !section.meetings.length).length;
    remaining[i] = {
      minUnknown: remaining[i + 1].minUnknown + Number(unknown === choices[i].length),
      maxUnknown: remaining[i + 1].maxUnknown + Number(unknown > 0),
      early: remaining[i + 1].early || choices[i].some((s) => s.meetings.some((m) => m.start < AFTERNOON_START)),
      late: remaining[i + 1].late || choices[i].some((s) => s.meetings.some((m) => m.start > MORNING_LIMIT)),
    };
  }

  function visit(index: number, unknownLeft: number, early = false, late = false) {
    if (unknownLeft < remaining[index].minUnknown || unknownLeft > remaining[index].maxUnknown) return;
    const canStartEarly = early || remaining[index].early;
    const canStartLate = late || remaining[index].late;
    if ((mode === "mixto" || mode === "matutino") && !canStartEarly) return;
    if ((mode === "mixto" || mode === "vespertino") && !canStartLate) return;
    if (combinations.length >= maximum) {
      stoppedEarly = true;
      return;
    }
    if (index === choices.length) {
      total += 1;
      const compactness = calculateCompactness(chosen);
      combinations.push({
        id: total,
        sections: [...chosen],
        hasConflict: combinationHasConflict(chosen),
        minimumSeats: Math.min(...chosen.map((section) => section.available)),
        shift: classifyShift(chosen),
        uncertain: chosen.filter((section) => section.meetings.length === 0).length,
        ...compactness,
      });
      return;
    }

    for (const candidate of choices[index]) {
      if (options.avoidOverlaps && chosen.some((selected) => sectionsConflict(selected, candidate))) continue;
      chosen.push(candidate);
      visit(index + 1, unknownLeft - Number(candidate.meetings.length === 0),
        early || candidate.meetings.some((m) => m.start < AFTERNOON_START),
        late || candidate.meetings.some((m) => m.start > MORNING_LIMIT),
      );
      chosen.pop();
      if (stoppedEarly) return;
    }
  }

  // Un grupo sin horas no debe ganar por aparentar menos huecos.
  // Buscar primero horarios completos evita que el límite los deje fuera.
  for (let unknown = remaining[0].minUnknown; unknown <= remaining[0].maxUnknown && !stoppedEarly; unknown++) {
    visit(0, unknown);
  }
  combinations.sort((left, right) =>
    left.uncertain - right.uncertain ||
    left.gapMinutes - right.gapMinutes ||
    left.gapCount - right.gapCount ||
    left.activeDays - right.activeDays ||
    right.minimumSeats - left.minimumSeats,
  );

  return { combinations, total, limited: stoppedEarly, pending, blocked };
}

