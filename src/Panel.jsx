import React, { useEffect, useRef, useState } from "react";
import { Copy, X, Check } from "lucide-react";
import { allowed, handoff, priorities } from "../domain.js";
export default function Panel({ item, close, save, refresh, services }) {
  const dialog = useRef();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copy, setCopy] = useState("");
  const [base, setBase] = useState(item);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await save(base, data);
    } catch (err) {
      if (err.status === 409) {
        const latest = await refresh();
        const next = latest?.find((i) => i._id === base._id);
        if (next) setBase(next);
      }
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function copyText() {
    try {
      await navigator.clipboard.writeText(handoff(base));
      setCopy("Copied");
      setTimeout(() => setCopy(""), 2000);
    } catch {
      setCopy("manual");
    }
  }
  return (
    <dialog
      aria-labelledby="heading"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="line">
        <small>{base ? base.service : "INCIDENT DESK"}</small>
        <button aria-label="Close" disabled={busy} onClick={close}>
          <X />
        </button>
      </div>
      <h2 id="heading">{base?.title || "New incident"}</h2>
      {base && (
        <>
          <div className="line">
            <b>
              {base.priority} · {base.status}
            </b>
            <button onClick={copyText}>
              {copy === "Copied" ? <Check /> : <Copy />}
              {copy === "Copied" ? copy : "Copy handoff"}
            </button>
          </div>
          {copy === "manual" && (
            <textarea
              aria-label="Handoff"
              readOnly
              onFocus={(e) => e.target.select()}
              value={handoff(base)}
            />
          )}
          <h3>Timeline</h3>
          <ol>
            {base.events.map((e, k) => (
              <li key={k}>
                <strong>{e.status}</strong> · {e.owner}
                <small>{new Date(e.at).toLocaleString()}</small>
                <p>{e.note}</p>
              </li>
            ))}
          </ol>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {base?.status !== "Resolved" && (
        <form onSubmit={submit}>
          {base ? (
            <h3>Post an update</h3>
          ) : (
            <>
              <label>
                Incident title
                <input
                  required
                  minLength="4"
                  maxLength="100"
                  name="title"
                  placeholder="What went wrong?"
                />
              </label>
              <div className="fields">
                <label>
                  Service
                  <input
                    required
                    maxLength="40"
                    name="service"
                    list="services"
                    placeholder="Payments API"
                  />
                </label>
                <datalist id="services">
                  {services.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </datalist>
                <label>
                  Priority
                  <select name="priority" defaultValue="P2">
                    {priorities.map((p, i) => (
                      <option key={p} value={p}>
                        {p} · {["Critical", "Major", "Minor"][i]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          )}
          <div className="fields" key={base?.version}>
            {base && (
              <label>
                Status
                <select name="status" defaultValue={base.status}>
                  {allowed(base.status).map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Owner
              <input
                required
                name="owner"
                maxLength="40"
                defaultValue={base?.owner}
                placeholder="Responder name"
              />
            </label>
          </div>
          <label>
            {base ? "Update" : "Impact"}
            <textarea
              required
              name="note"
              minLength="4"
              maxLength="800"
              placeholder={
                base
                  ? "What changed? What should the next responder check?"
                  : "Who is affected and how?"
              }
            />
          </label>
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : base ? "Save update" : "Create incident"}
          </button>
        </form>
      )}
    </dialog>
  );
}
