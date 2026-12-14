import { sectionProfessors, type ProfessorFilter, type SubjectResult, type TimeFilter } from "../lib/scheduler";

const modes = [
  ["todos", "Todos", "Sin restricciones de hora."],
  ["matutino", "Matutino", "La última clase empieza a las 11:00 o antes."],
  ["vespertino", "Vespertino", "La primera clase empieza a las 13:00 o después."],
  ["mixto", "Mixto", "Combina mañana y tarde o incluye inicios después de las 11:00 y antes de las 13:00."],
  ["personalizado", "Personalizado", "Cada clase debe empezar y terminar dentro del rango."],
  ["sin-horario", "Sin horario", "Solo secciones pendientes de horario."],
] as const;

export type FilterSettings = {
  mode: TimeFilter["mode"];
  from: string;
  to: string;
  professors: ProfessorFilter;
};

export const defaultSettings: FilterSettings = { mode: "todos", from: "07:00", to: "21:00", professors: {} };

function minutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

export function timeFilter({ mode, from, to }: FilterSettings): TimeFilter {
  return mode === "personalizado" ? { mode, start: minutes(from), end: minutes(to) } : { mode };
}

export function ScheduleFilters({ subjects, settings, onChange }: {
  subjects: SubjectResult[];
  settings: FilterSettings;
  onChange: (settings: FilterSettings) => void;
}) {
  const { mode, from, to, professors } = settings;
  const options = subjects.filter((subject) => subject.sections.length).map((subject) => ({
    key: subject.key, name: subject.name,
    names: [...new Set(subject.sections.flatMap(sectionProfessors))].sort((a, b) => a.localeCompare(b, "es")),
  }));
  const count = options.filter(({ key }) => professors[key] !== undefined).length;
  function toggle(key: string, name: string, all: string[]) {
    const current = professors[key] ?? all;
    const names = current.includes(name) ? current.filter((n) => n !== name) : [...current, name];
    const next = { ...professors, [key]: names };
    if (all.every((n) => names.includes(n))) delete next[key];
    onChange({ ...settings, professors: next });
  }
  return <div className="schedule-filters">
    <fieldset>
      <legend>Turno y horario</legend>
      <div className="shift-tabs">
        {modes.map(([value, label]) => <button key={value} aria-pressed={mode === value}
          onClick={() => onChange({ ...settings, mode: value })}>{label}</button>)}
      </div>
      {mode === "personalizado" && <div className="custom-range">
        <label>Desde<input type="time" required value={from} onChange={(e) => onChange({ ...settings, from: e.target.value })} /></label>
        <label>Hasta<input type="time" required value={to} onChange={(e) => onChange({ ...settings, to: e.target.value })} /></label>
        {(!from || !to || from >= to) && <span role="alert">Elige una hora final posterior a la inicial.</span>}
      </div>}
      <p>{modes.find(([value]) => value === mode)?.[2]}</p>
    </fieldset>
    <details className="professor-picker">
      <summary>Profesores por materia <span>{count ? `${count} con filtro` : "Todos"}</span></summary>
      {options.length === 0 ? <p>Carga la oferta para ver los profesores disponibles.</p> : <>
        <p>Todos están seleccionados al cargar la oferta. Desmarca los que quieras excluir. Deja al menos uno por materia.</p>
        {count > 0 && <button onClick={() => onChange({ ...settings, professors: {} })}>Seleccionar todos los profesores</button>}
        <div className="professor-options">
          {options.map(({ key, name, names }) => <fieldset key={key}>
            <legend>{key} · {name}</legend>
            {names.map((professor) => <label key={professor}>
              <input type="checkbox" checked={professors[key]?.includes(professor) ?? true} onChange={() => toggle(key, professor, names)} />
              {professor}
            </label>)}
            {professors[key]?.length === 0 && <p role="alert">Selecciona al menos un profesor.</p>}
          </fieldset>)}
        </div>
      </>}
    </details>
  </div>;
}
