import { useEffect, useState } from "react";
import { message } from "antd";
import { hubsApi } from "../api/hubs";
import { HubRegistry } from "../components/HubRegistry";
import { PageHeading } from "../components/PageHeading";
import type { Hub } from "../types";

export function SavedHubsPage() {
  const [hubs, setHubs] = useState<Hub[]>([]);
  const [loading, setLoading] = useState(true);

  const loadHubs = async () => {
    const nextHubs = await hubsApi.list();
    setHubs(nextHubs);
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    hubsApi.list()
      .then((nextHubs) => { if (active) setHubs(nextHubs); })
      .catch((error: unknown) => { if (active) message.error(error instanceof Error ? error.message : "Unable to load HUBs"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const removeHub = async (id: number) => {
    await hubsApi.remove(id);
    await loadHubs();
    message.success("HUB removed");
  };

  return (
    <>
      <PageHeading title="Saved HUBs" description="HUBs available as parents when provisioning new PODs." />
      <HubRegistry hubs={hubs} loading={loading} onRemove={removeHub} />
    </>
  );
}
