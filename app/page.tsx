"use client";

import Image from "next/image";
import { useId, useMemo, useRef, useState } from "react";
import { academicCycles, toSiiauCycle, currentAcademicCycle, EXAMPLE_SUBJECT_KEYS, UNIVERSITY_CENTERS } from "../lib/academic";
import { downloadSchedulesCsv, downloadSchedulesPdf, downloadSchedulesPng } from "../lib/export-schedules";
import { mergeSubjects, normalizeRows, parseCsv, rowsToObjects, type RawRow } from "../lib/normalize-offer";
import { DAY_LABELS, formatClock, weekGrid } from "../lib/week-grid";
import { defaultSettings, ScheduleFilters, timeFilter } from "./schedule-filters";
import { buildCombinations, type Combination, type Shift, type SubjectResult } from "../lib/scheduler";

type SourceMode = "sheet" | "file" | "manual";
type OfferResponse = { cycle?: string; center?: string; queriedAt?: string; subjects: SubjectResult[]; warnings?: string[]; sheet?: string };

const PAGE_SIZE = 5;
const SUBJECT_TONES = [
  { color: "#5630a8", background: "#eee9fb" },
  { color: "#16738a", background: "#e3f5f7" },
  { color: "#a43b76", background: "#fde9f4" },
  { color: "#1c7958", background: "#e5f5ef" },
  { color: "#a45c08", background: "#fff2d8" },
  { color: "#9b3f55", background: "#fde8ef" },
];

function subjectTone(key: string) {
  const index = [...key].reduce((total, character) => total + character.charCodeAt(0), 0) % SUBJECT_TONES.length;
  return SUBJECT_TONES[index];
}

function parseManual(value: string) {
  const tokens = [...new Set(value.toUpperCase().split(/[\s,;]+/).map((token) => token.trim()).filter(Boolean))];
  return {
    keys: tokens.filter((token) => /^[A-Z]{1,3}\d{3,5}$/.test(token)),
    nrcs: tokens.filter((token) => /^\d{3,7}$/.test(token)),
    invalid: tokens.filter((token) => !/^[A-Z]{1,3}\d{3,5}$/.test(token) && !/^\d{3,7}$/.test(token)),
  };
}
function shiftLabel(shift: Shift) {
  return ({ matutino: "Matutino", vespertino: "Vespertino", mixto: "Mixto", "sin-horario": "Sin horario" })[shift];
}

function CuantitoMessage({ children, tone = "normal" }: { children: React.ReactNode; tone?: "normal" | "warning" }) {
  return <div className={`cuantito-message ${tone}`}><Image src="/cuantito.png" alt="Cuantito, asistente del Creador de Horarios de Lic. Química" width={86} height={86} /><p>{children}</p></div>;
}

