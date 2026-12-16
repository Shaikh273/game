import * as THREE from 'three';

function createSculptedBodyGeometry() {
  const stations = [
    [-2.22, .72, .77], [-2.02, .91, .83], [-1.62, 1.00, .88],
    [-1.05, 1.01, .91], [-.35, .99, .90], [.45, .98, .89],
    [1.12, 1.00, .88], [1.72, .96, .83], [2.05, .86, .76],
    [2.24, .68, .66]
  ];
  const radial = 24, positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (let s = 0; s < stations.length; s++) {
    const [z, width, height] = stations[s];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const vertical = Math.sin(a);
      positions.push(Math.cos(a) * width, .84 + (vertical >= 0 ? vertical * height * .52 : vertical * .48 * .55), z);
      uvs.push(j / radial, s / (stations.length - 1));
    }
  }
  for (let s = 0; s < stations.length - 1; s++) for (let j = 0; j < radial; j++) {
    const a = s * (radial + 1) + j, b = a + radial + 1;
    indices.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

export function createCar() {
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: '#182d42', metalness: 0.84, roughness: 0.19, clearcoat: 1, clearcoatRoughness: 0.08 });
  const carbon = new THREE.MeshStandardMaterial({ color: '#090d10', metalness: 0.62, roughness: 0.28 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#101c25', metalness: 0.45, roughness: 0.1, transparent: true, opacity: 0.94, clearcoat: 1 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#090b0d', roughness: 0.94 });
  const alloy = new THREE.MeshStandardMaterial({ color: '#aab8bd', metalness: 0.94, roughness: 0.2 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#343d42', metalness: 0.85, roughness: 0.24 });
  const headlight = new THREE.MeshStandardMaterial({ color: '#d9f4ff', emissive: '#9edfff', emissiveIntensity: 2.1 });
  const taillight = new THREE.MeshStandardMaterial({ color: '#ff233d', emissive: '#d90025', emissiveIntensity: 2.4 });

  const shellShape = new THREE.Shape();
  shellShape.moveTo(-0.96, 0.52);
  shellShape.quadraticCurveTo(-1.08, 0.55, -1.08, 0.76);
  shellShape.lineTo(-0.98, 0.98);
  shellShape.quadraticCurveTo(-0.82, 1.12, -0.52, 1.13);
  shellShape.lineTo(0.56, 1.13);
  shellShape.quadraticCurveTo(0.9, 1.1, 1.03, 0.91);
  shellShape.lineTo(1.09, 0.69);
  shellShape.quadraticCurveTo(1.07, 0.54, 0.91, 0.52);
  shellShape.closePath();
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shellShape, { depth: 4.35, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: 0.055, bevelThickness: 0.045 }), paint);
  body.position.z = -2.15; body.castShadow = true; body.receiveShadow = true; car.add(body);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.12, 1.28), paint);
  hood.position.set(0, 1.13, -1.47); hood.castShadow = true; car.add(hood);
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.12, 0.82), paint);
  trunk.position.set(0, 1.12, 1.65); car.add(trunk);

  // Sloping coupe greenhouse with a dark panoramic roof.
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-0.78, 0); cabinShape.lineTo(-0.57, 0.58);
  cabinShape.quadraticCurveTo(-0.48, 0.69, -0.28, 0.7);
  cabinShape.lineTo(0.43, 0.7); cabinShape.quadraticCurveTo(0.61, 0.66, 0.69, 0.48);
  cabinShape.lineTo(0.82, 0); cabinShape.closePath();
  const cabin = new THREE.Mesh(new THREE.ExtrudeGeometry(cabinShape, { depth: 1.82, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.025, bevelThickness: 0.025 }), glass);
  cabin.position.set(0, 1.08, -0.76); cabin.castShadow = true; car.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.07, 1.18), carbon);
  roof.position.set(0, 1.77, 0.05); car.add(roof);

  // Wide arches, side skirts and front/rear aero.
  for (const x of [-1.03, 1.03]) {
    for (const z of [-1.47, 1.48]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.075, 8, 28, Math.PI), paint);
      arch.rotation.z = Math.PI; arch.rotation.y = Math.PI / 2;
      arch.position.set(x, 0.55, z); car.add(arch);
    }
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.19, 2.65), carbon);
    skirt.position.set(x, 0.51, 0.02); car.add(skirt);
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), paint);
    mirror.scale.set(1.1, 0.65, 1.4); mirror.position.set(x * 1.12, 1.38, -0.78); car.add(mirror);
  }
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.075, 0.46), carbon);
  splitter.position.set(0, 0.48, -2.23); car.add(splitter);
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.16, 0.42), carbon);
  diffuser.position.set(0, 0.43, 2.22); car.add(diffuser);
  const wingSupports = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.08), carbon);
  wingSupports.position.set(0, 1.36, 2.03); car.add(wingSupports);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.075, 0.34), carbon);
  wing.position.set(0, 1.54, 2.03); car.add(wing);

  // Front kidney-style grille, lower intakes and fine grille slats.
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.35, 0.055), carbon);
  grille.position.set(0, 0.72, -2.2); car.add(grille);
  for (let i = 0; i < 7; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.28, 0.018), darkMetal);
    slat.position.set(-0.3 + i * 0.1, 0.72, -2.235); car.add(slat);
  }
  for (const x of [-0.72, 0.72]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.095, 0.045), headlight);
    lamp.position.set(x, 0.99, -2.19); car.add(lamp);
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.22, 0.04), carbon);
    intake.position.set(x * 1.18, 0.66, -2.18); car.add(intake);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.085, 0.05), taillight);
    tail.position.set(x * 0.88, 0.99, 2.2); car.add(tail);
  }

  const wheels: THREE.Group[] = [];
  const frontWheels: THREE.Group[] = [];
  for (const x of [-1.08, 1.08]) for (const z of [-1.48, 1.48]) {
    const wheel = new THREE.Group();
    wheel.position.set(x, 0.53, z); car.add(wheel); wheels.push(wheel);
    if (z < 0) frontWheels.push(wheel);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.28, 40), rubber);
    tire.rotation.z = Math.PI / 2; tire.castShadow = true; wheel.add(tire);
    const sidewall = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.292, 36), darkMetal);
    sidewall.rotation.z = Math.PI / 2; wheel.add(sidewall);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.3, 32), alloy);
    rim.rotation.z = Math.PI / 2; wheel.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.32, 18), carbon);
    hub.rotation.z = Math.PI / 2; wheel.add(hub);
    for (let s = 0; s < 10; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.47, 0.045), alloy);
      const angle = s * Math.PI / 5;
      spoke.position.set(0, Math.cos(angle) * 0.12, Math.sin(angle) * 0.12);
      spoke.rotation.x = angle; wheel.add(spoke);
    }
    const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.055, 32), darkMetal);
    brake.rotation.z = Math.PI / 2; brake.position.x = x > 0 ? -0.075 : 0.075; wheel.add(brake);
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(.11,.2,.17),new THREE.MeshStandardMaterial({color:'#a83c32',metalness:.45,roughness:.42}));
    caliper.position.set(x>0?-.11:.11,.18,.12); wheel.add(caliper);
  }
  // Rear diffuser fins and twin brushed-metal exhaust outlets.
  for(let i=-1;i<=1;i++) { const fin=new THREE.Mesh(new THREE.BoxGeometry(.055,.18,.42),carbon); fin.position.set(i*.48,.42,2.28); car.add(fin); }
  const exhaustMat=new THREE.MeshStandardMaterial({color:'#899397',metalness:.96,roughness:.18});
  for(const x of [-.62,.62]) { const tip=new THREE.Mesh(new THREE.CylinderGeometry(.105,.12,.22,20),exhaustMat); tip.rotation.x=Math.PI/2; tip.position.set(x,.48,2.35); car.add(tip); const inner=new THREE.Mesh(new THREE.CylinderGeometry(.072,.072,.225,16),carbon); inner.rotation.x=Math.PI/2; inner.position.set(x,.48,2.355); car.add(inner); }
  // Bonnet power creases and side cooling gills.
  for(const x of [-.62,.62]) { const crease=new THREE.Mesh(new THREE.BoxGeometry(.035,.018,1.02),darkMetal); crease.position.set(x,1.2,-1.47); car.add(crease); for(let n=0;n<3;n++) { const gill=new THREE.Mesh(new THREE.BoxGeometry(.025,.12,.34),alloy); gill.position.set(x*1.55,.92,-.38+n*.13); car.add(gill); } }
  car.userData.wheels = wheels;
  car.userData.frontWheels = frontWheels;
  car.userData.taillightMaterial = taillight;
  return car;
}
import * as THREE from 'three';

