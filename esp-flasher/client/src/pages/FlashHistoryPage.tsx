import { useEffect, useState } from "react";
import { message } from "antd";
import { flashRecordsApi } from "../api/hubs";
import { FlashHistory } from "../components/FlashHistory";
import { PageHeading } from "../components/PageHeading";
import type { FlashRecord } from "../types";

export function FlashHistoryPage() {
  const [records, setRecords] = useState<FlashRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    flashRecordsApi.list()
      .then((nextRecords) => { if (active) setRecords(nextRecords); })
      .catch((error: unknown) => { if (active) message.error(error instanceof Error ? error.message : "Unable to load flash history"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <>
      <PageHeading title="Flash History" description="Review recent HUB and POD provisioning attempts." />
      <FlashHistory records={records} loading={loading} />
    </>
  );
}
