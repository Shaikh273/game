import * as THREE from 'three';

function makePine(seed: number, scale: number) {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#443b30', roughness: 1 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 3.2, 7), trunkMat);
  trunk.position.y = 1.6; trunk.castShadow = true; group.add(trunk);
  const greens = ['#1c342f','#29443b','#314b40','#203b36'];
  for (let i = 0; i < 4; i++) {
    const radius = 2.25 - i * 0.43;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, 3.3, 9, 2), new THREE.MeshStandardMaterial({ color: greens[(seed + i) % greens.length], roughness: 0.94 }));
    cone.position.y = 3 + i * 1.45; cone.castShadow = true; cone.receiveShadow = true; group.add(cone);
  }
  group.scale.setScalar(scale);
  return group;
}
export function createForest(scene: THREE.Scene) {
  let seed = 17;
  const rand = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  for (let i = 0; i < 250; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = (rand() - 0.5) * 780;
    const x = side * (10 + rand() * 42);
    const tree = makePine(i, 0.72 + rand() * 0.9);
    tree.position.set(x, -0.08, z);
    tree.rotation.y = rand() * Math.PI * 2;
    scene.add(tree);
  }
  // Low undergrowth masses break up the forest floor silhouette.
  const bushGeo = new THREE.IcosahedronGeometry(1, 1);
  const bushMat = new THREE.MeshStandardMaterial({ color: '#263d32', roughness: 1 });
  const bushes = new THREE.InstancedMesh(bushGeo, bushMat, 340);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 340; i++) {
    const side = i % 2 ? -1 : 1;
    dummy.position.set(side * (8 + rand() * 34), 0.15, (rand() - 0.5) * 760);
    const s = 0.35 + rand() * 1.1; dummy.scale.set(s, s * 0.65, s); dummy.rotation.set(rand(), rand() * 6, rand()); dummy.updateMatrix(); bushes.setMatrixAt(i, dummy.matrix);
  }
  bushes.castShadow = true; bushes.receiveShadow = true; scene.add(bushes);
}
