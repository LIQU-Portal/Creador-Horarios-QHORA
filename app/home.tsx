"use client";

import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { toSiiauCycle, EXAMPLE_SUBJECT_KEYS, UNIVERSITY_CENTERS } from "../lib/academic";
import { downloadSchedulesCsv, downloadSchedulesPdf, downloadSchedulesPng } from "../lib/export-schedules";
import { mergeSubjects, normalizeRows, parseCsv, rowsToObjects, type RawRow } from "../lib/normalize-offer";
import { courseLabel, DAY_LABELS, formatClock, weekGrid } from "../lib/week-grid";
import { liquCourse, toggleCourses } from "../lib/curriculum";
import { CurriculumGrid } from "./curriculum-grid";
import { defaultSettings, ScheduleFilters, timeFilter } from "./schedule-filters";
import { buildCombinations, type Combination, type Shift, type SubjectResult } from "../lib/scheduler";

type SourceMode = "sheet" | "file" | "manual";
type OfferResponse = { cycle?: string; center?: string; queriedAt?: string; subjects: SubjectResult[]; warnings?: string[]; sheet?: string };

const PANELS = [
  { id: "curriculum", label: "Malla LIQU" },
  { id: "rules", label: "Reglas" },
  { id: "offer", label: "Oferta de SIIAU" },
] as const;
const PAGE_SIZE = 5;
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

function NrcList({ nrcs, number }: { nrcs: string[]; number: number }) {
  const [copied, setCopied] = useState("");
  const [manualCopy, setManualCopy] = useState("");

  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy(value: string, target: string) {
    window.clearTimeout(timer.current);
    setCopied("");
    setManualCopy("");
    try {
      await navigator.clipboard.writeText(value);
      setCopied(target);
      timer.current = window.setTimeout(() => setCopied(""), 2000);
    } catch {
      setManualCopy(value);
    }
  }

  const all = nrcs.join(" ");
  return <div className="nrc-list" role="group" aria-label={`NRC de la propuesta ${number}`}>
    <div className="nrc-numbers">
      {nrcs.map((nrc) => <button key={nrc} aria-label={`Copiar NRC ${nrc}`} title={`Copiar NRC ${nrc}`}
        className={copied === nrc ? "copied" : ""} onClick={() => copy(nrc, nrc)}>
        {nrc}
        {copied === nrc && <span className="copy-confirmation" aria-hidden="true">✓ Copiado</span>}
      </button>)}
    </div>
    <button className="copy-all" onClick={() => copy(all, "all")}>
      {copied === "all" ? "Copiado ✓" : nrcs.length === 1 ? "Copiar NRC" : "Copiar todos"}
    </button>
    <span className="visually-hidden" role="status">{copied && (copied === "all" ? "NRC copiados" : `NRC ${copied} copiado`)}</span>
    {manualCopy && <label>Copia el texto seleccionado con la opción Copiar de tu dispositivo.
      <input readOnly value={manualCopy} ref={(field) => field?.select()} onClick={(event) => event.currentTarget.select()} />
    </label>}
  </div>;
}

