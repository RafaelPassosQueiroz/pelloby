import * as T from 'three';
import {VISUAL as V} from './visual-config.ts';
import {canvasTexture} from './textures.ts';
import type {PlayerModel} from './player-model.ts';

const segments:readonly [string,string,number][]=[['chest','pelvis',.23],['r-thigh','r-shin',.14],['r-shin','r-foot',.10],['l-thigh','l-shin',.14],['l-shin','l-foot',.10],['r-arm','r-forearm',.085],['r-forearm','r-hand',.065],['l-arm','l-forearm',.085],['l-forearm','l-hand',.065]];
/** Soft projected limb volumes for the flat courtyard; a single instanced draw. */
export class AthleteShadows {
 readonly mesh:T.InstancedMesh;private transform=new T.Object3D();private opacity:T.InstancedBufferAttribute;
 private sx=V.lighting.sunPosition[0]/V.lighting.sunPosition[1];private sz=V.lighting.sunPosition[2]/V.lighting.sunPosition[1];
 private a=new T.Vector3();private b=new T.Vector3();
 constructor(scene:T.Scene,count:number){
  const geometry=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),values=new Float32Array(count*12);
  this.opacity=new T.InstancedBufferAttribute(values,1);geometry.setAttribute('shadowOpacity',this.opacity);
  const map=canvasTexture(64,64,c=>{const g=c.createRadialGradient(32,32,3,32,32,31);g.addColorStop(0,'rgba(15,22,25,.85)');g.addColorStop(.45,'rgba(15,22,25,.62)');g.addColorStop(.8,'rgba(15,22,25,.17)');g.addColorStop(1,'rgba(15,22,25,0)');c.fillStyle=g;c.fillRect(0,0,64,64);});
  const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
  material.onBeforeCompile=s=>{
   s.vertexShader='attribute float shadowOpacity;varying float vShadowOpacity;\n'+s.vertexShader;
   s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvShadowOpacity=shadowOpacity;');
   s.fragmentShader='varying float vShadowOpacity;\n'+s.fragmentShader;
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=vShadowOpacity;');
  };material.customProgramCacheKey=()=> 'pelloby-flat-contact-v1';
  this.mesh=new T.InstancedMesh(geometry,material,count*12);this.mesh.name='sombras-projetadas-jogadores';this.mesh.frustumCulled=false;this.mesh.renderOrder=2;
  this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);this.opacity.setUsage(T.DynamicDrawUsage);scene.add(this.mesh);
 }
 private project(bone:T.Bone,out:T.Vector3){const e=bone.matrixWorld.elements,h=Math.max(0,e[13]);return out.set(e[12]-h*this.sx,.009,e[14]-h*this.sz);}
 private stamp(id:number,x:number,z:number,width:number,length:number,angle:number,opacity:number){
  this.transform.position.set(x,.009,z);this.transform.rotation.set(0,angle,0);this.transform.scale.set(width,1,length);this.transform.updateMatrix();this.mesh.setMatrixAt(id,this.transform.matrix);this.opacity.setX(id,opacity);
 }
 update(player:PlayerModel,index:number){
  const root=player.root,rig=player.rig,scale=root.scale.x;root.updateMatrixWorld(true);let id=index*12;
  for(const [start,end,radius] of segments){
   this.project(rig[start],this.a);this.project(rig[end],this.b);const x=this.b.x-this.a.x,z=this.b.z-this.a.z;
   this.stamp(id++,(this.a.x+this.b.x)*.5,(this.a.z+this.b.z)*.5,radius*2*scale,Math.hypot(x,z)+radius*1.6*scale,Math.atan2(x,z),root.visible?V.contactShadows.bodyOpacity:0);
  }
  this.project(rig.head,this.a);this.stamp(id++,this.a.x-this.sx*.13*scale,this.a.z-this.sz*.13*scale,.29*scale,.34*scale,0,root.visible?V.contactShadows.bodyOpacity:0);
  for(const side of ['r','l']){
   const bone=rig[side+'-foot'],e=bone.matrixWorld.elements,h=Math.max(0,e[13]-.075*scale);
   this.stamp(id++,e[12],e[14],.22*scale,.36*scale,root.rotation.y,root.visible?V.contactShadows.footOpacity*Math.exp(-h*5):0);
  }
 }
 commit(){this.mesh.instanceMatrix.needsUpdate=true;this.opacity.needsUpdate=true;}
}
