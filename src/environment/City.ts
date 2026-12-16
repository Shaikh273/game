import * as THREE from 'three';

function seeded(seed: number) {
  let value = seed >>> 0;
  return () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296; };
}

/** Rural Japanese roadside: farm buildings, greenhouse, utility lines and road furniture. */
export function createCity(scene: THREE.Scene) {
  const random = seeded(441207), dummy = new THREE.Object3D();
  const poleMat = new THREE.MeshStandardMaterial({ color: '#343b3a', metalness: .42, roughness: .55 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#5b4938', roughness: .94 });
  const plaster = ['#b8b3a4', '#c7c2b1', '#918f83'].map(color => new THREE.MeshStandardMaterial({ color, roughness: .88 }));
  const roofMat = new THREE.MeshStandardMaterial({ color: '#343b3d', roughness: .78 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#b8d0d0', roughness: .28, metalness: .12, transmission: .22, transparent: true, opacity: .56, side: THREE.DoubleSide });
  const windowMat = new THREE.MeshStandardMaterial({ color: '#d5c59f', emissive: '#8b7954', emissiveIntensity: .28 });
  const houses: THREE.Group[] = [];
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? -1 : 1, z = -520 + i * 68 + random() * 25;
    const house = new THREE.Group(), w = 5 + random() * 3, h = 3.1 + random() * 1.1, d = 5 + random() * 4;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), plaster[i % plaster.length]);
    body.position.y = h / 2; body.castShadow = true; body.receiveShadow = true; house.add(body);
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-w * .62, 0); roofShape.lineTo(0, 1.9); roofShape.lineTo(w * .62, 0); roofShape.closePath();
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: d + .55, bevelEnabled: true, bevelSegments: 2, bevelSize: .08, bevelThickness: .08 }), roofMat);
    roof.position.set(0, h - .05, -d / 2 - .27); roof.castShadow = true; house.add(roof);
    for (const x of [-w * .27, w * .27]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(.82, .9, .07), windowMat);
      win.position.set(x, 1.8, d / 2 + .045); house.add(win);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(.92, 1.02, .09), woodMat);
      frame.position.copy(win.position); frame.position.z += .025; frame.scale.z = .35; house.add(frame);
    }
    house.position.set(side * (19 + random() * 35), 0, z);
    house.rotation.y = (random() - .5) * .18;
    scene.add(house); houses.push(house);
  }

  // A long arched greenhouse with translucent glazing and repeating structural ribs.
  const greenhouse = new THREE.Group();
  const shellShape = new THREE.Shape();
  shellShape.moveTo(-4.8, 0); shellShape.lineTo(-4.8, 3.4);
  shellShape.quadraticCurveTo(-4.8, 6.5, 0, 6.5);
  shellShape.quadraticCurveTo(4.8, 6.5, 4.8, 3.4);
  shellShape.lineTo(4.8, 0); shellShape.closePath();
  const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(shellShape, { depth: 44, bevelEnabled: false, steps: 1 }), glass);
  shell.position.set(-4.8, 0, -22); shell.receiveShadow = true; greenhouse.add(shell);
  const ribGeo = new THREE.TorusGeometry(4.8, .055, 7, 32, Math.PI);
  const ribMat = new THREE.MeshStandardMaterial({ color: '#9ba7a1', metalness: .68, roughness: .38 });
  for (let z = -20; z <= 22; z += 4) {
    const rib = new THREE.Mesh(ribGeo, ribMat);
    rib.rotation.z = Math.PI; rib.position.set(0, 0, z); greenhouse.add(rib);
  }
  greenhouse.position.set(36, 0, -175); scene.add(greenhouse);

  // Wooden fence sections along the fields.
  const fence = new THREE.Group();
  const railGeo = new THREE.BoxGeometry(.12, .13, 8);
  for (const side of [-1, 1]) for (let z = -540; z < 540; z += 8) {
    const x = side * 12.5;
    for (const y of [.55, 1.05]) {
      const rail = new THREE.Mesh(railGeo, woodMat);
      rail.position.set(x, y, z); fence.add(rail);
    }
    const post = new THREE.Mesh(new THREE.BoxGeometry(.16, 1.35, .16), woodMat);
    post.position.set(x, .65, z); fence.add(post);
  }
  scene.add(fence);

  // Utility poles and sagging overhead wires create the distinctive rural-road skyline.
  const poleGeo = new THREE.CylinderGeometry(.075, .12, 9.5, 9);
  const insulatorMat = new THREE.MeshStandardMaterial({ color: '#272d30', roughness: .6 });
  const poles: THREE.Vector3[] = [];
  for (let z = -530; z <= 530; z += 34) {
    const side = -1, x = side * 10.8;
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(x, 4.65, z); pole.castShadow = true; scene.add(pole);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(2.1, .12, .14), woodMat);
    cross.position.set(x, 8.7, z); scene.add(cross);
    for (const dx of [-.75, 0, .75]) {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .28, 8), insulatorMat);
      ins.position.set(x + dx, 8.9, z); scene.add(ins);
    }
    poles.push(new THREE.Vector3(x, 9.1, z));
  }
  for (let i = 0; i < poles.length - 1; i++) {
    for (const dx of [-.75, 0, .75]) {
      const a = poles[i].clone().add(new THREE.Vector3(dx, 0, 0));
      const b = poles[i + 1].clone().add(new THREE.Vector3(dx, 0, 0));
      const mid = a.clone().lerp(b, .5); mid.y -= 1.1;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, .018, 5, false), new THREE.MeshStandardMaterial({ color: '#252b2d', metalness: .6, roughness: .5 }));
      scene.add(wire);
    }
  }

  // Sparse road signs and warm roadside lamps, not an urban skyline.
  const lampMat = new THREE.MeshStandardMaterial({ color: '#fff0ce', emissive: '#ffcf8a', emissiveIntensity: 1.1 });
  for (let z = -510; z <= 510; z += 74) {
    const side = z % 2 ? 1 : -1, x = side * 8.8;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.045, .065, 6.8, 8), poleMat);
    post.position.set(x, 3.4, z); scene.add(post);
    const head = new THREE.Mesh(new THREE.BoxGeometry(.48, .13, .22), lampMat);
    head.position.set(x - side * .18, 6.78, z); scene.add(head);
  }
  for (let i = 0; i < 22; i++) {
    const side = i % 2 ? 1 : -1, z = -500 + i * 47;
    const signPost = new THREE.Mesh(new THREE.BoxGeometry(.1, 1.7, .1), poleMat);
    signPost.position.set(side * 9.2, .85, z); scene.add(signPost);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.25, .72, .08), new THREE.MeshStandardMaterial({ color: '#31564c', roughness: .65 }));
    sign.position.set(side * 9.2, 1.85, z); scene.add(sign);
  }
}
