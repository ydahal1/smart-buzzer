import { Button, Card, Col, Row, Typography } from "antd";
import { ApiOutlined, ArrowRightOutlined, UsbOutlined } from "@ant-design/icons";
import type { DeviceKind } from "../services/esp-flasher";

const { Paragraph, Title } = Typography;

export function DeviceCards({ onSelect }: { onSelect: (kind: DeviceKind) => void }) {
  return (
    <Row gutter={[20, 20]}>
      <Col xs={24} lg={12}>
        <Card className="device-card hub-card" bordered={false}>
          <div className="device-card-top">
            <div className="device-icon hub"><ApiOutlined /></div>
            <Title level={3}>Flash a HUB</Title>
          </div>
          <Paragraph className="device-card-description">
            Flash an ESP32 as a HUB so it can receive buzzes from its paired PODs and control which player is accepted. Flashed HUBs are saved on the Saved HUBs page, and every flash is recorded in Flash History.
          </Paragraph>
          <Button block type="primary" size="large" icon={<UsbOutlined />} onClick={() => onSelect("hub")} data-testid="flash-hub">
            Flash HUB <ArrowRightOutlined />
          </Button>
        </Card>
      </Col>
      <Col xs={24} lg={12}>
        <Card className="device-card pod-card" bordered={false}>
          <div className="device-card-top">
            <div className="device-icon pod"><span className="pod-ring" /></div>
            <Title level={3}>Flash a POD</Title>
          </div>
          <Paragraph className="device-card-description">
            Flash an ESP32 as a POD and save its parent HUB’s MAC address so buzzes are sent to the correct HUB. Flashed PODs and their assigned HUBs are available on the Saved PODs page, with each flash recorded in Flash History.
          </Paragraph>
          <Button block size="large" icon={<UsbOutlined />} onClick={() => onSelect("pod")} data-testid="flash-pod">
            Flash POD <ArrowRightOutlined />
          </Button>
        </Card>
      </Col>
    </Row>
  );
}
