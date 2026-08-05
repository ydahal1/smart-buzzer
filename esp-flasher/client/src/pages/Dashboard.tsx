import { useCallback, useEffect, useState } from "react";
import { Alert, message } from "antd";
import { hubsApi } from "../api/hubs";
import { DeviceCards } from "../components/DeviceCards";
import { FlashModal } from "../components/FlashModal";
import { supportsWebSerial, type DeviceKind } from "../services/esp-flasher";
import type { Hub } from "../types";

export function Dashboard() {
  const [hubs, setHubs] = useState<Hub[]>([]);
  const [flashing, setFlashing] = useState<DeviceKind | null>(null);

  const refresh = useCallback(async () => {
    try {
      setHubs(await hubsApi.list());
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Unable to load device records");
    }
  }, []);

  useEffect(() => {
    let active = true;
    hubsApi.list()
      .then((nextHubs) => { if (active) setHubs(nextHubs); })
      .catch((error: unknown) => {
        if (active) message.error(error instanceof Error ? error.message : "Unable to load device records");
      });
    return () => { active = false; };
  }, []);

  return (
    <>
      {!supportsWebSerial() && (
        <Alert className="browser-alert" type="warning" showIcon message="Use Chrome or Microsoft Edge" description="This browser cannot access USB serial devices. The management interface remains available." />
      )}
      <section className="home-device-grid">
        <DeviceCards onSelect={setFlashing} />
      </section>
      {flashing && (
        <FlashModal kind={flashing} hubs={hubs} onClose={() => setFlashing(null)} onComplete={refresh} />
      )}
    </>
  );
}
