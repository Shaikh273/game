# MERIDIAN — Open Road

A standalone browser-based 3D driving experience built with Vite, TypeScript and Three.js. The project is intentionally independent of Laravel or a backend.

## Requirements

- Node.js 20+
- npm

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:5173.

## Controls

| Input | Action |
| --- | --- |
| W / Arrow Up | Accelerate |
| S / Arrow Down | Brake |
| A,D / Arrow Left,Right | Steer |
| Space | Handbrake |
| V / CAMERA | Cycle chase, cockpit and elevated cameras |
| Escape | Pause / resume |
| Touch buttons | Mobile steering, brake and accelerator |

## Current implementation

- Full-screen cinematic menu over a live 3D scene.
- Procedurally generated dense forest with instanced tree canopies, understory, rocks and verge trees.
- Wet-look asphalt with procedural surface and roughness maps, road markings, guardrails and reflectors.
- Custom widebody coupe mesh with glass, aero pieces, lighting and detailed wheel assemblies.
- Keyboard and touch driving input, speed HUD, three camera modes, pause and atmosphere/quality settings.
- Dusk, daylight and mist atmosphere presets.

## Important asset note

The world and car are generated in code. They are original procedural assets, not scans or licensed photorealistic GLB vehicle/forest packs. The wet-road material is procedural rather than a photographed PBR scan. For a genuinely photorealistic result, the next production pass must bring in high-detail, appropriately licensed GLB models, PBR texture sets and an HDR environment. No proprietary BMW model or copied reference artwork is included.

## Build

```bash
npm ci
npm run build
```
