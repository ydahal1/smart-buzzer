"use client";
import { useState, useEffect } from "react";
import { Button, Collapse, Drawer, Radio, Select, Space } from "antd";
import { SoundOutlined } from "@ant-design/icons";
import {
  getSoundType,
  getResetSoundType,
  getSoundButtonType,
  loadBuzzSoundCatalog,
  loadResetSoundCatalog,
  setSoundType,
  setResetSoundType,
  setSoundButtonType,
  playBuzzSound,
  playResetSound,
  type BuzzSoundDefinition,
  type SoundType,
} from "@/lib/buzz-sound";

export default function SoundSettings() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState<SoundType>("wrong-answer-buzzer");
  const [currentReset, setCurrentReset] = useState<SoundType>(
    "four-note-phone-ringtone",
  );
  const [sounds, setSounds] = useState<BuzzSoundDefinition[]>([]);
  const [resetSounds, setResetSounds] = useState<BuzzSoundDefinition[]>([]);
  const [buttonSounds, setButtonSounds] = useState<SoundType[]>([
    "wrong-answer-buzzer",
    "sharp-wrong-answer-buzzer",
    "long-error-beep",
    "metallic-nail-drop-ding",
  ]);

  useEffect(() => {
    let active = true;
    void Promise.all([loadBuzzSoundCatalog(), loadResetSoundCatalog()])
      .then(([catalog, resetCatalog]) => {
        if (!active) return;
        setSounds(catalog);
        setResetSounds(resetCatalog);
        setCurrent(getSoundType());
        setCurrentReset(getResetSoundType());
        setButtonSounds([1, 2, 3, 4].map(getSoundButtonType));
      })
      .catch(() => {
        if (active) {
          setSounds([]);
          setResetSounds([]);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleChange = (val: SoundType) => {
    setSoundType(val);
    setCurrent(val);
  };

  const handleResetChange = (val: SoundType) => {
    setResetSoundType(val);
    setCurrentReset(val);
  };

  const handleButtonSoundChange = (button: number, val: SoundType) => {
    setSoundButtonType(button, val);
    setButtonSounds((previous) =>
      previous.map((sound, index) => (index === button - 1 ? val : sound)),
    );
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        title="Settings"
        className="w-7 h-7 flex items-center justify-center text-slate-200 hover:text-white transition-colors rounded"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
          <path d="M12 15.5A3.5 3.5 0 018.5 12 3.5 3.5 0 0112 8.5a3.5 3.5 0 013.5 3.5 3.5 3.5 0 01-3.5 3.5m7.43-2.92c.04-.34.07-.69.07-1.08s-.03-.74-.07-1.08l2.11-1.63c.19-.15.24-.42.12-.64l-2-3.46c-.12-.22-.39-.3-.61-.22l-2.49 1c-.52-.4-1.08-.73-1.69-.98l-.38-2.65C14.46 2.18 14.25 2 14 2h-4c-.25 0-.46.18-.49.42l-.38 2.65c-.61.25-1.17.58-1.69.98l-2.49-1c-.23-.09-.49 0-.61.22l-2 3.46c-.13.22-.07.49.12.64L4.57 10.92c-.04.34-.07.67-.07 1.08s.03.74.07 1.08L2.46 14.71c-.19.15-.24.42-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1c.52.4 1.08.73 1.69.98l.38 2.65c.03.24.24.42.49.42h4c.25 0 .46-.18.49-.42l.38-2.65c.61-.25 1.17-.58 1.69-.98l2.49 1c.23.09.49 0 .61-.22l2-3.46c.12-.22.07-.49-.12-.64l-2.11-1.63z" />
        </svg>
      </button>

      <Drawer
        title="Settings"
        placement="right"
        size={360}
        onClose={() => setOpen(false)}
        open={open}
        styles={{ body: { padding: 12 } }}
      >
        <Collapse
          size="small"
          defaultActiveKey={["buzz"]}
          items={[
            {
              key: "buzz",
              label: <strong>Buzz Sound</strong>,
              children: (
                <Radio.Group
                  value={current}
                  onChange={(e) => handleChange(e.target.value as SoundType)}
                  style={{ width: "100%" }}
                >
                  <Space orientation="vertical" style={{ width: "100%" }} size={4}>
                    {[...sounds, { id: "none", label: "Silent", file: "" }].map(
                      (opt) => (
                        <div
                          key={opt.id}
                          className="group flex items-center justify-between min-h-7"
                        >
                          <Radio value={opt.id}>{opt.label}</Radio>
                          {opt.id !== "none" && (
                            <Button
                              size="small"
                              type="text"
                              icon={<SoundOutlined />}
                              onClick={() => playBuzzSound(opt.id)}
                              className="preview-btn opacity-0 transition-opacity"
                            />
                          )}
                        </div>
                      ),
                    )}
                  </Space>
                </Radio.Group>
              ),
            },
            {
              key: "buttons",
              label: <strong>Hub Sound Buttons</strong>,
              children: (
                <Space orientation="vertical" style={{ width: "100%" }} size={8}>
                  {buttonSounds.map((selected, index) => {
                    const button = index + 1;
                    return (
                      <div key={button} className="flex items-center gap-2">
                        <strong className="w-6">S{button}</strong>
                        <Select
                          size="small"
                          aria-label={`Sound button S${button}`}
                          value={selected}
                          style={{ flex: 1 }}
                          options={[
                            ...sounds.map((sound) => ({
                              value: sound.id,
                              label: sound.label,
                            })),
                            { value: "none", label: "Silent" },
                          ]}
                          onChange={(value: SoundType) =>
                            handleButtonSoundChange(button, value)
                          }
                        />
                        <Button
                          size="small"
                          aria-label={`Preview sound button S${button}`}
                          icon={<SoundOutlined />}
                          disabled={selected === "none"}
                          onClick={() => playBuzzSound(selected)}
                        />
                      </div>
                    );
                  })}
                </Space>
              ),
            },
            {
              key: "reset",
              label: <strong>Reset Sound</strong>,
              children: (
                <Radio.Group
                  value={currentReset}
                  onChange={(e) => handleResetChange(e.target.value as SoundType)}
                  style={{ width: "100%" }}
                >
                  <Space orientation="vertical" style={{ width: "100%" }} size={4}>
                    {[
                      ...resetSounds,
                      { id: "none", label: "Silent", file: "" },
                    ].map((opt) => (
                      <div
                        key={opt.id}
                        className="group flex items-center justify-between min-h-7"
                      >
                        <Radio value={opt.id}>{opt.label}</Radio>
                        {opt.id !== "none" && (
                          <Button
                            size="small"
                            type="text"
                            icon={<SoundOutlined />}
                            onClick={() => playResetSound(opt.id)}
                            className="preview-btn opacity-0 transition-opacity"
                          />
                        )}
                      </div>
                    ))}
                  </Space>
                </Radio.Group>
              ),
            },
          ]}
        />
      </Drawer>
    </>
  );
}
