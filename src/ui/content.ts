// All content, bundled at build time from content/*/*.json (REQ-003: no request after load).
import type { ContentItem } from "../engine/practice";

const files = import.meta.glob("../../content/*/*.json", { eager: true, import: "default" }) as Record<string, ContentItem>;

export const CONTENT: ContentItem[] = Object.keys(files)
  .sort()
  .map((k) => files[k]!);

export function findItem(id: string): ContentItem | undefined {
  return CONTENT.find((i) => i.id === id);
}
