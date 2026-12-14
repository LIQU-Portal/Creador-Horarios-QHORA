import { useState } from "react";
import { areas, curriculum } from "../lib/curriculum";

export function CurriculumGrid({ selected, disabled, onToggle }: {
  selected: string[];
  disabled: boolean;
  onToggle: (keys: string[]) => void;
}) {
  const chosen = new Set(selected);
  const [block, setBlock] = useState<string | null>(null);
  // Only a header click starts a block. Manually completing a semester is unrestricted.
  const active = curriculum.find((term) => term.number === block && term.courses.every(([key]) => chosen.has(key)));
  if (block && !active) setBlock(null);
  const courses = curriculum.flatMap((term) => term.courses).filter(([key]) => chosen.has(key));
  return <div className="curriculum">
    <div className="curriculum-intro">
      <div>
        <h3>Malla LIQI</h3>
        <p aria-live="polite">{active
          ? `Seleccionaste el semestre ${active.number}. Toca su encabezado para quitarlo antes de elegir otro bloque.`
          : "Toca el encabezado para seleccionar un semestre completo a la vez."} Puedes agregar materias individuales de cualquier semestre.</p>
      </div>
      <div className="curriculum-count" aria-live="polite">
        <strong>{courses.length} {courses.length === 1 ? "materia" : "materias"} de la malla</strong>
        <span>{courses.reduce((sum, course) => sum + course[2], 0)} créditos</span>
      </div>
    </div>
    <div className="curriculum-scroll" tabIndex={0} role="region" aria-label="Semestres de la Licenciatura en Química">
      <div className="curriculum-grid">
        {curriculum.map(({ number, courses, activities }, i) => {
          const keys = courses.map(([key]) => key);
          const count = keys.filter((key) => chosen.has(key)).length;
          return <section className="semester" key={number}>
            <button className="semester-heading" disabled={disabled || (!!active && active.number !== number)}
              onClick={() => {
                setBlock(count === keys.length ? null : number);
                onToggle(keys);
              }}
              aria-pressed={count === keys.length || (count > 0 ? "mixed" : false)}>
              Semestre {number}
              <small>{count} de {keys.length}</small>
            </button>
            {courses.map(([key, name, credits, area]) => <button key={key} className="course" disabled={disabled}
              data-area={area} aria-pressed={chosen.has(key)} onClick={() => onToggle([key])}>
              <strong>{key}</strong>
              <span>{name}</span>
              <small>{credits} cr.</small>
            </button>)}
            {i >= 6 && [1, 2].map((module) => <div className="course-module" key={module} style={{ gridRow: 5 + module }}>
              Módulo {module}<span>UA {i - 5} por elegir</span>
            </div>)}
            {activities && <div className="course-activities">{activities.map((label) => <span key={label}>{label}</span>)}</div>}
          </section>;
        })}
      </div>
    </div>
    <div className="area-key">{Object.entries(areas).map(([area, name]) => <span key={area} data-area={area}>{name}</span>)}</div>
    <p>Las claves se agregan al campo «Claves o NRC». Los módulos y actividades sin clave son informativos. Puedes agregar sus claves manualmente cuando las conozcas.</p>
  </div>;
}
