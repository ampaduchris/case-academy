import { describe, expect, it } from "vitest";
import { KeyNotice, ReviewControl } from "../src/ui/ReviewPanel";
import { KEY_NOTICE, NO_KEY_REASON } from "../src/review/view";
import { walk } from "./review-helpers";

describe("key notice", () => {
  it("[REQ-152] the panel renders the four statements: where the key is kept, where requests go, what is sent, the charge", () => {
    expect(KEY_NOTICE).toHaveLength(4);
    const text = walk(KeyNotice()).text.join("\n");
    for (const line of KEY_NOTICE) expect(text).toContain(line);
    expect(KEY_NOTICE[0]).toMatch(/memory/);
    expect(KEY_NOTICE[1]).toMatch(/browser to the provider/);
    expect(KEY_NOTICE[2]).toMatch(/transcript.*prompt.*rubric.*rule scores/);
    expect(KEY_NOTICE[3]).toMatch(/charge/);
  });
  it("[REQ-150] with no key the control shows a one-line reason and no button", () => {
    const none = walk(ReviewControl({ hasKey: false, busy: false, onAsk: () => {} })).text.join("\n");
    expect(none).toContain(NO_KEY_REASON);
    expect(none).not.toContain("Ask for a model review");
    expect(walk(ReviewControl({ hasKey: true, busy: false, onAsk: () => {} })).text.join("\n")).toContain("Ask for a model review");
  });
});
