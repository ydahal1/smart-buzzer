"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Keyboard, { type KeyboardReactInterface } from "react-simple-keyboard";

type TextField = HTMLInputElement | HTMLTextAreaElement;

const TEXT_INPUT_TYPES = new Set([
  "email",
  "password",
  "search",
  "tel",
  "text",
  "url",
]);

// Some kiosk touchscreens emit multiple compatibility events for one tap.
// react-simple-keyboard can surface each of them as a keypress, so guard at the
// module level as well as by event identity (multiple mounted instances share it).
let lastAcceptedPress: { button: string; at: number } | null = null;
const handledPressEvents = new WeakSet<Event>();

export function isDuplicateKeyboardPress(
  button: string,
  event?: Event,
  now = performance.now(),
) {
  if (event) {
    if (handledPressEvents.has(event)) return true;
    handledPressEvents.add(event);
  }

  if (
    lastAcceptedPress?.button === button &&
    now - lastAcceptedPress.at < 75
  ) {
    return true;
  }

  lastAcceptedPress = { button, at: now };
  return false;
}

function isTextField(element: EventTarget | null): element is TextField {
  if (element instanceof HTMLTextAreaElement) {
    return !element.disabled && !element.readOnly;
  }
  if (!(element instanceof HTMLInputElement)) return false;

  return (
    TEXT_INPUT_TYPES.has(element.type) && !element.disabled && !element.readOnly
  );
}

function updateNativeValue(field: TextField, value: string) {
  const prototype =
    field instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;

  setter?.call(field, value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

export function applyKeyboardButton(
  value: string,
  button: string,
  selectionStart: number,
  selectionEnd: number,
  maxLength: number,
) {
  let insertion = button;
  let start = selectionStart;

  if (button === "{bksp}") {
    if (start === selectionEnd && start > 0) start -= 1;
    insertion = "";
  } else if (button === "{space}") {
    insertion = " ";
  } else if (button.startsWith("{") && button.endsWith("}")) {
    return { value, caret: selectionEnd };
  }

  const available =
    maxLength >= 0
      ? Math.max(0, maxLength - (value.length - (selectionEnd - start)))
      : insertion.length;
  const acceptedInsertion = insertion.slice(0, available);
  const nextValue =
    value.slice(0, start) + acceptedInsertion + value.slice(selectionEnd);

  return { value: nextValue, caret: start + acceptedInsertion.length };
}

export default function TouchscreenKeyboard() {
  const keyboardRef = useRef<KeyboardReactInterface | null>(null);
  const activeFieldRef = useRef<TextField | null>(null);
  const keyboardPanelRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [layoutName, setLayoutName] = useState("default");

  const revealField = useCallback(() => {
    window.requestAnimationFrame(() => {
      const field = activeFieldRef.current;
      const panel = keyboardPanelRef.current;
      if (!field || !panel || !field.isConnected) return;

      field.scrollIntoView({ behavior: "smooth", block: "center" });

      window.requestAnimationFrame(() => {
        const fieldBottom = field.getBoundingClientRect().bottom;
        const keyboardTop = panel.getBoundingClientRect().top;
        if (fieldBottom > keyboardTop - 12) {
          field.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });
  }, []);

  useEffect(() => {
    const handleFocus = (event: FocusEvent) => {
      if (isTextField(event.target)) {
        activeFieldRef.current = event.target;
        keyboardRef.current?.setInput(event.target.value);
        setVisible(true);
        revealField();
        return;
      }

      if (
        event.target instanceof Node &&
        !keyboardPanelRef.current?.contains(event.target)
      ) {
        setVisible(false);
        activeFieldRef.current = null;
      }
    };

    const handleInput = (event: Event) => {
      if (isTextField(event.target) && event.target === activeFieldRef.current) {
        keyboardRef.current?.setInput(event.target.value);
      }
    };

    document.addEventListener("focusin", handleFocus);
    document.addEventListener("input", handleInput);
    return () => {
      document.removeEventListener("focusin", handleFocus);
      document.removeEventListener("input", handleInput);
    };
  }, [revealField]);

  const handleKeyPress = (button: string, event?: MouseEvent) => {
    if (isDuplicateKeyboardPress(button, event)) return;

    if (button === "{shift}" || button === "{capslock}") {
      setLayoutName((current) => (current === "default" ? "shift" : "default"));
      return;
    }

    if (button === "{enter}") {
      activeFieldRef.current?.blur();
      activeFieldRef.current = null;
      setVisible(false);
      setLayoutName("default");
      return;
    }

    const field = activeFieldRef.current;
    if (!field || !field.isConnected) return;

    const start = field.selectionStart ?? field.value.length;
    const end = field.selectionEnd ?? start;
    const result = applyKeyboardButton(
      field.value,
      button,
      start,
      end,
      field.maxLength,
    );

    updateNativeValue(field, result.value);
    keyboardRef.current?.setInput(result.value);
    field.setSelectionRange(result.caret, result.caret);
  };

  if (!visible) return null;

  return (
    <div
      ref={keyboardPanelRef}
      className="touchscreen-keyboard-panel"
      aria-label="Touchscreen keyboard"
    >
      <Keyboard
        keyboardRef={(keyboard) => {
          keyboardRef.current = keyboard;
          const field = activeFieldRef.current;
          if (field) keyboard.setInput(field.value);
        }}
        layoutName={layoutName}
        layout={{
          default: [
            "1 2 3 4 5 6 7 8 9 0 {bksp}",
            "q w e r t y u i o p",
            "a s d f g h j k l",
            "{shift} z x c v b n m {enter}",
            "{space}",
          ],
          shift: [
            "! @ # $ % ^ & * ( ) {bksp}",
            "Q W E R T Y U I O P",
            "A S D F G H J K L",
            "{capslock} Z X C V B N M {enter}",
            "{space}",
          ],
        }}
        display={{
          "{bksp}": "⌫ Backspace",
          "{shift}": "⇧ Shift",
          "{capslock}": "⇪ Caps",
          "{enter}": "Done",
          "{space}": "Space",
        }}
        buttonTheme={[
          {
            class: "touchscreen-keyboard-action",
            buttons: "{bksp} {shift} {capslock}",
          },
          { class: "touchscreen-keyboard-done", buttons: "{enter}" },
        ]}
        preventMouseDownDefault
        autoUseTouchEvents={false}
        useMouseEvents
        disableButtonHold
        onKeyPress={handleKeyPress}
      />
    </div>
  );
}
