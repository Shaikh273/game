import * as THREE from 'three';

export function createRoadCurve() {
  const points = [
    new THREE.Vector3(-4, 0, 610),
    new THREE.Vector3(4, 0, 500),
    new THREE.Vector3(20, 0, 390),
    new THREE.Vector3(34, 0, 270),
    new THREE.Vector3(25, 0, 150),
    new THREE.Vector3(1, 0, 35),
    new THREE.Vector3(-20, 0, -85),
    new THREE.Vector3(-31, 0, -210),
    new THREE.Vector3(-18, 0, -335),
    new THREE.Vector3(8, 0, -455),
    new THREE.Vector3(22, 0, -575),
    new THREE.Vector3(12, 0, -630)
  ];
  return new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.45);
}

export function createRoad(scene: THREE.Scene) {
  const curve = createRoadCurve();
  const segments = 520;
  const halfWidth = 7.25;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const leftEdge: THREE.Vector3[] = [];
  const rightEdge: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const side = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
    const left = p.clone().addScaledVector(side, halfWidth);
    const right = p.clone().addScaledVector(side, -halfWidth);
    left.y = right.y = -0.035;
    positions.push(left.x,left.y,left.z,right.x,right.y,right.z);
    uvs.push(0,t*42,1,t*42);
    leftEdge.push(left.clone().addScaledVector(side, -0.7));
    rightEdge.push(right.clone().addScaledVector(side, 0.7));
    if (i < segments) {
      const a=i*2,b=a+1,c=a+2,d=a+3;
      indices.push(a,b,c,b,d,c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=1024;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#393b3b';ctx.fillRect(0,0,512,1024);
  let seed=7821;
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<85000;i++){
    const v=Math.floor(34+random()*75);
    ctx.fillStyle='rgba('+v+','+(v+2)+','+(v+3)+','+(.035+random()*.12)+')';
    const x=random()*512,y=random()*1024,r=.35+random()*2.2;
    ctx.fillRect(x,y,r,r*(1+random()*2));
  }
  for(let i=0;i<90;i++){
    const y=random()*1024;
    ctx.fillStyle='rgba(190,198,190,'+(.015+random()*.035)+')';
    ctx.fillRect(80+random()*350,y,1+random()*2,8+random()*50);
  }
  const asphalt=new THREE.CanvasTexture(canvas);
  asphalt.wrapS=asphalt.wrapT=THREE.RepeatWrapping;
  asphalt.repeat.set(1,1);
  asphalt.colorSpace=THREE.SRGBColorSpace;
  asphalt.anisotropy=8;
  const roadMaterial=new THREE.MeshStandardMaterial({color:'#aaa9a1',map:asphalt,roughness:.86,metalness:.015,side:THREE.DoubleSide});
  const road=new THREE.Mesh(geometry,roadMaterial);
  road.receiveShadow=true;
  scene.add(road);

  const shoulderMaterial=new THREE.MeshStandardMaterial({color:'#454b40',roughness:1});
  for(const side of [-1,1]){
    const shoulderPositions:number[]=[];
    const shoulderUvs:number[]=[];
    const shoulderIndices:number[]=[];
    for(let i=0;i<=segments;i++){
      const t=i/segments,p=curve.getPointAt(t),tan=curve.getTangentAt(t).normalize();
      const normal=new THREE.Vector3(tan.z,0,-tan.x).normalize();
      const inner=p.clone().addScaledVector(normal,side*7.25);
      const outer=p.clone().addScaledVector(normal,side*10.1);
      inner.y=outer.y=-.075;
      shoulderPositions.push(inner.x,inner.y,inner.z,outer.x,outer.y,outer.z);
      shoulderUvs.push(0,t*42,1,t*42);
      if(i<segments){const a=i*2,b=a+1,c=a+2,d=a+3;if(side<0)shoulderIndices.push(a,b,c,b,d,c);else shoulderIndices.push(a,c,b,b,c,d);}
    }
    const shoulderGeometry=new THREE.BufferGeometry();
    shoulderGeometry.setAttribute('position',new THREE.Float32BufferAttribute(shoulderPositions,3));
    shoulderGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(shoulderUvs,2));
    shoulderGeometry.setIndex(shoulderIndices);shoulderGeometry.computeVertexNormals();
    const shoulderMesh=new THREE.Mesh(shoulderGeometry,shoulderMaterial);
    shoulderMesh.receiveShadow=true;scene.add(shoulderMesh);
  }

  const lineMaterial=new THREE.MeshStandardMaterial({color:'#e5dfca',roughness:.82,emissive:'#171713'});
  const edgeMaterial=new THREE.MeshStandardMaterial({color:'#c6c4b5',roughness:.78});
  const dashGeometry=new THREE.BoxGeometry(.13,.018,5.4);
  const edgeGeometry=new THREE.BoxGeometry(.11,.018,1);
  for(let i=0;i<segments;i+=6){
    const t=(i+.5)/segments,p=curve.getPointAt(t),tan=curve.getTangentAt(t).normalize();
    const yaw=Math.atan2(tan.x,tan.z);
    if(i%18===0){
      const dash=new THREE.Mesh(dashGeometry,lineMaterial);
      dash.position.set(p.x,.002,p.z);dash.rotation.y=yaw;scene.add(dash);
    }
    for(const side of [-1,1]){
      const normal=new THREE.Vector3(tan.z,0,-tan.x).normalize();
      const edge=p.clone().addScaledVector(normal,side*6.82);
      const line=new THREE.Mesh(edgeGeometry,edgeMaterial);
      line.position.set(edge.x,.002,edge.z);line.rotation.y=yaw;scene.add(line);
    }
  }

  const railMaterial=new THREE.MeshStandardMaterial({color:'#8b9694',metalness:.68,roughness:.34});
  const postMaterial=new THREE.MeshStandardMaterial({color:'#68716e',metalness:.52,roughness:.5});
  for(const side of [-1,1]){
    const railPoints:THREE.Vector3[]=[];
    for(let i=0;i<=segments;i+=2){
      const t=i/segments,p=curve.getPointAt(t),tan=curve.getTangentAt(t).normalize();
      const normal=new THREE.Vector3(tan.z,0,-tan.x).normalize();
      railPoints.push(p.addScaledVector(normal,side*9.7).add(new THREE.Vector3(0,.92,0)));
    }
    const railCurve=new THREE.CatmullRomCurve3(railPoints);
    const rail=new THREE.Mesh(new THREE.TubeGeometry(railCurve,segments/2,.075,8,false),railMaterial);
    rail.castShadow=true;scene.add(rail);
    const dummy=new THREE.Object3D();
    const posts=new THREE.InstancedMesh(new THREE.BoxGeometry(.09,.9,.11),postMaterial,150);
    let count=0;
    for(let i=0;i<=segments;i+=7){
      const t=i/segments,p=curve.getPointAt(t),tan=curve.getTangentAt(t).normalize();
      const normal=new THREE.Vector3(tan.z,0,-tan.x).normalize();
      p.addScaledVector(normal,side*9.7);dummy.position.set(p.x,.42,p.z);
      dummy.rotation.y=Math.atan2(tan.x,tan.z);dummy.updateMatrix();posts.setMatrixAt(count++,dummy.matrix);
    }
    posts.count=count;posts.castShadow=true;scene.add(posts);
  }

  const reflectorMaterial=new THREE.MeshStandardMaterial({color:'#f2e8ca',emissive:'#b4a57a',emissiveIntensity:.28});
  for(let i=0;i<=segments;i+=13){
    const t=i/segments,p=curve.getPointAt(t),tan=curve.getTangentAt(t).normalize();
    const normal=new THREE.Vector3(tan.z,0,-tan.x).normalize();
    for(const side of [-1,1]){
      const reflector=new THREE.Mesh(new THREE.BoxGeometry(.045,.15,.18),reflectorMaterial);
      const point=p.addScaledVector(normal,side*9.65);
      reflector.position.set(point.x,.98,point.z);scene.add(reflector);
    }
  }
}
