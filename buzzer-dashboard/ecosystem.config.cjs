module.exports = {
  apps: [
    {
      name: "smart-buzzer",
      cwd: __dirname,
      script: "npm",
      args: "run start",
      autorestart: true,
      max_restarts: 10,
      restart_delay: 2000,
      time: true,
      env: {
        NODE_ENV: "production",
        PORT: 8000,
        SERIAL_PORT: "/dev/cu.usbserial-0001",
        BAUD_RATE: 115200,
      },
    },
  ],
};
