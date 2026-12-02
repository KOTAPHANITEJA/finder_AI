"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  AudioLines,
  BookOpen,
  Bookmark,
  Boxes,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronRight,
  CircleHelp,
  Crosshair,
  FileText,
  Focus,
  GraduationCap,
  Layers3,
  LayoutDashboard,
  LoaderCircle,
  Menu,
  Mountain,
  Network,
  Plus,
  Radio,
  ScanLine,
  Search,
  Target,
  Upload,
} from "lucide-react";

import Terrain from "./Terrain";
import { starters } from "../lib/materials.mjs";
import { chunksOf, verdict } from "../lib/retrieval.mjs";

const key = "gapfinder.workspace.v1";

const nav = [
  ["Overview", LayoutDashboard],
  ["Materials", Layers3],
  ["Gap journal", Bookmark],
];

const sampleIcons = {
  networks: Network,
  databases: Boxes,
  nlp: AudioLines,
};

const dateFormat = (date, options) =>
  new Intl.DateTimeFormat("en-GB", options).format(new Date(date));

const pairKey = (item) => JSON.stringify([item.materialId, item.topic]);

// Works on localhost and on a local network address served over HTTP.
function createRecordId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

function currentTopics(history) {
  const latest = new Map();

  for (const run of history) {
    for (const item of run.items) {
      const id = pairKey(item);
      if (!latest.has(id)) latest.set(id, item);
    }
  }

  return [...latest.values()];
}

function Brand() {
  return (
    <div className="brand">
      <span className="brandIcon">
        <Mountain size={25} strokeWidth={2.2} />
      </span>
      <span>
        GapFinder <em>AI</em>
      </span>
    </div>
  );
}

function Label({ children }) {
  return <div className="eyebrow">{children}</div>;
}

function MaterialRow({ note, onClick }) {
  const Icon = sampleIcons[note.id] || FileText;
  const sections = new Set(chunksOf(note.text).map((c) => c.heading)).size;

  return (
    <button className="materialRow" onClick={onClick}>
      <span className={"tile " + (note.sample ? note.id : "own")}>
        <Icon size={21} />
      </span>
      <span className="rowText">
        <strong>{note.title}</strong>
        <small>
          {sections} {sections === 1 ? "topic" : "topics"}
          <i /> {note.sample ? "Sample notes" : "Your notes"}
        </small>
      </span>
      <ChevronRight size={17} />
    </button>
  );
}

function ConfidenceChart({ history }) {
  const entries = history.slice(0, 7).reverse();

  return (
    <div className="chart" aria-label="Correct answers per recent diagnostic">
      {Array.from({ length: 7 }, (_, i) => {
        const run = entries[i];
        const fraction = run
          ? run.items.filter((item) => item.correct).length / run.items.length
          : 0;

        return (
          <div
            key={i}
            className={"bar " + (run ? "recorded" : "")}
            title={run ? Math.round(fraction * 100) + "% correct" : "No diagnostic"}
          >
            <span style={{ height: run ? 5 + fraction * 95 + "%" : "0%" }} />
          </div>
        );
      })}
    </div>
  );
}

