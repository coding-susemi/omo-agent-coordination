import { expect, test } from "bun:test";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BASELINE, BASELINE_5140, BASELINE_5144, BASELINE_5148, BASELINE_5160, BASELINE_5181, BASELINE_51107, BASELINES, attempt, buildAdapter, removeAdapter } from "../scripts/build-adapter.mjs";

const sha256 = (file: string) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");

// Stock bytes are repository fixtures now: the old external evidence attempt directory
// is a disposable path and had already disappeared. 5.1.44/5.1.48 bytes were not kept
// anywhere on this machine, so those two cases stay red until their stocks are recovered.
const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "qa", "fixtures");
const fixture = (version: string) => path.join(fixtures, `baseline-${version}`, "omo-task.js");
const stock = fixture("5140");
const stock5144 = fixture("5144");
const stock5148 = fixture("5148");
const stock5181 = fixture("5181");

function sandbox() {
  const directory = fs.mkdtempSync(path.join(attempt, "test-adapter-baseline-"));
  return { directory, output: path.join(directory, "omo-task.js") };
}

test("the 5.1.40 baseline builds with twelve unique anchors and removes back to its exact bytes", () => {
  expect(fs.existsSync(stock)).toBe(true);
  const { directory, output } = sandbox();
  try {
    const manifest = buildAdapter({ input: stock, output });
    expect(manifest.baseline_sha256).toBe(BASELINE_5140);
    expect(manifest.anchors).toHaveLength(12);
    expect(manifest.anchors.every((anchor: { count: number }) => anchor.count === 1)).toBe(true);
    const text = fs.readFileSync(output, "utf8");
    for (const anchor of manifest.anchors) {
      // Every re-derived site exists once, and the injected delta replaced it exactly once.
      expect(text.split(anchor.before).length - 1).toBe(0);
      expect(text.split(anchor.after).length - 1).toBe(1);
    }
    expect(sha256(output)).toBe(manifest.candidate_sha256);
    expect(removeAdapter(manifest).restored_sha256).toBe(BASELINE_5140);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}, 60_000);

test("the 5.1.44 baseline builds with twelve unique anchors and removes back to its exact bytes", () => {
  expect(fs.existsSync(stock5144)).toBe(true);
  const { directory, output } = sandbox();
  try {
    const manifest = buildAdapter({ input: stock5144, output });
    expect(manifest.baseline_sha256).toBe(BASELINE_5144);
    expect(manifest.anchors).toHaveLength(12);
    expect(manifest.anchors.every((anchor: { count: number }) => anchor.count === 1)).toBe(true);
    const text = fs.readFileSync(output, "utf8");
    for (const anchor of manifest.anchors) {
      expect(text.split(anchor.before).length - 1).toBe(0);
      expect(text.split(anchor.after).length - 1).toBe(1);
    }
    expect(sha256(output)).toBe(manifest.candidate_sha256);
    expect(removeAdapter(manifest).restored_sha256).toBe(BASELINE_5144);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}, 60_000);

test("the 5.1.48 baseline builds with twelve unique anchors and removes back to its exact bytes", () => {
  expect(fs.existsSync(stock5148)).toBe(true);
  const { directory, output } = sandbox();
  try {
    const manifest = buildAdapter({ input: stock5148, output });
    expect(manifest.baseline_sha256).toBe(BASELINE_5148);
    expect(manifest.anchors).toHaveLength(12);
    expect(manifest.anchors.every((anchor: { count: number }) => anchor.count === 1)).toBe(true);
    const text = fs.readFileSync(output, "utf8");
    for (const anchor of manifest.anchors) {
      expect(text.split(anchor.before).length - 1).toBe(0);
      expect(text.split(anchor.after).length - 1).toBe(1);
    }
    expect(sha256(output)).toBe(manifest.candidate_sha256);
    expect(removeAdapter(manifest).restored_sha256).toBe(BASELINE_5148);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}, 60_000);

test("the 5.1.81 baseline builds with eleven unique anchors and removes back to its exact bytes", () => {
  expect(fs.existsSync(stock5181)).toBe(true);
  const { directory, output } = sandbox();
  try {
    const manifest = buildAdapter({ input: stock5181, output });
    expect(manifest.baseline_sha256).toBe(BASELINE_5181);
    expect(manifest.anchors).toHaveLength(11);
    expect(manifest.anchors.every((anchor: { count: number }) => anchor.count === 1)).toBe(true);
    const text = fs.readFileSync(output, "utf8");
    for (const anchor of manifest.anchors) {
      expect(text.split(anchor.before).length - 1).toBe(0);
      expect(text.split(anchor.after).length - 1).toBe(1);
    }
    expect(sha256(output)).toBe(manifest.candidate_sha256);
    expect(manifest.candidate_sha256).toBe("2d7cd1e8880a18d8990628682eb5b44cea558498356e638da60b9bd456ee31cc");
    expect(removeAdapter(manifest).restored_sha256).toBe(BASELINE_5181);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}, 60_000);

test("the table has all pinned baselines and unknown bundle bytes are refused before writing", () => {
  expect(Object.keys(BASELINES).sort()).toEqual([BASELINE, BASELINE_5140, BASELINE_5144, BASELINE_5148, BASELINE_5160, BASELINE_5181, BASELINE_51107].sort());
  expect(BASELINES[BASELINE].deltas).toHaveLength(12);
  expect(BASELINES[BASELINE_5140].deltas).toHaveLength(12);
  expect(BASELINES[BASELINE_5144].deltas).toHaveLength(12);
  expect(BASELINES[BASELINE_5148].deltas).toHaveLength(12);
  expect(BASELINES[BASELINE_5160].deltas).toHaveLength(11);
  expect(BASELINES[BASELINE_5181].deltas).toHaveLength(11);
  const { directory, output } = sandbox();
  try {
    const unknown = path.join(directory, "unknown.js");
    fs.writeFileSync(unknown, fs.readFileSync(stock, "utf8") + "\n// isolated byte drift\n");
    expect(() => buildAdapter({ input: unknown, output })).toThrow("BUNDLE_DRIFT_REFUSED");
    expect(fs.existsSync(output)).toBe(false);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}, 60_000);
