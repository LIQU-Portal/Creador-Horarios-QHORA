"use client";

import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { toSiiauCycle, UNIVERSITY_CENTERS } from "../lib/academic";
import { downloadSchedulesCsv, downloadSchedulesPdf, downloadSchedulesPng } from "../lib/export-schedules";
import { mergeSubjects, normalizeRows, parseCsv, rowsToObjects, type RawRow } from "../lib/normalize-offer";
import { courseLabel, DAY_LABELS, formatClock, weekGrid } from "../lib/week-grid";
import { catalogCourse, programs, toggleCourses, type Program } from "../lib/curriculum";
import { Tabs } from "./tabs";
import { CurriculumGrid } from "./curriculum-grid";
import { ScheduleFilters } from "./schedule-filters";
import { defaultSettings, filterIssue, professorOptions, timeFilter } from "../lib/filters";
import { buildCombinations, type Combination, type Shift, type SubjectResult } from "../lib/scheduler";

const SOURCES = [
  { id: "curriculum", label: "Mallas" },
  { id: "import", label: "Google Sheets, Excel o CSV" },
  { id: "manual", label: "Claves o NRC" },
] as const;
type Selection = { text: string; block: string | null };
const emptySelection: Selection = { text: "", block: null };
type QueryAction = "preview" | "professors" | "generate";
type OfferResponse = { cycle?: string; center?: string; queriedAt?: string; subjects: SubjectResult[]; warnings?: string[]; sheet?: string };

const PANELS = [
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
  return <div className={`cuantito-message ${tone}`}><Image src="/cuantito.png" alt="Cuantito, asistente de QHORA" width={86} height={86} /><p>{children}</p></div>;
}

function NrcList({ sections, number }: { sections: Combination["sections"]; number: number }) {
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

  const all = sections.map(({ nrc }) => nrc).join(" ");
  return <div className="nrc-list" role="group" aria-label={`NRC de la propuesta ${number}`}>
    <div className="nrc-heading">
      <div><strong>NRC por materia</strong><small>El NRC (número de registro de curso) identifica la sección en SIIAU. Toca una materia para copiarlo.</small></div>
      <button className="copy-all" onClick={() => copy(all, "all")}>
        {copied === "all" ? "Copiado ✓" : sections.length === 1 ? "Copiar NRC" : "Copiar todos"}
      </button>
    </div>
    <div className="nrc-numbers">
      {sections.map(({ nrc, name, key, section, source }) => {
        const title = (source === "archivo" && name && name !== "Materia sin nombre" ? name : catalogCourse(key)?.name) || name || key;
        return <button key={nrc} aria-label={`Copiar NRC ${nrc} de ${title}, ${key} ${section}`} title={`Copiar NRC ${nrc}`}
          className={copied === nrc ? "copied" : ""} onClick={() => copy(nrc, nrc)}>
          <strong>NRC {nrc}</strong>
          <span>{title}<small>{key}{section && ` · Sección ${section}`}</small></span>
          {copied === nrc && <span className="copy-confirmation" aria-hidden="true">✓ Copiado</span>}
        </button>;
      })}
    </div>
    <span className="visually-hidden" role="status">{copied && (copied === "all" ? "NRC copiados" : `NRC ${copied} copiado`)}</span>
    {manualCopy && <label>Copia el texto seleccionado con la opción Copiar de tu dispositivo.
      <input readOnly value={manualCopy} ref={(field) => field?.select()} onClick={(event) => event.currentTarget.select()} />
    </label>}
  </div>;
}

