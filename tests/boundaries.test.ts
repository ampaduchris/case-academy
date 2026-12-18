import { describe, expect, test } from "vitest";
import { findViolations, listFiles, readTree, type Files } from "./boundaries-lib";

const ROOTS = ["src/scorer", "src/maths", "src/engine"];

test("[REQ-202] the scorer, the maths module and the engine reach nothing that touches the interface, document, storage, time or network", () => {
  const files = readTree(ROOTS);
  expect(Object.keys(files).length).toBeGreaterThan(20);
  expect(findViolations(listFiles("src/scorer").concat(listFiles("src/maths"), listFiles("src/engine")), files)).toEqual([]);
});

describe("[REQ-202] the walker rejects planted violations", () => {
  const base: Files = { "src/scorer/a.ts": `import { b } from "./b";\nexport const a = b;`, "src/scorer/b.ts": `export const b = 1;` };
  test("a clean graph passes", () => {
    expect(findViolations(["src/scorer/a.ts"], base)).toEqual([]);
  });
  test("an import of the interface layer is reported", () => {
    const f = { ...base, "src/scorer/b.ts": `import { App } from "../ui/App";\nexport const b = App;`, "src/ui/App.tsx": `export const App = 1;` };
    expect(findViolations(["src/scorer/a.ts"], f).join("\n")).toContain("src/ui/App.tsx");
  });
  test("a deep indirect import of the document is reported", () => {
    const f = { ...base, "src/scorer/b.ts": `import { c } from "../maths/c";\nexport const b = c;`, "src/maths/c.ts": `export const c = document.title;` };
    expect(findViolations(["src/scorer/a.ts"], f).join("\n")).toContain("src/maths/c.ts uses document");
  });
  test("preact, storage, time and network are reported", () => {
    for (const [code, word] of [
      [`import { h } from "preact";`, "preact"],
      [`localStorage.getItem("k");`, "localStorage"],
      [`Date.now();`, "Date"],
      [`await fetch("/x");`, "fetch"],
      [`const d = import("../review/key");`, "src/review/key"],
    ] as const) {
      const f = { ...base, "src/scorer/b.ts": `${code}\nexport const b = 1;`, "src/review/key.ts": "export const k = 1;" };
      expect(findViolations(["src/scorer/a.ts"], f).join("\n"), code).toContain(word);
    }
  });
  test("a word in a comment or in prose does not count", () => {
    const f = { ...base, "src/scorer/b.ts": `// uses document and fetch( in a comment\nexport const b = "data: fetched windows";` };
    expect(findViolations(["src/scorer/a.ts"], f)).toEqual([]);
  });
});
