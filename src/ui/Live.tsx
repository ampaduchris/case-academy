// One visually hidden polite live region per screen (REQ-197), and the focus helpers (REQ-195).
import { useEffect, useRef, useState } from "preact/hooks";

type Message = { id: number; text: string };
const KEEP = 4;

/** Messages for a polite live region. Each call adds one node, so each is read out once. */
export function useAnnouncer(): [Message[], (text: string) => void] {
  const [messages, setMessages] = useState<Message[]>([]);
  const next = useRef(0);
  const say = (text: string) => {
    const id = next.current++;
    setMessages((m) => [...m, { id, text }].slice(-KEEP));
  };
  return [messages, say];
}

export function Live({ messages }: { messages: Message[] }) {
  return (
    <div class="vh" role="status" aria-live="polite" data-testid="live">
      {messages.map((m) => <p key={m.id}>{m.text}</p>)}
    </div>
  );
}

/** The heading of the screen that is showing: its title if it has one, else its h1. */
export function focusHeading(root: ParentNode = document): void {
  const h = root.querySelector<HTMLElement>("main .title") ?? root.querySelector<HTMLElement>("main h1");
  if (h) { h.tabIndex = -1; h.focus(); }
}

/** Focus a heading or other element and keep it out of the tab order. */
export function focusEl(el: HTMLElement | null): void {
  if (!el) return;
  el.tabIndex = -1;
  el.focus();
}

/** Run `fn` when `dep` changes, but not on the first render. */
export function useOnChange(dep: unknown, fn: () => void): void {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    fn();
  }, [dep]);
}
