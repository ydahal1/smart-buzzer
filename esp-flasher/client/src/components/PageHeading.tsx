import type { ReactNode } from "react";
import { Typography } from "antd";

const { Paragraph, Title } = Typography;

export function PageHeading({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="page-heading">
      <div><Title level={2}>{title}</Title><Paragraph>{description}</Paragraph></div>
      {action}
    </div>
  );
}
