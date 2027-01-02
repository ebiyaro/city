import assert from "node:assert/strict";
import { description, service } from "../moshi/share.js";

const blank = description("", "");
assert.equal(blank.budget, "");
assert.ok(!blank.caption.includes("億円"));
const title = "海 & 森 #1";
const plan = description(title, "2480");
assert.equal(plan.budget, "作者の想定事業費 2,480億円");
const intent = new URL(plan.href);
assert.equal(intent.origin, "https://x.com");
assert.equal(intent.searchParams.get("url"), service);
assert.equal(intent.searchParams.get("text") + "\n" + service, plan.caption);
assert.ok(plan.caption.startsWith(title));
assert.ok(plan.caption.includes("#もしマチ"));
