// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { getSoundType, setSoundType, type SoundType } from "./buzz-sound";

describe("buzz-sound preferences", () => {
  beforeEach(() => localStorage.clear());

  it("defaults to buzzer when nothing stored", () => {
    expect(getSoundType()).toBe("buzzer");
  });

  it("returns the stored value after setSoundType", () => {
    const types: SoundType[] = ["ding", "beep", "none", "buzzer"];
    for (const t of types) {
      setSoundType(t);
      expect(getSoundType()).toBe(t);
    }
  });

  it("reads correctly from localStorage", () => {
    localStorage.setItem("buzzSoundType", "beep");
    expect(getSoundType()).toBe("beep");
  });
});
