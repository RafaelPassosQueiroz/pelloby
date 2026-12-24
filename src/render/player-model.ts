import * as T from 'three';
import {TEAMS} from '../config.ts';
import {VISUAL as V} from './visual-config.ts';
import {athleteAsset,athleteTexture} from './athlete-assets.ts';
import {AthleteAnimator,type VisualPlayer} from './athlete-animator.ts';
const faceMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.65});
const hairMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.86});

export class PlayerModel {
 root=new T.Group();body:T.SkinnedMesh;bones:T.Bone[]=[];rig:Record<string,T.Bone>={};joints:Record<string,T.Vector3>={};animator:AthleteAnimator;
 private lodGeometry:T.BufferGeometry[]=[];private lodLevel=-1;private facialDetail:T.SkinnedMesh;private faceGeometry:T.BufferGeometry[];
 private hair:{mesh:T.SkinnedMesh;geometries:T.BufferGeometry[]};
 constructor(team:number,slot:number){
  const athlete=TEAMS[team].players[slot],asset=athleteAsset(team,slot),keeper=slot===0;
  for(const [name,p] of Object.entries(asset.joints))this.joints[name]=new T.Vector3(...p as [number,number,number]);
  const make=(name:string,parent:string|null,joint:string)=>{
   const b=new T.Bone();b.name=name;b.position.copy(this.joints[joint]);if(parent){const pp=new T.Vector3();this.rig[parent].getWorldPosition(pp);b.position.sub(pp);this.rig[parent].add(b);}else this.root.add(b);
   this.bones.push(b);this.rig[name]=b;this.root.updateMatrixWorld(true);
  };
  make('pelvis',null,'pelvis');make('lumbar','pelvis','spine-3');make('chest','lumbar','spine-1');make('head','chest','neck');
  for(const s of ['r','l']){make(s+'-arm','chest',s+'-shoulder');make(s+'-forearm',s+'-arm',s+'-elbow');make(s+'-hand',s+'-forearm',s+'-hand');make(s+'-thigh','pelvis',s+'-upper-leg');make(s+'-shin',s+'-thigh',s+'-knee');make(s+'-foot',s+'-shin',s+'-ankle');}
  this.lodGeometry=asset.body;this.faceGeometry=asset.face;
  const materials=new T.MeshStandardMaterial({map:athleteTexture(team,slot),vertexColors:true,roughness:.83});
  // Distinct surface response from the existing atlas UVs, with no extra map or draw.
  materials.onBeforeCompile=s=>{
   s.vertexShader='varying vec2 vSurfaceUv;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSurfaceUv=uv;');
   s.fragmentShader='varying vec2 vSurfaceUv;\n'+s.fragmentShader;
   s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    float skinFace=(1.0-step(0.5,vSurfaceUv.x))*step(0.19,vSurfaceUv.y)*(1.0-step(0.5,vSurfaceUv.y));
    float skinLimbs=step(0.5,vSurfaceUv.x)*(1.0-step(0.75,vSurfaceUv.x))*step(0.39,vSurfaceUv.y)*(1.0-step(0.5,vSurfaceUv.y));
    float boot=(1.0-step(0.5,vSurfaceUv.x))*(1.0-step(0.1875,vSurfaceUv.y));
    roughnessFactor=mix(0.91,0.64,max(skinFace,skinLimbs));roughnessFactor=mix(roughnessFactor,0.57,boot);
   `);
  };materials.customProgramCacheKey=()=> 'pelloby-athlete-surfaces-v1';
  this.body=new T.SkinnedMesh(this.lodGeometry[0],materials);this.body.add(this.rig.pelvis);this.body.bind(new T.Skeleton(this.bones));this.body.boundingSphere=this.lodGeometry[0].boundingSphere!.clone();this.body.frustumCulled=true;this.body.castShadow=false;this.root.add(this.body);
  const hair=new T.SkinnedMesh(asset.hair[0],hairMaterial);hair.bind(this.body.skeleton,this.body.bindMatrix);this.root.add(hair);this.hair={mesh:hair,geometries:asset.hair};
  this.facialDetail=new T.SkinnedMesh(asset.face[0],faceMaterial);this.facialDetail.bind(this.body.skeleton,this.body.bindMatrix);this.root.add(this.facialDetail);
  this.root.scale.setScalar(athlete.height/1.8);
  if(keeper)this.gloves(team);this.animator=new AthleteAnimator(this.rig,this.joints,keeper);
 }
 private gloves(team:number){
  const geometry=new T.SphereGeometry(.052,8,6),material=new T.MeshStandardMaterial({color:team===0?'#e3d5b4':'#d7e8da',roughness:.73});
  for(const side of ['r','l']){const glove=new T.Mesh(geometry,material);glove.scale.set(.68,1.22,.45);glove.position.set(0,-.025,.015);this.rig[side+'-hand'].add(glove);}
 }
 update(p:VisualPlayer,dt:number,projectedHeight=80){
  this.animator.update(p,dt,this.root);
  this.facialDetail.visible=projectedHeight>40;
  let wanted=this.lodLevel;
  if(wanted<0)wanted=projectedHeight>=V.lod.highEnterPixels?0:projectedHeight>=V.lod.lowExitPixels?1:2;
  else if(wanted===0&&projectedHeight<V.lod.highExitPixels)wanted=projectedHeight<V.lod.lowEnterPixels?2:1;
  else if(wanted===1){if(projectedHeight>V.lod.highEnterPixels)wanted=0;else if(projectedHeight<V.lod.lowEnterPixels)wanted=2;}
  else if(wanted===2&&projectedHeight>V.lod.lowExitPixels)wanted=projectedHeight>V.lod.highEnterPixels?0:1;
  if(wanted!==this.lodLevel){this.lodLevel=wanted;this.body.geometry=this.lodGeometry[wanted];this.hair.mesh.geometry=this.hair.geometries[wanted];this.facialDetail.geometry=this.faceGeometry[wanted];}
 }
}
