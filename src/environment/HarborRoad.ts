import * as THREE from 'three';

/** SALTLINE terminal circulation loop, adapted from the source level's yard/shed/quay envelope. */
export function createHarborRoadCurve(){
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(-32,0,6),new THREE.Vector3(-29,0,13),
    new THREE.Vector3(-21,0,16),new THREE.Vector3(-10,0,16),
    new THREE.Vector3(5,0,16),new THREE.Vector3(17,0,13),
    new THREE.Vector3(23,0,7),new THREE.Vector3(25,0,-2),
    new THREE.Vector3(25,0,-13),new THREE.Vector3(20,0,-24),
    new THREE.Vector3(8,0,-27),new THREE.Vector3(-8,0,-27),
    new THREE.Vector3(-23,0,-27),new THREE.Vector3(-29,0,-20),
    new THREE.Vector3(-30,0,-8),new THREE.Vector3(-31,0,2)
  ],true,'centripetal',.35);
}
export function createHarborRoad(parent:THREE.Object3D){
  const curve=createHarborRoadCurve(),segments=480,halfWidth=3.6;
  const positions:number[]=[],uvs:number[]=[],indices:number[]=[];
  for(let i=0;i<=segments;i++){
    const t=i/segments,p=curve.getPointAt(t),tan=curve.getTangentAt(t).normalize();
    const side=new THREE.Vector3(tan.z,0,-tan.x).normalize();
    const a=p.clone().addScaledVector(side,halfWidth),b=p.clone().addScaledVector(side,-halfWidth);
    a.y=b.y=-.04;positions.push(a.x,a.y,a.z,b.x,b.y,b.z);uvs.push(0,t*20,1,t*20);
    if(i<segments){const n=i*2;indices.push(n,n+1,n+2,n+1,n+3,n+2);}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geo.setIndex(indices);geo.computeVertexNormals();
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#343837';ctx.fillRect(0,0,512,512);
  let seed=80421;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<52000;i++){const v=32+Math.floor(rand()*64),a=.035+rand()*.12;ctx.fillStyle='rgba('+v+','+(v+2)+','+(v+3)+','+a+')';ctx.fillRect(rand()*512,rand()*512,.5+rand()*2,1+rand()*3);}
  const tex=new THREE.CanvasTexture(canvas);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(1,20);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  const asphalt=new THREE.MeshPhysicalMaterial({color:'#999b96',map:tex,roughness:.34,metalness:.04,clearcoat:.82,clearcoatRoughness:.17});
  const road=new THREE.Mesh(geo,asphalt);road.receiveShadow=true;parent.add(road);
  const lineMat=new THREE.MeshStandardMaterial({color:'#e0d5b9',roughness:.82}),yellow=new THREE.MeshStandardMaterial({color:'#d2ad4c',roughness:.8});
  for(let i=0;i<segments;i+=10){
    const t=(i+.5)/segments,p=curve.getPointAt(t),tan=curve.getTangentAt(t).normalize(),yaw=Math.atan2(tan.x,tan.z);
    const dash=new THREE.Mesh(new THREE.BoxGeometry(.1,.018,1.6),lineMat);dash.position.set(p.x,.005,p.z);dash.rotation.y=yaw;parent.add(dash);
    const side=new THREE.Vector3(tan.z,0,-tan.x).normalize();
    for(const sign of [-1,1]){const q=p.clone().addScaledVector(side,3.35);const edge=new THREE.Mesh(new THREE.BoxGeometry(.1,.02,.7),yellow);edge.position.set(q.x,.008,q.z);edge.rotation.y=yaw;parent.add(edge);}
  }
  return curve;
}
