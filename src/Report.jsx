import React, { useRef, useEffect } from "react";
import { Download, X } from "lucide-react";
import { shiftReport } from "../domain.js";

export default function Report({ items, now, close }) {
  const dialog = useRef(null);
  const report = shiftReport(items, now);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  function download() {
    const url = URL.createObjectURL(
      new Blob([report], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download =
      "relay-shift-" + new Date(now).toISOString().slice(0, 10) + ".txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <dialog ref={dialog} onCancel={close} aria-labelledby="report-title">
      <div className="line">
        <small>ALL SERVICES</small>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      <h2 id="report-title">Shift report</h2>
      <p>
        Open incidents by priority, followed by resolutions from the past day.
        “Update due” marks an hour without a note. All times are UTC.
      </p>
      <button className="primary" onClick={download}>
        <Download />
        Download report
      </button>
      <pre>{report}</pre>
    </dialog>
  );
}
