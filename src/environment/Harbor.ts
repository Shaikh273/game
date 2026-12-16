import * as THREE from 'three';

const metal = (color: string, roughness = 0.58) => new THREE.MeshStandardMaterial({ color, metalness: 0.58, roughness });
const paint = new THREE.MeshStandardMaterial({ color: '#d8c9a1', roughness: 0.82 });
const containerPalette = ['#a64e36', '#345b68', '#64735e', '#b47b43', '#46515c', '#7d443c'];

function box(parent: THREE.Object3D, material: THREE.Material, size: [number, number, number], at: [number, number, number], cast = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...at);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function createContainer(scene: THREE.Scene, x: number, z: number, length: number, height: number, color: string, rotation = 0) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotation;
  const body = new THREE.MeshStandardMaterial({ color, metalness: 0.48, roughness: 0.72 });
  box(group, body, [length, height, 2.42], [0, height / 2, 0]);
  const rib = metal('#26343a', 0.72);
  for (let i = 0; i <= Math.floor(length / 0.28); i++) {
    const xx = -length / 2 + i * 0.28;
    box(group, rib, [0.035, height - 0.12, 0.035], [xx, height / 2, 1.225], false);
    box(group, rib, [0.035, height - 0.12, 0.035], [xx, height / 2, -1.225], false);
  }
  const corner = metal('#a7a69a', 0.52);
  for (const xx of [-length / 2 + 0.07, length / 2 - 0.07]) for (const zz of [-1.17, 1.17]) {
    box(group, corner, [0.13, height, 0.13], [xx, height / 2, zz], false);
  }
  scene.add(group);
  return group;
}

function createQuayCrane(scene: THREE.Scene, x: number, z: number, scale: number) {
  const crane = new THREE.Group();
  crane.position.set(x, 0, z);
  crane.scale.setScalar(scale);
  const structure = metal('#c6bca4', 0.46);
  const dark = metal('#34464a', 0.52);
  // Portal legs and cross-bracing.
  for (const side of [-1, 1]) {
    box(crane, structure, [0.72, 23, 0.85], [side * 10, 11.5, 0]);
    box(crane, structure, [0.65, 15, 0.7], [side * 10, 31, -0.1]);
    const brace = box(crane, dark, [0.34, 26, 0.34], [side * 10, 15, 0.15]);
    brace.rotation.z = side * -0.72;
    box(crane, dark, [0.34, 26, 0.34], [side * 10, 15, -0.15]).rotation.z = side * 0.72;
  }
  box(crane, structure, [23, 1.2, 1.2], [0, 24, 0]);
  box(crane, structure, [2.1, 1.4, 43], [0, 35, -20]);
  box(crane, dark, [1.1, 1.1, 40], [0, 34.1, -20]);
  box(crane, structure, [2.3, 1.2, 5], [0, 35, 1]);
  const trolley = new THREE.Group();
  trolley.position.set(0, 32.5, -18);
  box(trolley, dark, [3.2, 1.2, 3.6], [0, 0, 0]);
  box(trolley, metal('#e0b95f', 0.42), [0.16, 9, 0.16], [0, -4.6, 0]);
  box(trolley, dark, [2.1, 0.35, 2.1], [0, -9.1, 0]);
  crane.add(trolley);
  box(crane, dark, [0.4, 9, 0.4], [-10, 29, 0]);
  box(crane, dark, [0.4, 9, 0.4], [10, 29, 0]);
  scene.add(crane);
}

function createWarehouse(scene: THREE.Scene) {
  const shed = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color: '#747d7b', metalness: 0.28, roughness: 0.78 });
  const roof = metal('#39484b', 0.72);
  box(shed, wall, [76, 12, 27], [0, 6, 0]);
  box(shed, roof, [79, 0.7, 30], [0, 12.3, 0]);
  // Long clerestory glazing and loading bays.
  const glass = new THREE.MeshStandardMaterial({ color: '#1e343b', metalness: 0.25, roughness: 0.24, emissive: '#162a30', emissiveIntensity: 0.22 });
  box(shed, glass, [70, 2.2, 0.12], [0, 9.4, 13.58], false);
  for (let i = 0; i < 8; i++) {
    const x = -31 + i * 8.8;
    box(shed, darken(wall, 0.84), [5.2, 4.4, 0.2], [x, 2.5, 13.62], false);
    box(shed, metal('#b5b4a8', 0.7), [5.5, 0.18, 0.24], [x, 4.85, 13.7], false);
  }
  shed.position.set(-65, 0, -300);
  scene.add(shed);
}

