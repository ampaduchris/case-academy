// Dictation (REQ-198, DESIGN.md 4.8). The button exists only where the browser has speech recognition.
// Dictated words are added to the same field that typing fills, so they can be edited before a turn is sent.
import { useLayoutEffect, useRef, useState } from "preact/hooks";

type Result = { isFinal: boolean; 0: { transcript: string } };
type RecEvent = { resultIndex: number; results: ArrayLike<Result> };
type Recogniser = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: RecEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
};
type Ctor = new () => Recogniser;

/** The browser's recogniser, or null. Read at use, not at load, so a page that gains one later still offers it. */
export function speechCtor(): Ctor | null {
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Only one field listens at a time. */
let active: { stop: () => void } | null = null;

/** Join dictated words onto what is in the field. */
export const joinDictated = (field: string, said: string): string => {
  const add = said.trim();
  if (add === "") return field;
  return field.trim() === "" ? add : `${field.replace(/\s+$/, "")} ${add}`;
};

export function Dictate({ value, onText }: { value: string; onText: (next: string) => void }) {
  const Ctor = speechCtor();
  const [on, setOn] = useState(false);
  const rec = useRef<Recogniser | null>(null);
  const latest = useRef(value);
  latest.current = value;
  const push = useRef(onText);
  push.current = onText;

  const stop = () => {
    const r = rec.current;
    rec.current = null;
    if (active && active === handle.current) active = null;
    setOn(false);
    if (r) {
      r.onresult = null;
      r.onend = null;
      r.onerror = null;
      try { r.stop(); } catch { /* already stopped */ }
    }
  };
  const handle = useRef({ stop });
  handle.current = { stop };

  // a layout effect, so the cleanup runs as the field goes, not a frame later
  useLayoutEffect(() => () => handle.current.stop(), []);

  if (!Ctor) return null;

  const start = () => {
    active?.stop();
    const r = new Ctor();
    r.continuous = true;
    r.interimResults = false;
    r.lang = "en-GB";
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]!;
        if (!res.isFinal) continue;
        const next = joinDictated(latest.current, res[0].transcript);
        latest.current = next;
        push.current(next);
      }
    };
    r.onend = () => stop();
    r.onerror = () => stop();
    rec.current = r;
    active = handle.current;
    setOn(true);
    r.start();
  };

  return (
    <>
      <button type="button" aria-pressed={on} onClick={() => (on ? stop() : start())}>{on ? "Stop dictating" : "Dictate"}</button>
      {on ? <span class="good">Listening</span> : null}
    </>
  );
}
