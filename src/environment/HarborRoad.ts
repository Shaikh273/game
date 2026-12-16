import * as THREE from 'three';

/** Closed service-road circuit through the container terminal. Coordinates are metres. */
export function createHarborRoadCurve() {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(-150,0,150), new THREE.Vector3(-45,0,150),
    new THREE.Vector3(70,0,150), new THREE.Vector3(150,0,105),
    new THREE.Vector3(165,0,15), new THREE.Vector3(145,0,-115),
    new THREE.Vector3(80,0,-185), new THREE.Vector3(-55,0,-185),
    new THREE.Vector3(-155,0,-145), new THREE.Vector3(-175,0,-45),
    new THREE.Vector3(-165,0,65)
  ], true, 'centripetal', 0.35);
}

export function createHarborRoad(parent: THREE.Scene | THREE.Group) {
  const curve = createHarborRoadCurve();
  const segments = 420, halfWidth = 8.5;
  const positions:number[] = [], uvs:number[] = [], indices:number[] = [];
  for (let i=0;i<=segments;i++) {
    const t=i/segments, p=curve.getPointAt(t), tangent=curve.getTangentAt(t).normalize();
    const side=new THREE.Vector3(tangent.z,0,-tangent.x).normalize();
    const a=p.clone().addScaledVector(side,halfWidth), b=p.clone().addScaledVector(side,-halfWidth);
    a.y=b.y=-.04;
    positions.push(a.x,a.y,a.z,b.x,b.y,b.z); uvs.push(0,t*34,1,t*34);
    if(i<segments){const n=i*2;indices.push(n,n+1,n+2,n+1,n+3,n+2);}
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#343a3a';ctx.fillRect(0,0,512,512);
  let seed=80421;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<65000;i++){
    const v=35+Math.floor(random()*55),alpha=.04+random()*.13;
    ctx.fillStyle='rgba('+v+','+(v+2)+','+(v+3)+','+alpha+')';
    ctx.fillRect(random()*512,random()*512,.5+random()*2,1+random()*3);
  }
  const texture=new THREE.CanvasTexture(canvas);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(1,34);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;
  const asphalt=new THREE.MeshPhysicalMaterial({color:'#aaa99e',map:texture,roughness:.38,metalness:.06,clearcoat:.72,clearcoatRoughness:.2});
  const road=new THREE.Mesh(geometry,asphalt);road.receiveShadow=true;parent.add(road);

  // Thin, irregular wet patches sit just above the asphalt and catch the terminal lights.
  const puddleMaterial=new THREE.MeshPhysicalMaterial({color:'#252d30',roughness:.075,metalness:.18,clearcoat:1,clearcoatRoughness:.04,transparent:true,opacity:.58,depthWrite:false});
  const puddleGeometry=new THREE.CircleGeometry(1,24);
  for(let i=0;i<34;i++){
    const t=.035+i*.027,p=curve.getPointAt(t),tan=curve.getTangentAt(t).normalize();
    const side=new THREE.Vector3(tan.z,0,-tan.x).normalize();
    const puddle=new THREE.Mesh(puddleGeometry,puddleMaterial);
    puddle.rotation.set(-Math.PI/2,Math.atan2(tan.x,tan.z),0);
    puddle.position.copy(p).addScaledVector(side,((i%5)-2)*1.9);
    puddle.position.y=-.018;
    puddle.scale.set(1.2+(i%4)*.55,.45+(i%3)*.18,1);
    parent.add(puddle);
  }

  const marking=new THREE.MeshStandardMaterial({color:'#e4d9b6',roughness:.78});
  const yellow=new THREE.MeshStandardMaterial({color:'#d7ad42',roughness:.78});
  const dash=new THREE.BoxGeometry(.14,.025,4.8);
  for(let i=0;i<segments;i+=9){
    const t=(i+.5)/segments,p=curve.getPointAt(t),tan=curve.getTangentAt(t).normalize();
    const yaw=Math.atan2(tan.x,tan.z);
    const line=new THREE.Mesh(dash,marking);line.position.set(p.x,.005,p.z);line.rotation.y=yaw;parent.add(line);
    const side=new THREE.Vector3(tan.z,0,-tan.x).normalize();
    for(const sign of [-1,1]){
      const edge=new THREE.Mesh(new THREE.BoxGeometry(.12,.025,1.5),yellow);
      const q=p.clone().addScaledVector(side,sign*8.05);
      edge.position.set(q.x,.006,q.z);edge.rotation.y=yaw;parent.add(edge);
    }
  }
  return curve;
}
