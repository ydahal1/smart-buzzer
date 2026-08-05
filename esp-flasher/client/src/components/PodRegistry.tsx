import { DeleteOutlined } from "@ant-design/icons";
import { Button, Card, Empty, Popconfirm, Space, Table, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import type { Pod } from "../types";

const { Text } = Typography;

export function PodRegistry({ pods, loading, onRemove }: { pods: Pod[]; loading: boolean; onRemove: (id: number) => Promise<void> }) {
  const columns: ColumnsType<Pod> = [
    {
      title: "POD",
      key: "pod",
      render: (_, pod) => (
        <Space direction="vertical" size={0}>
          <Text className="mono" strong>{pod.name}</Text>
          <Text type="secondary" className="mono">{pod.macAddress}</Text>
        </Space>
      ),
    },
    {
      title: "ASSOCIATED HUB",
      key: "parentHub",
      render: (_, pod) => pod.parentHub ? (
        <Space direction="vertical" size={0}>
          <Text strong>{pod.parentHub.name}</Text>
          <Text type="secondary" className="mono">{pod.parentHub.macAddress}</Text>
        </Space>
      ) : <Tag color="warning">HUB removed</Tag>,
    },
    { title: "FIRMWARE", dataIndex: "firmwareVersion", render: (value: string) => <Tag>{value}</Tag> },
    { title: "LAST FLASHED", dataIndex: "lastFlashedAt", render: (value: string) => new Date(value).toLocaleString() },
    {
      title: "",
      key: "actions",
      width: 52,
      render: (_, pod) => (
        <Popconfirm title="Remove this POD?" description="This only removes its saved inventory record." onConfirm={() => void onRemove(pod.id)}>
          <Button type="text" danger icon={<DeleteOutlined />} aria-label={`Remove POD ${pod.macAddress}`} />
        </Popconfirm>
      ),
    },
  ];

  return (
    <Card className="registry-card" bordered={false}>
      <Table
        rowKey="id"
        columns={columns}
        dataSource={pods}
        loading={loading}
        pagination={false}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No PODs flashed yet" /> }}
      />
    </Card>
  );
}
