import { Card, Empty, Table, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import type { FlashRecord } from "../types";

const { Text } = Typography;

export function FlashHistory({ records, loading }: { records: FlashRecord[]; loading: boolean }) {
  const columns: ColumnsType<FlashRecord> = [
    { title: "DEVICE", dataIndex: "deviceType", render: (value: string) => <Tag color={value === "hub" ? "cyan" : "purple"}>{value.toUpperCase()}</Tag> },
    { title: "MAC ADDRESS", dataIndex: "deviceMac", render: (value: string | null) => <Text className="mono">{value ?? "—"}</Text> },
    { title: "PARENT HUB", key: "parent", render: (_, record) => record.parentHub?.name ?? "—" },
    { title: "STATUS", dataIndex: "status", render: (value: string) => <Tag color={value === "success" ? "success" : "error"}>{value}</Tag> },
    { title: "DATE", dataIndex: "createdAt", render: (value: string) => new Date(value).toLocaleString() },
  ];

  return (
    <Card className="registry-card history-card" bordered={false}>
      <Table
        rowKey="id"
        columns={columns}
        dataSource={records}
        loading={loading}
        pagination={{ pageSize: 8, hideOnSinglePage: true }}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No devices flashed yet" /> }}
      />
    </Card>
  );
}
