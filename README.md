# Smart Buzzer

This repository contains the two applications used by the Smart Buzzer
system and the editable ESP32 firmware source.

## Applications

- [`buzzer-dashboard`](./buzzer-dashboard) is the live game dashboard. It
  connects to the HUB over USB serial, displays the winning POD, manages POD
  names, and plays the selected buzz sound.
- [`esp-flasher`](./esp-flasher) flashes and provisions HUB and POD ESP32
  devices from a Web Serial-compatible browser. Its `public/firmware` folder
  contains the versioned firmware images installed on the devices.
- [`firmware/hub`](./firmware/hub) and [`firmware/pod`](./firmware/pod) are the
  PlatformIO projects used to build those images.

Each application keeps its own dependencies and lockfile. Install them
independently:

```bash
npm --prefix buzzer-dashboard ci
npm --prefix esp-flasher ci
```

## Development

```bash
npm run dev:dashboard
npm run dev:flasher
```

Run repository-wide checks from the root:

```bash
npm run lint
npm test
npm run build
```

Local POD names, SQLite data, build output, dependencies, and environment
files are excluded from Git. Commit `.env.example` files when configuration
documentation is needed.
