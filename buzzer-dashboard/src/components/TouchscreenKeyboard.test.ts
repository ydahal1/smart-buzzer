// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  applyKeyboardButton,
  isDuplicateKeyboardPress,
} from "./TouchscreenKeyboard";

describe("applyKeyboardButton", () => {
  it("adds exactly one character for one keypress", () => {
    expect(applyKeyboardButton("", "m", 0, 0, 10)).toEqual({
      value: "m",
      caret: 1,
    });
    expect(applyKeyboardButton("m", "a", 1, 1, 10)).toEqual({
      value: "ma",
      caret: 2,
    });
  });

  it("replaces a selection and handles backspace", () => {
    expect(applyKeyboardButton("name", "x", 1, 3, 10)).toEqual({
      value: "nxe",
      caret: 2,
    });
    expect(applyKeyboardButton("name", "{bksp}", 4, 4, 10)).toEqual({
      value: "nam",
      caret: 3,
    });
  });

  it("honors the field length limit", () => {
    expect(applyKeyboardButton("1234567890", "x", 10, 10, 10)).toEqual({
      value: "1234567890",
      caret: 10,
    });
  });
});

describe("isDuplicateKeyboardPress", () => {
  it("accepts only one callback for the same physical event", () => {
    const event = new MouseEvent("click");
    expect(isDuplicateKeyboardPress("m", event, 1_000)).toBe(false);
    expect(isDuplicateKeyboardPress("m", event, 1_001)).toBe(true);
    expect(isDuplicateKeyboardPress("m", event, 1_002)).toBe(true);
  });

  it("suppresses compatibility callbacks immediately following a tap", () => {
    expect(isDuplicateKeyboardPress("a", undefined, 2_000)).toBe(false);
    expect(isDuplicateKeyboardPress("a", undefined, 2_010)).toBe(true);
    expect(isDuplicateKeyboardPress("a", undefined, 2_020)).toBe(true);
    expect(isDuplicateKeyboardPress("a", undefined, 2_100)).toBe(false);
  });
});
