# Smart Buzzer Device Flasher

A standalone browser application for flashing and provisioning Smart Buzzer ESP32 HUBs and PODs. It uses Web Serial and Espressif's `esptool-js`, so operators do not need VS Code, PlatformIO, or a local toolchain.

## What it does

- Flashes prebuilt HUB and POD firmware over USB.
- Reads and stores each HUB's Wi-Fi STA MAC address.
- Requires a saved parent HUB when provisioning a POD.
- Writes the selected parent MAC to the POD's persistent ESP32 Preferences storage.
- Maintains dedicated HUB and POD inventories, including each POD's associated HUB.
- Stores HUBs and flash history in SQLite through Sequelize.

## Requirements

- Node.js 20–23
- Desktop Chrome or Microsoft Edge
- HTTPS in production (`localhost` is allowed during development)

## Development

```bash
npm install
npm run dev
```

The React UI runs at `http://127.0.0.1:5174` and proxies API requests to the Node server at `http://127.0.0.1:4100`.

## Production

```bash
npm run build
npm start
```

The Node server serves both the REST API and the compiled React application.

## Architecture

```text
client/src/               React + Ant Design UI
  api/                    HTTP gateway
  components/             UI components
  pages/                  Page composition
  services/               ESP32/Web Serial integration
server/src/
  config/                 Environment and database setup
  controllers/            HTTP request handling and validation
  models/                 Sequelize models and associations
  routes/                 Express routes
  services/               Application/business logic
public/firmware/           Versioned deployable firmware artifacts
```

## Firmware artifact layout

Each role has a manifest plus the standard ESP32 images at their PlatformIO offsets. Update the manifest version whenever binaries change.

The POD firmware is generic. Its parent HUB is provisioned after flashing with the serial command `PARENT:AA:BB:CC:DD:EE:FF` and stored in NVS Preferences.

The editable PlatformIO projects live in the repository-level
`firmware/hub` and `firmware/pod` directories. After changing and compiling a
project, copy its generated firmware image here and increment the corresponding
manifest version.
