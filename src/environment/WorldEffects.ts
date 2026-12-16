import * as THREE from 'three';

/** Lightweight procedural weather and atmosphere effects; no external textures required. */
export class WorldEffects {
  private rain: THREE.Points;
  private rainPositions: Float32Array;
  private rainSpeeds: Float32Array;
  private rainCount = 1800;
  private rainMaterial: THREE.PointsMaterial;
  private dust: THREE.Points;
  private dustPositions: Float32Array;
  private dustSpeeds: Float32Array;
  private clock = 0;
  private mode = 'dusk';

  constructor(private scene: THREE.Scene) {
    this.rainPositions = new Float32Array(this.rainCount * 3);
    this.rainSpeeds = new Float32Array(this.rainCount);
    for (let i=0;i<this.rainCount;i++) {
      this.rainPositions[i*3]=(Math.random()-.5)*58;
      this.rainPositions[i*3+1]=Math.random()*32;
      this.rainPositions[i*3+2]=(Math.random()-.5)*100;
      this.rainSpeeds[i]=18+Math.random()*20;
    }
    const rainGeometry=new THREE.BufferGeometry();
    rainGeometry.setAttribute('position',new THREE.BufferAttribute(this.rainPositions,3));
    this.rainMaterial=new THREE.PointsMaterial({color:'#c8e1e5',size:.075,transparent:true,opacity:.0,depthWrite:false});
    this.rain=new THREE.Points(rainGeometry,this.rainMaterial);
    this.scene.add(this.rain);

    const count=240;
    this.dustPositions=new Float32Array(count*3);
    this.dustSpeeds=new Float32Array(count);
    for(let i=0;i<count;i++) {
      this.dustPositions[i*3]=(Math.random()-.5)*24;
      this.dustPositions[i*3+1]=Math.random()*2.2;
      this.dustPositions[i*3+2]=(Math.random()-.5)*55;
      this.dustSpeeds[i]=.7+Math.random()*2.4;
    }
    const dustGeometry=new THREE.BufferGeometry();
    dustGeometry.setAttribute('position',new THREE.BufferAttribute(this.dustPositions,3));
    this.dust=new THREE.Points(dustGeometry,new THREE.PointsMaterial({color:'#d9c9a7',size:.11,transparent:true,opacity:.0,depthWrite:false}));
    this.scene.add(this.dust);
  }

  setMode(mode:string) {
    this.mode=mode;
    this.rainMaterial.opacity=mode==='mist'?.48:0;
    (this.dust.material as THREE.PointsMaterial).opacity=mode==='day'?.11:0;
  }

  update(dt:number, focus:THREE.Vector3, speed:number) {
    this.clock+=dt;
    this.rain.position.set(focus.x,0,focus.z);
    this.dust.position.set(focus.x,0,focus.z);
    if(this.rainMaterial.opacity>0) {
      for(let i=0;i<this.rainCount;i++) {
        const j=i*3;
        this.rainPositions[j+1]-=this.rainSpeeds[i]*dt;
        this.rainPositions[j]-=dt*3.2;
        this.rainPositions[j+2]+=dt*speed*.012;
        if(this.rainPositions[j+1]<0) {
          this.rainPositions[j+1]=24+Math.random()*10;
          this.rainPositions[j]=(Math.random()-.5)*58;
          this.rainPositions[j+2]=(Math.random()-.5)*100;
        }
      }
      (this.rain.geometry.attributes.position as THREE.BufferAttribute).needsUpdate=true;
    }
    if((this.dust.material as THREE.PointsMaterial).opacity>0) {
      for(let i=0;i<240;i++) {
        const j=i*3;
        this.dustPositions[j+1]+=(this.dustSpeeds[i]*dt);
        this.dustPositions[j+2]+=dt*(1+speed*.025);
        if(this.dustPositions[j+1]>3||this.dustPositions[j+2]>28) {
          this.dustPositions[j+1]=.05;
          this.dustPositions[j+2]=-25-Math.random()*25;
          this.dustPositions[j]=(Math.random()-.5)*20;
        }
      }
      (this.dust.geometry.attributes.position as THREE.BufferAttribute).needsUpdate=true;
    }
  }

  dispose() {
    this.scene.remove(this.rain,this.dust);
    this.rain.geometry.dispose(); this.rainMaterial.dispose();
    this.dust.geometry.dispose(); (this.dust.material as THREE.Material).dispose();
  }
}
