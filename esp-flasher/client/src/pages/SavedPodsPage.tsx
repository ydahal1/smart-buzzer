import { useEffect, useState } from "react";
import { message } from "antd";
import { podsApi } from "../api/hubs";
import { PageHeading } from "../components/PageHeading";
import { PodRegistry } from "../components/PodRegistry";
import type { Pod } from "../types";

export function SavedPodsPage() {
  const [pods, setPods] = useState<Pod[]>([]);
  const [loading, setLoading] = useState(true);

  const loadPods = async () => {
    setPods(await podsApi.list());
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    podsApi.list()
      .then((nextPods) => { if (active) setPods(nextPods); })
      .catch((error: unknown) => { if (active) message.error(error instanceof Error ? error.message : "Unable to load PODs"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const removePod = async (id: number) => {
    await podsApi.remove(id);
    await loadPods();
    message.success("POD removed");
  };

  return (
    <>
      <PageHeading title="Saved PODs" description="Provisioned PODs and the HUB associated with each device." />
      <PodRegistry pods={pods} loading={loading} onRemove={removePod} />
    </>
  );
}
