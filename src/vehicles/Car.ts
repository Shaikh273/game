import * as THREE from 'three';

export function createCar() {
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: '#123f70', metalness: 0.78, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.12 });
  const dark = new THREE.MeshStandardMaterial({ color: '#080d11', metalness: 0.25, roughness: 0.42 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#14242d', metalness: 0.45, roughness: 0.12, transmission: 0.08, transparent: true, opacity: 0.92 });
  const carbon = new THREE.MeshStandardMaterial({ color: '#101518', metalness: 0.45, roughness: 0.32 });
  const red = new THREE.MeshStandardMaterial({ color: '#ff263b', emissive: '#9d0718', emissiveIntensity: 1.6 });
  const white = new THREE.MeshStandardMaterial({ color: '#e9f4ff', emissive: '#a8dfff', emissiveIntensity: 1.4 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.56, 4.55), paint);
  body.position.y = 0.78; body.castShadow = true; body.receiveShadow = true; car.add(body);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.18, 1.22), paint);
  hood.position.set(0, 1.08, -1.48); hood.castShadow = true; car.add(hood);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.73, 1.92), glass);
  cabin.position.set(0, 1.36, 0.12); cabin.castShadow = true; car.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 1.32), paint);
  roof.position.set(0, 1.76, 0.12); roof.castShadow = true; car.add(roof);
  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.12, 0.42), carbon); frontLip.position.set(0, 0.48, -2.25); car.add(frontLip);
  const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.2, 0.42), carbon); rearDiffuser.position.set(0, 0.48, 2.23); car.add(rearDiffuser);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.09, 0.38), carbon); wing.position.set(0, 1.72, 2.05); car.add(wing);
  for (const x of [-0.92, 0.92]) {
    const sideSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 2.7), carbon); sideSkirt.position.set(x, 0.53, 0.12); car.add(sideSkirt);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.32), paint); mirror.position.set(x * 1.12, 1.38, -0.72); car.add(mirror);
  }
  // Light signatures
  for (const x of [-0.68, 0.68]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.11, 0.07), white); head.position.set(x, 0.94, -2.29); car.add(head);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.07), red); tail.position.set(x, 0.93, 2.29); car.add(tail);
  }
  // Four detailed wheel assemblies; rotation is exposed for the physics milestone.
  const wheels: THREE.Group[] = [];
  for (const x of [-1.06, 1.06]) for (const z of [-1.48, 1.48]) {
    const wheel = new THREE.Group(); wheel.position.set(x, 0.53, z); car.add(wheel); wheels.push(wheel);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.29, 32), dark);
    tire.rotation.z = Math.PI / 2; tire.castShadow = true; wheel.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.305, 24), new THREE.MeshStandardMaterial({ color: '#9da9ad', metalness: 0.9, roughness: 0.24 }));
    rim.rotation.z = Math.PI / 2; wheel.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.32, 16), carbon); hub.rotation.z = Math.PI / 2; wheel.add(hub);
    for (let s = 0; s < 10; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.48, 0.045), new THREE.MeshStandardMaterial({ color: '#c4cdd0', metalness: 0.85, roughness: 0.25 }));
      spoke.position.y = 0; spoke.rotation.x = s * Math.PI / 5; spoke.position.x = 0.16 * Math.cos(s * Math.PI / 5); spoke.position.z = 0.16 * Math.sin(s * Math.PI / 5); wheel.add(spoke);
    }
  }
  car.userData.wheels = wheels;
  return car;
}
