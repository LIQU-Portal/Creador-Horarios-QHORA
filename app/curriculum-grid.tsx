import { useState } from "react";
import { programs, type Course, type Program } from "../lib/curriculum";

export function CurriculumGrid({ program, selected, block, disabled, onToggle }: {
  program: Program;
  selected: string[];
  block: string | null;
  disabled: boolean;
  onToggle: (keys: string[], block?: string | null) => void;
}) {
  const { semesters, areas, name, modules } = programs[program];
  const [visible, setVisible] = useState("I");
  const chosen = new Set(selected);
  const active = semesters.find((term) => term.number === block && term.courses.every(([key]) => chosen.has(key)));
  const courses = [...semesters, ...modules].flatMap((group) => group.courses).filter(([key]) => chosen.has(key));

  function courseButton([key, title, credits, area]: Course) {
    return <button key={key} className="course" disabled={disabled}
      data-area={area} aria-pressed={chosen.has(key)} onClick={() => onToggle([key])}>
      <strong>{key}</strong>
      <span>{title}</span>
      <small>{credits} cr.</small>
    </button>;
  }

  return <div className="curriculum">
    <div className="curriculum-summary">
      <div className="curriculum-count" aria-live="polite">
        <strong>{courses.length} {courses.length === 1 ? "materia" : "materias"} de la malla</strong>
        <span>{courses.reduce((sum, course) => sum + course[2], 0)} créditos</span>
      </div>
      <p aria-live="polite">{active
      ? `Toca de nuevo «Semestre ${active.number}» para cambiar de bloque. Puedes añadir materias individuales de otros semestres.`
      : "Toca el encabezado para elegir un semestre completo o selecciona materias de distintos semestres."}</p>
    </div>
    <div className="semester-nav" role="group" aria-label="Ver semestre">
      {semesters.map(({ number, courses }) => <button key={number} aria-label={`Ver semestre ${number}`}
        aria-pressed={visible === number} data-selected={courses.some(([key]) => chosen.has(key))}
        onClick={() => setVisible(number)}>{number}</button>)}
    </div>
    <div className="curriculum-scroll" tabIndex={0} role="region" aria-label={`Semestres de ${name}`}>
      <div className="curriculum-grid">
        {semesters.map(({ number, courses, activities }, i) => {
          const keys = courses.map(([key]) => key);
          const count = keys.filter((key) => chosen.has(key)).length;
          return <section className="semester" key={number} data-visible={visible === number}>
            <button className="semester-heading" disabled={disabled || (!!active && active.number !== number)}
              onClick={() => onToggle(keys, count === keys.length ? null : number)}
              aria-pressed={count === keys.length || (count > 0 ? "mixed" : false)}>
              Semestre {number}
              <small>{count} de {keys.length}</small>
            </button>
            {courses.map(courseButton)}
            {program === "LIQU" && i >= 6 && [1, 2].map((module) => <div className="course-module" key={module} style={{ gridRow: 5 + module }}>
              Módulo {module}<span>UA {i - 5} por elegir</span>
            </div>)}
            {program === "ICOM" && i >= 5 && i <= 7 && <a className="course-module" href="#modulos"
              onClick={() => document.getElementById("modulos")?.setAttribute("open", "")}>Elegir módulos · UA {i - 4} ↓</a>}
            {activities && <div className="course-activities">{activities.map((label) => <span key={label}>{label}</span>)}</div>}
          </section>;
        })}
      </div>
    </div>
    {modules.length > 0 && <details className="module-picker" id="modulos">
      <summary>Módulos, optativas y formación integral</summary>
      <p>Elige las materias de tu trayectoria por separado. Las tres unidades de cada módulo corresponden a los semestres VI, VII y VIII.</p>
      {modules.map(({ name, courses }) => <section key={name}>
        <h4>{name}</h4><div>{courses.map(courseButton)}</div>
      </section>)}
    </details>}
    <div className="area-key">{Object.entries(areas).map(([area, label]) => <span key={area} data-area={area}>{label}</span>)}</div>
    {program === "LIQU" && <p>Para los módulos por elegir, agrega las claves en «Claves o NRC».</p>}
  </div>;
}
