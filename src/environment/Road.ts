import * as THREE from 'three';

function asphaltMaps() {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#333a3a'; ctx.fillRect(0, 0, 512, 1024);
  let seed = 7821;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 36000; i++) {
    const v = Math.floor(35 + rand() * 60);
    ctx.fillStyle = 'rgba(' + v + ',' + (v + 3) + ',' + (v + 4) + ',' + (0.08 + rand() * 0.22) + ')';
    const x = rand() * 512, y = rand() * 1024, s = rand() * 2.2 + 0.3;
    ctx.fillRect(x, y, s, s);
  }
  // Long, broken highlights mimic damp tire-polished asphalt.
  for (let i = 0; i < 180; i++) {
    const x = 90 + rand() * 330, y = rand() * 1024;
    ctx.fillStyle = 'rgba(180,205,202,' + (0.025 + rand() * 0.06) + ')';
    ctx.fillRect(x, y, 1 + rand() * 3, 8 + rand() * 110);
  }
  const color = new THREE.CanvasTexture(canvas);
  color.wrapS = color.wrapT = THREE.RepeatWrapping;
  color.repeat.set(1.2, 18);
  color.colorSpace = THREE.SRGBColorSpace;
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256; roughCanvas.height = 512;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#777'; rctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 16000; i++) {
    const v = Math.floor(45 + rand() * 170);
    rctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
    rctx.fillRect(rand() * 256, rand() * 512, 1 + rand() * 3, 1 + rand() * 5);
  }
  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(1.2, 18);
  return { color, roughness };
}

export function createRoad(scene: THREE.Scene) {
  const maps = asphaltMaps();
  const roadMaterial = new THREE.MeshStandardMaterial({
    color: '#aeb9b8', map: maps.color, roughness: 0.2, roughnessMap: maps.roughness,
    metalness: 0.22
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 1200), roadMaterial);
  road.rotation.x = -Math.PI / 2; road.position.y = -0.035; road.receiveShadow = true; scene.add(road);

  const shoulderMaterial = new THREE.MeshStandardMaterial({ color: '#55594e', roughness: 0.98 });
  for (const x of [-8.1, 8.1]) {
    const shoulder = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1200), shoulderMaterial);
    shoulder.rotation.x = -Math.PI / 2; shoulder.position.set(x, -0.065, 0); shoulder.receiveShadow = true; scene.add(shoulder);
  }

  const edgeMaterial = new THREE.MeshStandardMaterial({ color: '#c9c5ae', roughness: 0.75, emissive: '#171a17' });
  for (const x of [-6.45, 6.45]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.018, 1200), edgeMaterial);
    line.position.set(x, 0.012, 0); line.receiveShadow = true; scene.add(line);
  }
  const centerMaterial = new THREE.MeshStandardMaterial({ color: '#e7dfc8', roughness: 0.75, emissive: '#29271f' });
  for (let z = -590; z < 600; z += 13) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.014, 5.8), centerMaterial);
    dash.position.set(0, 0.012, z); scene.add(dash);
  }

  // Guard rails and regularly spaced delineators add scale and road-side detail.
  const railMaterial = new THREE.MeshStandardMaterial({ color: '#737d7c', metalness: 0.72, roughness: 0.32 });
  const postMaterial = new THREE.MeshStandardMaterial({ color: '#59615f', metalness: 0.55, roughness: 0.48 });
  const reflectorMaterial = new THREE.MeshStandardMaterial({ color: '#e7e3cb', emissive: '#7d7761', emissiveIntensity: 0.35 });
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 1100), railMaterial);
    rail.position.set(side * 9.7, 0.86, 0); rail.castShadow = true; scene.add(rail);
    for (let z = -540; z <= 540; z += 8) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.9, 0.1), postMaterial);
      post.position.set(side * 9.7, 0.42, z); post.castShadow = true; scene.add(post);
      if (z % 16 === 0) {
        const reflector = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.12, 0.18), reflectorMaterial);
        reflector.position.set(side * 9.625, 0.94, z); scene.add(reflector);
      }
    }
  }

  // Roadside drainage channel and gravel transition.
  const drainMaterial = new THREE.MeshStandardMaterial({ color: '#303936', roughness: 0.9 });
  for (const x of [-7.05, 7.05]) {
    const drain = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 1200), drainMaterial);
    drain.position.set(x, -0.02, 0); scene.add(drain);
  }
}
