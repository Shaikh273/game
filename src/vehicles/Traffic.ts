import * as THREE from 'three';
import { createRoadCurve } from '../environment/Road';

export function createTraffic(scene: THREE.Scene) {
  const cars: THREE.Group[] = [];
  const road = createRoadCurve();
  const palette = ['#d8d5c9','#9b3437','#293e51','#b58b4e','#52645d','#d9e0df'];
  for (let i = 0; i < 10; i++) {
    const car = new THREE.Group();
    const paint = new THREE.MeshPhysicalMaterial({ color: palette[i % palette.length], metalness: .38, roughness: .34, clearcoat: .55 });
    const glass = new THREE.MeshPhysicalMaterial({ color: '#17272c', roughness: .16, metalness: .18, transparent: true, opacity: .96 });
    const rubber = new THREE.MeshStandardMaterial({ color: '#101315', roughness: .94 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.82,.62,4.05),paint);
    body.position.y=.72;body.castShadow=true;car.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48,.68,1.95),glass);
    cabin.position.set(0,1.28,-.12);car.add(cabin);
    for(const x of [-.94,.94]) for(const z of [-1.3,1.3]) {
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.22,20),rubber);
      wheel.rotation.z=Math.PI/2;wheel.position.set(x,.43,z);wheel.castShadow=true;car.add(wheel);
    }
    const front=new THREE.Mesh(new THREE.BoxGeometry(.42,.1,.04),new THREE.MeshStandardMaterial({color:'#fff0d4',emissive:'#fff0d4',emissiveIntensity:1.3}));
    front.position.set(0,.78,-2.04);car.add(front);
    const rear=new THREE.Mesh(new THREE.BoxGeometry(.52,.1,.04),new THREE.MeshStandardMaterial({color:'#ff2638',emissive:'#e00020',emissiveIntensity:1.8}));
    rear.position.set(0,.78,2.04);car.add(rear);

    const direction = i % 2 === 0 ? 1 : -1;
    const lane = direction === 1 ? -3.65 : 3.65;
    const t = .12 + (i / 10) * .72;
    const point = road.getPointAt(t);
    const tangent = road.getTangentAt(t).normalize();
    const normal = new THREE.Vector3(tangent.z,0,-tangent.x).normalize();
    point.addScaledVector(normal,lane);
    car.position.set(point.x,.02,point.z);
    car.rotation.y = Math.atan2(tangent.x,tangent.z) + (direction < 0 ? Math.PI : 0);
    car.userData = { t, lane, direction, speed: 12 + (i % 3) * 3 };
    scene.add(car);cars.push(car);
  }
  return cars;
}
