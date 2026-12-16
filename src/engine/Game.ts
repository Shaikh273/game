import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createRoad } from '../environment/Road';
import { createCar } from '../vehicles/Car';
import { createTraffic } from '../vehicles/Traffic';
import { WorldEffects } from '../environment/WorldEffects';
import { DrivingAudio } from './DrivingAudio';
import { VehiclePhysics } from '../vehicles/VehiclePhysics';
import { createRoadCurve } from '../environment/Road';
import { createHarbor } from '../environment/Harbor';
import { createHarborRoad, createHarborRoadCurve } from '../environment/HarborRoad';
import { createForest } from '../environment/Forest';
import { createCity } from '../environment/City';

export class MeridianGame {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(48, 1, 0.1, 10000);
  private sky!: Sky;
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
  private wheelGroups: THREE.Object3D[] = [];
  private frontWheels: THREE.Object3D[] = [];
  private brakeLightMaterial?: THREE.MeshStandardMaterial;
  private audio = new DrivingAudio();
  private traffic: THREE.Group[] = [];
  private elapsed = 0;
  private effects!: WorldEffects;
  private boost = 100;
  private lateralVelocity = 0;
  private physics = new VehiclePhysics();
  private physicsReady = false;
  private physicsInitialization?: Promise<void>;
  private modelRoot = new THREE.Group();
  private roadCurve: THREE.Curve<THREE.Vector3> = createRoadCurve();
  private environmentRoot = new THREE.Group();
  private grassTexture?: THREE.Texture;
  private locationId = 'kitano';
  onReady: () => void = () => {};
  onSpeed: (speed: number) => void = () => {};
  onGear: (gear: string) => void = () => {};
  onLocation: (location: string) => void = () => {};

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.22, 0.32, 0.84);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new SMAAPass(window.innerWidth * Math.min(window.devicePixelRatio, 1.6), window.innerHeight * Math.min(window.devicePixelRatio, 1.6)));
    this.composer.addPass(new OutputPass());
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
    this.scene.background = new THREE.Color('#bba9ad');
    this.scene.fog = new THREE.FogExp2('#87919a', 0.0018);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.camera.fov = 48;
    this.camera.position.set(4.5, 3.1, 10.5);
    this.camera.lookAt(0, 0.9, 5.2);
    this.buildWorld();
    this.bindInput();
    this.resize();
    window.addEventListener('resize', this.resize);
    // Reveal the initialized procedural world even if the optional 25 MB vehicle GLB is slow or stalled.
    // The procedural car is already in the scene and the GLB will replace it when loading completes.
    window.setTimeout(() => this.onReady(), 1200);
  }

  private buildWorld() {
    this.sky = new Sky();
    this.sky.scale.setScalar(4500);
    this.sky.material.uniforms['turbidity'].value = 8.5;
    this.sky.material.uniforms['rayleigh'].value = 2.1;
    this.sky.material.uniforms['mieCoefficient'].value = 0.006;
    this.sky.material.uniforms['mieDirectionalG'].value = 0.82;
    const sunDirection = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(88), THREE.MathUtils.degToRad(205));
    this.sky.material.uniforms['sunPosition'].value.copy(sunDirection);
    this.scene.add(this.sky);
    const hemi = new THREE.HemisphereLight(0xd8e5e7, 0x18251f, 1.25);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffc9ae, 2.8);
    sun.position.set(-95, 34, -115);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -65; sun.shadow.camera.right = 65;
    sun.shadow.camera.top = 80; sun.shadow.camera.bottom = -80;
    sun.shadow.bias = -0.0002;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun);
    const rim = new THREE.DirectionalLight(0x91c7d0, 1.45);
    rim.position.set(48, 22, -65); this.scene.add(rim);
    const lowFill = new THREE.PointLight(0x9fc4c2, 24, 95, 2);
    lowFill.position.set(-12, 7, -28); this.scene.add(lowFill);

    const grassCanvas = document.createElement('canvas');
    grassCanvas.width = 512; grassCanvas.height = 512;
    const grassContext = grassCanvas.getContext('2d')!;
    grassContext.fillStyle = '#26382b'; grassContext.fillRect(0, 0, 512, 512);
    let grassSeed = 11931;
    const grassRandom = () => { grassSeed = (grassSeed * 1664525 + 1013904223) >>> 0; return grassSeed / 4294967296; };
    for (let i = 0; i < 90000; i++) {
      const shade = Math.floor(30 + grassRandom() * 52);
      grassContext.fillStyle = 'rgba(' + Math.floor(shade * .72) + ',' + shade + ',' + Math.floor(shade * .72) + ',' + (.08 + grassRandom() * .2) + ')';
      const x = grassRandom() * 512, y = grassRandom() * 512;
      grassContext.fillRect(x, y, .5 + grassRandom() * 1.7, 1 + grassRandom() * 5);
    }
    for (let i = 0; i < 2400; i++) {
      const x = grassRandom() * 512, y = grassRandom() * 512;
      grassContext.strokeStyle = 'rgba(' + (70 + Math.floor(grassRandom() * 45)) + ',' + (88 + Math.floor(grassRandom() * 58)) + ',' + (54 + Math.floor(grassRandom() * 30)) + ',.24)';
      grassContext.lineWidth = .5 + grassRandom() * .8;
      grassContext.beginPath(); grassContext.moveTo(x, y); grassContext.lineTo(x - 1 + grassRandom() * 2, y - 2 - grassRandom() * 5); grassContext.stroke();
    }
    const grassTexture = new THREE.CanvasTexture(grassCanvas);
    this.grassTexture = grassTexture;
    grassTexture.wrapS = grassTexture.wrapT = THREE.RepeatWrapping;
    grassTexture.repeat.set(48, 48);
    grassTexture.colorSpace = THREE.SRGBColorSpace;
    grassTexture.anisotropy = 8;
    this.scene.add(this.environmentRoot);
    this.buildLocation('kitano', grassTexture);
    this.effects = new WorldEffects(this.scene);
    this.car = new THREE.Group();
    this.modelRoot = createCar();
    this.modelRoot.position.y = -0.28;
    this.car.add(this.modelRoot);
    this.car.position.set(0, 0.76, 5.2);
    this.scene.add(this.car);
    this.wheelGroups = this.car.userData.wheels ?? [];
    this.frontWheels = this.car.userData.frontWheels ?? [];
    this.brakeLightMaterial = this.car.userData.taillightMaterial;
    this.updateAtmosphere();
    // Load the real BMW M4 GLB by default; the procedural car is only a fallback.
    this.physicsInitialization = this.physics.init(this.roadCurve, 0.5).then(() => { this.physicsReady = true; this.car.position.copy(this.physics.position); this.car.quaternion.copy(this.physics.quaternion); }).catch(error => { console.error('Rapier physics failed to initialize.', error); });
    void this.selectCar('/assets/cars/bmw-m4-widebody.glb')
      .then(() => this.onReady())
      .catch(error => {
        console.error('Default BMW M4 model failed to load; using fallback vehicle.', error);
        this.onReady();
      });
  }

  private disposeLocation() {
    this.environmentRoot.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture && value !== this.grassTexture) value.dispose();
        }
        material.dispose();
      }
    });
    this.environmentRoot.clear();
  }

  private buildLocation(id: string, grassTexture?: THREE.Texture) {
    this.disposeLocation();
    this.locationId = id;
    const groundMaterial = id === 'kitano' && grassTexture
      ? new THREE.MeshStandardMaterial({ color: '#a2a99a', map: grassTexture, roughness: 1 })
      : new THREE.MeshStandardMaterial({ color: id === 'harbor' ? '#777d7b' : '#686e6d', roughness: .94 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = id === 'harbor' ? -.205 : -.16;
    ground.receiveShadow = true;
    this.environmentRoot.add(ground);

    if (id === 'harbor') {
      createHarbor(this.environmentRoot as unknown as THREE.Scene);
      this.roadCurve = createHarborRoad(this.environmentRoot);
      this.traffic = [];
    } else {
      createRoad(this.environmentRoot as unknown as THREE.Scene);
      this.roadCurve = createRoadCurve();
      if (id === 'city') {
        createCity(this.environmentRoot as unknown as THREE.Scene);
      } else {
        createForest(this.environmentRoot as unknown as THREE.Scene);
      }
      this.traffic = createTraffic(this.environmentRoot as unknown as THREE.Scene);
    }
    this.onLocation(id);
  }

  async setLocation(id: string) {
    if (!['kitano', 'harbor', 'city'].includes(id) || id === this.locationId) return;
    this.buildLocation(id);
    if (id === 'harbor') this.roadCurve = createHarborRoadCurve();
    else this.roadCurve = createRoadCurve();
    if (this.physicsInitialization) await this.physicsInitialization;
    if (this.physicsReady) {
      await this.physics.changeRoute(this.roadCurve, id === 'harbor' ? .02 : .5);
      this.car.position.copy(this.physics.position);
      this.car.quaternion.copy(this.physics.quaternion);
    }
    this.speed = 0;
    this.camera.position.set(this.car.position.x, this.car.position.y + 3.05, this.car.position.z + 8);
    this.camera.lookAt(this.car.position.x, this.car.position.y + .38, this.car.position.z - 3.6);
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
    const pixelRatio = Math.min(window.devicePixelRatio, 1.7) * this.quality;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(w, h);
    this.bloom.setSize(w, h);
  };

  setDriving(value: boolean) { this.driving = value; if (value) void this.audio.start(); else this.audio.stop(); }

  async selectCar(url: string) {
    const gltf = await this.carLoader.loadAsync(url);
    const model = gltf.scene;
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const targetLength = 4.6;
    const scale = targetLength / Math.max(size.x, size.z);
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -bounds.min.y * scale - 0.28, -center.z * scale);
    const detectedWheels: THREE.Object3D[] = [];
    const detectedFrontWheels: THREE.Object3D[] = [];
    model.traverse(object => {
      const objectName = object.name.toLowerCase();
      if (/(wheel|tire|tyre)/.test(objectName) && !/(hub|brake|disc|caliper)/.test(objectName)) {
        detectedWheels.push(object);
        if (/(front|_fl|_fr|wheel_f)/.test(objectName)) detectedFrontWheels.push(object);
      }
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial) {
            material.envMapIntensity = 1.25;
            material.needsUpdate = true;
          }
        }
      }
    });
    this.car.remove(this.modelRoot);
    this.modelRoot = new THREE.Group();
    this.modelRoot.add(model);
    this.car.add(this.modelRoot);
    this.wheelGroups = detectedWheels;
    this.frontWheels = detectedFrontWheels;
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
      dusk: { sky: '#bba9ad', fog: '#87919a', density: 0.00135, exposure: 1.08, sun: 2.8 },
      day: { sky: '#a4c5ce', fog: '#a4c5ce', density: 0.0009, exposure: 1.12, sun: 3.7 },
      mist: { sky: '#a0aeaa', fog: '#a0aeaa', density: 0.0032, exposure: 1.02, sun: 1.7 }
    };
    const p = presets[this.atmosphere] ?? presets.dusk;
    this.scene.background = new THREE.Color(p.sky);
    this.scene.fog = new THREE.FogExp2(p.fog, p.density);
    if (this.sky) this.sky.material.uniforms['sunPosition'].value.setFromSphericalCoords(1, THREE.MathUtils.degToRad(this.atmosphere === 'day' ? 65 : 88), THREE.MathUtils.degToRad(205));
    this.renderer.toneMappingExposure = p.exposure;
    this.effects?.setMode(this.atmosphere);
  }

  start() { this.animate(); }
  private animate = () => {
    this.animation = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.04);
    if (!this.paused) this.update(dt);
    this.composer.render();
  };

  private update(dt: number) {
    this.elapsed += dt;
    const throttle = this.driving && (this.keys.has('w') || this.keys.has('arrowup'));
    const brake = this.driving && (this.keys.has('s') || this.keys.has('arrowdown'));
    const reverse = this.driving && this.keys.has('r');
    const left = this.driving && (this.keys.has('a') || this.keys.has('arrowleft'));
    const right = this.driving && (this.keys.has('d') || this.keys.has('arrowright'));
    const handbrake = this.driving && this.keys.has(' ');
    const boosting = this.driving && this.keys.has('shift') && throttle && this.boost > 0;
    if (boosting) this.boost = Math.max(0, this.boost - 24 * dt);
    else this.boost = Math.min(100, this.boost + 8 * dt);

    if (this.physicsReady) {
      this.physics.step(dt, {
        throttle: throttle || boosting,
        brake,
        reverse,
        steer: (left ? 1 : 0) - (right ? 1 : 0),
        handbrake
      });
      this.speed = this.physics.speed;
      this.car.position.copy(this.physics.position);
      this.car.quaternion.copy(this.physics.quaternion);
    }

    for (const wheel of this.wheelGroups) wheel.rotation.x -= (this.speed / 3.6) * dt / .43;
    for (const wheel of this.frontWheels) wheel.rotation.y = this.physics.steerAngle;
    this.effects.update(dt, this.car.position, Math.abs(this.speed));
    this.audio.update(Math.abs(this.speed), throttle, boosting, this.paused);
    for (const vehicle of this.traffic) {
      const data = vehicle.userData as { t: number; lane: number; direction: number; speed: number };
      data.t += data.direction * data.speed * dt / this.roadCurve.getLength();
      if (data.t > .94) data.t = .08;
      if (data.t < .08) data.t = .94;
      const point = this.roadCurve.getPointAt(data.t);
      const tangent = this.roadCurve.getTangentAt(data.t).normalize();
      const normal = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
      point.addScaledVector(normal, data.lane);
      vehicle.position.set(point.x, .02, point.z);
      vehicle.rotation.y = Math.atan2(tangent.x, tangent.z) + (data.direction < 0 ? Math.PI : 0);
    }

    const offset = this.cameraMode === 0 ? new THREE.Vector3(0, 3.05, 8.0)
      : this.cameraMode === 1 ? new THREE.Vector3(0, 1.28, -0.05)
      : new THREE.Vector3(0, 8.2, 13.5);
    offset.applyQuaternion(this.car.quaternion);
    const target = this.car.position.clone().add(offset);
    this.camera.position.lerp(target, 1 - Math.exp(-5.2 * dt));
    const speedFov = this.baseFov + THREE.MathUtils.clamp(Math.abs(this.speed) / 220, 0, 1) * 8;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, speedFov, 3.5, dt);
    this.camera.updateProjectionMatrix();
    const lookOffset = this.cameraMode === 1 ? new THREE.Vector3(0, 0.0, -16) : new THREE.Vector3(0, 0.38, -3.6);
    lookOffset.applyQuaternion(this.car.quaternion);
    this.camera.lookAt(this.car.position.clone().add(lookOffset));
    this.onSpeed(this.speed);
    this.onGear(this.physicsReady ? this.physics.currentGear : 'N');
  }

}
