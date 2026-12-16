import * as THREE from 'three';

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
    image.onerror = () => reject(new Error('Map tile failed: ' + url));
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
    imagery = await tileMosaic(
      (x, y, z) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
      origin.x, origin.y
    );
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
    const response = await fetch(endpoint);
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

  // Rotate the real map so the nearest mapped road segment runs along the driving axis.
  const angle = Math.atan2(-roadHeading.x, roadHeading.y);
  world.rotation.y = angle;
  const shifted = closestPoint.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
  world.position.set(-shifted.x, -closestElevation, -shifted.z);
  scene.add(world);

  const attribution = document.createElement('div');
  attribution.textContent = 'Imagery © Esri · Elevation © AWS Terrain Tiles · Map data © OpenStreetMap contributors';
  attribution.style.cssText = 'position:fixed;right:10px;bottom:8px;z-index:20;padding:5px 8px;background:#061116b8;color:#d8e4df;font:10px Manrope,Arial,sans-serif;letter-spacing:.02em;pointer-events:none';
  document.body.appendChild(attribution);
  return { terrain, roads: roadMeshes, baseHeight, center: CENTER, attribution, world };
}
