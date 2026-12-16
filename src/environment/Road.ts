import * as THREE from 'three';

function makeSurfaceMaps() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 2048;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#343a39'; ctx.fillRect(0, 0, 1024, 2048);
  let seed = 7821;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 100000; i++) {
    const v = Math.floor(32 + rand() * 62), alpha = .08 + rand() * .22;
    ctx.fillStyle = 'rgba(' + v + ',' + (v + 3) + ',' + (v + 4) + ',' + alpha + ')';
    const x = rand() * 1024, y = rand() * 2048, s = .4 + rand() * 2.8;
    ctx.fillRect(x, y, s, s * (1 + rand() * 2));
  }
  // Fine longitudinal tire-polish and irregular damp patches.
  for (let i = 0; i < 280; i++) {
    const x = 180 + rand() * 660, y = rand() * 2048;
    ctx.fillStyle = 'rgba(150,177,176,' + (.018 + rand() * .045) + ')';
    ctx.beginPath(); ctx.ellipse(x, y, 1 + rand() * 5, 10 + rand() * 110, (rand() - .5) * .12, 0, Math.PI * 2); ctx.fill();
  }
  const color = new THREE.CanvasTexture(canvas);
  color.wrapS = color.wrapT = THREE.RepeatWrapping; color.repeat.set(1.1, 13); color.colorSpace = THREE.SRGBColorSpace;
  const roughCanvas = document.createElement('canvas'); roughCanvas.width = 512; roughCanvas.height = 1024;
  const rc = roughCanvas.getContext('2d')!; rc.fillStyle = '#c0c0c0'; rc.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < 50000; i++) {
    const v = Math.floor(65 + rand() * 175); rc.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
    rc.fillRect(rand() * 512, rand() * 1024, 1 + rand() * 3, 1 + rand() * 7);
  }
  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping; roughness.repeat.copy(color.repeat);
  const bump = new THREE.CanvasTexture(roughCanvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.copy(color.repeat);
  return { color, roughness, bump };
}

export function createRoad(scene: THREE.Scene) {
  const maps = makeSurfaceMaps();
  const asphalt = new THREE.MeshStandardMaterial({
    color: '#858b88', map: maps.color, roughness: .78, roughnessMap: maps.roughness,
    bumpMap: maps.bump, bumpScale: .035, metalness: .02
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 1200, 2, 80), asphalt);
  road.rotation.x = -Math.PI / 2; road.position.y = -.035; road.receiveShadow = true; scene.add(road);

  const shoulderMat = new THREE.MeshStandardMaterial({ color: '#4d5145', roughness: .98 });
  for (const x of [-8.1, 8.1]) {
    const shoulder = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1200), shoulderMat);
    shoulder.rotation.x = -Math.PI / 2; shoulder.position.set(x, -.065, 0); shoulder.receiveShadow = true; scene.add(shoulder);
  }
  const edgeMat = new THREE.MeshStandardMaterial({ color: '#d2d0c2', roughness: .72 });
  for (const x of [-6.45, 6.45]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(.13, .018, 1200), edgeMat);
    line.position.set(x, .012, 0); scene.add(line);
  }
  const centerMat = new THREE.MeshStandardMaterial({ color: '#e6e1d1', roughness: .78 });
  for (let z = -590; z < 600; z += 13) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(.13, .014, 5.8), centerMat);
    dash.position.set(0, .012, z); scene.add(dash);
  }

  const railMat = new THREE.MeshStandardMaterial({ color: '#89918d', metalness: .62, roughness: .38 });
  const postMat = new THREE.MeshStandardMaterial({ color: '#555e5b', metalness: .4, roughness: .52 });
  const reflectorMat = new THREE.MeshStandardMaterial({ color: '#e9e5d5', emissive: '#a49c7d', emissiveIntensity: .28 });
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(.11, .2, 1100), railMat);
    rail.position.set(side * 9.7, .82, 0); rail.castShadow = true; scene.add(rail);
    for (let z = -540; z <= 540; z += 8) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(.075, .82, .09), postMat);
      post.position.set(side * 9.7, .4, z); scene.add(post);
      if (z % 16 === 0) {
        const reflector = new THREE.Mesh(new THREE.BoxGeometry(.025, .12, .18), reflectorMat);
        reflector.position.set(side * 9.62, .91, z); scene.add(reflector);
      }
    }
  }
  const drainMat = new THREE.MeshStandardMaterial({ color: '#303936', roughness: .92 });
  for (const x of [-7.05, 7.05]) {
    const drain = new THREE.Mesh(new THREE.BoxGeometry(.22, .08, 1200), drainMat);
    drain.position.set(x, -.02, 0); scene.add(drain);
  }
}
