# Smart Buzzer Local Deployment Runbook

This guide is for running the web app locally on a Hub unit machine.
Supported targets:

- Raspberry Pi (recommended: Raspberry Pi OS 64-bit)
- Mini Windows PC (Windows 10/11)

## 1) What this app needs

The app talks to your Hub ESP32 over serial.
You must provide:

- SERIAL_PORT: the device port for the Hub USB serial
- BAUD_RATE: serial speed, must match firmware (115200)

Only one process can own the serial port at a time.
If PlatformIO monitor or another terminal app has the port open, this app cannot use it.

## 2) Prerequisites

- Node.js 20 LTS
- npm
- Git
- Hub connected by USB

This repo includes:

- .nvmrc with Node 20
- PM2 scripts for process management
- ecosystem.config.cjs for service-like runtime

## 3) Common setup (all OS)

From the `buzzer-dashboard` folder:

```bash
npm ci
cp .env.example .env
```

Edit .env with your machine values:

```env
PORT=8000
SERIAL_PORT=/dev/cu.usbserial-0001
BAUD_RATE=115200
```

Build and test:

```bash
npm run build
npm test
```

## 4) Find serial port

### macOS

```bash
ls /dev/cu.*
```

Typical values:

- /dev/cu.usbserial-0001
- /dev/cu.SLAB_USBtoUART

### Linux / Raspberry Pi

```bash
ls /dev/ttyUSB* /dev/ttyACM* 2>/dev/null
```

Typical values:

- /dev/ttyUSB0
- /dev/ttyACM0

### Windows

Open Device Manager:

- Ports (COM & LPT)
- find USB serial device, for example COM3

Set SERIAL_PORT=COM3 in .env.

## 5) Run with PM2 (recommended)

Start:

```bash
npm run pm2:start
npm run pm2:logs
```

Save process list:

```bash
npm run pm2:save
```

Restart app after updates:

```bash
npm run pm2:restart
```

Stop app:

```bash
npm run pm2:stop
```

## 6) Auto-start on boot

### Raspberry Pi / Linux

Run:

```bash
npm run pm2:startup
```

PM2 prints a command with sudo. Copy and run that command exactly.
Then run:

```bash
npm run pm2:save
```

### Windows

For an optimized production build that starts the server and opens the dashboard
in Edge when the current user logs in, run:

```powershell
npm run startup:install
```

This creates a shortcut in the current user's Windows Startup folder. Runtime
logs are written to `.startup-logs/`.

To also give the current user a desktop icon they can double-click if the app
is closed or killed, run:

```powershell
npm run desktop:install
```

The shortcut starts the server when necessary and opens the dashboard. It is
also safe to use while the server is already running. To remove the icon:

```powershell
npm run desktop:uninstall
```

To remove automatic startup:

```powershell
npm run startup:uninstall
```

## 7) Access the app

Open browser on the local machine:

- http://localhost:8000

If accessing from another device on LAN:

- use machine IP, for example http://192.168.1.50:8000
- ensure local firewall allows inbound on PORT

## 8) Update flow on deployed unit

```bash
git pull
npm ci
npm run build
npm run pm2:restart
npm test
```

## 9) Troubleshooting

### A) Hub not connected

- check USB cable and power
- confirm SERIAL_PORT in .env
- verify Hub firmware serial is 115200

### B) Port busy / access denied

- close PlatformIO serial monitor
- close Arduino serial monitor
- close any terminal app using the same COM/tty
- ensure only one app instance is running

### C) Wrong data / no pod updates

- confirm BAUD_RATE=115200
- unplug/replug Hub USB
- check PM2 logs

```bash
npm run pm2:logs
```

### D) On Raspberry Pi, serial port permission denied

Add your user to dialout and re-login:

```bash
sudo usermod -a -G dialout $USER
```

## 10) Recommended baseline per unit

- Node 20 LTS
- PM2 managed process
- .env with correct SERIAL_PORT
- build completed
- pm2 save completed
- startup configured

That gives a reliable local runtime on both Raspberry Pi and Windows mini PC.
