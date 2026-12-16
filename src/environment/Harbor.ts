import * as THREE from 'three';

const steel=(color:string,roughness=.62)=>new THREE.MeshStandardMaterial({color,metalness:.68,roughness});
const concrete=new THREE.MeshStandardMaterial({color:'#777a76',roughness:.94});
const palettes=['#a34c37','#315b69','#64745e','#b77c43','#48515a','#7b443e','#b8b7a9'];

function addBox(parent:THREE.Object3D,size:[number,number,number],position:[number,number,number],material:THREE.Material,bevel=0){
  const geometry=bevel>0?new THREE.BoxGeometry(...size,2,2,2):new THREE.BoxGeometry(...size);
  const mesh=new THREE.Mesh(geometry,material);
  mesh.position.set(...position);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function addBeam(parent:THREE.Object3D,a:THREE.Vector3,b:THREE.Vector3,r:number,material:THREE.Material){
  const delta=b.clone().sub(a),mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,delta.length(),8),material);
  mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());mesh.castShadow=true;parent.add(mesh);return mesh;
}
function createContainer(parent:THREE.Object3D,x:number,z:number,length:number,height:number,color:string,rotation=0,doors=false){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotation;parent.add(g);
  const body=new THREE.MeshStandardMaterial({color,metalness:.42,roughness:.78});
  const dark=steel('#29363a',.72),edge=steel('#a7a99f',.48);
  addBox(g,[length,height,2.42],[0,height/2,0],body);
  // Corrugated side walls: full-height pressed ribs, corner castings and end rails.
  for(let x0=-length/2+.12;x0<length/2-.05;x0+=.19){
    const rib=addBox(g,[.045,height-.16,.075],[x0,height/2,1.225],dark);
    rib.material=body;
    addBox(g,[.045,height-.16,.075],[x0,height/2,-1.225],body);
  }
  for(const xx of [-length/2+.07,length/2-.07])for(const zz of [-1.19,1.19]){
    addBox(g,[.13,height,.13],[xx,height/2,zz],edge);
    for(const yy of [.12,height-.12])addBox(g,[.18,.12,.18],[xx,yy,zz],dark);
  }
  for(const yy of [.12,height-.12])addBox(g,[length,.12,.12],[0,yy,1.2],edge);
  if(doors){
    for(const xx of [-length*.22,length*.22]){
      addBox(g,[.07,height-.25,.09],[xx,height/2,-1.25],dark);
      for(let k=0;k<4;k++)addBox(g,[.055,.055,.13],[xx,height*(.2+k*.2),-1.31],edge);
    }
    for(const xx of [-length*.38,length*.38])addBox(g,[.055,height-.2,.055],[xx,height/2,-1.29],edge);
  }
  // Small stencilled ID plates at both ends.
  const plate=new THREE.MeshStandardMaterial({color:'#c7c2ae',roughness:.82});
  addBox(g,[Math.min(1.2,length*.18),.28,.025],[-length*.28,height-.42,1.252],plate);
  return g;
}
function createStack(parent:THREE.Object3D,x:number,z:number,levels:number[],colors:string[],rotation=0){
  let y=0;
  for(let i=0;i<levels.length;i++){
    const height=levels[i]===40?2.86:2.86;
    const length=levels[i]===40?12.18:6.08;
    const offset=i%2===0?0:.18;
    const c=createContainer(parent,x+offset,z,length,height,colors[i%colors.length],rotation,i%3===0);
    c.position.y=y;y+=height+.12;
  }
}
function createCrane(parent:THREE.Object3D,x:number,z:number,scale=1){
  const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);parent.add(g);
  const cream=steel('#c7bda6',.42),dark=steel('#3b4a4c',.5),yellow=steel('#d5a94e',.44);
  // Ship-to-shore portal legs, cross braces, boom truss and operator cabin.
  for(const side of [-1,1]){
    const xx=side*5.2;
    addBox(g,[.48,14,.55],[xx,7,0],cream);
    addBox(g,[.42,8,.5],[xx,18,-.2],cream);
    addBeam(g,new THREE.Vector3(xx,1,-.35),new THREE.Vector3(xx-side*2.5,15,-.35),.14,dark);
    addBeam(g,new THREE.Vector3(xx,1,.35),new THREE.Vector3(xx+side*2.5,15,.35),.14,dark);
    addBeam(g,new THREE.Vector3(xx,8,-.3),new THREE.Vector3(xx,8,.3),.11,dark);
    addBox(g,[.9,.22,1.1],[xx,.3,0],dark);
  }
  addBox(g,[13,.7,.8],[0,14,0],cream);
  addBox(g,[1.5,.8,28],[0,20,-12],cream);
  addBox(g,[.3,.3,27],[0,19.55,-12],dark);
  // Open lattice boom rather than a single solid beam.
  for(let i=0;i<12;i++){
    const z=-25+i*2.15,y=20;
    addBeam(g,new THREE.Vector3(-.72,y-.5,z),new THREE.Vector3(.72,y+.5,z-2.15),.055,dark);
    addBeam(g,new THREE.Vector3(.72,y-.5,z),new THREE.Vector3(-.72,y+.5,z-2.15),.055,dark);
  }
  const cabin=new THREE.MeshPhysicalMaterial({color:'#29414a',metalness:.25,roughness:.18,transparent:true,opacity:.92});
  addBox(g,[2.1,1.7,2.4],[0,16,-1.2],cabin);
  const trolley=new THREE.Group();trolley.position.set(0,18,-18);g.add(trolley);
  addBox(trolley,[2.5,.7,2.2],[0,0,0],dark);
  for(const xx of [-.8,.8])addBox(trolley,[.12,6,.12],[xx,-3.2,0],yellow);
  addBox(trolley,[2.8,.28,2.8],[0,-6.2,0],dark);
  for(const xx of [-5.2,5.2])for(const zz of [-1,1])addBox(g,[.42,.18,.42],[xx,.1,zz],dark);
}
function createShed(parent:THREE.Object3D){
  const g=new THREE.Group();g.position.set(-4,0,-22);parent.add(g);
  const wall=new THREE.MeshStandardMaterial({color:'#737a78',metalness:.24,roughness:.82});
  const roof=steel('#394548',.76),glass=new THREE.MeshPhysicalMaterial({color:'#1b3036',metalness:.24,roughness:.2});
  addBox(g,[36,8,17],[0,4,0],wall);
  // Long corrugated cladding, roof ribs and exposed portal frames.
  for(let x=-17;x<=17;x+=.42)addBox(g,[.035,7.7,.04],[x,4,8.53],steel('#59615f',.86));
  for(let x=-17;x<=17;x+=3.5){
    addBox(g,[.22,8.2,.22],[x,4,8.7],roof);
    addBox(g,[.22,8.2,.22],[x,4,-8.7],roof);
    addBeam(g,new THREE.Vector3(x,8.05,-8.6),new THREE.Vector3(x,9.1,0),.1,roof);
    addBeam(g,new THREE.Vector3(x,9.1,0),new THREE.Vector3(x,8.05,8.6),.1,roof);
  }
  addBox(g,[37,.45,18],[0,8.5,0],roof);
  addBox(g,[31,1.5,.08],[0,6.6,8.58],glass);
  for(let i=0;i<6;i++){
    const x=-14+i*5.6;
    addBox(g,[4.5,3.7,.18],[x,2.1,8.65],steel('#555d5b',.72));
    addBox(g,[4.35,3.5,.08],[x,2.1,8.77],new THREE.MeshStandardMaterial({color:'#26373a',roughness:.55}));
  }
  // Loading dock awning and overhead roller doors.
  addBox(g,[36,.22,2.2],[0,5.1,9.7],roof);
  for(let x=-14;x<=14;x+=5.6){
    for(let y=.6;y<4.3;y+=.28)addBox(g,[4.1,.035,.035],[x,y,8.78],steel('#8b918a',.72));
  }
}
function createFenceRun(parent:THREE.Object3D,a:THREE.Vector2,b:THREE.Vector2){
  const delta=b.clone().sub(a),length=delta.length(),count=Math.ceil(length/3.2),angle=Math.atan2(delta.x,delta.y);
  const meshMat=steel('#68716e',.72),wireMat=steel('#313a3a',.88);
  for(let i=0;i<=count;i++){
    const p=a.clone().lerp(b,i/count),post=new THREE.Mesh(new THREE.BoxGeometry(.12,2.4,.12),meshMat);
    post.position.set(p.x,1.2,p.y);post.castShadow=true;parent.add(post);
  }
  for(const y of [.18,1.2,2.28]){
    const rail=new THREE.Mesh(new THREE.BoxGeometry(.08,.08,length),meshMat);
    rail.position.set((a.x+b.x)/2,y,(a.y+b.y)/2);rail.rotation.y=angle;parent.add(rail);
  }
  // chain-link mesh panels with a subtle diamond wire pattern
  for(let i=0;i<count;i++){
    const p=a.clone().lerp(b,(i+.5)/count);
    const panel=new THREE.Mesh(new THREE.PlaneGeometry(length/count-.08,2.05),new THREE.MeshStandardMaterial({color:'#6d7772',wireframe:true,roughness:.8,transparent:true,opacity:.34,side:THREE.DoubleSide}));
    panel.position.set(p.x,1.25,p.y);panel.rotation.y=angle;parent.add(panel);
  }
}
export function createHarbor(root:THREE.Object3D){
  // SALTLINE's original level envelope: gate x=-38, yard x=-24..16,
  // shed z=-30..-10, quay x=16..40. The playable apron is intentionally compact.
  const apron=new THREE.Mesh(new THREE.PlaneGeometry(78,58),concrete);
  apron.rotation.x=-Math.PI/2;apron.position.set(0,-.22,0);apron.receiveShadow=true;root.add(apron);
  // Quay apron and seawater beyond the eastern edge.
  const quay=new THREE.Mesh(new THREE.BoxGeometry(25,.9,58),concrete);quay.position.set(28,-.42,0);quay.receiveShadow=true;root.add(quay);
  const water=new THREE.Mesh(new THREE.PlaneGeometry(100,90),new THREE.MeshPhysicalMaterial({color:'#173b43',roughness:.19,metalness:.28,clearcoat:1,clearcoatRoughness:.08}));
  water.rotation.x=-Math.PI/2;water.position.set(86,-.72,0);root.add(water);
  const quayWall=new THREE.Mesh(new THREE.BoxGeometry(1.1,3,58),steel('#515a58',.8));quayWall.position.set(40,-1.25,0);root.add(quayWall);

  // Container stack positions and rows follow SALTLINE's hR() level builder.
  const stacks:[number,number,number[],string[],number][]=[
    [-19.45,-5.12,[20,20,20],['#64745e','#7d8580','#a34c37'],0],
    [-13.3,-5.12,[20],['#c2bfb1'],0],
    [3.7,-5.12,[20,20],['#315b69','#c2bfb1'],0],
    [13.53,-5.12,[20,20],['#47746c','#777b72'],0],
    [-19.45,2.08,[20],['#315b69'],0],
    [-13.35,2.08,[20],['#a34c37'],0],
    [.8,2.08,[40,40,20],['#b77c43','#47746c','#315b69'],0],
    [12.3,2.08,[20,20],['#a34c37','#b9a64c'],0],
    [-21.1,9.92,[20],['#b9a64c'],0],
    [-13.6,9.92,[20,20,20],['#64745e','#315b69','#a34c37'],0],
    [-21.6,12.42,[20,20,20],['#a34c37','#c2bfb1','#47746c'],0],
    [-15.4,12.42,[20],['#777b72'],0],
    [4.43,12.42,[20],['#315b69'],0],
    [13.53,12.42,[20],['#64745e'],0],
    [-16.4,20.12,[40,40],['#777b72','#64745e'],0],
    [-2.25,20.12,[20],['#a34c37'],0],
    [3.85,20.12,[20,20],['#c2bfb1','#315b69'],0],
    [13.53,20.12,[20,20,20],['#b77c43','#47746c','#a34c37'],0],
    [-16.4,22.62,[40,40,40],['#47746c','#b9a64c','#315b69'],0],
    [.8,22.62,[40,40],['#64745e','#b77c43'],0],
    [13.53,22.62,[20],['#777b72'],0],
    [-22.6,-19.2,[40,40],['#a34c37','#c2bfb1'],Math.PI/2],
    [-30.2,-18.4,[20],['#b9a64c'],.35],
    [-31.2,24.7,[40,40],['#47746c','#b77c43'],0]
  ];
  for(const [x,z,levels,colors,rotation] of stacks)createStack(root,x,z,levels,colors,rotation);

  createShed(root);
  // Quay cranes are placed on the ship-facing side of the terminal.
  createCrane(root,22,-17,.52);createCrane(root,33,8,.52);
  // Yard light masts and high-bay luminaires.
  const mast=steel('#586765',.4),lamp=new THREE.MeshStandardMaterial({color:'#f4e5bf',emissive:'#ffe2a2',emissiveIntensity:2.2});
  for(const [x,z] of [[-23.4,.5],[-23.4,21.4],[17,-8.7],[17,18.6],[-20.6,-11.6]]){
    const group=new THREE.Group();group.position.set(x,0,z);root.add(group);
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.18,13,10),mast);pole.position.y=6.5;pole.castShadow=true;group.add(pole);
    addBox(group,[2.2,.16,.18],[0,12.8,0],mast);
    for(let i=-1;i<=1;i++){const l=new THREE.Mesh(new THREE.BoxGeometry(.48,.2,.36),lamp);l.position.set(i*.65,12.7,0);group.add(l);}
  }
  // Yard handling props based on SALTLINE's original placements.
  const propMat=steel('#3e4a49',.72),wood=new THREE.MeshStandardMaterial({color:'#826746',roughness:.92});
  const prop=(x:number,z:number,w:number,h:number,d:number,mat:THREE.Material)=>addBox(root,[w,h,d],[x,h/2,z],mat);
  for(const [x,z] of [[-19.6,3.85],[-18.9,3.95],[4.5,.35],[5.2,.3],[-3,18.35],[11.2,27.1]])prop(x,z,.62,1.1,.62,propMat);
  for(const [x,z] of [[-17.4,4],[-4.4,11.8],[-12.3,-7.05],[1.2,-9.9],[-12.3,18.2],[8.7,27]])prop(x,z,1.2,.75,1.1,wood);
  // Jersey barriers, traffic cones, dock bollards and safety lines.
  const barrier=new THREE.MeshStandardMaterial({color:'#b8b4a3',roughness:.86});
  for(const [x,z,rot] of [[-2.9,5.3,.12],[5.6,5,-.1],[12.2,.4,.03],[-.9,-7.5,.1],[-1.7,15.5,.12]]){
    const b=addBox(root,[3.2,1.05,.65],[x,.52,z],barrier);b.rotation.y=rot;
    addBox(root,[3.2,.18,.68],[x,1.02,z],new THREE.MeshStandardMaterial({color:'#d6a746',roughness:.8}));
  }
  const coneMat=new THREE.MeshStandardMaterial({color:'#e47735',roughness:.75});
  for(const [x,z] of [[.2,6.3],[2.9,6.4],[2.9,8.8],[.1,8.7],[-34.6,5.6],[-28.3,2],[-33.2,6.5],[-26.6,9.8]]){
    const c=new THREE.Mesh(new THREE.ConeGeometry(.18,.68,12),coneMat);c.position.set(x,.34,z);root.add(c);
  }
  // Perimeter fence and gate compound copied from the original fR() extents.
  createFenceRun(root,new THREE.Vector2(-38,-30),new THREE.Vector2(30,-30));
  createFenceRun(root,new THREE.Vector2(-38,28),new THREE.Vector2(30,28));
  createFenceRun(root,new THREE.Vector2(-38,-30),new THREE.Vector2(-38,2));
  createFenceRun(root,new THREE.Vector2(8,-30),new THREE.Vector2(8,-28));
  createFenceRun(root,new THREE.Vector2(30,-30),new THREE.Vector2(30,28));
  // Gate booth, boom arm and safety bollards at the SALTLINE entrance.
  addBox(root,[3.2,2.5,2.2],[-35.2,1.25,.35],new THREE.MeshStandardMaterial({color:'#777f7a',roughness:.8}));
  addBox(root,[.18,.18,6],[-36.3,2.6,5],new THREE.MeshStandardMaterial({color:'#d5b04e',roughness:.7}));
  for(const [x,z] of [[-37,1.75],[-34.4,2.3],[-37,8.3],[-35.6,8.9],[-34.4,9.9],[-33.5,-1.1]]){
    const b=new THREE.Mesh(new THREE.CylinderGeometry(.12,.15,.85,10),steel('#303b3b',.5));b.position.set(x,.43,z);root.add(b);
  }
  // Dock-edge bollards and fenders.
  for(let z=-25;z<=25;z+=3.5){
    const b=new THREE.Mesh(new THREE.CylinderGeometry(.14,.19,.8,12),steel('#343e3e',.5));b.position.set(38,.4,z);root.add(b);
  }
  // Road edge and hazard paint around the quay.
  const stripe=new THREE.MeshStandardMaterial({color:'#d7b74f',roughness:.8});
  for(let z=-27;z<=27;z+=2.4)addBox(root,[.16,.025,.95],[37.1,.02,z],stripe);
}
