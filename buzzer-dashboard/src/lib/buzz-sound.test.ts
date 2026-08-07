// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import {
  getResetSoundType,
  getSoundType,
  setResetSoundType,
  setSoundType,
  type SoundType,
} from "./buzz-sound";

describe("buzz-sound preferences", () => {
  beforeEach(() => localStorage.clear());

  it("defaults to buzzer when nothing stored", () => {
    expect(getSoundType()).toBe("wrong-answer-buzzer");
  });

  it("returns the stored value after setSoundType", () => {
    const types: SoundType[] = [
      "wrong-answer-buzzer",
      "sharp-wrong-answer-buzzer",
      "long-error-beep",
      "metallic-nail-drop-ding",
      "none",
    ];
    for (const t of types) {
      setSoundType(t);
      expect(getSoundType()).toBe(t);
    }
  });

  it("reads correctly from localStorage", () => {
    localStorage.setItem("buzzSoundType", "long-error-beep");
    expect(getSoundType()).toBe("long-error-beep");
  });

  it("migrates the old generated sounds to the default MP3", () => {
    localStorage.setItem("buzzSoundType", "game-show");
    expect(getSoundType()).toBe("wrong-answer-buzzer");
  });

  it("defaults reset sound to the four-note ringtone", () => {
    expect(getResetSoundType()).toBe("four-note-phone-ringtone");
  });

  it("persists reset sound selection", () => {
    setResetSoundType("none");
    expect(getResetSoundType()).toBe("none");
  });
});
