import './style.css';
import { MeridianGame } from './engine/Game';

const root = document.querySelector<HTMLDivElement>('#root')!;
root.innerHTML = `
  <main class="shell">
    <canvas id="world" aria-label="MERIDIAN 3D driving world"></canvas>
    <div class="vignette"></div>
    <header class="topbar"><a class="brand" href="#"><span class="brand-mark">M</span><span>MERIDIAN</span></a><div class="top-meta"><span class="live-dot"></span> OPEN WORLD PROJECT <i></i> BUILD 0.1.0</div></header>
    <section class="menu" id="menu">
      <div class="menu-kicker"><span class="line"></span> THE LONG WAY HOME</div>
      <h1>Find your<br><em>own road.</em></h1>
      <p class="intro">A quiet stretch of road. A machine built to move.<br>Nothing between you and the horizon.</p>
      <div class="garage-panel location-panel"><div class="garage-label">CHOOSE YOUR LOCATION</div><div class="garage-controls"><select id="location-choice" aria-label="Choose a driving location"><option value="kitano">Kitano Mountain Roads</option><option value="harbor">Industrial Harbour</option><option value="city">City Streets</option></select></div><small id="location-description">Winding forest roads through the Kitano valley.</small></div>\n      <div class="garage-panel"><div class="garage-label">CHOOSE YOUR MACHINE</div><div class="garage-controls"><select id="car-choice" aria-label="Choose a car"><option value="/assets/cars/bmw-m4-widebody.glb">BMW M4 Competition G82 Widebody</option><option value="custom">Upload any car model (.glb)</option></select><label class="garage-upload" for="car-file">＋ ADD CAR</label><input id="car-file" type="file" accept=".glb" hidden></div><small id="car-status">Loading the BMW M4 Competition G82 3D model…</small></div>
      <div class="menu-actions">
        <button class="start-button" id="drive"><span>ENTER THE WORLD</span><b>↗</b></button>
        <button class="text-button" id="settings">SETTINGS <span>＋</span></button>
      </div>
      <div class="settings-panel" id="settings-panel" hidden>
        <div class="settings-head"><span>GRAPHICS</span><button id="close-settings">×</button></div>
        <label>Render quality <select id="quality"><option value="1">High</option><option value="0.75">Balanced</option><option value="0.5">Performance</option></select></label>
        <label>Atmosphere <select id="atmosphere"><option value="dusk">Blue hour</option><option value="day">Daylight</option><option value="mist">Misty</option></select></label>
      </div>
      <div class="menu-foot"><span>JAPAN · KITANO REGION</span><span>FREE ROAM / NO DESTINATION</span></div>
    </section>
    <section class="hud" id="hud" hidden>
      <div class="hud-location"><span class="live-dot"></span><div><small>YOU ARE EXPLORING</small><strong id="hud-location-name">KITANO MOUNTAIN ROADS</strong></div></div>
      <div class="hud-top-right"><button id="camera">CAMERA <b>V</b></button><button id="pause">PAUSE <b>ESC</b></button></div>
      <div class="drive-hint"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>DRIVE</span><kbd>R</kbd><span>REVERSE</span><kbd>SPACE</kbd><span>HANDBRAKE</span></div>
      <div class="touch-controls" aria-label="Touch driving controls"><div class="touch-steer"><button data-key="a" aria-label="Steer left">‹</button><button data-key="d" aria-label="Steer right">›</button></div><div class="touch-pedals"><button data-key="s" class="touch-brake">BRAKE</button><button data-key="w" class="touch-accelerate">ACCELERATE</button></div></div>
      <div class="speed"><div class="speed-number"><strong id="speed">000</strong><span>KM/H</span></div><div class="gear" id="gear">N</div></div>
      <div class="pause-overlay" id="pause-overlay" hidden><span>TAKE YOUR TIME</span><h2>Paused.</h2><button id="resume">BACK TO THE ROAD ↗</button></div>
    </section>
    <div class="loading" id="loading"><div class="loading-logo">M</div><div class="loading-title">MERIDIAN</div><div class="loading-bar"><i></i></div><small>PREPARING THE OPEN ROAD</small></div>
    <div class="toast" id="toast"></div>
  </main>`;

const game = new MeridianGame(document.querySelector<HTMLCanvasElement>('#world')!);
const menu = document.querySelector<HTMLElement>('#menu')!;
const hud = document.querySelector<HTMLElement>('#hud')!;
const pauseOverlay = document.querySelector<HTMLElement>('#pause-overlay')!;
const speed = document.querySelector<HTMLElement>('#speed')!;
const gear = document.querySelector<HTMLElement>('#gear')!;

