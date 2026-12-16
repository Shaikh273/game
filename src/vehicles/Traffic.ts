import * as THREE from 'three';

export function createTraffic(scene: THREE.Scene) {
  const cars: THREE.Group[]=[];
  const palette=['#d8d5c9','#9b3437','#293e51','#b58b4e','#52645d','#d9e0df'];
  for(let i=0;i<14;i++) {
    const car=new THREE.Group();
    const paint=new THREE.MeshStandardMaterial({color:palette[i%palette.length],metalness:.48,roughness:.34});
    const glass=new THREE.MeshPhysicalMaterial({color:'#17272c',roughness:.13,metalness:.25,transparent:true,opacity:.94});
    const body=new THREE.Mesh(new THREE.BoxGeometry(1.72,.58,3.8),paint);
    body.position.y=.72; body.castShadow=true; car.add(body);
    const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.48,.66,1.9),glass);
    cabin.position.set(0,1.28,-.12); car.add(cabin);
    for(const x of [-.89,.89]) for(const z of [-1.22,1.22]) {
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.2,16),new THREE.MeshStandardMaterial({color:'#111416',roughness:1}));
      wheel.rotation.z=Math.PI/2; wheel.position.set(x,.43,z); car.add(wheel);
    }
    const front=new THREE.Mesh(new THREE.BoxGeometry(.34,.1,.035),new THREE.MeshBasicMaterial({color:'#fff0d4'}));
    front.position.set(0,.78,-1.92); car.add(front);
    car.position.set(i%2?3.7:-3.7,.02,-520+i*77);
    car.rotation.y=i%2?Math.PI:0;
    car.userData={lane:i%2?3.7:-3.7,phase:i*31,baseZ:-520+i*77};
    scene.add(car); cars.push(car);
  }
  return cars;
}