export function createCar() {
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: '#182d42', metalness: 0.84, roughness: 0.19, clearcoat: 1, clearcoatRoughness: 0.08 });
  const carbon = new THREE.MeshStandardMaterial({ color: '#090d10', metalness: 0.62, roughness: 0.28 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#101c25', metalness: 0.45, roughness: 0.1, transparent: true, opacity: 0.94, clearcoat: 1 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#090b0d', roughness: 0.94 });
  const alloy = new THREE.MeshStandardMaterial({ color: '#aab8bd', metalness: 0.94, roughness: 0.2 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#343d42', metalness: 0.85, roughness: 0.24 });
  const headlight = new THREE.MeshStandardMaterial({ color: '#d9f4ff', emissive: '#9edfff', emissiveIntensity: 2.1 });
  const taillight = new THREE.MeshStandardMaterial({ color: '#ff233d', emissive: '#d90025', emissiveIntensity: 2.4 });

  const body = new THREE.Mesh(createSculptedBodyGeometry(), paint);
  body.castShadow = true; body.receiveShadow = true; car.add(body);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.12, 1.28), paint);
  hood.position.set(0, 1.13, -1.47); hood.castShadow = true; car.add(hood);
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.12, 0.82), paint);
  trunk.position.set(0, 1.12, 1.65); car.add(trunk);

  // Sloping coupe greenhouse with a dark panoramic roof.
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-0.78, 0); cabinShape.lineTo(-0.57, 0.58);
  cabinShape.quadraticCurveTo(-0.48, 0.69, -0.28, 0.7);
  cabinShape.lineTo(0.43, 0.7); cabinShape.quadraticCurveTo(0.61, 0.66, 0.69, 0.48);
  cabinShape.lineTo(0.82, 0); cabinShape.closePath();
  const cabin = new THREE.Mesh(new THREE.ExtrudeGeometry(cabinShape, { depth: 1.82, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.025, bevelThickness: 0.025 }), glass);
  cabin.position.set(0, 1.08, -0.76); cabin.castShadow = true; car.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.07, 1.18), carbon);
  roof.position.set(0, 1.77, 0.05); car.add(roof);

  // Wide arches, side skirts and front/rear aero.
  for (const x of [-1.03, 1.03]) {
    for (const z of [-1.47, 1.48]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.075, 8, 28, Math.PI), paint);
      arch.rotation.z = Math.PI; arch.rotation.y = Math.PI / 2;
      arch.position.set(x, 0.55, z); car.add(arch);
    }
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.19, 2.65), carbon);
    skirt.position.set(x, 0.51, 0.02); car.add(skirt);
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), paint);
    mirror.scale.set(1.1, 0.65, 1.4); mirror.position.set(x * 1.12, 1.38, -0.78); car.add(mirror);
  }
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.075, 0.46), carbon);
  splitter.position.set(0, 0.48, -2.23); car.add(splitter);
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.16, 0.42), carbon);
  diffuser.position.set(0, 0.43, 2.22); car.add(diffuser);
  const wingSupports = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.08), carbon);
  wingSupports.position.set(0, 1.36, 2.03); car.add(wingSupports);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.075, 0.34), carbon);
  wing.position.set(0, 1.54, 2.03); car.add(wing);

  // Front kidney-style grille, lower intakes and fine grille slats.
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.35, 0.055), carbon);
  grille.position.set(0, 0.72, -2.2); car.add(grille);
  for (let i = 0; i < 7; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.28, 0.018), darkMetal);
    slat.position.set(-0.3 + i * 0.1, 0.72, -2.235); car.add(slat);
  }
  for (const x of [-0.72, 0.72]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.095, 0.045), headlight);
    lamp.position.set(x, 0.99, -2.19); car.add(lamp);
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.22, 0.04), carbon);
    intake.position.set(x * 1.18, 0.66, -2.18); car.add(intake);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.085, 0.05), taillight);
    tail.position.set(x * 0.88, 0.99, 2.2); car.add(tail);
  }

  const wheels: THREE.Group[] = [];
  const frontWheels: THREE.Group[] = [];
  for (const x of [-1.08, 1.08]) for (const z of [-1.48, 1.48]) {
    const wheel = new THREE.Group();
    wheel.position.set(x, 0.53, z); car.add(wheel); wheels.push(wheel);
    if (z < 0) frontWheels.push(wheel);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.28, 40), rubber);
    tire.rotation.z = Math.PI / 2; tire.castShadow = true; wheel.add(tire);
    const sidewall = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.292, 36), darkMetal);
    sidewall.rotation.z = Math.PI / 2; wheel.add(sidewall);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.3, 32), alloy);
    rim.rotation.z = Math.PI / 2; wheel.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.32, 18), carbon);
    hub.rotation.z = Math.PI / 2; wheel.add(hub);
    for (let s = 0; s < 10; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.47, 0.045), alloy);
      const angle = s * Math.PI / 5;
      spoke.position.set(0, Math.cos(angle) * 0.12, Math.sin(angle) * 0.12);
      spoke.rotation.x = angle; wheel.add(spoke);
    }
    const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.055, 32), darkMetal);
    brake.rotation.z = Math.PI / 2; brake.position.x = x > 0 ? -0.075 : 0.075; wheel.add(brake);
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(.11,.2,.17),new THREE.MeshStandardMaterial({color:'#a83c32',metalness:.45,roughness:.42}));
    caliper.position.set(x>0?-.11:.11,.18,.12); wheel.add(caliper);
  }
  // Rear diffuser fins and twin brushed-metal exhaust outlets.
  for(let i=-1;i<=1;i++) { const fin=new THREE.Mesh(new THREE.BoxGeometry(.055,.18,.42),carbon); fin.position.set(i*.48,.42,2.28); car.add(fin); }
  const exhaustMat=new THREE.MeshStandardMaterial({color:'#899397',metalness:.96,roughness:.18});
  for(const x of [-.62,.62]) { const tip=new THREE.Mesh(new THREE.CylinderGeometry(.105,.12,.22,20),exhaustMat); tip.rotation.x=Math.PI/2; tip.position.set(x,.48,2.35); car.add(tip); const inner=new THREE.Mesh(new THREE.CylinderGeometry(.072,.072,.225,16),carbon); inner.rotation.x=Math.PI/2; inner.position.set(x,.48,2.355); car.add(inner); }
  // Bonnet power creases and side cooling gills.
  for(const x of [-.62,.62]) { const crease=new THREE.Mesh(new THREE.BoxGeometry(.035,.018,1.02),darkMetal); crease.position.set(x,1.2,-1.47); car.add(crease); for(let n=0;n<3;n++) { const gill=new THREE.Mesh(new THREE.BoxGeometry(.025,.12,.34),alloy); gill.position.set(x*1.55,.92,-.38+n*.13); car.add(gill); } }
  car.userData.wheels = wheels;
  car.userData.frontWheels = frontWheels;
  car.userData.taillightMaterial = taillight;
  return car;
}
