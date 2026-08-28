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

  const handleChange = (value: string) => {
    const field = activeFieldRef.current;
    if (!field || !field.isConnected) return;

    const nextValue =
      field.maxLength >= 0 ? value.slice(0, field.maxLength) : value;
    updateNativeValue(field, nextValue);

    window.requestAnimationFrame(() => {
      if (field.isConnected) keyboardRef.current?.setInput(field.value);
    });
  };

  const handleKeyPress = (button: string) => {
    if (button === "{shift}" || button === "{capslock}") {
      setLayoutName((current) => (current === "default" ? "shift" : "default"));
      return;
    }

    if (button === "{enter}") {
      activeFieldRef.current?.blur();
      activeFieldRef.current = null;
      setVisible(false);
      setLayoutName("default");
    }
  };

  if (!visible) return null;

  return (
    <div
      ref={keyboardPanelRef}
      className="touchscreen-keyboard-panel"
      aria-label="Touchscreen keyboard"
      onPointerDown={(event) => event.preventDefault()}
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
        disableButtonHold
        onChange={handleChange}
        onKeyPress={handleKeyPress}
      />
    </div>
  );
}
