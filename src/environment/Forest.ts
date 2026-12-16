import * as THREE from 'three';

function seeded(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function createForest(scene: THREE.Scene) {
  const random = seeded(91273);
  const trunkGeometry = new THREE.CylinderGeometry(0.12, 0.24, 5.2, 7);
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: '#403a31', roughness: 1 });
  const trunkCount = 720;
  const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, trunkCount);
  const canopyGeometry = [
    new THREE.ConeGeometry(2.8, 5.1, 9, 2),
    new THREE.ConeGeometry(2.15, 4.6, 9, 2),
    new THREE.ConeGeometry(1.48, 4.0, 9, 2)
  ];
  const canopyMaterials = [
    new THREE.MeshStandardMaterial({ color: '#18332c', roughness: 0.96 }),
    new THREE.MeshStandardMaterial({ color: '#244238', roughness: 0.96 }),
    new THREE.MeshStandardMaterial({ color: '#304c3e', roughness: 0.96 })
  ];
  const canopies = canopyGeometry.map((geometry, i) => new THREE.InstancedMesh(geometry, canopyMaterials[i], trunkCount));
  const dummy = new THREE.Object3D();
  const colors = [new THREE.Color('#1c382f'), new THREE.Color('#29483b'), new THREE.Color('#365342'), new THREE.Color('#243f36')];

  for (let i = 0; i < trunkCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const lane = random();
    const x = side * (8.8 + lane * 66);
    const z = (random() - 0.5) * 1020;
    const scale = 0.62 + random() * 1.2;
    const rotation = random() * Math.PI * 2;
    dummy.position.set(x, 2.5 * scale - 0.08, z);
    dummy.scale.set(scale, scale * (0.85 + random() * 0.35), scale);
    dummy.rotation.set(0, rotation, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    trunks.setColorAt(i, colors[Math.floor(random() * colors.length)]);
    for (let layer = 0; layer < canopies.length; layer++) {
      dummy.position.set(x, (4.0 + layer * 1.45) * scale, z);
      dummy.scale.setScalar(scale * (0.92 + random() * 0.15));
      dummy.rotation.set(0, rotation + layer * 0.23, 0);
      dummy.updateMatrix();
      canopies[layer].setMatrixAt(i, dummy.matrix);
      canopies[layer].setColorAt(i, colors[Math.floor(random() * colors.length)]);
    }
  }
  trunks.castShadow = true; trunks.receiveShadow = true; scene.add(trunks);
  for (const mesh of canopies) { mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); }

  // Dense understory: instanced shrubs, fern-like fronds and mossy stones.
  const shrubGeometry = new THREE.IcosahedronGeometry(1, 1);
  const shrubMaterial = new THREE.MeshStandardMaterial({ color: '#263e32', roughness: 1 });
  const shrubs = new THREE.InstancedMesh(shrubGeometry, shrubMaterial, 1500);
  for (let i = 0; i < 1500; i++) {
    const side = i % 2 ? -1 : 1;
    const s = 0.28 + random() * 1.35;
    dummy.position.set(side * (7.2 + random() * 51), 0.08 + s * 0.22, (random() - 0.5) * 1000);
    dummy.scale.set(s * 1.5, s * 0.65, s);
    dummy.rotation.set(random() * 2, random() * 6, random() * 2);
    dummy.updateMatrix(); shrubs.setMatrixAt(i, dummy.matrix);
  }
  shrubs.castShadow = true; shrubs.receiveShadow = true; scene.add(shrubs);

  const rockGeometry = new THREE.DodecahedronGeometry(1, 0);
  const rockMaterial = new THREE.MeshStandardMaterial({ color: '#454b43', roughness: 0.98 });
  const rocks = new THREE.InstancedMesh(rockGeometry, rockMaterial, 260);
  for (let i = 0; i < 260; i++) {
    const side = i % 2 ? -1 : 1;
    const s = 0.18 + random() * 0.8;
    dummy.position.set(side * (6.9 + random() * 14), -0.02 + s * 0.45, (random() - 0.5) * 1000);
    dummy.scale.set(s * 1.7, s, s * 1.2);
    dummy.rotation.set(random(), random() * 6, random());
    dummy.updateMatrix(); rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.castShadow = true; rocks.receiveShadow = true; scene.add(rocks);

  // A few tall, slender trunks close to the verge create strong foreground parallax.
  const birchGeometry = new THREE.CylinderGeometry(0.07, 0.13, 10, 6);
  const birchMaterial = new THREE.MeshStandardMaterial({ color: '#68665a', roughness: 0.96 });
  const birches = new THREE.InstancedMesh(birchGeometry, birchMaterial, 90);
  for (let i = 0; i < 90; i++) {
    const side = i % 2 ? -1 : 1;
    const h = 7 + random() * 8;
    dummy.position.set(side * (7.5 + random() * 5.5), h / 2, (random() - 0.5) * 1000);
    dummy.scale.set(0.8 + random() * 0.6, h / 10, 0.8 + random() * 0.6);
    dummy.rotation.set((random() - 0.5) * 0.08, random() * 6, (random() - 0.5) * 0.08);
    dummy.updateMatrix(); birches.setMatrixAt(i, dummy.matrix);
  }
  birches.castShadow = true; scene.add(birches);
}