function ScheduleCard({ combination, number, pending, selected, onSelect }: { combination: Combination; number: number; pending: SubjectResult[]; selected: boolean; onSelect: () => void }) {
  const grid = weekGrid(combination.sections);
  const nrcSections = [...new Map(combination.sections.filter((section) => section.nrc).map((section) => [section.nrc, section])).values()];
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
      {pending.map((subject) => <span key={subject.key}><strong>{subject.key} {subject.name || catalogCourse(subject.key)?.name}</strong> · Sin secciones en este ciclo y centro</span>)}
    </div>}
    {nrcSections.length > 0 && <NrcList key={nrcSections.map(({ nrc }) => nrc).join(" ")} sections={nrcSections} number={number} />}
    <details><summary>Ver secciones y comparación de cupos</summary><div className="section-detail-grid">
      {combination.sections.map((section) => <div key={section.nrc}><strong>{section.key} · {section.name} · {section.section}</strong><span>NRC {section.nrc} · {section.available} disponibles</span><span>{section.localAvailable !== undefined && section.liveAvailable !== undefined ? `Archivo ${section.localAvailable} · SIIAU ${section.liveAvailable} · Faltantes ${section.missingSeats ?? 0}` : section.source === "siiau" ? "Oferta consultada en SIIAU" : "Oferta del archivo"}</span><span>{section.professors.join(", ") || "Profesor por asignar"}</span></div>)}
    </div></details>
    <div className="card-actions"><label className={selected ? "schedule-select selected" : "schedule-select"}><input type="checkbox" checked={selected} onChange={onSelect} /><span>{selected ? "Horario seleccionado" : "Seleccionar horario"}</span></label></div>
  </article>;
}

