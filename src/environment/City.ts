import * as THREE from 'three';
import { createRoadCurve } from './Road';

function seeded(seed: number) {
  let value = seed >>> 0;
  return () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296; };
}

/** Procedural Kitano valley: low-rise Japanese town, hillside silhouettes and road furniture. */
export function createCity(scene: THREE.Scene) {
  const random = seeded(441207);
  const road = createRoadCurve();
  const roadsidePosition = (t: number, side: number, offset: number) => {
    const point = road.getPointAt(t);
    const tangent = road.getTangentAt(t).normalize();
    const normal = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
    return point.addScaledVector(normal, side * offset);
  };
  const dummy = new THREE.Object3D();
  const buildingGeo = new THREE.BoxGeometry(1, 1, 1);
  const buildingMat = new THREE.MeshStandardMaterial({ color: '#777b78', roughness: .92, vertexColors: true });
  const buildings = new THREE.InstancedMesh(buildingGeo, buildingMat, 430);
  const buildingColors = ['#777b78','#8b8980','#6b7472','#a39a88','#596a69','#938e82'].map(c => new THREE.Color(c));
  for (let i=0;i<430;i++) {
    const side = i % 2 ? -1 : 1;
    const depth = 18 + random()*95;
    const width = 5 + random()*13;
    const height = 5 + random()*random()*30;
    const point = roadsidePosition(.025 + random()*.95, side, depth);
    dummy.position.set(point.x,height/2-.1,point.z);
    dummy.scale.set(width,height,5+random()*13);
    dummy.rotation.y = (random()-.5)*.12;
    dummy.updateMatrix();
    buildings.setMatrixAt(i,dummy.matrix);
    buildings.setColorAt(i,buildingColors[Math.floor(random()*buildingColors.length)]);
  }
  buildings.castShadow = true; buildings.receiveShadow = true; scene.add(buildings);

  // Warm window grids on the closest buildings, instanced to keep draw calls low.
  const windowGeo = new THREE.BoxGeometry(.42,.62,.035);
  const windowMat = new THREE.MeshBasicMaterial({ color:'#e7c99a' });
  const windows = new THREE.InstancedMesh(windowGeo,windowMat,1500);
  let wi=0;
  for (let i=0;i<115;i++) {
    const side=i%2?-1:1, point=roadsidePosition(.025+random()*.95,side,18+random()*28), x=point.x, z=point.z;
    const floors=2+Math.floor(random()*5), columns=2+Math.floor(random()*4);
    for(let f=0;f<floors;f++) for(let c=0;c<columns;c++) {
      if(wi>=1500) break;
      dummy.position.set(x+side*(c-columns/2)*1.35,1.5+f*2.35,z+(c-columns/2)*1.7);
      dummy.updateMatrix(); windows.setMatrixAt(wi++,dummy.matrix);
    }
  }
  windows.count=wi; scene.add(windows);

  // Layered mountain ridges close the valley at the horizon.
  const ridgeMat = [new THREE.MeshStandardMaterial({color:'#344b48',roughness:1}),new THREE.MeshStandardMaterial({color:'#405b55',roughness:1}),new THREE.MeshStandardMaterial({color:'#536a61',roughness:1})];
  for(let layer=0;layer<3;layer++) {
    const points: THREE.Vector2[]=[];
    const count=90;
    for(let i=0;i<=count;i++) {
      const x=-650+i*(1300/count);
      const h=48+random()*38+Math.sin(i*.18+layer)*17+Math.sin(i*.047)*24;
      points.push(new THREE.Vector2(x,h));
    }
    const shape=new THREE.Shape(); shape.moveTo(points[0].x,0);
    for(const p of points) shape.lineTo(p.x,p.y);
    shape.lineTo(650,0); shape.closePath();
    const geo=new THREE.ShapeGeometry(shape,1);
    const mesh=new THREE.Mesh(geo,ridgeMat[layer]);
    mesh.position.set(0,layer*2-1,-570-layer*65);
    mesh.rotation.y=0;
    mesh.receiveShadow=true; scene.add(mesh);
  }

  // Street lamps follow the road curvature and sit beyond the guardrail.
  const poleMat=new THREE.MeshStandardMaterial({color:'#303a3b',metalness:.72,roughness:.35});
  const lampMat=new THREE.MeshStandardMaterial({color:'#fff0ce',emissive:'#ffcf8a',emissiveIntensity:1.7});
  const poles=new THREE.InstancedMesh(new THREE.CylinderGeometry(.065,.095,7.2,8),poleMat,160);
  const lamps=new THREE.InstancedMesh(new THREE.BoxGeometry(.55,.12,.28),lampMat,160);
  let li=0;
  for(let i=0;i<80;i++) for(const side of [-1,1]) {
    if(random()>.82||li>=160) continue;
    const point=roadsidePosition(.025+i/82*.95,side,11.6);
    dummy.position.set(point.x,3.6,point.z);dummy.updateMatrix();poles.setMatrixAt(li,dummy.matrix);
    dummy.position.set(point.x-side*.42,7.12,point.z);dummy.scale.setScalar(1);dummy.updateMatrix();lamps.setMatrixAt(li,dummy.matrix);li++;
  }
  poles.count=li;lamps.count=li;scene.add(poles,lamps);

  // Roadside guardrail reflectors and sparse signboards.
  const signPosts=new THREE.InstancedMesh(new THREE.BoxGeometry(.12,2.4,.12),poleMat,54);
  const signs=new THREE.InstancedMesh(new THREE.BoxGeometry(1.8,1.05,.12),new THREE.MeshStandardMaterial({color:'#234b48',roughness:.65}),54);
  for(let i=0;i<54;i++) {
    const side=i%2?-1:1,point=roadsidePosition(.035+Math.floor(i/2)/28*.92,side,12.2);
    dummy.position.set(point.x,1.2,point.z);dummy.rotation.y=Math.atan2(road.getTangentAt(.035+Math.floor(i/2)/28*.92).x,road.getTangentAt(.035+Math.floor(i/2)/28*.92).z);dummy.updateMatrix();signPosts.setMatrixAt(i,dummy.matrix);
    dummy.position.set(point.x,2.55,point.z);dummy.rotation.y=Math.atan2(road.getTangentAt(.035+Math.floor(i/2)/28*.92).x,road.getTangentAt(.035+Math.floor(i/2)/28*.92).z);dummy.updateMatrix();signs.setMatrixAt(i,dummy.matrix);
  }
  scene.add(signPosts,signs);
}
