# Smart Buzzer Dashboard

The live control dashboard for the Smart Buzzer system. It connects to a HUB
ESP32 over USB serial, receives POD activity in real time, locks the first buzz,
plays the selected sound, and manages POD display names.

## Requirements

- Node.js 20–23
- A flashed Smart Buzzer HUB connected over USB
- The HUB serial port path

## Local development

```bash
npm ci
cp .env.example .env
npm run dev
```

The dashboard runs at `http://localhost:8000` by default. Set `SERIAL_PORT` in
`.env` to the HUB device path and keep `BAUD_RATE=115200`.

## Validation

```bash
npm test
npm run lint
npm run build
```

For PM2 deployment and operating-system-specific serial setup, see
[`LOCAL_DEPLOYMENT_RUNBOOK.md`](./LOCAL_DEPLOYMENT_RUNBOOK.md).
