// Shared builders for interview tests. Test code only.
import { readFileSync } from "node:fs";
import type { ContentItem } from "../src/engine/practice";

export const readItem = (p: string) => JSON.parse(readFileSync(new URL(`../content/${p}`, import.meta.url), "utf8")) as ContentItem;
export const bike = readItem("cases/c-bike-courier.json");
export const kayak = readItem("cases/c-kayak-hire.json");
export const bread = readItem("estimations/e-town-bread.json");