function ScheduleCard({ combination, number, pending, selected, onSelect }: { combination: Combination; number: number; pending: SubjectResult[]; selected: boolean; onSelect: () => void }) {
  const grid = weekGrid(combination.sections);
  const nrcs = [...new Set(combination.sections.map((section) => section.nrc).filter(Boolean))];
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
      <div className="week-grid" style={{ "--hours": grid.hours.length } as React.CSSProperties}>
        <div className="hour-axis">
          <h4>Hora</h4>
          {grid.hours.map((hour) => <div key={hour}>{formatClock(hour)}</div>)}
          <span>{formatClock(grid.end)}</span>
        </div>
        {grid.days.map(({ day, blocks }) => <section className="day-column" key={day}>
          <h4 aria-label={DAY_LABELS[day]}>{DAY_LABELS[day].slice(0, 3)}<span>{DAY_LABELS[day].slice(3)}</span></h4>
          <div className="day-track">
            {blocks.map(({ section, meeting, lane, lanes, tone }, index) => {
              const time = `${formatClock(meeting.start)}–${formatClock(meeting.end)}`;
              const location = [meeting.building, meeting.room].filter(Boolean).join(" ") || "Aula pendiente";
              const detailId = `${cardId}-${day}-${index}`;
              const duration = meeting.end - meeting.start;
              const [compactName, shortName] = courseLabel(section.key, section.name);
              return <div key={index}>
                <button className="class-block" popoverTarget={detailId}
                  aria-label={`${section.key}, ${section.name}, sección ${section.section}, ${DAY_LABELS[day]} ${time}, ver detalles`}
                  style={{
                    top: `${100 * (meeting.start - grid.start) / (grid.end - grid.start)}%`,
                    height: `${100 * (meeting.end - meeting.start) / (grid.end - grid.start)}%`,
                    left: `${100 * lane / lanes}%`, width: `${100 / lanes}%`,
                    borderColor: tone.color, background: tone.background,
                  }}>
                  <strong style={{ color: tone.color }}>
                    <span className="compact-name">{compactName}</span>
                    <span className="short-name">{shortName}</span>
                    {section.key}<span className="block-section">{section.section}</span>
                  </strong>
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
      {combination.sections.filter((section) => section.meetings.length === 0).map((section) => <span key={section.nrc}><strong>{section.key} · {section.name}</strong> · NRC {section.nrc} con horario pendiente</span>)}
      {pending.map((subject) => <span key={subject.key}><strong>{subject.key} {subject.name || liquCourse(subject.key)?.name}</strong> · Sin secciones en este ciclo y centro</span>)}
    </div>}
    {nrcs.length > 0 && <NrcList key={nrcs.join(" ")} nrcs={nrcs} number={number} />}
    <details><summary>Ver secciones y comparación de cupos</summary><div className="section-detail-grid">
      {combination.sections.map((section) => <div key={section.nrc}><strong>{section.key} · {section.name} · {section.section}</strong><span>NRC {section.nrc} · {section.available} disponibles</span><span>{section.localAvailable !== undefined && section.liveAvailable !== undefined ? `Archivo ${section.localAvailable} · SIIAU ${section.liveAvailable} · Faltantes ${section.missingSeats ?? 0}` : section.source === "siiau" ? "Oferta consultada en SIIAU" : "Oferta del archivo"}</span><span>{section.professors.join(", ") || "Profesor por asignar"}</span></div>)}
    </div></details>
    <div className="card-actions"><label className={selected ? "schedule-select selected" : "schedule-select"}><input type="checkbox" checked={selected} onChange={onSelect} /><span>{selected ? "Horario seleccionado" : "Seleccionar horario"}</span></label></div>
  </article>;
}

export default function Home({ initialCycle, cycles }: { initialCycle: string; cycles: string[] }) {
  const [panel, setPanel] = useState<typeof PANELS[number]["id"]>(PANELS[0].id);
  const fileInput = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<SourceMode>("manual");
  const [sheetUrl, setSheetUrl] = useState("");
  const [manual, setManual] = useState<string | null>(null);
  const [cycle, setCycle] = useState(initialCycle);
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
  const [requireSeats, setRequireSeats] = useState(false);
  const [avoidOverlaps, setAvoidOverlaps] = useState(true);
  const [allowUnscheduled, setAllowUnscheduled] = useState(true);
  const [settings, setSettings] = useState(defaultSettings);
  const [page, setPage] = useState(1);
  const [lastChecked, setLastChecked] = useState("");
  const [guideOpen, setGuideOpen] = useState(false);
  const [selectedScheduleIds, setSelectedScheduleIds] = useState<number[]>([]);
  const [exportError, setExportError] = useState("");

  const parsedManual = useMemo(() => parseManual(manual ?? EXAMPLE_SUBJECT_KEYS), [manual]);
  const requestedKeys = useMemo(() => [...new Set([...selectedKeys, ...parsedManual.keys])], [selectedKeys, parsedManual.keys]);
  const activeSubjects = useMemo(() => {
    if (resultSubjects.length === 0) return [];
    return resultSubjects.filter((subject) => requestedKeys.includes(subject.key) ||
      subject.sections.some((section) => parsedManual.nrcs.includes(section.nrc)));
  }, [resultSubjects, requestedKeys, parsedManual.nrcs]);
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
    setManual((current) => current ?? "");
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
    if (parsedManual.keys.includes(key)) {
      selectCourses([key]);
      return;
    }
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
    resetProposals();
  }

  async function queryOffer(action: "preview" | "generate") {
    const keys = requestedKeys;
    if (keys.length > 20 || parsedManual.nrcs.length > 20) {
      setError("Selecciona hasta 20 claves y 20 NRC para consultar SIIAU.");
      return;
    }
    if (keys.length === 0 && parsedManual.nrcs.length === 0) { setError("Selecciona una materia o escribe al menos una clave o NRC."); return; }
    if (action === "preview") setPanel("offer");
    setPending(action); setOffer([]); setLastChecked(""); setResultSubjects(localSubjects); setError(""); setExportError(""); setSelectedScheduleIds([]); setWarnings((current) => current.filter((warning) => !warning.startsWith("SIIAU:"))); setPage(1);
    try {
      const params = new URLSearchParams({ ciclo: cycle, centro: center });
      if (keys.length) params.set("claves", keys.join(","));
      if (parsedManual.nrcs.length) params.set("nrcs", parsedManual.nrcs.join(","));
      const response = await fetch(`/api/oferta?${params}`);
      const payload: OfferResponse & { error?: string } = await response.json();
      if (!response.ok) throw new Error(payload.error || "No fue posible consultar SIIAU.");
      setOffer(payload.subjects);
      if (!payload.subjects.some((item) => item.sections.length)) {
        setPanel("offer");
        if (action === "preview") return;
        throw new Error(`SIIAU no devolvió grupos para ${cycle} en el centro ${center}. Consulta el detalle en «Oferta de SIIAU» o elige otro ciclo.`);
      }
      if (action === "preview") return;
      setLastChecked(payload.queriedAt ?? new Date().toISOString());
      const merged = localSubjects.length ? mergeSubjects(localSubjects, payload.subjects) : payload.subjects;
      setResultSubjects(merged);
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
    setOffer([]); setLocalSubjects([]); setResultSubjects([]); setSelectedKeys([]); setSelectedScheduleIds([]); setSourceLabel(""); setWarnings([]); setError(""); setExportError(""); setMode("manual"); setManual(null); setSheetUrl(""); setLastChecked(""); setPage(1);
  }

  function selectCourses(keys: string[]) {
    invalidateOffer();
    setMode("manual");
    const selectedInFile = selectedKeys.filter((key) => keys.includes(key));
    const text = [manual ?? "", ...selectedInFile].join("\n");
    setManual(toggleCourses(text, keys));
    setSelectedKeys((current) => current.filter((key) => !keys.includes(key)));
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
      {[{ n: "01", t: "Carga o escribe", d: "Elige materias en Malla LIQU o usa Google Sheets, Excel, CSV, claves o NRC." }, { n: "02", t: "Revisa la oferta", d: "Confirma materias, secciones, horarios y cupos." }, { n: "03", t: "Genera combinaciones", d: "Elige turno, rango de horas y profesores. Ajusta los cupos y traslapes." }, { n: "04", t: "Compara y elige", d: "Explora opciones matutinas, vespertinas y mixtas." }].map((item) => <article key={item.n}><span>{item.n}</span><h3>{item.t}</h3><p>{item.d}</p></article>)}
    </div><div className="guide-actions"><button onClick={() => window.print()}>Imprimir o guardar guía</button><button onClick={() => setGuideOpen(false)}>Entendido</button></div></section></div>}

    <section className="creator" id="crear">
      <div className="creator-heading"><span className="eyebrow">Generador</span><h2>Construye las opciones de horario</h2><p>Elige materias en Malla LIQU, escribe claves o carga un archivo. Después podrás confirmar cupos en SIIAU.</p></div>
      <div className="source-control-row"><span>Fuente de datos</span><button disabled={!!pending} onClick={clearKeys}>Limpiar claves</button></div>
      <div className="source-tabs" role="tablist" aria-label="Fuente de la oferta">
        {([{ value: "sheet", label: "Google Sheets" }, { value: "file", label: "Excel o CSV" }, { value: "manual", label: "Claves o NRC" }] as const).map((item) => <label className={mode === item.value ? "active" : ""} key={item.value}><input type="radio" name="source-mode" value={item.value} checked={mode === item.value} onChange={() => setMode(item.value)} /><span>{item.label}</span></label>)}
      </div>
      <div className="source-box">
        {mode === "sheet" && <div className="source-content"><div><label htmlFor="sheet-url">Enlace de Google Sheets</label><p>La hoja debe permitir acceso de lectura a cualquier persona con el vínculo.</p></div><div className="input-action"><input id="sheet-url" type="url" value={sheetUrl} onChange={(event) => setSheetUrl(event.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" /><button onClick={loadSheet} disabled={loadingSource || !!pending}>{loadingSource ? "Leyendo…" : "Cargar hoja"}</button></div><small>Si la institución no permite hacerla pública, descárgala como Excel y utiliza la segunda opción.</small></div>}
        {mode === "file" && <div className="source-content"><div><label>Archivo de oferta</label><p>Formatos aceptados: .xlsx y .csv.</p></div><input ref={fileInput} className="visually-hidden" type="file" accept=".xlsx,.csv" onChange={(event) => loadFile(event.target.files?.[0])} /><button className="drop-button" onClick={() => fileInput.current?.click()} disabled={loadingSource || !!pending}>{loadingSource ? "Leyendo archivo…" : "Seleccionar archivo"}</button><small>Se utilizará “Bloques horario” cuando exista; de lo contrario, la primera hoja.</small></div>}
        {mode === "manual" && <div className="source-content"><div><label htmlFor="manual-source">Claves de materias o NRC</label><p>Escribe tus claves o elígelas en la pestaña Malla LIQU.</p></div><textarea id="manual-source" value={manual ?? EXAMPLE_SUBJECT_KEYS} disabled={!!pending} onChange={(event) => { invalidateOffer(); setManual(event.target.value); }} placeholder="I6921, I6922, I7501" rows={4} spellCheck={false} />{parsedManual.invalid.length > 0 ? <small className="input-warning">No se reconocieron: {parsedManual.invalid.join(", ")}</small> : <small className="example-note">{manual === null ? "Las claves de ejemplo se sustituyen al elegir materias en la malla." : `${parsedManual.keys.length} claves · ${parsedManual.nrcs.length} NRC`}</small>}</div>}
      </div>
      {error && <CuantitoMessage tone="warning">{error}</CuantitoMessage>}
      {warnings.map((warning) => <div className="inline-warning" key={warning}>{warning}</div>)}
      {sourceLabel && <div className="loaded-source"><div><span>Oferta cargada</span><strong>{sourceLabel}</strong><small>{localSubjects.length} materias · {localSubjects.reduce((total, subject) => total + subject.sections.length, 0)} secciones</small></div><button disabled={!!pending} onClick={reset}>Quitar oferta</button></div>}

      {localSubjects.length > 0 && <section className="subject-picker"><div><span className="eyebrow">Materias seleccionadas</span><h3>Elige las que participarán</h3><p>Seleccionamos todas las materias de la oferta. Haz clic para excluir o recuperar alguna.</p></div><div className="subject-chips">{localSubjects.map((subject) => <button className={requestedKeys.includes(subject.key) ? "selected" : ""} disabled={!!pending} onClick={() => toggleSubject(subject.key)} key={subject.key}><span>{subject.key}</span><strong>{subject.name}</strong><small>{subject.sections.length} secciones</small></button>)}</div></section>}

      <section className="configuration" id="filtros">
        <div className="panel-tabs" role="tablist" aria-label="Configuración del horario">
          {PANELS.map(({ id, label }, index) => <button key={id} id={`tab-${id}`} role="tab"
            aria-selected={panel === id} aria-controls={`panel-${id}`} tabIndex={panel === id ? 0 : -1}
            onClick={() => setPanel(id)} onKeyDown={(event) => {
              const target = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: PANELS.length - 1 }[event.key];
              if (target === undefined) return;
              event.preventDefault();
              const next = PANELS[(target + PANELS.length) % PANELS.length].id;
              setPanel(next);
              document.getElementById(`tab-${next}`)?.focus();
            }}>{label}</button>)}
        </div>
        <div className="config-main" role="tabpanel" id="panel-rules" aria-labelledby="tab-rules" hidden={panel !== "rules"}>
          <h3>¿Qué debe priorizar el generador?</h3>
          <ScheduleFilters subjects={professorSubjects} settings={settings} onChange={(next) => { setSettings(next); resetProposals(); }} />
          <div className="rules-grid">
          <label><input type="checkbox" checked={avoidOverlaps} onChange={() => { setAvoidOverlaps((value) => !value); resetProposals(); }} /><span><strong>Evitar traslapes</strong><small>Descarta clases simultáneas.</small></span></label>
          <label><input type="checkbox" checked={allowUnscheduled} onChange={() => { setAllowUnscheduled((value) => !value); resetProposals(); }} /><span><strong>Permitir horarios pendientes</strong><small>Muestra al final las opciones con horas por confirmar.</small></span></label>
          </div>
        </div>
        <div className="config-main offer-preview" role="tabpanel" id="panel-offer" aria-labelledby="tab-offer" hidden={panel !== "offer"}>
          <h3>Oferta de SIIAU · {cycle} · Centro {center}</h3>
          <p role="status">{pending ? "Consultando SIIAU…" : offer.length
            ? `${offer.length} ${offer.length === 1 ? "materia" : "materias"} · ${offer.reduce((total, item) => total + item.sections.length, 0)} secciones. Abre una materia para ver el detalle.`
            : "Elige materias y pulsa «Cargar oferta de SIIAU» para revisar horarios, profesores y cupos."}</p>
          <div className="offer-list">
            {offer.map((subject) => {
              const course = liquCourse(subject.key);
              const total = subject.sections.length;
              const scheduled = subject.sections.filter((section) => section.meetings.length > 0).length;
              return <details key={subject.key} open={total <= 5}>
                <summary>
                  {subject.key} {subject.name || course?.name} · {total === 1 ? "1 sección" : `${total} secciones`}
                  {scheduled < total && ` · ${scheduled} con horario · ${total - scheduled} por confirmar`}
                </summary>
                {!total && <p>
                  {course && "Clave confirmada en LIQU (CUCEI). "}
                  SIIAU no devolvió grupos para {cycle} en el centro {center}.
                  {course && <> <a href={course.catalogUrl} target="_blank" rel="noopener noreferrer">Ver ficha de {subject.key} en SIIAU</a></>}
                </p>}
                {subject.sections.map((section) => <div key={section.nrc}>
                  <strong>NRC {section.nrc} · {section.section}</strong>
                  <span>{section.meetings.map((m) => `${DAY_LABELS[m.day]} ${formatClock(m.start)}–${formatClock(m.end)} ${m.building} ${m.room}`).join(" · ") || "Horario pendiente"}<br />{section.professors.join(", ")}</span>
                  <strong>{section.available > 0 ? `${section.available} lugares` : "Sin cupo"}</strong>
                </div>)}
              </details>;
            })}
          </div>
        </div>
        <div className="config-main" role="tabpanel" id="panel-curriculum" aria-labelledby="tab-curriculum" hidden={panel !== "curriculum"}>
          <CurriculumGrid selected={requestedKeys} disabled={!!pending || loadingSource} onToggle={selectCourses} />
        </div>
        <div className="seat-rule">
          <label>
            <input type="checkbox" checked={requireSeats} aria-describedby="seat-note"
              onChange={(event) => { setRequireSeats(event.target.checked); resetProposals(); }} />
            Solo secciones con cupo
          </label>
          <p id="seat-note">Si tu agenda aún no está habilitada, deja esta opción desmarcada para explorar horarios. Cuando esté activa, márcala y pulsa «Verificar y generar horarios» para comprobar si los NRC de tu horario siguen teniendo cupo.</p>
        </div>
        <div className="siiau-config">
          <label>Ciclo escolar<select value={cycle} disabled={!!pending} onChange={(event) => { invalidateOffer(); setCycle(event.target.value); }}>
            {cycles.map((item) => <option key={item}>{item}</option>)}
          </select></label>
          <label>Centro<select value={center} disabled={!!pending} onChange={(event) => { invalidateOffer(); setCenter(event.target.value); }}>
            {UNIVERSITY_CENTERS.map((item) => <option key={item.value} value={item.value}>{item.value} · {item.acronym}</option>)}
          </select></label>
          <button className="generate-button preview-button" onClick={() => queryOffer("preview")} disabled={!!pending || loadingSource}>{pending === "preview" ? "Consultando…" : "Cargar oferta de SIIAU"}</button>
          <button className="generate-button" onClick={() => queryOffer("generate")} disabled={!!pending || loadingSource}>{pending === "generate" ? "Consultando y combinando…" : "Verificar y generar horarios"}</button>
          <small>SIIAU · {toSiiauCycle(cycle)} · La consulta muestra también grupos sin cupo.</small>
        </div>
      </section>
    </section>

    {generated && <section className="results" id="resultados">
      <div className="results-heading"><div><span className="eyebrow">Resultados</span><h2>{generated.combinations.length.toLocaleString("es-MX")} combinaciones compatibles</h2><p>{lastChecked ? `Cupos verificados ${new Date(lastChecked).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}.` : "Resultados generados con la oferta cargada."} Primero se muestran las propuestas con menos horarios pendientes y después se ordenan por minutos libres.</p></div><div className="result-metrics"><span><strong>{generated.pending.length}</strong>Pendientes</span><span><strong>{generated.blocked.length}</strong>Sin opción usable</span><span><strong>{generated.combinations[0]?.gapMinutes ?? 0}</strong>Min. huecos mejor opción</span></div></div>
      <div className="result-tools"><a href="#filtros" onClick={() => setPanel("rules")}>Ajustar horario y profesores ↑</a><div className="download-tools"><span>{selectedSchedules.length} seleccionado{selectedSchedules.length === 1 ? "" : "s"}</span><button onClick={() => exportSchedules("csv")}>CSV</button><button onClick={() => exportSchedules("png")}>PNG</button><button onClick={() => exportSchedules("pdf")}>PDF</button></div></div>
      {exportError && <CuantitoMessage tone="warning">{exportError}</CuantitoMessage>}
      {generated.limited && <CuantitoMessage>Encontré muchas opciones. Para mantener la página rápida muestro hasta 2,500 propuestas.</CuantitoMessage>}
      {combinations.length === 0 ? <div className="empty-result"><h3>No hay combinaciones con estos filtros</h3><p>{generated.blocked.length > 0 && `Sin opciones para ${generated.blocked.map((item) => item.key).join(", ")}. `}{requireSeats && generated.blocked.some((subject) => subject.sections.every((s) => s.available <= 0)) ? "Hay grupos publicados sin cupo disponible. Desmarca «Solo secciones con cupo» para explorarlos." : "Revisa el turno, los profesores y las reglas de cupo y traslapes."}</p></div> : <><div className="schedule-list">{visible.map((combination, index) => <ScheduleCard key={combination.id} combination={combination} number={(page - 1) * PAGE_SIZE + index + 1} pending={generated.pending} selected={selectedScheduleIds.includes(combination.id)} onSelect={() => { setExportError(""); setSelectedScheduleIds((current) => current.includes(combination.id) ? current.filter((id) => id !== combination.id) : [...current, combination.id]); }} />)}</div><nav className="pagination" aria-label="Páginas de propuestas"><button disabled={page === 1} onClick={() => setPage((value) => value - 1)}>Anterior</button><span>Página {page} de {totalPages}</span><button disabled={page === totalPages} onClick={() => setPage((value) => value + 1)}>Siguiente</button></nav></>}
    </section>}

    <footer><Image src="/cuantito.png" alt="Cuantito" width={72} height={72} /><div><strong>Creador de Horarios Lic. Química</strong><span>Diseñado con la estequiometría exacta para mantener tu horario en equilibrio.</span></div><small>Los cupos cambian continuamente. Confirma los NRC antes de realizar movimientos.</small></footer>
  </main>;
}