function ScheduleCard({ combination, number, pending, selected, onSelect }: { combination: Combination; number: number; pending: SubjectResult[]; selected: boolean; onSelect: () => void }) {
  const grid = weekGrid(combination.sections);
  const cardId = useId();
  const missing = combination.sections.reduce((total, section) => total + (section.missingSeats ?? 0), 0);

  return <article className="schedule-card">
    <div className="schedule-heading">
      <div><span className="eyebrow">Propuesta {number}</span><h3>{shiftLabel(combination.shift)} · {combination.activeDays} días</h3></div>
      <div className="badges">
        <span className={`badge shift-${combination.shift}`}>{shiftLabel(combination.shift)}</span>
        <span className="badge compact">{combination.gapMinutes === 0 ? "Sin huecos" : `${combination.gapCount} hueco${combination.gapCount === 1 ? "" : "s"} · ${combination.gapMinutes} min`}</span>
        <span className={combination.minimumSeats > 0 ? "badge success" : "badge danger"}>Mínimo {combination.minimumSeats} cupos</span>
        {missing > 0 && <span className="badge warning">{missing} faltantes</span>}
        {combination.hasConflict && <span className="badge danger">Con traslape</span>}
      </div>
    </div>
    {grid.hours.length > 0 && <div className="week-scroll" tabIndex={0} role="region" aria-label={`Horario semanal de la propuesta ${number}`}>
      <div className="week-grid">
        <div className="hour-axis">
          <h4>Hora</h4>
          {grid.hours.map((hour) => <div key={hour}>{formatClock(hour)}</div>)}
          <span>{formatClock(grid.end)}</span>
        </div>
        {grid.days.map(({ day, blocks }) => <section className="day-column" key={day}>
          <h4>{DAY_LABELS[day]}</h4>
          <div className="day-track">
            {blocks.map(({ section, meeting, lane, lanes }, index) => {
              const time = `${formatClock(meeting.start)}–${formatClock(meeting.end)}`;
              const location = [meeting.building, meeting.room].filter(Boolean).join(" ") || "Aula pendiente";
              const tone = subjectTone(section.key);
              const detailId = `${cardId}-${day}-${index}`;
              const duration = meeting.end - meeting.start;
              return <div key={index}>
                <button className="class-block" popoverTarget={detailId}
                  aria-label={`${section.name}, ${DAY_LABELS[day]} ${time}, ver detalles`}
                  style={{
                    top: `${100 * (meeting.start - grid.start) / (grid.end - grid.start)}%`,
                    height: `${100 * (meeting.end - meeting.start) / (grid.end - grid.start)}%`,
                    left: `${100 * lane / lanes}%`, width: `${100 / lanes}%`,
                    borderColor: tone.color, background: tone.background,
                  }}>
                  <strong style={{ color: tone.color }}>{section.key}{lanes === 1 && ` · ${section.section}`}</strong>
                  {duration >= 28 && <span>{time}</span>}
                  {duration >= 38 && <small>{location}</small>}
                  {duration >= 50 && <small>NRC {section.nrc}</small>}
                  {duration >= 90 && <small className="subject-name">{section.name}</small>}
                  {duration >= 105 && <small>{section.professors.join(", ")}</small>}
                </button>
                <div popover="auto" id={detailId} className="class-info">
                  <button popoverTarget={detailId} popoverTargetAction="hide" aria-label="Cerrar detalles">×</button>
                  <strong>{section.key} · {section.name}</strong>
                  <p>{DAY_LABELS[day]} · {time} · {location}</p>
                  <p>{section.professors.join(", ") || "Profesor por asignar"}</p>
                  <p>Sección {section.section} · NRC {section.nrc} · {section.available} lugares</p>
                </div>
              </div>;
            })}
          </div>
        </section>)}
      </div>
    </div>}
    {(combination.uncertain > 0 || pending.length > 0) && <div className="pending-strip">
      {combination.sections.filter((section) => section.meetings.length === 0).map((section) => <span key={section.nrc}><strong>{section.key}</strong> sin horario · NRC {section.nrc}</span>)}
      {pending.map((subject) => <span key={subject.key}><strong>{subject.key}</strong> pendiente · sin oferta publicada</span>)}
    </div>}
    <details><summary>Ver secciones y comparación de cupos</summary><div className="section-detail-grid">
      {combination.sections.map((section) => <div key={section.nrc}><strong>{section.key} · {section.name} · {section.section}</strong><span>NRC {section.nrc} · {section.available} disponibles</span><span>{section.localAvailable !== undefined && section.liveAvailable !== undefined ? `Archivo ${section.localAvailable} · SIIAU ${section.liveAvailable} · Faltantes ${section.missingSeats ?? 0}` : section.source === "siiau" ? "Oferta consultada en SIIAU" : "Oferta del archivo"}</span><span>{section.professors.join(", ") || "Profesor por asignar"}</span></div>)}
    </div></details>
    <div className="card-actions"><label className={selected ? "schedule-select selected" : "schedule-select"}><input type="checkbox" checked={selected} onChange={onSelect} /><span>{selected ? "Horario seleccionado" : "Seleccionar horario"}</span></label></div>
  </article>;
}

