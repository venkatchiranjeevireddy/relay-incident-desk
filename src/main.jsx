import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Plus,
  FileText,
  ChevronRight,
  Search,
  Radio,
  Layers,
  RotateCw,
  Clock3,
} from "lucide-react";
import "@fontsource-variable/inter/wght.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./style.css";
import Signal from "./Signal.jsx";
import Panel from "./Panel.jsx";
import Report from "./Report.jsx";
import { needsUpdate, priorities } from "../domain.js";
const endpoint = "/api/incidents";
async function request(path = "", body) {
  const response = await fetch(endpoint + path, {
    signal: AbortSignal.timeout(10000),
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const data = await response.json();
  if (!response.ok)
    throw Object.assign(new Error(data.error), { status: response.status });
  return data;
}
function age(i, now) {
  const mins = Math.max(
    0,
    Math.floor(
      ((Date.parse(i.resolvedAt) || now) - Date.parse(i.createdAt)) / 60000,
    ),
  );
  return mins >= 1440
    ? Math.floor(mins / 1440) + "d " + Math.floor((mins % 1440) / 60) + "h"
    : mins >= 60
      ? Math.floor(mins / 60) + "h " + (mins % 60) + "m"
      : mins + "m";
}
function App() {
  const [items, setItems] = useState([]);
  const [now, setNow] = useState(Date.now);
  const [connection, setConnection] = useState("Connecting");
  const [tab, setTab] = useState("Active");
  const [q, setQ] = useState("");
  const [priority, setPriority] = useState("");
  const [due, setDue] = useState(false);
  const [report, setReport] = useState(null);
  const [panel, setPanel] = useState(null);
  const [serviceView, setServiceView] = useState(false);
  const [service, setService] = useState("");
  const [notice, setNotice] = useState("");
  const sequence = useRef(0);
  async function refresh() {
    const id = ++sequence.current;
    try {
      const data = await request();
      if (sequence.current === id) {
        setItems(data);
        setNow(Date.now());
        setConnection("Connected");
      }
      return data;
    } catch {
      if (sequence.current === id) setConnection("Offline");
    }
  }
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => setNotice(""), 2500);
      return () => clearTimeout(id);
    }
  }, [notice]);
  function reset() {
    setDue(false);
    setQ("");
    setPriority("");
    setService("");
    setTab("Active");
    setServiceView(false);
  }
  async function save(item, data) {
    const saved = await request(
      item ? "/" + item._id + "/events" : "",
      item ? { ...data, version: item.version } : data,
    );
    sequence.current++;
    setItems((old) =>
      [saved, ...old.filter((i) => i._id !== saved._id)].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      ),
    );
    setNow(Date.now());
    setPanel(null);
    if (!item) reset();
    else setDue(false);
    setNotice(item ? "Update saved" : "Incident created");
    refresh();
  }
  const services = [...new Set(items.map((i) => i.service))].sort();
  const filtered = items.filter(
    (i) =>
      (!due || needsUpdate(i, now)) &&
      (!priority || i.priority === priority) &&
      (!service || i.service === service) &&
      [i.title, i.owner, i.service]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const matches = (i, t) =>
    t === "All" || (t === "Resolved") === Boolean(i.resolvedAt);
  const rows = filtered.filter((i) => matches(i, tab));
  return (
    <>
      <header>
        <nav>
          <button className="logo" onClick={reset}>
            <b aria-hidden="true">///</b>Relay
          </button>
          <button className={!serviceView ? "selected" : ""} onClick={reset}>
            <Radio />
            Incidents
          </button>
          <button
            className={serviceView ? "selected" : ""}
            onClick={() => setServiceView(true)}
          >
            <Layers />
            Services
          </button>
          <span className="connection">
            <i className={connection === "Connected" ? "green" : ""} />
            {connection}
          </span>
          <button
            aria-label="Refresh"
            title="Refresh incidents"
            onClick={() => {
              setConnection("Refreshing");
              refresh();
            }}
          >
            <RotateCw />
          </button>
        </nav>
      </header>
      <main>
        <div className="line heading">
          <h1>{serviceView ? "Services" : "Incident desk"}</h1>
          <div className="actions">
            <button
              disabled={connection !== "Connected"}
              aria-label="Shift report"
              title="Shift report"
              onClick={() => setReport({ items, now })}
            >
              <FileText />
              <span>Shift report</span>
            </button>
            <button className="primary" onClick={() => setPanel("new")}>
              <Plus />
              New incident
            </button>
          </div>
        </div>
        {connection === "Offline" && (
          <p role="alert">
            Couldn’t refresh incidents. Showing the last available data.
            Retrying every 15 seconds.
          </p>
        )}
        {serviceView ? (
          <section className="box">
            {services.map((s) => {
              const list = items.filter((i) => i.service === s);
              return (
                <button
                  className="service line"
                  key={s}
                  onClick={() => {
                    reset();
                    setService(s);
                    setTab("All");
                  }}
                >
                  <strong>{s}</strong>
                  <span>
                    {list.filter((i) => !i.resolvedAt).length} active ·{" "}
                    {list.length} total
                  </span>
                  <ChevronRight />
                </button>
              );
            })}
            {!services.length && <p>No services reported yet.</p>}
          </section>
        ) : (
          <>
            <Signal
              items={items}
              now={now}
              due={due}
              toggle={() => {
                setDue(!due);
                setTab("Active");
              }}
            />
            <div className="toolbar">
              <div className="tabs">
                {["Active", "Resolved", "All"].map((t) => (
                  <button
                    key={t}
                    className={tab === t ? "selected" : ""}
                    onClick={() => {
                      setTab(t);
                      if (t === "Resolved") setDue(false);
                    }}
                  >
                    {t}
                    <small>
                      {filtered.filter((i) => matches(i, t)).length}
                    </small>
                  </button>
                ))}
              </div>
              <div className="filters">
                <label className="search">
                  <Search />
                  <input
                    type="search"
                    aria-label="Search incidents"
                    placeholder="Search incidents"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                  />
                </label>
                <select
                  aria-label="Priority filter"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                >
                  <option value="">All priorities</option>
                  {priorities.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>
            {service && (
              <button onClick={() => setService("")}>{service} ×</button>
            )}
            <section className="box">
              <div className="row labels">
                <span>Priority</span>
                <span>Incident / Service</span>
                <span>Status</span>
                <span>Owner</span>
                <span>
                  <Clock3 /> Duration
                </span>
              </div>
              {rows.map((i) => (
                <button className="row" key={i._id} onClick={() => setPanel(i)}>
                  <small className={"severity " + i.priority}>
                    <b>
                      <u />
                      <u />
                      <u />
                    </b>
                    {i.priority}
                  </small>
                  <div className="title">
                    <strong>{i.title}</strong>
                    <span>
                      {i.service}{" "}
                      {needsUpdate(i, now) && (
                        <small className="due"> · Update due</small>
                      )}
                    </span>
                  </div>
                  <span className={"status " + i.status}>
                    <i />
                    {i.status}
                  </span>
                  <span className="owner">
                    <b
                      style={{
                        background: [
                          "#dedaf9",
                          "#d4eae4",
                          "#f7dfcc",
                          "#d5e6fa",
                        ][i.owner.charCodeAt(0) % 4],
                      }}
                    >
                      {i.owner
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join("")
                        .toUpperCase()}
                    </b>
                    {i.owner}
                  </span>
                  <small className="age">{age(i, now)}</small>
                  <ChevronRight />
                </button>
              ))}
              {!rows.length && (
                <div className="empty">
                  {connection === "Connecting"
                    ? "Loading incidents…"
                    : connection === "Offline"
                      ? "No cached results"
                      : items.length
                        ? "No matching incidents"
                        : "No incidents yet"}
                  {(priority || q || service || due) && (
                    <button onClick={reset}>Clear filters</button>
                  )}
                </div>
              )}
            </section>
          </>
        )}
      </main>
      {report && <Report {...report} close={() => setReport(null)} />}
      {panel && (
        <Panel
          services={services}
          item={panel === "new" ? null : panel}
          save={save}
          close={() => setPanel(null)}
          refresh={refresh}
        />
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
