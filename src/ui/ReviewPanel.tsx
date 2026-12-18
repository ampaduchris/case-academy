// The optional model review (spec section 12). Unstyled semantic HTML (DEV-018).
// Every model string is a child text node. No markup API is used anywhere (REQ-162).
import { useState } from "preact/hooks";
import { getKey, isRemembered, loadRemembered, loadSettings, saveSettings, setKey, setRemember } from "../review/key";
import { PROVIDERS, PROVIDER_IDS, type ProviderId } from "../review/providers";
import { requestReview, type ReviewInput, type ReviewResult } from "../review/request";
import { HEADING, KEY_NOTICE, NO_KEY_REASON, QUOTE_MISSING, disagreement, quoteFound } from "../review/view";
import type { Review } from "../review/validate";
import type { Attempt, Scorecard } from "../scorer";

let loaded = false;

export function ReviewPanel({ input }: { input: ReviewInput }) {
  if (!loaded) {
    loaded = true;
    loadRemembered();
  }
  const [key, setKeyState] = useState(getKey());
  const [remember, setRememberState] = useState(isRemembered());
  const [settings, setSettings] = useState(loadSettings());
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ReviewResult | null>(null);

  const change = (s: typeof settings) => {
    setSettings(s);
    saveSettings(s);
  };
  const pick = (id: ProviderId) => change({ provider: id, model: PROVIDERS[id].defaultModel });

  // REQ-155: a review starts only here, on the candidate's click.
  const ask = async () => {
    if (busy || !key) return;
    setBusy(true);
    setResult(null);
    const r = await requestReview({ provider: settings.provider, model: settings.model, key, input });
    setResult(r);
    setBusy(false);
  };

  return (
    <section data-testid="review-panel">
      <h3>Model review (optional)</h3>
      <KeyNotice />
      <p>
        <label>
          Provider{" "}
          <select value={settings.provider} onChange={(e) => pick((e.target as HTMLSelectElement).value as ProviderId)}>
            {PROVIDER_IDS.map((id) => (
              <option key={id} value={id}>{PROVIDERS[id].label}</option>
            ))}
          </select>
        </label>{" "}
        <label>
          Model{" "}
          <input type="text" value={settings.model} onInput={(e) => change({ ...settings, model: (e.target as HTMLInputElement).value })} />
        </label>
      </p>
      <p>
        <label>
          Your key{" "}
          <input
            type="password"
            autocomplete="off"
            value={key}
            onInput={(e) => {
              const v = (e.target as HTMLInputElement).value;
              setKeyState(v);
              setKey(v);
            }}
          />
        </label>
      </p>
      <p>
        <label>
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => {
              const on = (e.target as HTMLInputElement).checked;
              setRememberState(on);
              setRemember(on);
            }}
          />{" "}
          remember this key on this device
        </label>
      </p>
      <ReviewControl hasKey={key !== ""} busy={busy} onAsk={ask} />
      {result && !result.ok ? (
        <p role="alert" data-testid="review-error">
          {result.message} The rule scorecard is unchanged. Press the button to try again.
        </p>
      ) : null}
      {result && result.ok ? <ReviewView review={result.review} provider={result.provider} model={result.model} attempt={input.attempt} card={input.card} /> : null}
    </section>
  );
}

/** REQ-152: the four statements next to the key field. */
export function KeyNotice() {
  return (
    <ul data-testid="key-notice">
      {KEY_NOTICE.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

/** REQ-150: with no key, a one-line reason instead of a button. */
export function ReviewControl({ hasKey, busy, onAsk }: { hasKey: boolean; busy: boolean; onAsk: () => void }) {
  return hasKey ? (
    <p>
      <button type="button" disabled={busy} onClick={onAsk}>{busy ? "Asking for a review" : "Ask for a model review"}</button>
    </p>
  ) : (
    <p data-testid="review-reason">{NO_KEY_REASON}</p>
  );
}

export function ReviewView({ review, provider, model, attempt, card }: { review: Review; provider: ProviderId; model: string; attempt: Attempt; card: Scorecard }) {
  const w = review.main_weakness;
  const note = disagreement(review, card);
  return (
    <section data-testid="review">
      <h3>{HEADING}</h3>
      <p data-testid="review-source">{PROVIDERS[provider].label}, {model}</p>
      {note ? <p data-testid="review-disagree">{note}</p> : null}
      <p>
        Main weakness: <strong data-testid="review-dim">{w.dimension}</strong> at {w.t} seconds.
      </p>
      {quoteFound(w.quote, attempt) ? (
        <blockquote data-testid="review-quote">{w.quote}</blockquote>
      ) : (
        <p data-testid="review-quote-missing">{w.quote} ({QUOTE_MISSING})</p>
      )}
      <p data-testid="review-why">{w.why}</p>
      <ul>
        {Object.entries(review.comments).map(([dim, text]) => (
          <li key={dim}><strong>{dim}</strong>: {text}</li>
        ))}
      </ul>
      <ol data-testid="review-fixes">
        {review.fixes.map((f, i) => (
          <li key={i}>{f}</li>
        ))}
      </ol>
    </section>
  );
}
