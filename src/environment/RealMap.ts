import * as THREE from 'three';
import { createForest } from './Forest';
import { createCity } from './City';

const CENTER = { lat: 35.218, lon: 139.039 }; // Hakone Pass, Japan
const ZOOM = 16;
const TILE_SIZE = 256;
const GRID = 3;
const SEGMENTS = 640;

function tileXY(lat: number, lon: number, zoom: number) {
  const n = 2 ** zoom, x = (lon + 180) / 360 * n;
  const latRad = THREE.MathUtils.degToRad(lat);
  const y = (1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2 * n;
  return { x, y };
}
function lonLatToWorld(lat: number, lon: number) {
  const scale = 6378137;
  const x = THREE.MathUtils.degToRad(lon - CENTER.lon) * scale * Math.cos(THREE.MathUtils.degToRad(CENTER.lat));
  const z = -THREE.MathUtils.degToRad(lat - CENTER.lat) * scale;
  return { x, z };
}
function terrarium(r: number, g: number, b: number) { return r * 256 + g + b / 256 - 32768; }

async function loadTile(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    const timeout = window.setTimeout(() => reject(new Error('Map tile timed out: ' + url)), 5000);
    image.onload = () => { window.clearTimeout(timeout); resolve(image); };
    image.onerror = () => { window.clearTimeout(timeout); reject(new Error('Map tile failed: ' + url)); };
    image.src = url;
  });
}

async function tileMosaic(url: (x: number, y: number, z: number) => string, x0: number, y0: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = GRID * TILE_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const jobs: Promise<void>[] = [];
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
    jobs.push(loadTile(url(x0 + x, y0 + y, ZOOM)).then(img => ctx.drawImage(img, x * TILE_SIZE, y * TILE_SIZE)));
  }
  await Promise.all(jobs);
  return { canvas, ctx };
}

function heightAt(data: Uint8ClampedArray, px: number, py: number) {
  const x = THREE.MathUtils.clamp(Math.round(px), 0, GRID * TILE_SIZE - 1);
  const y = THREE.MathUtils.clamp(Math.round(py), 0, GRID * TILE_SIZE - 1);
  const i = (y * GRID * TILE_SIZE + x) * 4;
  return terrarium(data[i], data[i + 1], data[i + 2]);
}

function mapPixel(lat: number, lon: number, tileOrigin: {x:number;y:number}) {
  const p = tileXY(lat, lon, ZOOM);
  return { x: (p.x - tileOrigin.x) * TILE_SIZE, y: (p.y - tileOrigin.y) * TILE_SIZE };
}