export default function Home({ initialCycle, cycles }: { initialCycle: string; cycles: string[] }) {
  const [panel, setPanel] = useState<typeof PANELS[number]["id"]>(PANELS[0].id);
  const fileInput = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<typeof SOURCES[number]["id"]>("curriculum");
  const [program, setProgram] = useState<Program>("LIQU");
  const [selections, setSelections] = useState<Record<Program, Selection>>({ LIQU: emptySelection, ICOM: emptySelection });
  const { text: manual, block } = selections[program];
  const [sheetUrl, setSheetUrl] = useState("");
  const [cycle, setCycle] = useState(initialCycle);
  const [center, setCenter] = useState("D");
  const [localSubjects, setLocalSubjects] = useState<SubjectResult[]>([]);
  const [sourceLabel, setSourceLabel] = useState("");
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [resultSubjects, setResultSubjects] = useState<SubjectResult[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loadingSource, setLoadingSource] = useState(false);
  const [pending, setPending] = useState<QueryAction | null>(null);
  const [queryError, setQueryError] = useState("");
  const [offer, setOffer] = useState<SubjectResult[]>([]);
  const [requireSeats, setRequireSeats] = useState(false);
  const [settings, setSettings] = useState(defaultSettings);
  const [page, setPage] = useState(1);
  const [lastChecked, setLastChecked] = useState("");
  const [guideOpen, setGuideOpen] = useState(false);
  const [selectedScheduleIds, setSelectedScheduleIds] = useState<number[]>([]);
  const [exportError, setExportError] = useState("");

  const parsedManual = useMemo(() => parseManual(manual), [manual]);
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
  const options = useMemo(() => professorOptions(professorSubjects), [professorSubjects]);
  const hasSelection = requestedKeys.length + parsedManual.nrcs.length > 0;
  const needsOffer = !offer.length && (parsedManual.nrcs.length > 0 ||
    requestedKeys.some((key) => !activeSubjects.some((subject) => subject.key === key)));
  const issue = filterIssue(settings, options);
  const generated = useMemo(() => activeSubjects.length && !issue ? buildCombinations(activeSubjects, {
    requireSeats, avoidOverlaps: settings.avoidOverlaps, allowUnscheduled: settings.pendingHours !== "exclude",
    fixedNrcs: parsedManual.nrcs, maximum: 2500,
    timeFilter: timeFilter(settings), professors: settings.professors,
  }) : null, [activeSubjects, issue, requireSeats, parsedManual.nrcs, settings]);
  const combinations = generated?.combinations ?? [];
  const totalPages = Math.max(1, Math.ceil(combinations.length / PAGE_SIZE));
  const visible = combinations.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const selectedSchedules = combinations.filter((combination) => selectedScheduleIds.includes(combination.id));

  useEffect(() => {
    if (lastChecked) document.getElementById("resultados")?.scrollIntoView({ block: "start" });
  }, [lastChecked]);

  function resetProposals() {
    setSelectedScheduleIds([]);
    setExportError("");
    setPage(1);
  }

  function applySource(subjects: SubjectResult[], label: string, sourceWarnings: string[] = []) {
    resetProposals();
    setQueryError("");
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
    if (parsedManual.keys.includes(key)) {
      selectCourses([key]);
      return;
    }
    invalidateOffer();
    setSelectedKeys((current) => current.includes(key) ? current.filter((item) => item !== key) : [...current, key]);
  }

  function invalidateOffer() {
    setQueryError("");
    setSettings((current) => ({ ...current, professors: {} }));
    setOffer([]);
    setLastChecked("");
    setError("");
    setResultSubjects(localSubjects);
    resetProposals();
  }

  async function queryOffer(action: QueryAction) {
    if (pending || loadingSource) return;
    const keys = requestedKeys;
    if (keys.length > 20 || parsedManual.nrcs.length > 20) {
      setQueryError("Selecciona hasta 20 claves y 20 NRC para consultar SIIAU.");
      return;
    }
    if (!hasSelection || (action === "generate" && issue)) return;
    setPending(action);
    setQueryError("");
    setError("");
    if (action !== "professors") {
      setOffer([]);
      setLastChecked("");
      setResultSubjects(localSubjects);
      resetProposals();
    }
    try {
      const params = new URLSearchParams({ ciclo: cycle, centro: center });
      if (keys.length) params.set("claves", keys.join(","));
      if (parsedManual.nrcs.length) params.set("nrcs", parsedManual.nrcs.join(","));
      const response = await fetch(`/api/oferta?${params}`);
      const payload: OfferResponse & { error?: string } = await response.json();
      if (!response.ok) throw new Error(payload.error || "No fue posible consultar SIIAU.");
      setOffer(payload.subjects);
      if (action !== "generate") return;
      if (!payload.subjects.some((item) => item.sections.length)) {
        setPanel("offer");
        throw new Error(`SIIAU no devolvió grupos para ${cycle} en el centro ${center}. Consulta el detalle en «Oferta de SIIAU» o elige otro ciclo.`);
      }
      setLastChecked(payload.queriedAt ?? new Date().toISOString());
      const merged = localSubjects.length ? mergeSubjects(localSubjects, payload.subjects) : payload.subjects;
      setResultSubjects(merged);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "No fue posible consultar SIIAU.";
      setQueryError(localSubjects.length ? `${message} Se conservaron los datos del archivo.` : message);
    } finally { setPending(null); }
  }

  function reset() {
    setQueryError("");
    setSettings(defaultSettings);
    setPanel("rules"); setOffer([]); setLocalSubjects([]); setResultSubjects([]); setSelectedKeys([]); setSelectedScheduleIds([]); setSourceLabel(""); setWarnings([]); setError(""); setExportError(""); setMode("curriculum"); setSheetUrl(""); setLastChecked(""); setPage(1);
  }

  function updateSelection(text: string, selectedBlock = block) {
    invalidateOffer();
    const keys = new Set([...parseManual(text).keys, ...selectedKeys]);
    const term = programs[program].semesters.find((item) => item.number === selectedBlock);
    const complete = term && term.courses.every(([key]) => keys.has(key));
    setSelections((current) => ({ ...current, [program]: { text, block: complete ? selectedBlock : null } }));
  }

  function selectCourses(keys: string[], selectedBlock = block) {
    const selectedInFile = selectedKeys.filter((key) => keys.includes(key));
    const text = [manual, ...selectedInFile].join("\n");
    updateSelection(toggleCourses(text, keys), selectedBlock);
    setSelectedKeys((current) => current.filter((key) => !keys.includes(key)));
  }

  function clearKeys() {
    updateSelection("", null);
    setSelectedKeys([]);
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
      <nav className="topbar"><a className="brand" href="#inicio"><span>QHORA</span><small>Horarios CUCEI</small></a><div><button onClick={() => setGuideOpen(true)}>Cómo funciona</button><a href="#crear">Crear horario</a></div></nav>
      <div className="hero-content" id="inicio"><div className="hero-copy"><span className="eyebrow">CUCEI · Herramienta académica</span><h1>Creador de Horarios CUCEI</h1><p>Combina secciones y encuentra horarios compatibles, disponibles y compactos.</p><strong><span>Estequiometría exacta</span> para reducir huecos y mantener tu horario en equilibrio.</strong></div><div className="hero-mascot"><Image src="/cuantito.png" alt="Cuantito" width={300} height={300} priority /><div className="speech">¡Hola! Soy Cuantito.</div></div></div>
    </header>

    {guideOpen && <div className="guide-modal" role="presentation" onMouseDown={() => setGuideOpen(false)}><section role="dialog" aria-modal="true" aria-labelledby="guide-title" onMouseDown={(event) => event.stopPropagation()}><div className="guide-modal-head"><div><span className="section-kicker">Guía rápida</span><h2 id="guide-title">Crea horarios en tres pasos</h2></div><button aria-label="Cerrar guía" onClick={() => setGuideOpen(false)}>×</button></div><p>La oferta puede venir de un archivo o directamente de SIIAU.</p><div className="guide-grid">
      {[
        { n: "01", t: "Elige tus materias", d: "Confirma carrera, ciclo y centro. Usa la malla, importa una hoja o escribe claves y NRC." },
        { n: "02", t: "Elige tu turno", d: "Puedes filtrar profesores y ajustar las opciones avanzadas. Generar horarios consulta SIIAU automáticamente." },
        { n: "03", t: "Compara y elige", d: "Revisa los horarios y copia los NRC por materia o todos juntos." },
      ].map((item) => <article key={item.n}><span>{item.n}</span><h3>{item.t}</h3><p>{item.d}</p></article>)}
    </div><div className="guide-actions"><button onClick={() => window.print()}>Imprimir o guardar guía</button><button onClick={() => setGuideOpen(false)}>Entendido</button></div></section></div>}

    <section className="creator" id="crear">
      <div className="creator-heading"><span className="eyebrow">Paso 1 · Fuente de datos</span>
        <h2>Elige tus materias</h2>
      </div>
      <Tabs className="source-tabs" label="Fuente de datos" items={SOURCES} current={mode} onChange={setMode} />
      <div className="source-box">
        <div className="academic-context">
          <label>Carrera
            <select value={program} disabled={!!pending || loadingSource} onChange={(event) => {
              invalidateOffer();
              setProgram(event.target.value as Program);
              setPanel("rules");
            }}>
              {Object.entries(programs).map(([code, plan]) => <option value={code} key={code}>{plan.name} · {code}</option>)}
            </select>
          </label>
          <label>Ciclo escolar
            <select value={cycle} disabled={!!pending || loadingSource} onChange={(event) => { invalidateOffer(); setCycle(event.target.value); }}>
              {cycles.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label>Centro
            <select value={center} disabled={!!pending || loadingSource} onChange={(event) => { invalidateOffer(); setCenter(event.target.value); }}>
              {UNIVERSITY_CENTERS.map((item) => <option key={item.value} value={item.value}>{item.value} · {item.acronym}</option>)}
            </select>
          </label>
        </div>
        <div id="panel-curriculum" role="tabpanel" aria-labelledby="tab-curriculum" hidden={mode !== "curriculum"}>
          <CurriculumGrid key={program} program={program} block={block} selected={requestedKeys} disabled={!!pending || loadingSource} onToggle={selectCourses} />
        </div>
        <div id="panel-import" role="tabpanel" aria-labelledby="tab-import" hidden={mode !== "import"}>
          <div className="source-content">
            <div><label htmlFor="sheet-url">Google Sheets</label><p>Usa una hoja que se pueda leer con el enlace.</p></div>
            <div className="input-action">
              <input id="sheet-url" type="url" value={sheetUrl} onChange={(event) => setSheetUrl(event.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" />
              <button onClick={loadSheet} disabled={loadingSource || !!pending}>Cargar hoja</button>
            </div>
          </div>
          <div className="source-content">
            <div><label htmlFor="offer-file">Excel o CSV</label><p>En Excel se usa «Bloques horario» o la primera hoja disponible.</p></div>
            <input ref={fileInput} id="offer-file" type="file" hidden accept=".xlsx,.csv" onChange={(event) => loadFile(event.target.files?.[0])} />
            <button className="drop-button" onClick={() => fileInput.current?.click()} disabled={loadingSource || !!pending}>Seleccionar archivo .xlsx o .csv</button>
          </div>
          {loadingSource && <p role="status">Leyendo la oferta…</p>}
        </div>
        <div id="panel-manual" role="tabpanel" aria-labelledby="tab-manual" hidden={mode !== "manual"}>
          <div className="source-content">
            <div><label htmlFor="manual-source">Claves de materias o NRC</label>
              <p>Incluye tu selección de la malla {program}. Separa las claves o los NRC con espacios, comas o saltos de línea.</p>
            </div>
            <textarea id="manual-source" value={manual} disabled={!!pending || loadingSource} onChange={(event) => updateSelection(event.target.value)}
              placeholder={program === "ICOM" ? "I5288, I5247, IG738" : "V7681, V3684, IG738"} rows={4} spellCheck={false} />
            {parsedManual.invalid.length > 0 && <small className="input-warning">No se reconocieron {parsedManual.invalid.join(", ")}</small>}
          </div>
        </div>
        <div className="source-control-row">
          <span aria-live="polite">{requestedKeys.length} {requestedKeys.length === 1 ? "clave" : "claves"} · {parsedManual.nrcs.length} NRC</span>
          <button disabled={!!pending || loadingSource} onClick={clearKeys}>Limpiar claves</button>
          <a href="#filtros" onClick={() => setPanel("rules")}>Continuar ↓</a>
        </div>
      </div>
      {error && <CuantitoMessage tone="warning">{error}</CuantitoMessage>}
      {warnings.map((warning) => <div className="inline-warning" key={warning}>{warning}</div>)}
      {sourceLabel && <div className="loaded-source"><div><span>Oferta cargada</span><strong>{sourceLabel}</strong><small>{localSubjects.length} materias · {localSubjects.reduce((total, subject) => total + subject.sections.length, 0)} secciones</small></div><button disabled={!!pending} onClick={reset}>Quitar oferta</button></div>}

      {localSubjects.length > 0 && <section className="subject-picker"><div><span className="eyebrow">Materias seleccionadas</span><h3>Elige las que participarán</h3><p>Seleccionamos todas las materias de la oferta. Haz clic para excluir o recuperar alguna.</p></div><div className="subject-chips">{localSubjects.map((subject) => <button className={requestedKeys.includes(subject.key) ? "selected" : ""} disabled={!!pending} onClick={() => toggleSubject(subject.key)} key={subject.key}><span>{subject.key}</span><strong>{subject.name}</strong><small>{subject.sections.length} secciones</small></button>)}</div></section>}

      <section className="configuration" id="filtros">
        <div className="rule-heading">
          <h2 className="eyebrow">Paso 2 · Configura tu horario</h2>
          <a href="#crear" aria-label="Cambiar carrera, ciclo o centro">{program} · {cycle} · {UNIVERSITY_CENTERS.find((item) => item.value === center)?.acronym} ↑</a>
        </div>
        <Tabs className="panel-tabs" label="Configuración del horario" items={PANELS} current={panel} onChange={setPanel} />
        <div className="config-main" role="tabpanel" id="panel-rules" aria-labelledby="tab-rules" hidden={panel !== "rules"}>
          <ScheduleFilters settings={settings} options={options} hasSelection={hasSelection}
            selectionId={[program, cycle, center, ...requestedKeys, ...parsedManual.nrcs].join("-")}
            loading={!!pending || loadingSource}
            onOpen={() => { if (needsOffer) queryOffer("professors"); }}
            onChange={(next) => { setSettings(next); resetProposals(); }} />
        </div>
        <div className="config-main offer-preview" role="tabpanel" id="panel-offer" aria-labelledby="tab-offer" hidden={panel !== "offer"}>
          <div className="offer-heading">
            <h3>Oferta de SIIAU · {toSiiauCycle(cycle)} · Centro {center}</h3>
            <button className="generate-button preview-button" onClick={() => queryOffer("preview")}
              disabled={!hasSelection || !!pending || loadingSource}>{pending === "preview" ? "Consultando…" : offer.length ? "Actualizar oferta" : "Cargar oferta de SIIAU"}</button>
          </div>
          <p role="status">{pending ? "Consultando SIIAU…" : offer.length
            ? `${offer.length} ${offer.length === 1 ? "materia" : "materias"} · ${offer.reduce((total, item) => total + item.sections.length, 0)} secciones. Abre una materia para ver el detalle.`
            : "Elige materias y pulsa «Cargar oferta de SIIAU» para revisar horarios, profesores y cupos."}</p>
          <div className="offer-list">
            {offer.map((subject) => {
              const course = catalogCourse(subject.key);
              const total = subject.sections.length;
              const scheduled = subject.sections.filter((section) => section.meetings.length > 0).length;
              return <details key={subject.key} open={total <= 5}>
                <summary>
                  {subject.key} {subject.name || course?.name} · {total === 1 ? "1 sección" : `${total} secciones`}
                  {scheduled < total && ` · ${scheduled} con horario · ${total - scheduled} por confirmar`}
                </summary>
                {!total && <p>
                  {course && "Clave confirmada en el catálogo de CUCEI. "}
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
        <div className="rule-actions">
          <div className="seat-rule">
            <label>
              <input type="checkbox" checked={requireSeats} aria-describedby="seat-note"
                onChange={(event) => { setRequireSeats(event.target.checked); resetProposals(); }} />
              Solo secciones con cupo
            </label>
            <p id="seat-note">Déjalo desmarcado antes de tu agenda. Cuando abra, actívalo y vuelve a generar para verificar cupos.</p>
          </div>
          <button className="generate-button" onClick={() => queryOffer("generate")}
            disabled={!hasSelection || !!issue || !!pending || loadingSource}>
            {pending === "generate" ? "Consultando SIIAU…" : "Generar horarios"}
          </button>
          {!hasSelection && <p>Elige tus materias en el paso 1 para generar horarios.</p>}
          {(issue || queryError) && <p role="alert">{issue || queryError}</p>}
        </div>
      </section>
    </section>

    {generated && <section className="results" id="resultados">
      <div className="results-heading"><div><span className="eyebrow">Paso 3 · Resultados</span><h2>{generated.combinations.length.toLocaleString("es-MX")} combinaciones compatibles</h2><p>{lastChecked ? `Cupos verificados ${new Date(lastChecked).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}.` : "Resultados generados con la oferta cargada."} Primero se muestran las propuestas con menos horarios pendientes y después se ordenan por minutos libres.</p></div><div className="result-metrics"><span><strong>{generated.pending.length}</strong>Pendientes</span><span><strong>{generated.blocked.length}</strong>Sin opción usable</span><span><strong>{generated.combinations[0]?.gapMinutes ?? 0}</strong>Min. huecos mejor opción</span></div></div>
      <div className="result-tools"><a href="#filtros" onClick={() => setPanel("rules")}>Ajustar horario y profesores ↑</a><div className="download-tools"><span>{selectedSchedules.length} seleccionado{selectedSchedules.length === 1 ? "" : "s"}</span><button onClick={() => exportSchedules("csv")}>CSV</button><button onClick={() => exportSchedules("png")}>PNG</button><button onClick={() => exportSchedules("pdf")}>PDF</button></div></div>
      {exportError && <CuantitoMessage tone="warning">{exportError}</CuantitoMessage>}
      {generated.limited && <CuantitoMessage>Encontré muchas opciones. Para mantener la página rápida muestro hasta 2,500 propuestas.</CuantitoMessage>}
      {combinations.length === 0 ? <div className="empty-result"><h3>No hay combinaciones con estos filtros</h3><p>{generated.blocked.length > 0 && `Sin opciones para ${generated.blocked.map((item) => item.key).join(", ")}. `}{requireSeats && generated.blocked.some((subject) => subject.sections.every((s) => s.available <= 0)) ? "Hay grupos publicados sin cupo disponible. Desmarca «Solo secciones con cupo» para explorarlos." : "Revisa el turno, los profesores y las reglas de cupo y traslapes."}</p></div> : <><div className="schedule-list">{visible.map((combination, index) => <ScheduleCard key={combination.id} combination={combination} number={(page - 1) * PAGE_SIZE + index + 1} pending={generated.pending} selected={selectedScheduleIds.includes(combination.id)} onSelect={() => { setExportError(""); setSelectedScheduleIds((current) => current.includes(combination.id) ? current.filter((id) => id !== combination.id) : [...current, combination.id]); }} />)}</div><nav className="pagination" aria-label="Páginas de propuestas"><button disabled={page === 1} onClick={() => setPage((value) => value - 1)}>Anterior</button><span>Página {page} de {totalPages}</span><button disabled={page === totalPages} onClick={() => setPage((value) => value + 1)}>Siguiente</button></nav></>}
    </section>}

    <footer><Image src="/cuantito.png" alt="Cuantito" width={72} height={72} /><div><strong>QHORA · Horarios CUCEI</strong><span>Diseñado con la estequiometría exacta para mantener tu horario en equilibrio.</span></div><small>Los cupos cambian continuamente. Confirma los NRC antes de realizar movimientos.</small></footer>
  </main>;
}
