import * as THREE from 'three';
import { createForest } from '../environment/Forest';
import { createRoad } from '../environment/Road';
import { createCar } from '../vehicles/Car';

export class MeridianGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(48, 1, 0.1, 1800);
  private car!: THREE.Group;
  private clock = new THREE.Clock();
  private keys = new Set<string>();
  private driving = false;
  private cameraMode = 0;
  private speed = 0;
  private steering = 0;
  private quality = 1;
  private atmosphere = 'dusk';
  private paused = false;
  private animation = 0;
  onReady: () => void = () => {};
  onSpeed: (speed: number) => void = () => {};

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.background = new THREE.Color('#526a72');
    this.scene.fog = new THREE.FogExp2('#526a72', 0.0038);
    this.camera.position.set(7, 4.3, 10);
    this.camera.lookAt(0, 1, 0);
    this.buildWorld();
    this.bindInput();
    window.setTimeout(() => this.onReady(), 900);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  private buildWorld() {
    const hemi = new THREE.HemisphereLight(0xc8d9e4, 0x26312d, 1.55);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffd7b1, 3.2);
    sun.position.set(-65, 95, 35);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -85; sun.shadow.camera.right = 85;
    sun.shadow.camera.top = 85; sun.shadow.camera.bottom = -85;
    sun.shadow.bias = -0.00018;
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0x8bb7ca, 0.8);
    fill.position.set(45, 20, -60); this.scene.add(fill);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ color: '#34433e', roughness: 0.96 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.12; ground.receiveShadow = true; this.scene.add(ground);
    createRoad(this.scene);
    createForest(this.scene);
    this.car = createCar();
    this.car.position.set(0, 0, 5.2);
    this.scene.add(this.car);
    this.updateAtmosphere();
  }

  private bindInput() {
    window.addEventListener('keydown', e => { this.keys.add(e.key.toLowerCase()); if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault(); });
    window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
  }
  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false); this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8) * this.quality);
  }
  setDriving(value: boolean) { this.driving = value; }
  setPaused(value: boolean) { this.paused = value; }
  get isPaused() { return this.paused; }
  get pausedState() { return this.paused; }
  toggleCamera() { this.cameraMode = (this.cameraMode + 1) % 2; }
  setQuality(value: number) { this.quality = value; this.resize(); }
  setAtmosphere(value: string) { this.atmosphere = value; this.updateAtmosphere(); }
  private updateAtmosphere() {
    const presets: Record<string, {sky:string; fog:string; density:number; exposure:number}> = {
      dusk: { sky:'#526a72', fog:'#526a72', density:0.0038, exposure:1.22 },
      day: { sky:'#91b5c4', fog:'#91b5c4', density:0.0025, exposure:1.35 },
      mist: { sky:'#9aa9a8', fog:'#9aa9a8', density:0.008, exposure:1.08 }
    };
    const p = presets[this.atmosphere] ?? presets.dusk;
    this.scene.background = new THREE.Color(p.sky); this.scene.fog = new THREE.FogExp2(p.fog, p.density); this.renderer.toneMappingExposure = p.exposure;
  }
  start() { this.animate(); }
  private animate = () => {
    this.animation = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.04);
    if (!this.paused) this.update(dt);
    this.renderer.render(this.scene, this.camera);
  };
  private update(dt: number) {
    const throttle = this.driving && (this.keys.has('w') || this.keys.has('arrowup'));
    const brake = this.driving && (this.keys.has('s') || this.keys.has('arrowdown'));
    const left = this.driving && (this.keys.has('a') || this.keys.has('arrowleft'));
    const right = this.driving && (this.keys.has('d') || this.keys.has('arrowright'));
    if (throttle) this.speed = Math.min(155, this.speed + 34 * dt);
    else this.speed = Math.max(0, this.speed - (brake ? 90 : 13) * dt);
    const targetSteer = left ? 1 : right ? -1 : 0;
    this.steering = THREE.MathUtils.damp(this.steering, targetSteer, 5, dt);
    if (this.driving) {
      this.car.rotation.y += this.steering * (this.speed / 155) * 0.78 * dt;
      const forward = new THREE.Vector3(Math.sin(this.car.rotation.y), 0, Math.cos(this.car.rotation.y));
      this.car.position.addScaledVector(forward, -this.speed * dt * 0.055);
      if (this.car.position.z < -190) this.car.position.z = 190;
      if (this.car.position.z > 190) this.car.position.z = -190;
    }
    this.car.position.y = Math.sin(performance.now() * 0.004) * (this.speed > 1 ? 0.012 : 0.003);
    const chaseOffset = this.cameraMode === 0 ? new THREE.Vector3(0, 3.6, 8.8) : new THREE.Vector3(0, 1.55, -0.2);
    chaseOffset.applyAxisAngle(new THREE.Vector3(0,1,0), this.car.rotation.y);
    const target = this.car.position.clone().add(chaseOffset);
    this.camera.position.lerp(target, 1 - Math.exp(-4.5 * dt));
    const look = this.car.position.clone().add(new THREE.Vector3(0, 1.1, 0));
    if (this.cameraMode === 0) look.add(new THREE.Vector3(0, 0.1, -5).applyAxisAngle(new THREE.Vector3(0,1,0), this.car.rotation.y));
    else look.add(new THREE.Vector3(0, 0, -12).applyAxisAngle(new THREE.Vector3(0,1,0), this.car.rotation.y));
    this.camera.lookAt(look);
    this.onSpeed(this.speed);
  }
}