function StudyQuestion({ session, onFinish, onExit }) {
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState(null);
  const [confidence, setConfidence] = useState(null);
  const [checked, setChecked] = useState(false);
  const [answers, setAnswers] = useState([]);

  const q = session.questions[index];
  const correct = choice === q.correct;
  const lastQuestion = index === session.questions.length - 1;

  function next() {
    const item = {
      topic: q.topic,
      materialId: session.note.id,
      title: session.note.title,
      correct,
      confident: confidence,
      explanation: q.explanation,
      quote: q.quote,
      source: q.source,
      prompt: q.prompt,
      selected: q.options[choice],
      expected: q.options[q.correct],
    };

    const list = [...answers, item];

    if (lastQuestion) {
      onFinish({
        id: createRecordId(),
        at: new Date().toISOString(),
        title: session.note.title,
        mode: session.mode,
        items: list,
      });
      return;
    }

    setAnswers(list);
    setIndex(index + 1);
    setChoice(null);
    setConfidence(null);
    setChecked(false);
  }

  return (
    <section className="sheet narrow fade">
      <div className="spread">
        <span className="pill">{session.mode}</span>
        <span className="muted">
          Question {index + 1} of {session.questions.length}
        </span>
      </div>

      <div className="meter">
        <span style={{ width: ((index + 1) / session.questions.length) * 100 + "%" }} />
      </div>

      <Label>{q.topic}</Label>
      <h2 className="question">{q.prompt}</h2>

      <div className="options">
        {q.options.map((option, i) => (
          <button
            key={i}
            disabled={checked}
            aria-pressed={choice === i}
            onClick={() => setChoice(i)}
            className={
              "option " +
              (choice === i ? "chosen " : "") +
              (checked && i === q.correct ? "right" : "") +
              (checked && !correct && choice === i ? " wrong" : "")
            }
          >
            <b>{String.fromCharCode(65 + i)}</b>
            {option}
            {checked && i === q.correct && <Check size={18} />}
          </button>
        ))}
      </div>

      {!checked ? (
        <>
          <h3>How sure are you?</h3>
          <div className="seg">
            {[
              [false, "Unsure"],
              [true, "Confident"],
            ].map(([value, label]) => (
              <button
                key={label}
                aria-pressed={confidence === value}
                className={confidence === value ? "active" : ""}
                onClick={() => setConfidence(value)}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            className="primary"
            disabled={choice === null || confidence === null}
            onClick={() => setChecked(true)}
          >
            <ScanLine size={17} /> Check answer
          </button>
        </>
      ) : (
        <div className="feedback fade" role="status">
          <strong>
            {correct ? "Correct" : "Needs review"} · {verdict(correct, confidence)}
          </strong>
          <p>{q.explanation}</p>
          <blockquote>
            “{q.quote}”
            <cite>
              {session.note.title} · {q.source.id} · {q.source.heading}
            </cite>
          </blockquote>
          <button className="primary" onClick={next}>
            {lastQuestion ? "See results" : "Next question"}
          </button>
        </div>
      )}

      <button className="textBtn exit" onClick={onExit}>
        Exit diagnostic
      </button>
    </section>
  );
}

function AddMaterial({ save, back }) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  async function filePicked(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!/\.(md|txt)$/i.test(file.name) || file.size > 70000) {
      setError("Choose a .txt or .md file under 70 KB.");
      return;
    }

    try {
      const value = await file.text();
      if (value.trim().length > 14000) {
        throw new Error("Use a file with up to 14,000 characters.");
      }
      setText(value);
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, "").slice(0, 80));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  function submit(event) {
    event.preventDefault();
    const chunks = chunksOf(text);

    if (!title.trim() || text.trim().length < 60 || !chunks.length || chunks.length > 64) {
      setError("Add a title and at least 60 characters of notes across 1–64 passages.");
      return;
    }

    save({
      id: createRecordId(),
      title: title.trim(),
      text: text.trim(),
      sample: false,
    });
  }

  return (
    <form className="sheet narrow form fade" onSubmit={submit}>
      <Label>Study material</Label>
      <h2>Add your notes</h2>
      <p className="muted">
        Paste a chapter or import a text file. Markdown headings group your notes into topics.
      </p>

      <label className="upload">
        <Upload size={22} />
        <strong>Choose a notes file</strong>
        <small>.txt or .md</small>
        <input
          aria-label="Choose notes file"
          type="file"
          accept=".txt,.md,text/plain,text/markdown"
          onChange={filePicked}
        />
      </label>

      <label>
        Material title
        <input
          required
          maxLength={80}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Operating systems"
        />
      </label>

      <label>
        Notes
        <textarea
          required
          rows={8}
          maxLength={14000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"## Virtual memory\nWrite or paste your notes here…"}
        />
      </label>

      <small className="muted">{text.length.toLocaleString()} / 14,000 characters</small>
      {error && <p className="error" role="alert">{error}</p>}

      <div className="actions">
        <button className="primary" type="submit">Save material</button>
        <button className="secondary" type="button" onClick={back}>Cancel</button>
      </div>
    </form>
  );
}

export default function Workspace() {
  const [page, setPage] = useState("Overview");
  const [menu, setMenu] = useState(false);
  const [notes, setNotes] = useState([]);
  const [history, setHistory] = useState([]);
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState(null);
  const [today, setToday] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState(starters[0].id);
  const [focus, setFocus] = useState("");
  const [session, setSession] = useState(null);
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const requestRef = useRef(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "{}");

      if (Array.isArray(saved.notes)) {
        setNotes(saved.notes.filter((note) =>
          typeof note?.text === "string" &&
          typeof note?.id === "string" &&
          typeof note?.title === "string"
        ));
      }

      if (Array.isArray(saved.history)) {
        setHistory(saved.history.filter((run) =>
          Array.isArray(run?.items) &&
          run.items.length &&
          run.items.every((item) => item?.source && typeof item.topic === "string")
        ));
      }
    } catch {
      setNotice("Saved study data could not be read on this device.");
    }

    setReady(true);
    setToday(dateFormat(Date.now(), {
      weekday: "short",
      day: "numeric",
      month: "short",
    }));

    fetch("/api/status")
      .then((response) => response.json())
      .then((data) => setLive(data.live))
      .catch(() => setLive(null));

    return () => requestRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(key, JSON.stringify({ notes, history }));
    } catch {
      setNotice(
        "Your browser could not save progress. This session is still available until you close the page."
      );
    }
  }, [notes, history, ready]);

  const materials = [...notes, ...starters];
  const current = materials.find((note) => note.id === selected) || starters[0];
  const gaps = currentTopics(history).filter((item) => !item.correct || !item.confident);
  const topics = [...new Set(chunksOf(current.text).map((chunk) => chunk.heading))];
  const visibleMaterials = materials.filter((note) =>
    note.title.toLowerCase().includes(search.trim().toLowerCase())
  );

  function go(nextPage) {
    requestRef.current?.abort();
    requestRef.current = null;
    setBusy(false);
    setError("");
    setMenu(false);
    setPage(nextPage);
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }

  function setup(id = selected, heading = "") {
    setSelected(id);
    setFocus(heading);
    go("Diagnostic");
  }

  async function start() {
    if (requestRef.current) return;

    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: current.text, focus }),
        signal: controller.signal,
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The diagnostic could not start.");
      if (requestRef.current !== controller) return;

      setSession({ ...data, note: current });
      go("Practice");
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err.message || "Connection failed. Please retry.");
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setBusy(false);
      }
    }
  }

  function finish(run) {
    setHistory((previous) => [run, ...previous].slice(0, 40));
    setReport(run);
    go("Results");
  }

  const titles = {
    Overview: "Study overview",
    Materials: "Your materials",
    "Gap journal": "Gap journal",
    Diagnostic: "Set up a diagnostic",
    "Add material": "Add material",
    Practice: "Diagnostic in progress",
    Results: "Diagnostic results",
  };

  const subtitles = {
    Overview: "A clearer picture of what you know and what to revisit.",
    Materials: "Choose a material to start a short, source-grounded diagnostic.",
    "Gap journal": "Topics to revisit, based on your latest answer and confidence.",
    Diagnostic: "Choose the material and topics you want to test.",
    Practice: session?.note.title,
    Results: report?.title,
    "Add material": "Bring your own learning material into the workspace.",
  };

  function gapRow(item) {
    return (
      <button
        className="gapRow"
        key={pairKey(item)}
        onClick={() => setup(item.materialId, item.topic)}
      >
        <span className="gapDot" />
        <span className="rowText">
          <strong>{item.topic}</strong>
          <small>{verdict(item.correct, item.confident)}</small>
        </span>
        <ChevronRight size={16} />
      </button>
    );
  }

  return (
    <div className="shell">
      {menu && (
        <button
          aria-label="Close navigation"
          className="scrim"
          onClick={() => setMenu(false)}
        />
      )}

      <aside className={"sidebar " + (menu ? "open" : "")}>
        <Brand />
        <div className="navBlock">
          <Label>Workspace</Label>
          <nav>
            {nav.map(([name, Icon]) => (
              <button
                key={name}
                onClick={() => go(name)}
                className={page === name ? "navActive" : ""}
                aria-current={page === name ? "page" : undefined}
              >
                <Icon size={19} />
                {name}
                {name === "Gap journal" && gaps.length > 0 && <b>{gaps.length}</b>}
              </button>
            ))}
          </nav>
        </div>

        <div className="sideFoot">
          <div className="avatar"><GraduationCap size={20} /></div>
          <div>
            <strong>Personal workspace</strong>
            <small>Saved on this device</small>
          </div>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <button
            className="mobileMenu"
            aria-label="Open navigation"
            onClick={() => setMenu(true)}
          >
            <Menu size={21} />
          </button>
          <span className="crumb">
            Workspace <span>/</span> <b>{page}</b>
          </span>
          <span className="mode">
            <span className={live ? "liveDot" : "demoDot"} />
            {live === null ? "Study workspace" : live ? "AI mode" : "Sample mode"}
          </span>
        </header>

        <div className="content">
          <div className="heading">
            <div>
              <h1>{titles[page]}</h1>
              <p>{subtitles[page]}</p>
            </div>
            {page === "Overview" && (
              <span className="date"><CalendarDays size={15} />{today}</span>
            )}
            {page === "Materials" && (
              <button className="primary" onClick={() => go("Add material")}>
                <Plus size={16} /> Add material
              </button>
            )}
          </div>

          {notice && <p className="notice" role="status">{notice}</p>}

          {page === "Overview" && (
            <div className="fade">
              <section className="hero">
                <div className="heroGrid" />
                <Terrain />
                <div className="heroText">
                  <span className="heroTag"><Radio size={14} /> Diagnostic practice</span>
                  <h2>Find your<br /><em>knowledge gaps.</em></h2>
                  <p>Test your recall, check the evidence, and see exactly what to study next.</p>
                  <button className="heroBtn" onClick={() => setup()}>
                    <ScanLine size={17} /> Start a diagnostic
                  </button>
                </div>
              </section>

              <div className="stats">
                {[
                  [BookOpen, "Study materials", materials.length, "Available in your library", "lavender"],
                  [Focus, "Open gaps", gaps.length, "Topics to revisit", "peach"],
                  [CheckCheck, "Diagnostics", history.length, "Completed sessions", "mint"],
                ].map(([Icon, name, value, description, color]) => (
                  <div className="stat" key={name}>
                    <div className="spread">
                      <span>{name}</span>
                      <span className={"mini " + color}><Icon size={18} /></span>
                    </div>
                    <b>{String(value).padStart(2, "0")}</b>
                    <small>{description}</small>
                  </div>
                ))}
              </div>

              <div className="panels">
                <section className="panel">
                  <div className="panelHead">
                    <div><Label>Study library</Label><h2>Your materials</h2></div>
                    <button className="textBtn" onClick={() => go("Materials")}>View all</button>
                  </div>
                  {materials.slice(0, 3).map((note) => (
                    <MaterialRow key={note.id} note={note} onClick={() => setup(note.id)} />
                  ))}
                </section>

                <section className="panel">
                  <div className="panelHead">
                    <div><Label>Revision queue</Label><h2>Focus next</h2></div>
                    <Crosshair className="muted" size={20} />
                  </div>
                  {gaps.length ? gaps.slice(0, 3).map(gapRow) : (
                    <div className="empty">
                      <span className="targetArt"><Target size={27} /></span>
                      <strong>{history.length ? "No open gaps" : "Your first findings go here"}</strong>
                      <p>
                        {history.length
                          ? "Try another topic to extend your coverage."
                          : "Complete a diagnostic to uncover topics worth revisiting."}
                      </p>
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {page === "Materials" && (
            <section className="panel fade">
              <label className="search">
                <Search size={18} />
                <input
                  aria-label="Search materials"
                  placeholder="Search materials"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              {visibleMaterials.map((note) => (
                <MaterialRow key={note.id} note={note} onClick={() => setup(note.id)} />
              ))}
              {visibleMaterials.length === 0 && (
                <p className="muted">No materials match your search.</p>
              )}
            </section>
          )}

          {page === "Add material" && (
            <AddMaterial
              back={() => go("Materials")}
              save={(note) => {
                setNotes((previous) => [note, ...previous]);
                setup(note.id);
              }}
            />
          )}

          {page === "Diagnostic" && (
            <section className="sheet narrow form fade">
              <Label>Diagnostic settings</Label>
              <h2>Build your practice set</h2>
              <label>
                Study material
                <select
                  disabled={busy}
                  value={current.id}
                  onChange={(e) => {
                    setSelected(e.target.value);
                    setFocus("");
                    setError("");
                  }}
                >
                  {materials.map((note) => (
                    <option key={note.id} value={note.id}>{note.title}</option>
                  ))}
                </select>
              </label>

              <label>
                Focus topic
                <select
                  disabled={busy}
                  value={focus}
                  onChange={(e) => setFocus(e.target.value)}
                >
                  <option value="">Mixed topics · up to 3 questions</option>
                  {topics.map((topic) => <option key={topic} value={topic}>{topic}</option>)}
                </select>
              </label>

              <details>
                <summary>Preview source notes</summary>
                <div className="noteBody">{current.text}</div>
              </details>

              <p className="hint">
                <CircleHelp size={18} />
                {live
                  ? "Your selected notes go to the AI provider to generate and cite practice questions."
                  : current.sample
                    ? "Sample practice uses authored questions and retrieves evidence from this material."
                      : "You can save and preview custom notes here. To generate questions, set GOOGLE_GENERATIVE_AI_API_KEY in .env.local and restart."}
              </p>

              {error && <p className="error" role="alert">{error}</p>}

              <button
                className="primary"
                disabled={busy || (!current.sample && live === false)}
                onClick={start}
              >
                {busy ? <LoaderCircle size={17} className="spin" /> : <ScanLine size={17} />}
                {busy ? "Preparing questions…" : "Begin diagnostic"}
              </button>
            </section>
          )}

          {page === "Practice" && session && (
            <StudyQuestion
              session={session}
              onFinish={finish}
              onExit={() => go("Diagnostic")}
            />
          )}

          {page === "Results" && report && (
            <section className="sheet narrow fade">
              <Label>{report.mode}</Label>
              <h2>
                {report.items.filter((item) => item.correct).length} of {report.items.length} correct
              </h2>
              <p className="muted">
                Your confidence and accuracy determine which topics return to the revision queue.
              </p>
              {report.items.map((item) => (
                <details className="result" key={item.topic}>
                  <summary>
                    <span>{item.topic}</span>
                    <small className={item.correct && item.confident ? "good" : "review"}>
                      {verdict(item.correct, item.confident)}
                    </small>
                  </summary>
                  <p>{item.prompt}</p>
                  <p><b>Your answer</b> · {item.selected}</p>
                  {!item.correct && <p><b>Correct answer</b> · {item.expected}</p>}
                  <p>{item.explanation}</p>
                  <blockquote>
                    “{item.quote}”
                    <cite>{item.title} · {item.source.id}</cite>
                  </blockquote>
                </details>
              ))}
              <div className="actions">
                <button className="primary" onClick={() => go("Gap journal")}>Open gap journal</button>
                <button className="secondary" onClick={() => setup()}>Practice again</button>
              </div>
            </section>
          )}

          {page === "Gap journal" && (
            <div className="panels fade">
              <section className="panel">
                <div className="panelHead">
                  <div>
                    <Label>Revision queue</Label>
                    <h2>Open gaps <small>{gaps.length}</small></h2>
                  </div>
                  <Target size={20} />
                </div>
                {gaps.length ? gaps.map(gapRow) : (
                  <div className="empty">
                    <Target size={25} />
                    <strong>No open gaps yet</strong>
                    <p>Missed or uncertain answers appear here after a diagnostic.</p>
                    <button className="secondary" onClick={() => setup()}>Start practice</button>
                  </div>
                )}
              </section>

              <section className="panel">
                <div className="panelHead">
                  <div><Label>Study activity</Label><h2>Recent diagnostics</h2></div>
                  <Activity size={20} />
                </div>
                {history.length ? (
                  <>
                    <ConfidenceChart history={history} />
                    {history.map((run) => (
                      <button
                        className="gapRow"
                        key={run.id}
                        onClick={() => {
                          setReport(run);
                          go("Results");
                        }}
                      >
                        <span className="rowText">
                          <strong>{run.title}</strong>
                          <small>
                            {dateFormat(run.at, { day: "numeric", month: "short" })} ·{" "}
                            {run.items.filter((item) => item.correct).length}/{run.items.length} correct
                          </small>
                        </span>
                        <ChevronRight size={16} />
                      </button>
                    ))}
                  </>
                ) : (
                  <p className="muted">Completed sessions will appear here.</p>
                )}
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}