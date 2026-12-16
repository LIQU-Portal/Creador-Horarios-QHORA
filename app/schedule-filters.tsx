import { catalogCourse } from "../lib/curriculum";
import { type FilterSettings, type ProfessorOption } from "../lib/filters";

const modes = [
  ["todos", "Cualquier turno", "Sin restricciones de hora."],
  ["matutino", "Matutino", "La última clase empieza a las 11:00 o antes."],
  ["vespertino", "Vespertino", "La primera clase empieza a las 13:00 o después."],
  ["mixto", "Mixto", "Combina mañana y tarde o incluye clases al mediodía."],
  ["personalizado", "Personalizado", "Cada clase debe empezar y terminar dentro del rango."],
] as const;

export function ScheduleFilters({ settings, onChange, options, loading, onOpen, hasSelection, selectionId }: {
  settings: FilterSettings;
  onChange: (settings: FilterSettings) => void;
  options: ProfessorOption[];
  loading: boolean;
  onOpen: () => void;
  hasSelection: boolean;
  selectionId: string;
}) {
  const { mode, from, to, professors, avoidOverlaps, pendingHours } = settings;
  const count = options.filter(({ key }) => professors[key] !== undefined).length;
  const onlyPending = pendingHours === "only";
  function choose(key: string, selected: string[], all: string[]) {
    const next = { ...professors, [key]: selected };
    if (all.every((name) => selected.includes(name))) delete next[key];
    onChange({ ...settings, professors: next });
  }

  return <div className="schedule-filters">
    <fieldset>
      <legend>¿Qué turno prefieres?</legend>
      <div className="shift-tabs">
        {modes.map(([value, label]) => <button key={value} aria-pressed={!onlyPending && mode === value}
          onClick={() => onChange({ ...settings, mode: value, pendingHours: onlyPending ? "include" : pendingHours })}>{label}</button>)}
      </div>
      <p aria-live="polite">{onlyPending ? "Solo grupos sin horario. Elige un turno para volver a incluir clases con horario." : modes.find(([value]) => value === mode)?.[2]}</p>
      {!onlyPending && mode === "personalizado" && <div className="custom-range">
        <label>Desde<input type="time" required value={from} onChange={(e) => onChange({ ...settings, from: e.target.value })} /></label>
        <label>Hasta<input type="time" required value={to} onChange={(e) => onChange({ ...settings, to: e.target.value })} /></label>
      </div>}
    </fieldset>

    <details className="professor-picker" key={selectionId} onToggle={(event) => {
      if (event.currentTarget.open && hasSelection && !loading) onOpen();
    }}>
      <summary>Profesores por materia <span>{loading ? "Cargando…" : count ? `${count} con filtro` : "Todos"}</span></summary>
      {loading ? <p role="status">Consultando profesores en SIIAU…</p>
        : !hasSelection ? <p>Elige tus materias en el paso 1 para ver los profesores.</p>
        : options.length === 0 ? <p>Sin profesores disponibles. Revisa la oferta del ciclo y centro elegidos.</p>
        : <>
          <p>Todos están seleccionados de inicio. Abre una materia para cambiar la selección.</p>
          {count > 0 && <button onClick={() => onChange({ ...settings, professors: {} })}>Restablecer todos los profesores</button>}
          <div className="professor-options">
            {options.map(({ key, name, names }) => {
              const selected = professors[key] ?? names;
              return <details key={key}>
                <summary>{key} · {catalogCourse(key)?.name || name}
                  <span>{selected.length} de {names.length}</span>
                </summary>
                <div className="professor-actions">
                  <button onClick={() => choose(key, names, names)}>Seleccionar todos</button>
                  <button onClick={() => choose(key, [], names)}>Desmarcar todos</button>
                </div>
                <div className="professor-names">
                  {names.map((professor) => <label key={professor}>
                    <input type="checkbox" checked={selected.includes(professor)} onChange={(event) => choose(key,
                      event.target.checked ? [...selected, professor] : selected.filter((item) => item !== professor), names)} />
                    {professor}
                  </label>)}
                </div>
              </details>;
            })}
          </div>
        </>}
    </details>

    <details className="advanced-rules">
      <summary>Más opciones {(!avoidOverlaps || pendingHours !== "include") && <span>Personalizadas</span>}</summary>
      <div>
        <label><input type="checkbox" checked={avoidOverlaps} onChange={() => onChange({ ...settings, avoidOverlaps: !avoidOverlaps })} />Evitar traslapes</label>
        <label>Grupos sin horario
          <select value={pendingHours} onChange={(e) => onChange({ ...settings, pendingHours: e.target.value as FilterSettings["pendingHours"] })}>
            <option value="include">Incluir al final</option>
            <option value="exclude">Excluir</option>
            <option value="only">Ver solo estos grupos</option>
          </select>
        </label>
      </div>
    </details>
  </div>;
}
