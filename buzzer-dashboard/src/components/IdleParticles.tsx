"use client";
import { ParticlesProvider, Particles } from "@tsparticles/react";
import { loadSlim } from "@tsparticles/slim";

export default function IdleParticles() {
  return (
    <ParticlesProvider init={loadSlim}>
      <Particles
        id="idle-particles"
        className="absolute inset-0 pointer-events-none"
        options={{
          fullScreen: { enable: false },
          background: { color: { value: "transparent" } },
          fpsLimit: 30,
          particles: {
            number: { value: 50, density: { enable: true } },
            color: { value: "#f59e0b" },
            opacity: {
              value: { min: 0.05, max: 0.2 },
              animation: { enable: true, speed: 0.5, sync: false },
            },
            size: { value: { min: 1, max: 3 } },
            move: {
              enable: true,
              speed: 0.5,
              direction: "none",
              random: true,
              outModes: "out",
            },
            links: {
              enable: true,
              distance: 130,
              color: "#f59e0b",
              opacity: 0.1,
              width: 1,
            },
          },
          detectRetina: true,
        }}
      />
    </ParticlesProvider>
  );
}
