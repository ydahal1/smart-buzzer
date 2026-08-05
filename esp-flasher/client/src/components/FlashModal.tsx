import { useMemo, useState } from "react";
import { Alert, Button, Checkbox, Form, Modal, Progress, Select, Space, Steps, Typography, message } from "antd";
import { CheckCircleFilled, ThunderboltFilled } from "@ant-design/icons";
import { configurePod, flashFirmware, supportsWebSerial, type DeviceKind } from "../services/esp-flasher";
import { flashRecordsApi, hubsApi, podsApi } from "../api/hubs";
import type { Hub } from "../types";

const { Paragraph, Text } = Typography;

interface Props {
  kind: DeviceKind;
  hubs: Hub[];
  onClose: () => void;
  onComplete: () => Promise<void>;
}

export function FlashModal({ kind, hubs, onClose, onComplete }: Props) {
  const [form] = Form.useForm();
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState(0);
  const [status, setStatus] = useState("Ready to connect");
  const [logs, setLogs] = useState<string[]>([]);
  const [complete, setComplete] = useState(false);
  const [showAllPorts, setShowAllPorts] = useState(false);
  const browserSupported = supportsWebSerial();

  const selectedHubId = Form.useWatch("parentHubId", form);
  const selectedHub = useMemo(() => hubs.find((hub) => hub.id === selectedHubId), [hubs, selectedHubId]);

  const beginFlash = async () => {
    if (kind === "pod") await form.validateFields();
    setBusy(true);
    setLogs([]);
    try {
      const result = await flashFirmware(
        kind,
        ({ percent: nextPercent, label }) => { setPercent(nextPercent); setStatus(label); },
        (line) => setLogs((current) => [...current.slice(-49), line]),
        showAllPorts,
      );
      setStatus(kind === "hub" ? "Saving HUB" : "Pairing with parent HUB");
      const deviceMac = kind === "hub"
        ? result.deviceMac
        : (await configurePod(result.port, selectedHub!.macAddress)).mac;

      if (kind === "hub") {
        await hubsApi.save({
          macAddress: deviceMac,
          firmwareVersion: result.manifest.version,
        });
      } else {
        await podsApi.save({
          macAddress: deviceMac,
          parentHubId: selectedHub!.id,
          firmwareVersion: result.manifest.version,
        });
      }
      await flashRecordsApi.create({
        deviceType: kind,
        deviceMac,
        parentHubId: kind === "pod" ? selectedHub!.id : null,
        firmwareVersion: result.manifest.version,
        status: "success",
        errorMessage: null,
      });
      setPercent(100);
      setStatus(kind === "hub" ? "HUB saved" : `POD paired with ${selectedHub!.name}`);
      setComplete(true);
      await onComplete();
      message.success(`${kind.toUpperCase()} flashed successfully`);
      onClose();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Flashing failed";
      setStatus(errorMessage);
      await flashRecordsApi.create({
        deviceType: kind,
        deviceMac: null,
        parentHubId: kind === "pod" ? selectedHub?.id ?? null : null,
        firmwareVersion: "unknown",
        status: "failed",
        errorMessage,
      }).then(() => onComplete()).catch(() => undefined);
      message.error(errorMessage);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title={`Flash ${kind.toUpperCase()}`}
      onCancel={busy ? undefined : onClose}
      width={620}
      footer={
        <Space>
          <Button onClick={onClose} disabled={busy}>{complete ? "Close" : "Cancel"}</Button>
          {!complete && (
            <Button
              type="primary"
              icon={<ThunderboltFilled />}
              loading={busy}
              disabled={!browserSupported || (kind === "pod" && hubs.length === 0)}
              onClick={() => void beginFlash()}
              data-testid="begin-flash"
            >
              Choose ESP32 Port & Flash
            </Button>
          )}
        </Space>
      }
    >
      <Steps
        size="small"
        current={complete ? 2 : busy ? 1 : 0}
        items={[{ title: "Configure" }, { title: "Flash" }, { title: "Complete" }]}
        style={{ marginBottom: 28 }}
      />

      {!browserSupported && (
        <Alert type="error" showIcon message="Web Serial is not supported" description="Open this app in desktop Chrome or Microsoft Edge." style={{ marginBottom: 20 }} />
      )}

      {kind === "pod" && hubs.length === 0 && (
        <Alert type="warning" showIcon message="Flash a HUB first" description="A POD needs a saved parent HUB before it can be provisioned." style={{ marginBottom: 20 }} />
      )}

      {kind === "pod" && (
        <Form form={form} layout="vertical" disabled={busy || complete}>
          <Form.Item name="parentHubId" label="Parent HUB" rules={[{ required: true, message: "Select the parent HUB" }]}>
            <Select
              placeholder="Choose a saved HUB"
              options={hubs.map((hub) => ({ value: hub.id, label: `${hub.name} · ${hub.macAddress}` }))}
            />
          </Form.Item>
        </Form>
      )}

      <Alert
        className="port-guidance"
        type="info"
        showIcon
        message="In Chrome's next window, choose the ESP32 USB port"
        description="Look for CP210x, CP2102, CH340, CH9102, USB Serial, or Espressif. Do not choose Bluetooth, headphones, or other wireless devices."
      />
      <Checkbox
        checked={showAllPorts}
        disabled={busy || complete}
        onChange={(event) => setShowAllPorts(event.target.checked)}
      >
        My ESP32 is not listed — show every serial port
      </Checkbox>

      <div className="flash-status-panel">
        <div className="flash-status-heading">
          <Space>
            {complete ? <CheckCircleFilled className="success-icon" /> : <span className={busy ? "status-dot active" : "status-dot"} />}
            <Text strong>{status}</Text>
          </Space>
          <Text type="secondary">{percent}%</Text>
        </div>
        <Progress percent={percent} showInfo={false} strokeColor={{ "0%": "#35d0ba", "100%": "#4f8cff" }} />
      </div>

      <Paragraph type="secondary" className="usb-note">
        Connect one ESP32 by USB. You may need to hold BOOT while the connection begins.
      </Paragraph>

      {logs.length > 0 && <pre className="flash-log">{logs.join("\n")}</pre>}
    </Modal>
  );
}
