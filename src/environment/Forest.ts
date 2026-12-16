import * as THREE from 'three';

function seeded(seed: number) {
  let value = seed >>> 0;
  return () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296; };
}

// A tapered, irregular conifer silhouette: many radial segments and branch tiers
// avoid the repeated low-poly traffic-cone look of the old forest.
function makePineGeometry() {
  const rings = [
    [0.08, 0.10], [0.55, 0.64], [0.92, 0.53], [1.42, 0.46],
    [1.88, 0.36], [2.34, 0.29], [2.78, 0.20], [3.20, 0.11], [3.48, 0.015]
  ];
  const radial = 18, positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const palette = ['#10251f', '#17352a', '#1d3d30', '#274735'].map(c => new THREE.Color(c));
  for (let y = 0; y < rings.length; y++) {
    const [height, radius] = rings[y];
    for (let j = 0; j <= radial; j++) {
      const a = j / radial * Math.PI * 2;
      const noise = 0.88 + 0.12 * Math.sin(a * 5 + y * 1.7) * Math.cos(a * 3 - y);
      const r = radius * noise;
      positions.push(Math.cos(a) * r, height, Math.sin(a) * r);
      const c = palette[(j * 3 + y * 2) % palette.length];
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let y = 0; y < rings.length - 1; y++) for (let j = 0; j < radial; j++) {
    const a = y * (radial + 1) + j, b = a + radial + 1;
    indices.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(indices); g.computeVertexNormals();
  return g;
}

export function createForest(scene: THREE.Scene) {
  const random = seeded(91273), dummy = new THREE.Object3D();
  const bark = new THREE.MeshStandardMaterial({ color: '#40372d', roughness: 1 });
  const trunkGeo = new THREE.CylinderGeometry(.12, .28, 8.5, 9);
  const trunks = new THREE.InstancedMesh(trunkGeo, bark, 920);
  const pineGeo = makePineGeometry();
  const pineMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .98 });
  const pines = new THREE.InstancedMesh(pineGeo, pineMat, 920);
  const pineColors = ['#18362b', '#234334', '#2b4938', '#142c25'].map(c => new THREE.Color(c));
  for (let i = 0; i < 920; i++) {
    const side = i % 2 ? -1 : 1;
    const near = i < 260;
    const x = side * (near ? 10 + random() * 18 : 27 + random() * 95);
    const z = (random() - .5) * 1160;
    const s = (near ? 1.35 : .85) + random() * (near ? 2.5 : 3.2);
    const lean = (random() - .5) * .08;
    dummy.position.set(x, 3.9 * s - .1, z);
    dummy.scale.set(.72 * s, s * (1.1 + random() * .25), .72 * s);
    dummy.rotation.set(lean, random() * Math.PI * 2, lean * .6);
    dummy.updateMatrix(); pines.setMatrixAt(i, dummy.matrix);
    pines.setColorAt(i, pineColors[Math.floor(random() * pineColors.length)]);
    dummy.position.set(x, 4.1 * s, z);
    dummy.scale.set(.12 * s, 4.2 * s, .12 * s);
    dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
  }
  pines.castShadow = true; pines.receiveShadow = true;
  trunks.castShadow = true; trunks.receiveShadow = true;
  scene.add(trunks, pines);

  // Rounded broadleaf understory breaks up the conifer silhouettes.
  const leafGeo = new THREE.IcosahedronGeometry(1, 2);
  const leafMats = ['#263f31', '#304a37', '#3b563e', '#1d382d'].map(c =>
    new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
  for (let layer = 0; layer < leafMats.length; layer++) {
    const mesh = new THREE.InstancedMesh(leafGeo, leafMats[layer], 230);
    for (let i = 0; i < 230; i++) {
      const side = i % 2 ? -1 : 1, s = 1.1 + random() * 3.4;
      dummy.position.set(side * (9 + random() * 30), 1.1 + s * .35, (random() - .5) * 1120);
      dummy.scale.set(s * (1.15 + random() * .4), s * (.7 + random() * .45), s);
      dummy.rotation.set(random() * .4, random() * 6, random() * .4);
      dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
  }

  // Ferns, grasses and stones add detail at road level without thousands of draw calls.
  const grassGeo = new THREE.ConeGeometry(.12, 1.25, 5);
  const grassMat = new THREE.MeshStandardMaterial({ color: '#536044', roughness: 1 });
  const grass = new THREE.InstancedMesh(grassGeo, grassMat, 5200);
  for (let i = 0; i < 5200; i++) {
    const side = i % 2 ? -1 : 1, h = .35 + random() * 1.2;
    dummy.position.set(side * (7.1 + random() * 42), h * .45, (random() - .5) * 1120);
    dummy.scale.set(.45 + random() * .8, h, .45 + random() * .8);
    dummy.rotation.set((random() - .5) * .2, random() * 6, (random() - .5) * .2);
    dummy.updateMatrix(); grass.setMatrixAt(i, dummy.matrix);
  }
  grass.receiveShadow = true; scene.add(grass);

  const rockGeo = new THREE.DodecahedronGeometry(1, 1);
  const rocks = new THREE.InstancedMesh(rockGeo, new THREE.MeshStandardMaterial({ color: '#62665a', roughness: .96 }), 360);
  for (let i = 0; i < 360; i++) {
    const side = i % 2 ? -1 : 1, s = .2 + random() * 1.1;
    dummy.position.set(side * (7.5 + random() * 15), s * .34, (random() - .5) * 1120);
    dummy.scale.set(s * 1.5, s * .7, s);
    dummy.rotation.set(random(), random() * 6, random());
    dummy.updateMatrix(); rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.castShadow = true; rocks.receiveShadow = true; scene.add(rocks);
}
