import fs from "node:fs";
import { bundle, sha256 } from "./command.mjs";
import { BASELINE_51107 } from "../scripts/build-adapter.mjs";

if (sha256(bundle) !== BASELINE_51107) throw new Error("EXISTING_STOCK_DRIFT");
const pins = new URL("./fixtures/pins/task-1/source-pins-51107.json", import.meta.url);
for (const pin of JSON.parse(fs.readFileSync(pins, "utf8")).files) {
  if (sha256(pin.path) !== pin.sha256) throw new Error("VERIFIED_51107_SDK_DRIFT");
}
console.log(JSON.stringify({ bundle, stock_sha256: BASELINE_51107, pins }));
