import { describe, expect, it } from "vitest";
import { isFatalStartupError, shouldRetrySerialError } from "./startup";

describe("startup safety checks", () => {
  it("treats port-in-use as a fatal startup error", () => {
    const err = Object.assign(new Error("listen EADDRINUSE"), {
      code: "EADDRINUSE",
    }) as NodeJS.ErrnoException;

    expect(isFatalStartupError(err)).toBe(true);
  });

  it("does not retry a missing serial port before the app has ever connected", () => {
    const err = Object.assign(new Error("Opening COM3: File not found"), {
      code: "ENOENT",
    }) as NodeJS.ErrnoException;

    expect(shouldRetrySerialError(err, false)).toBe(false);
  });

  it("continues retrying serial reconnects after a real connection was established", () => {
    const err = Object.assign(new Error("Lost serial connection"), {
      code: "ECONNRESET",
    }) as NodeJS.ErrnoException;

    expect(shouldRetrySerialError(err, true)).toBe(true);
  });
});
