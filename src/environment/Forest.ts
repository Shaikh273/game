import * as THREE from 'three';
import { createRoadCurve } from './Road';

function seeded(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function createForest(scene: THREE.Scene) {
  const random = seeded(91273);
  const road = createRoadCurve();
  const roadsidePosition = (t: number, side: number, offset: number) => {
    const point = road.getPointAt(t);
    const tangent = road.getTangentAt(t).normalize();
    const normal = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
    return point.addScaledVector(normal, side * offset);
  };
  const trunkGeometry = new THREE.CylinderGeometry(0.16, 0.38, 10.8, 9);
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: '#403a31', roughness: 1 });
  const trunkCount = 980;
  const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, trunkCount);
  const canopyGeometry = [
    new THREE.IcosahedronGeometry(1, 2),
    new THREE.IcosahedronGeometry(1, 2),
    new THREE.IcosahedronGeometry(1, 2),
    new THREE.IcosahedronGeometry(1, 2),
    new THREE.IcosahedronGeometry(1, 2)
  ];
  const canopyMaterials = [
    new THREE.MeshStandardMaterial({ color: '#10271f', roughness: 0.98 }),
    new THREE.MeshStandardMaterial({ color: '#183528', roughness: 0.98 }),
    new THREE.MeshStandardMaterial({ color: '#203e2f', roughness: 0.98 }),
    new THREE.MeshStandardMaterial({ color: '#294735', roughness: 0.98 }),
    new THREE.MeshStandardMaterial({ color: '#314b38', roughness: 0.98 })
  ];
  const canopies = canopyGeometry.map((geometry, i) => new THREE.InstancedMesh(geometry, canopyMaterials[i], trunkCount));
  const dummy = new THREE.Object3D();
  const colors = [new THREE.Color('#1c382f'), new THREE.Color('#29483b'), new THREE.Color('#365342'), new THREE.Color('#243f36')];

  for (let i = 0; i < trunkCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const lane = random();
    const point = roadsidePosition(.025 + random() * .95, side, 10.5 + lane * 68);
    const x = point.x;
    const z = point.z;
    const scale = 0.62 + random() * 1.2;
    const rotation = random() * Math.PI * 2;
    dummy.position.set(x, 5.4 * scale - 0.08, z);
    dummy.scale.set(scale, scale * (0.85 + random() * 0.35), scale);
    dummy.rotation.set(0, rotation, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    trunks.setColorAt(i, colors[Math.floor(random() * colors.length)]);
    for (let layer = 0; layer < canopies.length; layer++) {
      const heights = [4.1, 6.3, 8.45, 10.35, 11.9];
      const widths = [2.35, 2.45, 2.0, 1.55, 1.05];
      const spread = 0.82 + random() * 0.34;
      dummy.position.set(x + (random() - .5) * 1.1 * scale, heights[layer] * scale, z + (random() - .5) * 1.1 * scale);
      dummy.scale.set(widths[layer] * scale * spread, (widths[layer] * (0.78 + random() * .35)) * scale, widths[layer] * scale * spread);
      dummy.rotation.set((random() - .5) * .22, rotation + layer * 0.47, (random() - .5) * .2);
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
    const point = roadsidePosition(.02 + random() * .96, side, 8.2 + random() * 44);
    dummy.position.set(point.x, 0.08 + s * 0.22, point.z);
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
    const point = roadsidePosition(.02 + random() * .96, side, 7.8 + random() * 14);
    dummy.position.set(point.x, -0.02 + s * 0.45, point.z);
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
    const point = roadsidePosition(.02 + random() * .96, side, 8.5 + random() * 5.5);
    dummy.position.set(point.x, h / 2, point.z);
    dummy.scale.set(0.8 + random() * 0.6, h / 10, 0.8 + random() * 0.6);
    dummy.rotation.set((random() - 0.5) * 0.08, random() * 6, (random() - 0.5) * 0.08);
    dummy.updateMatrix(); birches.setMatrixAt(i, dummy.matrix);
  }
  birches.castShadow = true; scene.add(birches);
}
