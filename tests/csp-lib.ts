// Reads the content security policy of a built page (REQ-004, REQ-005). Returns a list of problems; empty means it passes.
const REMOTE = /^(?:https?:)?\/\//i;

export function parsePolicy(content: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const part of content.split(";")) {
    const [name, ...values] = part.trim().split(/\s+/);
    if (name) out[name.toLowerCase()] = values;
  }
  return out;
}

// The build writes the attribute with entities (a quote becomes &#39;). The browser decodes them before it reads the policy.
export function decode(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}

export function checkBuiltPage(html: string, providerOrigins: string[]): string[] {
  const problems: string[] = [];
  const metas = [...html.matchAll(/<meta\b[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/gi)];
  if (metas.length !== 1) return [`no content security policy: found ${metas.length} meta elements`];
  const content = /content=("([^"]*)"|'([^']*)')/i.exec(metas[0]![0]);
  const policy = parsePolicy(decode(content?.[2] ?? content?.[3] ?? ""));
  if (JSON.stringify(policy["default-src"]) !== JSON.stringify(["'self'"])) problems.push(`default-src must be 'self', got ${policy["default-src"]?.join(" ")}`);
  const connect = policy["connect-src"] ?? [];
  const allowed = new Set(["'self'", ...providerOrigins]);
  for (const v of connect) if (!allowed.has(v)) problems.push(`connect-src allows ${v}`);
  for (const o of providerOrigins) if (!connect.includes(o)) problems.push(`connect-src lacks ${o}`);
  for (const [name, values] of Object.entries(policy)) {
    if (values.includes("'unsafe-eval'") || values.includes("'wasm-unsafe-eval'")) problems.push(`${name} allows unsafe-eval`);
    if (values.includes("'unsafe-inline'") && name !== "style-src") problems.push(`${name} allows unsafe-inline`);
    if (name !== "connect-src" && values.some((v) => REMOTE.test(v) || v === "*")) problems.push(`${name} allows another origin: ${values.join(" ")}`);
  }
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!/\bsrc=/i.test(m[1]!) || m[2]!.trim()) problems.push("inline script");
  }
  for (const m of html.matchAll(/<(?:script|img|link|source|audio|video|iframe|embed|object)\b[^>]*?\b(?:src|href|data)=["']([^"']+)["']/gi)) {
    if (REMOTE.test(m[1]!)) problems.push(`loads from another origin: ${m[1]}`);
  }
  if (/\bon[a-z]+=["']/i.test(html)) problems.push("inline event handler");
  return problems;
}