export default function Home() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<SourceMode>("manual");
  const [sheetUrl, setSheetUrl] = useState("");
  const [manual, setManual] = useState(EXAMPLE_SUBJECT_KEYS);
  const [cycle, setCycle] = useState(() => currentAcademicCycle());
  const [center, setCenter] = useState("D");
  const [localSubjects, setLocalSubjects] = useState<SubjectResult[]>([]);
  const [sourceLabel, setSourceLabel] = useState("");
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [resultSubjects, setResultSubjects] = useState<SubjectResult[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loadingSource, setLoadingSource] = useState(false);
  const [pending, setPending] = useState<"preview" | "generate" | null>(null);
  const [offer, setOffer] = useState<SubjectResult[]>([]);
  const [requireSeats, setRequireSeats] = useState(true);
  const [avoidOverlaps, setAvoidOverlaps] = useState(true);
  const [allowUnscheduled, setAllowUnscheduled] = useState(true);
  const [settings, setSettings] = useState(defaultSettings);
  const [page, setPage] = useState(1);
  const [lastChecked, setLastChecked] = useState("");
  const [guideOpen, setGuideOpen] = useState(false);
  const [selectedScheduleIds, setSelectedScheduleIds] = useState<number[]>([]);
  const [exportError, setExportError] = useState("");

  const parsedManual = useMemo(() => parseManual(manual), [manual]);
  const activeSubjects = useMemo(() => {
    if (resultSubjects.length === 0) return [];
    const requested = new Set([...selectedKeys, ...parsedManual.keys]);
    return resultSubjects.filter((subject) => requested.size === 0 || requested.has(subject.key));
  }, [resultSubjects, selectedKeys, parsedManual.keys]);
  const professorSubjects = useMemo(() => {
    if (!offer.length || lastChecked) return activeSubjects;
    return localSubjects.length ? mergeSubjects(activeSubjects, offer) : offer;
  }, [activeSubjects, localSubjects, offer, lastChecked]);
  const generated = useMemo(() => activeSubjects.length ? buildCombinations(activeSubjects, {
    requireSeats, avoidOverlaps, allowUnscheduled, fixedNrcs: parsedManual.nrcs, maximum: 2500,
    timeFilter: timeFilter(settings), professors: settings.professors,
  }) : null, [activeSubjects, requireSeats, avoidOverlaps, allowUnscheduled, parsedManual.nrcs, settings]);
  const combinations = generated?.combinations ?? [];
  const totalPages = Math.max(1, Math.ceil(combinations.length / PAGE_SIZE));
  const visible = combinations.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const selectedSchedules = combinations.filter((combination) => selectedScheduleIds.includes(combination.id));

  function resetProposals() {
    setSelectedScheduleIds([]);
    setExportError("");
    setPage(1);
  }

  function applySource(subjects: SubjectResult[], label: string, sourceWarnings: string[] = []) {
    resetProposals();
    setSettings((current) => ({ ...current, professors: {} }));
    setOffer([]); setLastChecked(""); setLocalSubjects(subjects); setResultSubjects(subjects); setSelectedKeys(subjects.map((subject) => subject.key)); setSourceLabel(label); setWarnings(sourceWarnings); setError("");
  }

  async function loadSheet() {
    if (!sheetUrl.trim()) { setError("Pega el enlace de la hoja de Google Sheets."); return; }
    setLoadingSource(true); setError("");
    try {
      const response = await fetch("/api/sheet", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: sheetUrl }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "No fue posible leer la hoja.");
      applySource(payload.subjects, `Google Sheets · ${payload.sheet}`, payload.warnings);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No fue posible leer la hoja."); }
    finally { setLoadingSource(false); }
  }

  async function loadFile(file?: File) {
    if (!file) return;
    setLoadingSource(true); setError("");
    try {
      const isCsv = file.name.toLowerCase().endsWith(".csv");
      let rows: RawRow[];
      let sheetName: string;
      if (isCsv) {
        rows = parseCsv(await file.text());
        sheetName = "CSV";
      } else {
        const { default: readExcelFile } = await import("read-excel-file/browser");
        const sheets = await readExcelFile(file);
        const sheet = sheets.find((item) => item.sheet.toLowerCase().includes("bloques horario")) ?? sheets[0];
        sheetName = sheet?.sheet ?? "";
        rows = sheet ? rowsToObjects(sheet.data) : [];
      }
      if (!sheetName) throw new Error("El archivo no contiene hojas legibles.");
      const normalized = normalizeRows(rows);
      if (normalized.sections.length === 0) throw new Error("No se encontraron filas con Clave y NRC. Revisa los encabezados o la pestaña Bloques horario.");
      applySource(normalized.subjects, `${file.name} · ${sheetName}`, normalized.warnings);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No fue posible leer el archivo."); }
    finally { setLoadingSource(false); if (fileInput.current) fileInput.current.value = ""; }
  }

  function toggleSubject(key: string) {
    resetProposals();
    setOffer([]); setLastChecked("");
    setSelectedKeys((current) => current.includes(key) ? current.filter((item) => item !== key) : [...current, key]);
  }

  function invalidateOffer() {
    setSettings((current) => ({ ...current, professors: {} }));
    setOffer([]);
    setLastChecked("");
    setError("");
    setWarnings((items) => items.filter((item) => !item.startsWith("SIIAU:")));
    setResultSubjects(localSubjects);
    setSelectedKeys((keys) => keys.filter((key) => localSubjects.some((item) => item.key === key)));
    resetProposals();
  }

  async function queryOffer(action: "preview" | "generate") {
    const keys = [...new Set([...selectedKeys, ...parsedManual.keys])];
    if (keys.length === 0 && parsedManual.nrcs.length === 0) { setError("Selecciona una materia o escribe al menos una clave o NRC."); return; }
    setPending(action); setOffer([]); setLastChecked(""); setResultSubjects(localSubjects); setError(""); setExportError(""); setSelectedScheduleIds([]); setWarnings((current) => current.filter((warning) => !warning.startsWith("SIIAU:"))); setPage(1);
    try {
      const params = new URLSearchParams({ ciclo: cycle, centro: center });
      if (keys.length) params.set("claves", keys.join(","));
      if (parsedManual.nrcs.length) params.set("nrcs", parsedManual.nrcs.join(","));
      const response = await fetch(`/api/oferta?${params}`);
      const payload: OfferResponse & { error?: string } = await response.json();
      if (!response.ok) throw new Error(payload.error || "No fue posible consultar SIIAU.");
      if (!payload.subjects.some((item) => item.sections.length)) {
        throw new Error(`Sin secciones para ${cycle} en el centro ${center}. Revisa las claves y el ciclo.`);
      }
      setOffer(payload.subjects);
      if (action === "preview") return;
      setLastChecked(payload.queriedAt ?? new Date().toISOString());
      const merged = localSubjects.length ? mergeSubjects(localSubjects, payload.subjects) : payload.subjects;
      setResultSubjects(merged);
      const resolvedKeys = payload.subjects.map((subject) => subject.key);
      setSelectedKeys((current) => [...new Set([...current, ...parsedManual.keys, ...resolvedKeys])]);
    } catch (caught) {
      if (localSubjects.length > 0) {
        const detail = (caught instanceof Error ? caught.message : "consulta no disponible").replace(/[.\s]+$/, "");
        setResultSubjects(localSubjects);
        setWarnings((current) => [...current, `SIIAU: ${detail}. Se conservaron los datos del archivo.`]);
      } else setError(caught instanceof Error ? caught.message : "No fue posible consultar SIIAU.");
    } finally { setPending(null); }
  }

  function reset() {
    setSettings(defaultSettings);
    setOffer([]); setLocalSubjects([]); setResultSubjects([]); setSelectedKeys([]); setSelectedScheduleIds([]); setSourceLabel(""); setWarnings([]); setError(""); setExportError(""); setMode("manual"); setManual(EXAMPLE_SUBJECT_KEYS); setSheetUrl(""); setLastChecked(""); setPage(1);
  }

  function clearKeys() {
    invalidateOffer(); setManual(""); setSelectedKeys([]);
  }

  async function exportSchedules(format: "csv" | "png" | "pdf") {
    if (selectedSchedules.length === 0) {
      setExportError("Selecciona al menos un horario antes de descargar.");
      return;
    }
    setExportError("");
    try {
      if (format === "csv") downloadSchedulesCsv(selectedSchedules);
      if (format === "pdf") downloadSchedulesPdf(selectedSchedules);
      if (format === "png") await downloadSchedulesPng(selectedSchedules);
    } catch (caught) {
      setExportError(caught instanceof Error ? caught.message : "No fue posible preparar la descarga.");
    }
  }

  return <main>
    <header className="hero">
      <nav className="topbar"><a className="brand" href="#inicio"><span>QHORA</span><small>Química + horarios</small></a><div><button onClick={() => setGuideOpen(true)}>Cómo funciona</button><a href="#crear">Crear horario</a></div></nav>
      <div className="hero-content" id="inicio"><div className="hero-copy"><span className="eyebrow">CUCEI · Herramienta académica</span><h1>Creador de Horarios <em>Lic. Química</em></h1><p>Combina secciones y encuentra horarios compatibles, disponibles y compactos.</p><strong><span>Estequiometría exacta</span> para reducir huecos y mantener tu horario en equilibrio.</strong></div><div className="hero-mascot"><Image src="/cuantito.png" alt="Cuantito" width={300} height={300} priority /><div className="speech">¡Hola! Soy Cuantito.</div></div></div>
    </header>

    {guideOpen && <div className="guide-modal" role="presentation" onMouseDown={() => setGuideOpen(false)}><section role="dialog" aria-modal="true" aria-labelledby="guide-title" onMouseDown={(event) => event.stopPropagation()}><div className="guide-modal-head"><div><span className="section-kicker">Guía rápida</span><h2 id="guide-title">Crea horarios en cuatro pasos</h2></div><button aria-label="Cerrar guía" onClick={() => setGuideOpen(false)}>×</button></div><p>La oferta puede venir de un archivo o directamente de SIIAU.</p><div className="guide-grid">
      {[{ n: "01", t: "Carga o escribe", d: "Usa Google Sheets, Excel, CSV, claves o NRC." }, { n: "02", t: "Revisa la oferta", d: "Confirma materias, secciones, horarios y cupos." }, { n: "03", t: "Genera combinaciones", d: "Elige turno, rango de horas y profesores. Ajusta los cupos y traslapes." }, { n: "04", t: "Compara y elige", d: "Explora opciones matutinas, vespertinas y mixtas." }].map((item) => <article key={item.n}><span>{item.n}</span><h3>{item.t}</h3><p>{item.d}</p></article>)}
    </div><div className="guide-actions"><button onClick={() => window.print()}>Imprimir o guardar guía</button><button onClick={() => setGuideOpen(false)}>Entendido</button></div></section></div>}

    <section className="creator" id="crear">
      <div className="creator-heading"><span className="eyebrow">Generador</span><h2>Construye las opciones de horario</h2><p>Empieza con cualquiera de las tres fuentes. Después podrás confirmar cupos en SIIAU.</p></div>
      <div className="source-control-row"><span>Fuente de datos</span><button disabled={!!pending} onClick={clearKeys}>Limpiar claves</button></div>
      <div className="source-tabs" role="tablist" aria-label="Fuente de la oferta">
        {([{ value: "sheet", label: "Google Sheets" }, { value: "file", label: "Excel o CSV" }, { value: "manual", label: "Claves o NRC" }] as const).map((item) => <label className={mode === item.value ? "active" : ""} key={item.value}><input type="radio" name="source-mode" value={item.value} checked={mode === item.value} onChange={() => setMode(item.value)} /><span>{item.label}</span></label>)}
      </div>
      <div className="source-box">
        {mode === "sheet" && <div className="source-content"><div><label htmlFor="sheet-url">Enlace de Google Sheets</label><p>La hoja debe permitir acceso de lectura a cualquier persona con el vínculo.</p></div><div className="input-action"><input id="sheet-url" type="url" value={sheetUrl} onChange={(event) => setSheetUrl(event.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" /><button onClick={loadSheet} disabled={loadingSource || !!pending}>{loadingSource ? "Leyendo…" : "Cargar hoja"}</button></div><small>Si la institución no permite hacerla pública, descárgala como Excel y utiliza la segunda opción.</small></div>}
        {mode === "file" && <div className="source-content"><div><label>Archivo de oferta</label><p>Formatos aceptados: .xlsx y .csv.</p></div><input ref={fileInput} className="visually-hidden" type="file" accept=".xlsx,.csv" onChange={(event) => loadFile(event.target.files?.[0])} /><button className="drop-button" onClick={() => fileInput.current?.click()} disabled={loadingSource || !!pending}>{loadingSource ? "Leyendo archivo…" : "Seleccionar archivo"}</button><small>Se utilizará “Bloques horario” cuando exista; de lo contrario, la primera hoja.</small></div>}
        {mode === "manual" && <div className="source-content"><div><label htmlFor="manual-source">Claves de materias o NRC</label><p>Incluimos tres claves de ejemplo. Reemplázalas con las materias que quieras combinar.</p></div><textarea id="manual-source" value={manual} disabled={!!pending} onChange={(event) => { invalidateOffer(); setManual(event.target.value); }} placeholder="I6921, I6922, I7501" rows={4} spellCheck={false} />{parsedManual.invalid.length > 0 ? <small className="input-warning">No se reconocieron: {parsedManual.invalid.join(", ")}</small> : <small className="example-note">Ejemplo precargado: I6921, I6922 e I7501.</small>}</div>}
      </div>
      {error && <CuantitoMessage tone="warning">{error}</CuantitoMessage>}
      {warnings.map((warning) => <div className="inline-warning" key={warning}>{warning}</div>)}
      {sourceLabel && <div className="loaded-source"><div><span>Oferta cargada</span><strong>{sourceLabel}</strong><small>{localSubjects.length} materias · {localSubjects.reduce((total, subject) => total + subject.sections.length, 0)} secciones</small></div><button disabled={!!pending} onClick={reset}>Quitar oferta</button></div>}

      {localSubjects.length > 0 && <section className="subject-picker"><div><span className="eyebrow">Materias seleccionadas</span><h3>Elige las que participarán</h3><p>Seleccionamos todas las materias de la oferta. Haz clic para excluir o recuperar alguna.</p></div><div className="subject-chips">{localSubjects.map((subject) => <button className={selectedKeys.includes(subject.key) ? "selected" : ""} disabled={!!pending} onClick={() => toggleSubject(subject.key)} key={subject.key}><span>{subject.key}</span><strong>{subject.name}</strong><small>{subject.sections.length} secciones</small></button>)}</div></section>}

      <section className="configuration" id="filtros">
        <div className="config-main"><span className="eyebrow">Reglas</span><h3>¿Qué debe priorizar el generador?</h3>
          <ScheduleFilters subjects={professorSubjects} settings={settings} onChange={(next) => { setSettings(next); resetProposals(); }} />
          <div className="rules-grid">
          <label><input type="checkbox" checked={requireSeats} onChange={() => { setRequireSeats((value) => !value); resetProposals(); }} /><span><strong>Solo secciones con cupo</strong><small>Excluye grupos llenos.</small></span></label>
          <label><input type="checkbox" checked={avoidOverlaps} onChange={() => { setAvoidOverlaps((value) => !value); resetProposals(); }} /><span><strong>Evitar traslapes</strong><small>Descarta clases simultáneas.</small></span></label>
          <label><input type="checkbox" checked={allowUnscheduled} onChange={() => { setAllowUnscheduled((value) => !value); resetProposals(); }} /><span><strong>Permitir horarios pendientes</strong><small>No bloquea materias sin horario.</small></span></label>
        </div></div>
        <div className="siiau-config">
          <label>Ciclo escolar<select value={cycle} disabled={!!pending} onChange={(event) => { invalidateOffer(); setCycle(event.target.value); }}>
            {academicCycles().map((item) => <option key={item}>{item}</option>)}
          </select></label>
          <label>Centro<select value={center} disabled={!!pending} onChange={(event) => { invalidateOffer(); setCenter(event.target.value); }}>
            {UNIVERSITY_CENTERS.map((item) => <option key={item.value} value={item.value}>{item.value} · {item.acronym}</option>)}
          </select></label>
          <button className="generate-button preview-button" onClick={() => queryOffer("preview")} disabled={!!pending || loadingSource}>{pending === "preview" ? "Consultando…" : "Cargar oferta de SIIAU"}</button>
          <button className="generate-button" onClick={() => queryOffer("generate")} disabled={!!pending || loadingSource}>{pending === "generate" ? "Consultando y combinando…" : "Verificar y generar horarios"}</button>
          <small>SIIAU · {toSiiauCycle(cycle)} · La consulta muestra también grupos sin cupo.</small>
        </div>
      </section>
      {offer.length > 0 && <section className="offer-preview" aria-live="polite">
        <h3>Oferta SIIAU · {cycle} ({toSiiauCycle(cycle)}) · Centro {center}</h3>
        {offer.map((subject) => <details key={subject.key} open>
          <summary>{subject.key} {subject.name} · {subject.sections.length === 1 ? "1 sección" : `${subject.sections.length} secciones`}</summary>
          {subject.sections.map((section) => <div key={section.nrc}>
            <strong>NRC {section.nrc} · {section.section}</strong>
            <span>{section.meetings.map((m) => `${DAY_LABELS[m.day]} ${formatClock(m.start)}–${formatClock(m.end)} ${m.building} ${m.room}`).join(" · ") || "Horario pendiente"}<br />{section.professors.join(", ")}</span>
            <strong>{section.available > 0 ? `${section.available} lugares` : "Sin cupo"}</strong>
          </div>)}
        </details>)}
      </section>}
    </section>

    {generated && <section className="results" id="resultados">
      <div className="results-heading"><div><span className="eyebrow">Resultados</span><h2>{generated.combinations.length.toLocaleString("es-MX")} combinaciones compatibles</h2><p>{lastChecked ? `Cupos verificados ${new Date(lastChecked).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}.` : "Resultados generados con la oferta cargada."} Ordenadas de la más compacta a la menos compacta.</p></div><div className="result-metrics"><span><strong>{generated.pending.length}</strong>Pendientes</span><span><strong>{generated.blocked.length}</strong>Sin opción usable</span><span><strong>{generated.combinations[0]?.gapMinutes ?? 0}</strong>Min. huecos mejor opción</span></div></div>
      <div className="result-tools"><a href="#filtros">Ajustar horario y profesores ↑</a><div className="download-tools"><span>{selectedSchedules.length} seleccionado{selectedSchedules.length === 1 ? "" : "s"}</span><button onClick={() => exportSchedules("csv")}>CSV</button><button onClick={() => exportSchedules("png")}>PNG</button><button onClick={() => exportSchedules("pdf")}>PDF</button></div></div>
      {exportError && <CuantitoMessage tone="warning">{exportError}</CuantitoMessage>}
      {generated.limited && <CuantitoMessage>Encontré muchas opciones. Para mantener la página rápida muestro las primeras 2,500, ya ordenadas por compactación.</CuantitoMessage>}
      {combinations.length === 0 ? <div className="empty-result"><h3>No hay combinaciones con estos filtros</h3><p>{generated.blocked.length > 0 && `Sin opciones para ${generated.blocked.map((item) => item.key).join(", ")}. `}Revisa el turno, los profesores y las reglas de cupo y traslapes.</p></div> : <><div className="schedule-list">{visible.map((combination, index) => <ScheduleCard key={combination.id} combination={combination} number={(page - 1) * PAGE_SIZE + index + 1} pending={generated.pending} selected={selectedScheduleIds.includes(combination.id)} onSelect={() => { setExportError(""); setSelectedScheduleIds((current) => current.includes(combination.id) ? current.filter((id) => id !== combination.id) : [...current, combination.id]); }} />)}</div><nav className="pagination" aria-label="Páginas de propuestas"><button disabled={page === 1} onClick={() => setPage((value) => value - 1)}>Anterior</button><span>Página {page} de {totalPages}</span><button disabled={page === totalPages} onClick={() => setPage((value) => value + 1)}>Siguiente</button></nav></>}
    </section>}

    <footer><Image src="/cuantito.png" alt="Cuantito" width={72} height={72} /><div><strong>Creador de Horarios Lic. Química</strong><span>Diseñado con la estequiometría exacta para mantener tu horario en equilibrio.</span></div><small>Los cupos cambian continuamente. Confirma los NRC antes de realizar movimientos.</small></footer>
  </main>;
}