function darken(material: THREE.MeshStandardMaterial, factor: number) {
  return new THREE.MeshStandardMaterial({ color: material.color.clone().multiplyScalar(factor), roughness: 0.88 });
}

export function createHarbor(scene: THREE.Scene) {
  const concrete = new THREE.MeshStandardMaterial({ color: '#777d7b', roughness: 0.94 });
  // A broad wet concrete terminal apron surrounds the existing drivable route.
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(650, 900), concrete);
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(-80, -0.19, -35);
  apron.receiveShadow = true;
  scene.add(apron);

  const waterMaterial = new THREE.MeshPhysicalMaterial({ color: '#173a43', roughness: 0.24, metalness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.16 });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(520, 250), waterMaterial);
  water.rotation.x = -Math.PI / 2;
  water.position.set(280, -0.24, -210);
  scene.add(water);
  const quay = new THREE.Mesh(new THREE.BoxGeometry(560, 1.8, 24), concrete);
  quay.position.set(250, -0.1, -78);
  quay.receiveShadow = true;
  scene.add(quay);

  // Container stacks, arranged in long terminal lanes with service aisles.
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 8; i++) {
      const x = -125 + i * 17.5;
      const z = -105 - row * 15;
      const color = containerPalette[(i * 3 + row * 2) % containerPalette.length];
      createContainer(scene, x, z, 15.8, row % 3 === 0 ? 5.9 : 2.95, color);
      if (row === 1 || row === 3) createContainer(scene, x, z - 2.5, 15.8, 2.95, containerPalette[(i + row + 2) % containerPalette.length]);
    }
  }
  for (let i = 0; i < 4; i++) createQuayCrane(scene, 115 + i * 88, -92, 1.0);
  createWarehouse(scene);

  // Yard lanes, container handling zones and dock-edge safety markings.
  const yellow = new THREE.MeshStandardMaterial({ color: '#d9b84f', roughness: 0.82, emissive: '#4b3913', emissiveIntensity: 0.08 });
  const white = new THREE.MeshStandardMaterial({ color: '#d7d6c9', roughness: 0.8 });
  for (let x = -180; x <= 190; x += 18) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 440), yellow);
    line.position.set(x, -0.17, -90);
    scene.add(line);
  }
  for (let z = 120; z >= -360; z -= 24) {
    const stop = new THREE.Mesh(new THREE.BoxGeometry(13, 0.03, 0.22), white);
    stop.position.set(0, -0.16, z);
    scene.add(stop);
  }

  // High-mast floodlights with realistic crossarms and luminaires.
  const poleMaterial = metal('#566467', 0.42);
  const lampMaterial = new THREE.MeshStandardMaterial({ color: '#d9d4bd', emissive: '#ffe4a8', emissiveIntensity: 1.6, roughness: 0.35 });
  for (const [x, z] of [[-180, 70], [-180, -270], [190, 80], [205, -285], [25, -350], [-95, 210]] as const) {
    const pole = new THREE.Group();
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 27, 12), poleMaterial);
    mast.position.y = 13.5;
    mast.castShadow = true;
    pole.add(mast);
    box(pole, poleMaterial, [8, 0.22, 0.22], [0, 26.6, 0]);
    for (let i = -2; i <= 2; i++) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, 0.72), lampMaterial);
      lamp.position.set(i * 1.45, 26.3, 0);
      pole.add(lamp);
    }
    pole.position.set(x, 0, z);
    scene.add(pole);
  }

  // Bollards and dock fenders along the water-facing edge.
  const bollardMat = metal('#303c3e', 0.5);
  for (let x = -10; x < 520; x += 9) {
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.8, 10), bollardMat);
    bollard.position.set(x, 0.9, -66);
    bollard.castShadow = true;
    scene.add(bollard);
  }
}
