import { DeleteOutlined } from "@ant-design/icons";
import { Button, Card, Empty, Popconfirm, Space, Table, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import type { Hub } from "../types";

const { Text } = Typography;

export function HubRegistry({ hubs, loading, onRemove }: { hubs: Hub[]; loading: boolean; onRemove: (id: number) => Promise<void> }) {
  const columns: ColumnsType<Hub> = [
    {
      title: "HUB",
      key: "hub",
      render: (_, hub) => (
        <Space direction="vertical" size={0}>
          <Text strong>{hub.name}</Text>
          <Text type="secondary" className="mono">{hub.macAddress}</Text>
        </Space>
      ),
    },
    { title: "FIRMWARE", dataIndex: "firmwareVersion", render: (value: string) => <Tag>{value}</Tag> },
    { title: "LAST FLASHED", dataIndex: "lastFlashedAt", render: (value: string) => new Date(value).toLocaleString() },
    {
      title: "",
      key: "actions",
      width: 52,
      render: (_, hub) => (
        <Popconfirm title="Remove this HUB?" description="Existing PODs will not be changed." onConfirm={() => void onRemove(hub.id)}>
          <Button type="text" danger icon={<DeleteOutlined />} aria-label={`Remove ${hub.name}`} />
        </Popconfirm>
      ),
    },
  ];

  return (
    <Card className="registry-card" bordered={false}>
      <Table
        rowKey="id"
        columns={columns}
        dataSource={hubs}
        loading={loading}
        pagination={false}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No HUBs flashed yet" /> }}
      />
    </Card>
  );
}