const drive = () => { menu.hidden = true; hud.hidden = false; root.querySelector('.shell')?.classList.add('is-driving'); game.setDriving(true); };
const locationChoice = document.querySelector<HTMLSelectElement>('#location-choice')!;\nconst locationDescription = document.querySelector<HTMLElement>('#location-description')!;\nconst locationDetails: Record<string, { name: string; description: string }> = {\n  kitano: { name: 'KITANO MOUNTAIN ROADS', description: 'Winding forest roads through the Kitano valley.' },\n  harbor: { name: 'INDUSTRIAL HARBOUR', description: 'A dedicated terminal circuit through container yards, warehouses and quay roads.' },\n  city: { name: 'CITY STREETS', description: 'An urban route lined with low-rise buildings, street lighting and neighbourhood roads.' }\n};\nlocationChoice.addEventListener('change', async () => {\n  locationDescription.textContent = 'Preparing location…';\n  try { await game.setLocation(locationChoice.value); locationDescription.textContent = locationDetails[locationChoice.value].description; }\n  catch (error) { console.error('Could not switch location.', error); locationDescription.textContent = 'Could not load this location. Please try again.'; }\n});\nconst carChoice = document.querySelector<HTMLSelectElement>('#car-choice')!;
const carFile = document.querySelector<HTMLInputElement>('#car-file')!;
const carStatus = document.querySelector<HTMLElement>('#car-status')!;
carChoice.addEventListener('change', async () => {
  const url = carChoice.value;
  if (url === 'custom') { carFile.click(); return; }
  carStatus.textContent = 'Loading selected vehicle…';
  try { await game.selectCar(url); carStatus.textContent = 'Vehicle loaded and ready.'; }
  catch { carStatus.textContent = 'Model file not installed yet. Add the licensed GLB to public/assets/cars/.'; }
});
carFile.addEventListener('change', async () => {
  const file = carFile.files?.[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  carStatus.textContent = 'Loading ' + file.name + '…';
  try {
    await game.selectCar(url);
    carStatus.textContent = file.name + ' loaded.';
    carChoice.value = 'custom';
  } catch {
    URL.revokeObjectURL(url);
    carStatus.textContent = 'Could not load this model. Use a self-contained GLB file.';
  }
});
document.querySelector('#drive')!.addEventListener('click', drive);
document.querySelector('#settings')!.addEventListener('click', () => document.querySelector<HTMLElement>('#settings-panel')!.hidden = false);
document.querySelector('#close-settings')!.addEventListener('click', () => document.querySelector<HTMLElement>('#settings-panel')!.hidden = true);
document.querySelector<HTMLSelectElement>('#quality')!.addEventListener('change', e => game.setQuality(Number((e.target as HTMLSelectElement).value)));
document.querySelector<HTMLSelectElement>('#atmosphere')!.addEventListener('change', e => game.setAtmosphere((e.target as HTMLSelectElement).value));
document.querySelector('#camera')!.addEventListener('click', () => game.toggleCamera());
document.querySelector('#pause')!.addEventListener('click', () => togglePause(true));
document.querySelector('#resume')!.addEventListener('click', () => togglePause(false));
document.querySelectorAll<HTMLButtonElement>('.touch-controls [data-key]').forEach(button => {
  const key = button.dataset.key!;
  const press = (event: PointerEvent) => { event.preventDefault(); button.setPointerCapture(event.pointerId); game.setVirtualKey(key, true); };
  const release = () => game.setVirtualKey(key, false);
  button.addEventListener('pointerdown', press);
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
});
function togglePause(value: boolean) { game.setPaused(value); pauseOverlay.hidden = !value; }
window.addEventListener('keydown', e => { if (e.key.toLowerCase() === 'v' && !hud.hidden) game.toggleCamera(); if (e.key === 'Escape' && !menu.hidden) return; if (e.key === 'Escape' && !hud.hidden) togglePause(!game.isPaused); });
game.onSpeed = value => speed.textContent = String(Math.round(Math.abs(value))).padStart(3, '0');
game.onGear = value => gear.textContent = value;\ngame.onLocation = value => {\n  const details = locationDetails[value];\n  if (details) document.querySelector<HTMLElement>('#hud-location-name')!.textContent = details.name;\n  if (locationChoice.value !== value) locationChoice.value = value;\n};
game.onReady = () => { document.querySelector<HTMLElement>('#loading')!.classList.add('done'); };
game.start();