/** Loads real Hakone satellite tiles, Terrarium elevation and OpenStreetMap road geometry. */
export async function createRealMap(scene: THREE.Scene) {
  const centerTile = tileXY(CENTER.lat, CENTER.lon, ZOOM);
  const origin = { x: Math.floor(centerTile.x) - 1, y: Math.floor(centerTile.y) - 1 };
  const imagePromise = tileMosaic(
    (x, y, z) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
    origin.x, origin.y
  );
  const elevationPromise = tileMosaic(
    (x, y, z) => `https://elevation-tiles-prod.s3.amazonaws.com/terrarium/${z}/${x}/${y}.png`,
    origin.x, origin.y
  );
  const [imageryResult, elevationResult] = await Promise.allSettled([imagePromise, elevationPromise]);
  let imagery: Awaited<typeof imagePromise>;
  if (imageryResult.status === 'fulfilled') {
    imagery = imageryResult.value;
  } else {
    console.warn('Esri imagery unavailable; using real OpenStreetMap raster tiles.', imageryResult.reason);
    try {
      imagery = await tileMosaic(
        (x, y, z) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
        origin.x, origin.y
      );
    } catch (fallbackError) {
      console.warn('Raster map services unavailable; using locally generated terrain texture.', fallbackError);
      const fallbackCanvas = document.createElement('canvas');
      fallbackCanvas.width = fallbackCanvas.height = GRID * TILE_SIZE;
      const fallbackContext = fallbackCanvas.getContext('2d')!;
      const gradient = fallbackContext.createLinearGradient(0, 0, fallbackCanvas.width, fallbackCanvas.height);
      gradient.addColorStop(0, '#52624a'); gradient.addColorStop(.48, '#788064'); gradient.addColorStop(1, '#394b3d');
      fallbackContext.fillStyle = gradient; fallbackContext.fillRect(0, 0, fallbackCanvas.width, fallbackCanvas.height);
      let seed = 31871;
      for (let i = 0; i < 42000; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const x = seed / 4294967296 * fallbackCanvas.width;
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const y = seed / 4294967296 * fallbackCanvas.height;
        const shade = 35 + (seed % 55);
        fallbackContext.fillStyle = `rgba(${shade},${shade + 8},${shade - 8},.12)`;
        fallbackContext.beginPath(); fallbackContext.arc(x, y, 2 + seed % 18, 0, Math.PI * 2); fallbackContext.fill();
      }
      imagery = { canvas: fallbackCanvas, ctx: fallbackContext };
    }
  }
  let elevationPixels: Uint8ClampedArray;
  if (elevationResult.status === 'fulfilled') {
    elevationPixels = elevationResult.value.ctx.getImageData(0, 0, GRID * TILE_SIZE, GRID * TILE_SIZE).data;
  } else {
    console.warn('Elevation tiles unavailable; using a flat map surface.', elevationResult.reason);
    const flat = document.createElement('canvas'); flat.width = flat.height = GRID * TILE_SIZE;
    const flatCtx = flat.getContext('2d')!;
    const flatImage = flatCtx.createImageData(GRID * TILE_SIZE, GRID * TILE_SIZE);
    for (let i = 0; i < flatImage.data.length; i += 4) {
      flatImage.data[i] = 128; flatImage.data[i + 1] = 0; flatImage.data[i + 2] = 0; flatImage.data[i + 3] = 255;
    }
    flatCtx.putImageData(flatImage, 0, 0);
    elevationPixels = flatCtx.getImageData(0, 0, GRID * TILE_SIZE, GRID * TILE_SIZE).data;
  }
  const centerPx = mapPixel(CENTER.lat, CENTER.lon, origin);
  const baseHeight = heightAt(elevationPixels, centerPx.x, centerPx.y);

  const world = new THREE.Group();
  let closestDistance = Infinity;
  let closestPoint = new THREE.Vector3();
  let roadHeading = new THREE.Vector2(0, 1);
  let closestElevation = 0;
  const texture = new THREE.CanvasTexture(imagery.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  const extent = GRID * TILE_SIZE;
  const worldSize = 2 * Math.PI * 6378137 * Math.cos(THREE.MathUtils.degToRad(CENTER.lat)) / (2 ** ZOOM) * GRID;
  for (let iy = 0; iy <= SEGMENTS; iy++) {
    for (let ix = 0; ix <= SEGMENTS; ix++) {
      const px = ix / SEGMENTS * extent, py = iy / SEGMENTS * extent;
      const x = (px - centerPx.x) / extent * worldSize;
      const z = (py - centerPx.y) / extent * worldSize;
      const h = heightAt(elevationPixels, px, py) - baseHeight;
      positions.push(x, h, z);
      uvs.push(px / extent, 1 - py / extent);
      if (ix < SEGMENTS && iy < SEGMENTS) {
        const a = iy * (SEGMENTS + 1) + ix, b = a + SEGMENTS + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const terrainGeo = new THREE.BufferGeometry();
  terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  terrainGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  terrainGeo.setIndex(indices); terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ map: texture, roughness: 1, metalness: 0 }));
  terrain.receiveShadow = true;
  world.add(terrain);

  // Real road centerlines and classifications from OpenStreetMap, draped over the elevation mesh.
  const n = 2 ** ZOOM;
  const nwLon = origin.x / n * 360 - 180;
  const seLon = (origin.x + GRID) / n * 360 - 180;
  const nwLat = THREE.MathUtils.radToDeg(Math.atan(Math.sinh(Math.PI * (1 - 2 * origin.y / n))));
  const seLat = THREE.MathUtils.radToDeg(Math.atan(Math.sinh(Math.PI * (1 - 2 * (origin.y + GRID) / n))));
  const bbox = [seLat, nwLon, nwLat, seLon].join(',');
  const query = `[out:json][timeout:25];way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|service|track)$"](${bbox});out tags geom;`;
  const endpoint = 'https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(query);
  let osm: { elements: Array<{type:string; tags?:Record<string,string>; geometry?:Array<{lat:number;lon:number}>}> } = { elements: [] };
  try {
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error('OpenStreetMap road data unavailable (' + response.status + ')');
    osm = await response.json();
  } catch (error) {
    console.warn('OSM road overlay unavailable; satellite imagery and terrain remain active.', error);
  }
  const roadMeshes: THREE.Mesh[] = [];
  for (const way of osm.elements) {
    if (way.type !== 'way' || !way.geometry || way.geometry.length < 2) continue;
    const highway = way.tags?.highway ?? 'residential';
    const width = highway === 'motorway' || highway === 'trunk' ? 10
      : highway === 'primary' || highway === 'secondary' ? 7
      : highway === 'tertiary' ? 6 : 4.4;
    const verts: number[] = [], tris: number[] = [];
    for (let i = 0; i < way.geometry.length; i++) {
      const p = way.geometry[i], q = way.geometry[Math.min(i + 1, way.geometry.length - 1)], prev = way.geometry[Math.max(0, i - 1)];
      const a = lonLatToWorld(p.lat, p.lon), b = lonLatToWorld(q.lat, q.lon), c = lonLatToWorld(prev.lat, prev.lon);
      const midpoint = new THREE.Vector3((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
      const distance = midpoint.length();
      if (distance < closestDistance) {
        closestDistance = distance;
        closestPoint.copy(midpoint);
        const midLat = (p.lat + q.lat) / 2, midLon = (p.lon + q.lon) / 2;
        const midPixel = mapPixel(midLat, midLon, origin);
        closestElevation = heightAt(elevationPixels, midPixel.x, midPixel.y) - baseHeight;
        roadHeading.set(b.x - a.x, b.z - a.z).normalize();
      }
      const dx = b.x - c.x, dz = b.z - c.z, len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len * width / 2, nz = dx / len * width / 2;
      const px = mapPixel(p.lat, p.lon, origin);
      const y = heightAt(elevationPixels, px.x, px.y) - baseHeight + .16;
      verts.push(a.x + nx, y, a.z + nz, a.x - nx, y, a.z - nz);
      if (i < way.geometry.length - 1) {
        const k = i * 2;
        tris.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(tris); geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: highway === 'track' ? '#6f6a5d' : '#373a39',
      roughness: .94, side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; world.add(mesh); roadMeshes.push(mesh);
  }

  // Never ship an empty driving surface: if OSM is unavailable or returns no roads,
  // construct a continuous terrain-conforming mountain road locally.
  if (roadMeshes.length === 0) {
    console.warn('No mapped road geometry returned; generating a local mountain-road fallback.');
    const roadPositions: number[] = [], roadUvs: number[] = [], roadIndices: number[] = [];
    const centerline: THREE.Vector3[] = [];
    const roadHalfWidth = 6.8;
    const mapWorldPerPixel = worldSize / extent;
    for (let i = 0; i <= 440; i++) {
      const z = -880 + i * 4;
      const x = Math.sin(z / 245) * 22 + Math.sin(z / 91) * 4.5;
      const px = centerPx.x + x / mapWorldPerPixel;
      const py = centerPx.y + z / mapWorldPerPixel;
      const y = heightAt(elevationPixels, px, py) - baseHeight + .34;
      const prevX = Math.sin((z - 2) / 245) * 22 + Math.sin((z - 2) / 91) * 4.5;
      const nextX = Math.sin((z + 2) / 245) * 22 + Math.sin((z + 2) / 91) * 4.5;
      const dx = nextX - prevX, dz = 4;
      const length = Math.hypot(dx, dz) || 1;
      const nx = dz / length, nz = -dx / length;
      roadPositions.push(x + nx * roadHalfWidth, y, z + nz * roadHalfWidth);
      roadPositions.push(x - nx * roadHalfWidth, y, z - nz * roadHalfWidth);
      roadUvs.push(0, i / 18, 1, i / 18);
      centerline.push(new THREE.Vector3(x, y, z));
      if (i < 440) {
        const a = i * 2, b = a + 2;
        roadIndices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const roadGeometry = new THREE.BufferGeometry();
    roadGeometry.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
    roadGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
    roadGeometry.setIndex(roadIndices); roadGeometry.computeVertexNormals();
    const asphalt = new THREE.Mesh(roadGeometry, new THREE.MeshStandardMaterial({
      color: '#303638', roughness: .94, metalness: .015, side: THREE.DoubleSide
    }));
    asphalt.receiveShadow = true; asphalt.renderOrder = 2; world.add(asphalt); roadMeshes.push(asphalt);

    // Solid edge lines and broken centre markings follow the same curved road spline.
    const edgeMaterial = new THREE.MeshStandardMaterial({ color: '#ded9c8', roughness: .78 });
    const centerMaterial = new THREE.MeshStandardMaterial({ color: '#e6dcb8', roughness: .8 });
    const edgeLines: THREE.Vector3[][] = [[], []];
    for (let i = 0; i < centerline.length; i++) {
      const p = centerline[i], before = centerline[Math.max(0, i - 1)], after = centerline[Math.min(centerline.length - 1, i + 1)];
      const tangent = new THREE.Vector2(after.x - before.x, after.z - before.z).normalize();
      const nx = tangent.y, nz = -tangent.x;
      edgeLines[0].push(new THREE.Vector3(p.x + nx * 6.35, p.y + .045, p.z + nz * 6.35));
      edgeLines[1].push(new THREE.Vector3(p.x - nx * 6.35, p.y + .045, p.z - nz * 6.35));
    }
    for (const points of edgeLines) {
      const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 880, .055, 5, false), edgeMaterial);
      world.add(line);
    }
    for (let i = 12; i < centerline.length - 12; i += 20) {
      const points = centerline.slice(i, i + 9).map(p => new THREE.Vector3(p.x, p.y + .05, p.z));
      world.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 16, .045, 5, false), centerMaterial));
    }

    // Mountain-pass guardrails with regularly spaced steel posts.
    const railMaterial = new THREE.MeshStandardMaterial({ color: '#8d9997', metalness: .68, roughness: .34 });
    const postMaterial = new THREE.MeshStandardMaterial({ color: '#505b59', metalness: .5, roughness: .5 });
    for (const side of [-1, 1]) {
      const railPoints: THREE.Vector3[] = [];
      for (let i = 0; i < centerline.length; i += 2) {
        const p = centerline[i], before = centerline[Math.max(0, i - 1)], after = centerline[Math.min(centerline.length - 1, i + 1)];
        const tangent = new THREE.Vector2(after.x - before.x, after.z - before.z).normalize();
        const nx = tangent.y, nz = -tangent.x;
        railPoints.push(new THREE.Vector3(p.x + nx * side * 7.45, p.y + 1.05, p.z + nz * side * 7.45));
      }
      world.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPoints), 880, .075, 7, false), railMaterial));
      for (let i = 0; i < centerline.length; i += 12) {
        const p = centerline[i], before = centerline[Math.max(0, i - 1)], after = centerline[Math.min(centerline.length - 1, i + 1)];
        const tangent = new THREE.Vector2(after.x - before.x, after.z - before.z).normalize();
        const nx = tangent.y, nz = -tangent.x;
        const px = p.x + nx * side * 7.45, pz = p.z + nz * side * 7.45;
        const post = new THREE.Mesh(new THREE.BoxGeometry(.085, .92, .085), postMaterial);
        post.position.set(px, p.y + .46, pz); post.castShadow = true; world.add(post);
      }
    }
  }

  // Rotate the real map so the nearest mapped road segment runs along the driving axis.
  const angle = Math.atan2(-roadHeading.x, roadHeading.y);
  world.rotation.y = angle;
  const shifted = closestPoint.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
  world.position.set(-shifted.x, -closestElevation, -shifted.z);
  scene.add(world);
  // Add dense roadside vegetation and rural structures after map alignment, so they follow the road axis.
  createForest(scene);
  createCity(scene);

  const attribution = document.createElement('div');
  attribution.textContent = 'Imagery © Esri · Elevation © AWS Terrain Tiles · Map data © OpenStreetMap contributors';
  attribution.style.cssText = 'position:fixed;right:10px;bottom:8px;z-index:20;padding:5px 8px;background:#061116b8;color:#d8e4df;font:10px Manrope,Arial,sans-serif;letter-spacing:.02em;pointer-events:none';
  document.body.appendChild(attribution);
  return { terrain, roads: roadMeshes, baseHeight, center: CENTER, attribution, world };
}
