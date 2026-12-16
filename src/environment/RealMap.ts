import * as THREE from 'three';

const CENTER = { lat: 35.218, lon: 139.039 };
const ZOOM = 16;
const TILE = 256;
const GRID = 3;
const SEGMENTS = 220;

function tileXY(lat: number, lon: number) {
  const n = 2 ** ZOOM;
  const latRad = THREE.MathUtils.degToRad(lat);
  return { x: (lon + 180) / 360 * n, y: (1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2 * n };
}
function terrarium(data: Uint8ClampedArray, px: number, py: number) {
  const size = GRID * TILE;
  const x = THREE.MathUtils.clamp(Math.round(px), 0, size - 1);
  const y = THREE.MathUtils.clamp(Math.round(py), 0, size - 1);
  const i = (y * size + x) * 4;
  return data[i] * 256 + data[i + 1] + data[i + 2] / 256 - 32768;
}
function fallbackHeight(x: number, z: number) {
  return 22 * Math.sin(x / 145) + 34 * Math.sin(z / 230) + 12 * Math.sin((x + z) / 68) + 7 * Math.cos(x / 31) * Math.sin(z / 47);
}
async function loadElevation(x: number, y: number): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    const timeout = window.setTimeout(() => reject(new Error('Elevation tile timeout')), 5000);
    image.onload = () => { window.clearTimeout(timeout); resolve(image); };
    image.onerror = () => { window.clearTimeout(timeout); reject(new Error('Elevation tile unavailable')); };
    image.src = `https://elevation-tiles-prod.s3.amazonaws.com/terrarium/${ZOOM}/${x}/${y}.png`;
  });
}
function makeTerrainTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createLinearGradient(0, 0, 1024, 1024);
  gradient.addColorStop(0, '#96978d'); gradient.addColorStop(.48, '#b1afa1'); gradient.addColorStop(1, '#85877d');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1024, 1024);
  let seed = 92831;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 150000; i++) {
    const n = Math.floor(25 + random() * 90);
    ctx.fillStyle = `rgba(${n},${n + 12},${n - 8},${.025 + random() * .09})`;
    const x = random() * 1024, y = random() * 1024, r = .5 + random() * 3;
    ctx.fillRect(x, y, r, r * (1 + random() * 2));
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(7, 7);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
function makePine() {
  const group = new THREE.Group();
  const bark = new THREE.MeshStandardMaterial({ color: '#382d24', roughness: .98 });
  const foliage = ['#10251e', '#173126', '#203b2d', '#294332', '#344b38'].map(color => new THREE.MeshStandardMaterial({ color, roughness: .96 }));
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.12, .38, 11, 9), bark);
  trunk.position.y = 5.5; trunk.castShadow = true; group.add(trunk);
  // Irregular overlapping foliage masses create a broken, natural conifer silhouette rather than stacked cones.
  const clumps = [
    [-1.05, 5.0, .25, 2.0, 2.5, 1.8], [.95, 6.1, -.35, 2.15, 2.9, 1.9],
    [-.55, 7.35, -.45, 1.85, 2.65, 1.75], [.72, 8.65, .35, 1.6, 2.55, 1.6],
    [-.35, 10.0, .05, 1.35, 2.45, 1.35], [.2, 11.1, -.1, .92, 1.9, .95],
    [-1.45, 4.0, -.2, 1.45, 1.75, 1.45], [1.45, 4.5, .35, 1.35, 1.8, 1.35]
  ];
  clumps.forEach((v, i) => {
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), foliage[i % foliage.length]);
    leaf.position.set(v[0], v[1], v[2]); leaf.scale.set(v[3], v[4], v[5]);
    leaf.rotation.set(i * .37, i * .81, i * .23); leaf.castShadow = true; leaf.receiveShadow = true; group.add(leaf);
  });
  return group;
}
function addForest(scene: THREE.Scene, road: THREE.CatmullRomCurve3, heightAt: (x:number,z:number)=>number) {
  const random = (() => { let seed = 78231; return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; })();
  const tree = makePine();
  const treeGeo: THREE.BufferGeometry[] = [];
  const treeMats: THREE.Material[] = [];
  tree.traverse(o => { if (o instanceof THREE.Mesh) { treeGeo.push(o.geometry); if (Array.isArray(o.material)) treeMats.push(...o.material); else treeMats.push(o.material); } });
  const dummy = new THREE.Object3D();
  const count = 1450;
  const trunk = new THREE.InstancedMesh(treeGeo[0], treeMats[0], count);
  const crowns = treeGeo.slice(1).map((geo, i) => new THREE.InstancedMesh(geo, treeMats[i + 1], count));
  for (let i = 0; i < count; i++) {
    const t = random();
    const point = road.getPointAt(t);
    const tangent = road.getTangentAt(t);
    const side = random() > .5 ? 1 : -1;
    const distance = 15 + random() * 105;
    const x = point.x + tangent.z * side * distance + (random() - .5) * 13;
    const z = point.z - tangent.x * side * distance + (random() - .5) * 13;
    const scale = .68 + random() * 1.55;
    const y = heightAt(x, z);
    dummy.position.set(x, y, z); dummy.scale.setScalar(scale); dummy.rotation.y = random() * Math.PI * 2; dummy.updateMatrix();
    trunk.setMatrixAt(i, dummy.matrix);
    for (const mesh of crowns) mesh.setMatrixAt(i, dummy.matrix);
  }
  trunk.castShadow = true; trunk.receiveShadow = true; scene.add(trunk);
  crowns.forEach(mesh => { mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); });

  const rockGeo = new THREE.DodecahedronGeometry(1, 2);
  const rockMat = new THREE.MeshStandardMaterial({ color: '#65695c', roughness: .98 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 420);
  for (let i = 0; i < 420; i++) {
    const t = random(), p = road.getPointAt(t), tangent = road.getTangentAt(t);
    const side = random() > .5 ? 1 : -1, d = 8 + random() * 20, size = .25 + random() * 1.4;
    const x = p.x + tangent.z * side * d, z = p.z - tangent.x * side * d;
    dummy.position.set(x, heightAt(x, z) + size * .3, z);
    dummy.scale.set(size * 1.5, size * .8, size); dummy.rotation.set(random(), random() * 6, random()); dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.castShadow = true; rocks.receiveShadow = true; scene.add(rocks);
}

/** Real elevation-backed Hakone terrain with a continuous, drivable mountain-pass road. */
export async function createRealMap(scene: THREE.Scene) {
  const centerTile = tileXY(CENTER.lat, CENTER.lon);
  const originX = Math.floor(centerTile.x) - 1, originY = Math.floor(centerTile.y) - 1;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = GRID * TILE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  let elevation: Uint8ClampedArray | null = null;
  try {
    const jobs: Promise<void>[] = [];
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
      jobs.push(loadElevation(originX + x, originY + y).then(img => ctx.drawImage(img, x * TILE, y * TILE)));
    }
    await Promise.all(jobs);
    elevation = ctx.getImageData(0, 0, GRID * TILE, GRID * TILE).data;
  } catch (error) {
    console.warn('Using shaped mountain terrain while elevation tiles are unavailable.', error);
  }

  const centerPxX = (centerTile.x - originX) * TILE;
  const centerPxY = (centerTile.y - originY) * TILE;
  const worldWidth = 2 * Math.PI * 6378137 * Math.cos(THREE.MathUtils.degToRad(CENTER.lat)) / (2 ** ZOOM) * GRID;
  const metresPerPixel = worldWidth / (GRID * TILE);
  const baseHeight = elevation ? terrarium(elevation, centerPxX, centerPxY) : 0;
  const heightAt = (x: number, z: number) => {
    if (!elevation) return fallbackHeight(x, z);
    return terrarium(elevation, centerPxX + x / metresPerPixel, centerPxY + z / metresPerPixel) - baseHeight;
  };

  // A high-resolution, vertex-coloured terrain mesh avoids stretched satellite imagery.
  const extent = worldWidth / 2;
  const positions: number[] = [], colors: number[] = [], uvs: number[] = [], indices: number[] = [];
  const terrainSegments = 260;
  for (let iz = 0; iz <= terrainSegments; iz++) {
    for (let ix = 0; ix <= terrainSegments; ix++) {
      const x = -extent + ix / terrainSegments * worldWidth;
      const z = -extent + iz / terrainSegments * worldWidth;
      const y = heightAt(x, z);
      positions.push(x, y, z);
      uvs.push(ix / terrainSegments, iz / terrainSegments);
      const slope = Math.min(1, Math.abs(heightAt(x + 3, z) - y) * .09 + Math.abs(heightAt(x, z + 3) - y) * .09);
      const elevationTone = THREE.MathUtils.clamp((y + 30) / 190, 0, 1);
      const base = new THREE.Color().setHSL(.27 - elevationTone * .035, .25 + slope * .18, .19 + elevationTone * .13 - slope * .06);
      colors.push(base.r, base.g, base.b);
      if (ix < terrainSegments && iz < terrainSegments) {
        const a = iz * (terrainSegments + 1) + ix, b = a + terrainSegments + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const terrainGeo = new THREE.BufferGeometry();
  terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrainGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  terrainGeo.setIndex(indices); terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({
    color: '#b2b9a0', map: makeTerrainTexture(), vertexColors: true, roughness: 1, metalness: 0
  }));
  terrain.receiveShadow = true; terrain.frustumCulled = false; scene.add(terrain);

  // A winding road spline follows the sampled real elevation profile and is centred at the spawn.
  const pathPoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 80; i++) {
    const z = -1350 + i * 33.75;
    const x = Math.sin(z / 245) * 32 + Math.sin(z / 91) * 5.5 + Math.sin(z / 510) * 17;
    pathPoints.push(new THREE.Vector3(x, heightAt(x, z) + .34, z));
  }
  const road = new THREE.CatmullRomCurve3(pathPoints, false, 'centripetal');
  const roadPositions: number[] = [], roadUvs: number[] = [], roadIndices: number[] = [];
  const samples = 1500, halfWidth = 6.5;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples, p = road.getPointAt(t), tangent = road.getTangentAt(t);
    const nx = tangent.z, nz = -tangent.x;
    const bank = THREE.MathUtils.clamp((tangent.x * .12), -.055, .055);
    const y = heightAt(p.x, p.z) + .12;
    roadPositions.push(p.x + nx * halfWidth, y + bank * halfWidth, p.z + nz * halfWidth);
    roadPositions.push(p.x - nx * halfWidth, y - bank * halfWidth, p.z - nz * halfWidth);
    roadUvs.push(0, t * 95, 1, t * 95);
    if (i < samples) {
      const a = i * 2, b = a + 2;
      roadIndices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices); roadGeo.computeVertexNormals();
  const roadMat = new THREE.MeshStandardMaterial({ color: '#343b3c', roughness: .82, metalness: .025, side: THREE.DoubleSide });
  const asphalt = new THREE.Mesh(roadGeo, roadMat); asphalt.receiveShadow = true; asphalt.castShadow = true; scene.add(asphalt);

  // Road shoulders, continuous edge lines, dashed centreline and mountain guardrails.
  const edgeMat = new THREE.MeshStandardMaterial({ color: '#e1dfd1', roughness: .7 });
  const centerMat = new THREE.MeshStandardMaterial({ color: '#e6d8b5', roughness: .75 });
  const railMat = new THREE.MeshStandardMaterial({ color: '#929d9c', metalness: .7, roughness: .32 });
  const postMat = new THREE.MeshStandardMaterial({ color: '#46514f', metalness: .45, roughness: .55 });
  const edges: THREE.Vector3[][] = [[], []], rails: THREE.Vector3[][] = [[], []];
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples, p = road.getPointAt(t), tangent = road.getTangentAt(t);
    const nx = tangent.z, nz = -tangent.x, y = heightAt(p.x, p.z) + .18;
    for (let side = 0; side < 2; side++) {
      const sign = side === 0 ? 1 : -1;
      edges[side].push(new THREE.Vector3(p.x + nx * sign * 6.12, y, p.z + nz * sign * 6.12));
      rails[side].push(new THREE.Vector3(p.x + nx * sign * 7.65, y + 1.12, p.z + nz * sign * 7.65));
    }
    if (i % 18 === 0 && i < samples) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(.14, .035, 5.4), centerMat);
      dash.position.set(p.x, y + .035, p.z); dash.rotation.y = Math.atan2(tangent.x, tangent.z); scene.add(dash);
    }
  }
  for (const points of edges) scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), samples, .065, 6, false), edgeMat));
  for (const points of rails) {
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), samples, .095, 8, false), railMat));
    for (let i = 0; i < points.length; i += 28) {
      const p = points[i], post = new THREE.Mesh(new THREE.BoxGeometry(.09, 1.08, .09), postMat);
      post.position.set(p.x, p.y - .55, p.z); post.castShadow = true; scene.add(post);
    }
  }
  addForest(scene, road, heightAt);

  // Natural low grass and rough roadside verges fill the transition from asphalt to forest.
  const grassGeo = new THREE.ConeGeometry(.13, 1.0, 5);
  const grassMat = new THREE.MeshStandardMaterial({ color: '#68734d', roughness: 1 });
  const grass = new THREE.InstancedMesh(grassGeo, grassMat, 4800);
  const dummy = new THREE.Object3D();
  let seed = 3391;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 4800; i++) {
    const t = random(), p = road.getPointAt(t), tangent = road.getTangentAt(t);
    const side = random() > .5 ? 1 : -1, d = 7 + random() * 12;
    const x = p.x + tangent.z * side * d, z = p.z - tangent.x * side * d, h = .25 + random() * .85;
    dummy.position.set(x, heightAt(x, z) + h * .42, z);
    dummy.scale.set(.5 + random() * .6, h, .5 + random() * .6); dummy.rotation.y = random() * 6; dummy.updateMatrix();
    grass.setMatrixAt(i, dummy.matrix);
  }
  grass.receiveShadow = true; scene.add(grass);

  const attribution = document.createElement('div');
  attribution.textContent = elevation ? 'Terrain elevation © AWS Terrain Tiles · Hakone, Kanagawa, Japan' : 'Procedural mountain fallback · Hakone, Kanagawa, Japan';
  attribution.style.cssText = 'position:fixed;right:10px;bottom:8px;z-index:20;padding:5px 8px;background:#061116b8;color:#d8e4df;font:10px Manrope,Arial,sans-serif;letter-spacing:.02em;pointer-events:none';
  document.body.appendChild(attribution);
  return { terrain, road: asphalt, baseHeight, center: CENTER, attribution };
}
