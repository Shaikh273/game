import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { createCar } from '../vehicles/Car';
import { createRealMap } from '../environment/RealMap';
import { WorldEffects } from '../environment/WorldEffects';
import { DrivingAudio } from './DrivingAudio';

export class MeridianGame {
  private renderer: THREE.WebGLRenderer;
  private sky!: Sky;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(56, 1, 0.1, 8000);
  private car!: THREE.Group;
  private carLoader = new GLTFLoader();
  private loadedCarUrl?: string;
  private clock = new THREE.Clock();
  private keys = new Set<string>();
  private driving = false;
  private cameraMode = 0;
  private speed = 0;
  private baseFov = 56;
  private steering = 0;
  private quality = 1;
  private atmosphere = 'dusk';
  private paused = false;
  private animation = 0;
  private wheelGroups: THREE.Group[] = [];
  private frontWheels: THREE.Group[] = [];
  private brakeLightMaterial?: THREE.MeshStandardMaterial;
  private audio = new DrivingAudio();
  private traffic: THREE.Group[] = [];
  private elapsed = 0;
  private effects!: WorldEffects;
  private boost = 100;
  private lateralVelocity = 0;
  private groundHeightAt: (x: number, z: number) => number = () => 0;
  onReady: () => void = () => {};
  onSpeed: (speed: number) => void = () => {};
  onGear: (gear: string) => void = () => {};

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
    this.scene.background = new THREE.Color('#b5a4aa');
    this.scene.fog = new THREE.FogExp2('#87919a', 0.00024);
    this.camera.position.set(7, 4.3, 10);
    this.camera.lookAt(0, 1, 0);
    this.buildWorld();
    this.bindInput();
    this.resize();
    window.addEventListener('resize', this.resize);
    // Keep the menu usable while remote map tiles or the optional GLB are loading.
    window.setTimeout(() => this.onReady(), 2800);
  }

  private buildWorld() {
    this.sky = new Sky();
    this.sky.scale.setScalar(4200);
    this.sky.material.uniforms['turbidity'].value = 9;
    this.sky.material.uniforms['rayleigh'].value = 2.2;
    this.sky.material.uniforms['mieCoefficient'].value = 0.006;
    this.sky.material.uniforms['mieDirectionalG'].value = 0.82;
    const skySun = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(82), THREE.MathUtils.degToRad(205));
    this.sky.material.uniforms['sunPosition'].value.copy(skySun);
    this.scene.add(this.sky);
    const hemi = new THREE.HemisphereLight(0xd8e5e7, 0x18251f, 1.15);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffc9ae, 2.65);
    sun.position.set(-95, 28, -115);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -65; sun.shadow.camera.right = 65;
    sun.shadow.camera.top = 80; sun.shadow.camera.bottom = -80;
    sun.shadow.bias = -0.0002;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun);
    const rim = new THREE.DirectionalLight(0x9bb8cb, 1.7);
    rim.position.set(48, 36, 85); this.scene.add(rim);
    const lowFill = new THREE.PointLight(0x9fc4c2, 24, 95, 2);
    lowFill.position.set(-12, 7, -28); this.scene.add(lowFill);

    // Real terrain, satellite imagery and mapped roads replace the synthetic test world.
    const mapReady = createRealMap(this.scene).then(map => {
      this.groundHeightAt = map.heightAt;
      this.car.position.y = this.groundHeightAt(this.car.position.x, this.car.position.z) + 0.16;
      return map;
    });
    this.traffic = [];
    this.effects = new WorldEffects(this.scene);
    this.car = createCar();
    this.car.position.set(0, 0.12, 0);
    this.scene.add(this.car);
    this.wheelGroups = this.car.userData.wheels ?? [];
    this.frontWheels = this.car.userData.frontWheels ?? [];
    this.brakeLightMaterial = this.car.userData.taillightMaterial;
    this.updateAtmosphere();
    // Load the real BMW M4 GLB by default; the procedural car is only a fallback.
    void Promise.all([mapReady, this.selectCar('/assets/cars/bmw-m4-widebody.glb')])
      .then(() => this.onReady())
      .catch(error => {
        console.error('Real map or BMW model failed to load.', error);
        this.onReady();
      });
  }

  private bindInput() {
    window.addEventListener('keydown', e => {
      this.keys.add(e.key.toLowerCase());
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    });
    window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  private resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7) * this.quality);
  };

  setDriving(value: boolean) { this.driving = value; if (value) void this.audio.start(); else this.audio.stop(); }

  async selectCar(url: string) {
    const gltf = await this.carLoader.loadAsync(url);
    const model = gltf.scene;
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const targetLength = 4.9;
    const scale = targetLength / Math.max(size.x, size.z);
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -bounds.min.y * scale + 0.02, -center.z * scale);
    // This BMW asset is authored facing +Z; the game drives forward along -Z.
    model.rotation.y = Math.PI;
    model.traverse(object => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
        if (object.material instanceof THREE.MeshStandardMaterial || object.material instanceof THREE.MeshPhysicalMaterial) {
          object.material.envMapIntensity = 1.15;
        }
      }
    });
    if (this.car) this.scene.remove(this.car);
    this.car = new THREE.Group();
    this.car.add(model);
    this.car.position.set(0, 0.02, 0);
    this.scene.add(this.car);
    this.wheelGroups = [];
    this.frontWheels = [];
    this.brakeLightMaterial = undefined;
    this.loadedCarUrl = url;
  }

  get selectedCarUrl() { return this.loadedCarUrl; }
  setVirtualKey(key: string, pressed: boolean) {
    if (pressed) this.keys.add(key.toLowerCase());
    else this.keys.delete(key.toLowerCase());
  }
  setPaused(value: boolean) { this.paused = value; this.audio.update(this.speed,false,false,value); }
  get isPaused() { return this.paused; }
  toggleCamera() { this.cameraMode = (this.cameraMode + 1) % 3; }
  setQuality(value: number) { this.quality = value; this.resize(); }
  setAtmosphere(value: string) { this.atmosphere = value; this.updateAtmosphere(); }

  private updateAtmosphere() {
    const presets: Record<string, { sky: string; fog: string; density: number; exposure: number; sun: number }> = {
      dusk: { sky: '#b5a4aa', fog: '#87919a', density: 0.00024, exposure: 1.08, sun: 2.65 },
      day: { sky: '#a4c5ce', fog: '#a4c5ce', density: 0.00012, exposure: 1.22, sun: 3.7 },
      mist: { sky: '#a0aeaa', fog: '#a0aeaa', density: 0.00065, exposure: 1.02, sun: 1.7 }
    };
    const p = presets[this.atmosphere] ?? presets.dusk;
    this.scene.background = new THREE.Color(p.sky);
    this.scene.fog = new THREE.FogExp2(p.fog, p.density);
    this.renderer.toneMappingExposure = p.exposure;
    this.effects?.setMode(this.atmosphere);
  }

  start() { this.animate(); }
  private animate = () => {
    this.animation = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.04);
    if (!this.paused) this.update(dt);
    this.renderer.render(this.scene, this.camera);
  };

  private update(dt: number) {
    this.elapsed += dt;
    const throttle = this.driving && (this.keys.has('w') || this.keys.has('arrowup'));
    const brake = this.driving && (this.keys.has('s') || this.keys.has('arrowdown'));
    const left = this.driving && (this.keys.has('a') || this.keys.has('arrowleft'));
    const right = this.driving && (this.keys.has('d') || this.keys.has('arrowright'));
    const handbrake = this.driving && this.keys.has(' ');
    const boosting = this.driving && this.keys.has('shift') && throttle && this.boost > 0;
    if (boosting) this.boost = Math.max(0, this.boost - 24 * dt);
    else this.boost = Math.min(100, this.boost + 8 * dt);
    if (throttle) {
      if (this.speed < 0) this.speed = Math.min(0, this.speed + 190 * dt);
      else this.speed = Math.min(boosting ? 360 : 300, this.speed + (boosting ? 168 : 112) * dt);
    } else if (brake) {
      if (this.speed > 1) this.speed = Math.max(0, this.speed - 190 * dt);
      else this.speed = Math.max(-55, this.speed - 45 * dt);
    } else if (handbrake) {
      this.speed = THREE.MathUtils.damp(this.speed, 0, 8, dt);
    } else {
      this.speed = THREE.MathUtils.damp(this.speed, 0, .035, dt);
    }
    const targetSteer = left ? 1 : right ? -1 : 0;
    this.steering = THREE.MathUtils.damp(this.steering, targetSteer, 8.5, dt);
    if (this.driving) {
      const turnFactor = THREE.MathUtils.clamp(this.speed / 72, 0, 1);
      const roadCenterX = Math.sin(this.car.position.z / 245) * 32 + Math.sin(this.car.position.z / 91) * 5.5 + Math.sin(this.car.position.z / 510) * 17;
      const offRoad = Math.abs(this.car.position.x - roadCenterX) > 5.35;
      const grip = handbrake ? .58 : offRoad ? .72 : 1;
      this.car.rotation.y += this.steering * turnFactor * 1.18 * grip * dt;
      this.lateralVelocity = THREE.MathUtils.damp(this.lateralVelocity, this.steering * this.speed * (handbrake ? .032 : .012), handbrake ? 2.2 : 5.5, dt);
      const roadSlope = (32 / 245) * Math.cos(this.car.position.z / 245) + (5.5 / 91) * Math.cos(this.car.position.z / 91) + (17 / 510) * Math.cos(this.car.position.z / 510);
      const roadYaw = Math.atan(roadSlope);
      this.car.rotation.y = THREE.MathUtils.damp(this.car.rotation.y, roadYaw + this.steering * turnFactor * .42, 3.8, dt);
      const forward = new THREE.Vector3(Math.sin(this.car.rotation.y), 0, Math.cos(this.car.rotation.y));
      this.car.position.addScaledVector(forward, -this.speed * dt * (offRoad ? .105 : .17));
      this.car.position.x += this.lateralVelocity * dt;
      if (this.car.position.z < -2850) this.car.position.z = 2850;
      if (this.car.position.z > 2850) this.car.position.z = -2850;
      this.car.position.x = THREE.MathUtils.clamp(this.car.position.x, roadCenterX - 8.8, roadCenterX + 8.8);
      if (offRoad) this.speed = Math.max(0, this.speed - 18 * dt);
    }
    const roadSurfaceY = this.groundHeightAt(this.car.position.x, this.car.position.z) + 0.16;
    this.car.position.y = THREE.MathUtils.damp(this.car.position.y, roadSurfaceY + Math.sin(performance.now() * 0.004) * (this.speed > 1 ? 0.009 : 0.002), 14, dt);
    this.effects.update(dt,this.car.position,this.speed);
    this.audio.update(this.speed,throttle,boosting,this.paused);
    for (const vehicle of this.traffic) {
      const data = vehicle.userData as { baseZ: number; lane: number; phase: number };
      const direction = vehicle.rotation.y === 0 ? -1 : 1;
      const z = data.baseZ + Math.sin(this.elapsed * 0.18 + data.phase) * 7 + direction * this.elapsed * 2.2;
      vehicle.position.z = ((z + 560) % 1120 + 1120) % 1120 - 560;
    }
    for (const wheel of this.wheelGroups) wheel.rotation.x -= this.speed * dt * 0.12;
    for (const wheel of this.frontWheels) wheel.rotation.y = -this.steering * .34;
    if (this.brakeLightMaterial) this.brakeLightMaterial.emissiveIntensity = brake || handbrake ? 5.2 : 2.4;
    if (!this.driving) {
      // Garage/showroom framing is deliberately wider than the driving chase camera.
      const previewPosition = this.car.position.clone().add(new THREE.Vector3(4.6, 2.35, 7.8));
      this.camera.position.lerp(previewPosition, 1 - Math.exp(-3.2 * dt));
    } else {
      const offset = this.cameraMode === 0 ? new THREE.Vector3(0, 3.0, 8.6)
        : this.cameraMode === 1 ? new THREE.Vector3(0, 1.42, -0.05)
        : new THREE.Vector3(0, 7.2, 13.5);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.car.rotation.y);
      const target = this.car.position.clone().add(offset);
      this.camera.position.lerp(target, 1 - Math.exp(-5.2 * dt));
    }
    const speedFov = this.baseFov + THREE.MathUtils.clamp(this.speed / 300, 0, 1) * 13;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, speedFov, 3.5, dt);
    this.camera.updateProjectionMatrix();
    const look = this.car.position.clone().add(new THREE.Vector3(0, 1.0, 0));
    if (!this.driving) look.add(new THREE.Vector3(0, 0.15, -0.8));
    else if (this.cameraMode !== 1) look.add(new THREE.Vector3(0, 0.15, -4.8).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.car.rotation.y));
    else look.add(new THREE.Vector3(0, 0, -8).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.car.rotation.y));
    this.camera.lookAt(look);
    this.onSpeed(Math.abs(this.speed));
    this.onGear(this.speed < -0.5 ? 'R' : 'D');
  }
}
