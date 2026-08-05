import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import { loadNames, saveNames } from "./hub";

const TMP = path.resolve("./pods.test.json");

describe("pod name persistence", () => {
  beforeEach(() => {
    try {
      fs.unlinkSync(TMP);
    } catch {}
  });
  afterEach(() => {
    try {
      fs.unlinkSync(TMP);
    } catch {}
  });

  it("returns empty object when file does not exist", () => {
    expect(loadNames(TMP)).toEqual({});
  });

  it("round-trips names correctly", () => {
    const names = { "AA:BB:CC:DD:EE:FF": "Alice", "11:22:33:44:55:66": "Bob" };
    saveNames(names, TMP);
    expect(loadNames(TMP)).toEqual(names);
  });

  it("returns empty object when file contains invalid JSON", () => {
    fs.writeFileSync(TMP, "not json", "utf8");
    expect(loadNames(TMP)).toEqual({});
  });
});
