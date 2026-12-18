// Settings: stored data, export, import and delete (spec section 11). Unstyled semantic HTML (DEV-018).
// Imported text is only ever rendered as text by Preact; no markup API is used (REQ-142).
import { useState } from "preact/hooks";
import { MAX_IMPORT_BYTES, exportFilename, exportState, parseImport, type ImportResult } from "../plan/portable";
import { forgetAll } from "../review/key";
import { clearAll, loadState, replaceState, storageNotice } from "./store";

type Ok = Extract<ImportResult, { ok: true }>;

export function Settings() {
  const [, bump] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Ok | null>(null);
  const [confirming, setConfirming] = useState(false);
  const st = loadState();

  const doExport = () => {
    const blob = new Blob([exportState(loadState())], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = exportFilename(new Date());
    a.click();
    URL.revokeObjectURL(url);
  };

  const onFile = async (e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    setPending(null);
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setError("The file is larger than 5 megabytes.");
      return;
    }
    const r = parseImport(await file.text());
    if (r.ok) {
      setError(null);
      setPending(r);
    } else setError(r.reason);
  };

  return (
    <div>
      <h1>Settings</h1>
      {storageNotice() ? <p data-testid="storage-notice">Storage is not available. Progress will not be kept after you close this page.</p> : null}
      <section>
        <h2>Stored attempts</h2>
        {st.attempts.length === 0 ? (
          <p data-testid="attempt-list">No attempts stored.</p>
        ) : (
          <ol data-testid="attempt-list">
            {st.attempts.map((a) => (
              <li key={a.id}>{a.type} {a.itemId} {new Date(a.at).toISOString()}</li>
            ))}
          </ol>
        )}
      </section>
      <section>
        <h2>Your data</h2>
        <p><button type="button" onClick={doExport}>Export data</button></p>
        <p>
          <label>
            Import file <input type="file" accept="application/json,.json" onChange={onFile} />
          </label>
        </p>
        {error ? <p role="alert">{error}</p> : null}
        {pending ? (
          <div data-testid="import-preview">
            <p>The file holds {pending.counts.attempts} attempts, {pending.counts.drills} drills, {pending.counts.sprints} sprints.</p>
            <p>Last updated: {new Date(pending.updatedAt).toISOString()}</p>
            <button type="button" onClick={() => { replaceState(pending.state); setPending(null); bump((x) => x + 1); }}>Replace my data</button>{" "}
            <button type="button" onClick={() => setPending(null)}>Cancel import</button>
          </div>
        ) : null}
        <p>
          {confirming ? (
            <span>
              Delete everything stored in this browser? This cannot be undone.{" "}
              <button type="button" onClick={() => { clearAll(); forgetAll(); setConfirming(false); bump((x) => x + 1); }}>Confirm delete</button>{" "}
              <button type="button" onClick={() => setConfirming(false)}>Cancel</button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirming(true)}>Delete all data</button>
          )}
        </p>
      </section>
    </div>
  );
}
