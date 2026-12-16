import * as THREE from 'three';
export function createRoad(scene: THREE.Scene) {
  const roadMat = new THREE.MeshStandardMaterial({ color: '#252c2e', roughness: 0.32, metalness: 0.12 });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(13, 1000), roadMat);
  road.rotation.x = -Math.PI / 2; road.position.y = -0.045; road.receiveShadow = true; scene.add(road);
  const edgeMat = new THREE.MeshStandardMaterial({ color: '#c7c1a8', roughness: 0.85 });
  for (const x of [-6.25, 6.25]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 1000), edgeMat);
    edge.position.set(x, 0.015, 0); edge.receiveShadow = true; scene.add(edge);
  }
  const lineMat = new THREE.MeshStandardMaterial({ color: '#d8d4c2', roughness: 0.8, emissive: '#292720' });
  for (let z = -490; z < 500; z += 12) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 5.5), lineMat);
    dash.rotation.x = -Math.PI / 2; dash.position.set(0, 0.018, z); scene.add(dash);
  }
  // Subtle roadside gravel shoulders
  const shoulderMat = new THREE.MeshStandardMaterial({ color: '#55574d', roughness: 1 });
  for (const x of [-7.2, 7.2]) {
    const shoulder = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1000), shoulderMat);
    shoulder.rotation.x = -Math.PI / 2; shoulder.position.set(x, -0.025, 0); shoulder.receiveShadow = true; scene.add(shoulder);
  }
}
