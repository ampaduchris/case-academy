// Settings: stored data, export, import and delete (spec section 11). Styled to DESIGN.md by session 3.9f.
// Imported text is only ever rendered as text by Preact; no markup API is used (REQ-142).
import { useState } from "preact/hooks";
import { MAX_IMPORT_BYTES, exportFilename, exportState, parseImport, type ImportResult } from "../plan/portable";
import { forgetAll } from "../review/key";
import { clearAll, loadState, replaceState, storageNotice } from "./store";
import { findItem } from "./content";

const TYPES: Record<string, string> = { case: "Case", estimation: "Estimation", chart: "Chart set", audio: "Audio episode", interview: "Interview" };
const when = (t: number) => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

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
    <>
      <div class="head"><h1>Settings</h1></div>
      <div class="stack-l">
        {storageNotice() ? <p class="notice warn" data-testid="storage-notice">Storage is not available. Progress will not be kept after you close this page.</p> : null}
        <div class="halves">
          <section class="stack">
            <h2>Stored attempts</h2>
            {st.attempts.length === 0 ? (
              <p data-testid="attempt-list">No attempts stored.</p>
            ) : (
              <ol class="rows" data-testid="attempt-list">
                {st.attempts.map((a) => (
                  <li key={a.id}>
                    <span>{findItem(a.itemId)?.title ?? a.itemId}</span>
                    <span class="small quiet">{TYPES[a.type] ?? a.type}</span>
                    <span class="sub small quiet">{when(a.at)}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
          <section class="stack-l">
            <div class="stack">
              <h2>Your data</h2>
              <p>Everything is kept in this browser.</p>
              <div class="actions"><button type="button" onClick={doExport}>Export data</button></div>
              <div class="field">
                <label for="import-file">Import file</label>
                <input id="import-file" type="file" accept="application/json,.json" onChange={onFile} />
              </div>
            </div>
            {error ? <p class="notice warn" role="alert">{error}</p> : null}
            {pending ? (
              <div class="notice" data-testid="import-preview">
                <p>The file holds {pending.counts.attempts} attempts, {pending.counts.drills} drills, {pending.counts.sprints} sprints.</p>
                <p>Last updated: {when(new Date(pending.updatedAt).getTime())}</p>
                <div class="actions">
                  <button type="button" class="primary" onClick={() => { replaceState(pending.state); setPending(null); bump((x) => x + 1); }}>Replace my data</button>
                  <button type="button" onClick={() => setPending(null)}>Cancel import</button>
                </div>
              </div>
            ) : null}
            {confirming ? (
              <div class="notice warn">
                <p>Delete everything stored in this browser? This cannot be undone.</p>
                <div class="actions">
                  <button type="button" class="danger" onClick={() => { clearAll(); forgetAll(); setConfirming(false); bump((x) => x + 1); }}>Confirm delete</button>
                  <button type="button" onClick={() => setConfirming(false)}>Cancel</button>
                </div>
              </div>
            ) : (
              <div class="actions"><button type="button" class="danger" onClick={() => setConfirming(true)}>Delete all data</button></div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
