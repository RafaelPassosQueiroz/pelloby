import * as T from 'three';
import {CONFIG as C,TEAMS} from '../config.ts';
import {ATHLETE_LOOKS,VISUAL as V} from './visual-config.ts';
import {buildHuman,humanData as data,smooth} from './human-geometry.ts';
import {jerseyTexture} from './textures.ts';
import {AthleteAnimator,type VisualPlayer} from './athlete-animator.ts';
import {lightweightGeometry} from './lightweight-geometry.ts';

export class PlayerModel {
 root=new T.Group();body:T.SkinnedMesh;bones:T.Bone[]=[];rig:Record<string,T.Bone>={};joints:Record<string,T.Vector3>={};animator:AthleteAnimator;
 private lodGeometry:T.BufferGeometry[]=[];private lodLevel=-1;
 constructor(team:number,slot:number){
  const athlete=TEAMS[team].players[slot],look=ATHLETE_LOOKS[team][slot],keeper=slot===0;
  for(const [name,p] of Object.entries(data.joints)){const width=athlete.build*(1+(look.shoulders-1)*smooth(.96,1.28,p[1])),weight=1-smooth(1.53,1.59,p[1]);this.joints[name]=new T.Vector3(p[0]*T.MathUtils.lerp(1,width,weight),p[1],p[2]);}
  const make=(name:string,parent:string|null,joint:string)=>{
   const b=new T.Bone();b.name=name;b.position.copy(this.joints[joint]);if(parent){const pp=new T.Vector3();this.rig[parent].getWorldPosition(pp);b.position.sub(pp);this.rig[parent].add(b);}else this.root.add(b);
   this.bones.push(b);this.rig[name]=b;this.root.updateMatrixWorld(true);
  };
  make('pelvis',null,'pelvis');make('lumbar','pelvis','spine-3');make('chest','lumbar','spine-1');make('head','chest','neck');
  for(const s of ['r','l']){make(s+'-arm','chest',s+'-shoulder');make(s+'-forearm',s+'-arm',s+'-elbow');make(s+'-hand',s+'-forearm',s+'-hand');make(s+'-thigh','pelvis',s+'-upper-leg');make(s+'-shin',s+'-thigh',s+'-knee');make(s+'-foot',s+'-shin',s+'-ankle');}
  const original=buildHuman(look,Object.fromEntries(this.bones.map((b,i)=>[b.name,i])),this.joints,athlete.build);
  this.createHead(team,slot,original.getAttribute('position'));
  original.computeBoundingSphere();
  this.lodGeometry=[original,lightweightGeometry(original,V.lod.midBodyCell,V.lod.midHeadCell),lightweightGeometry(original,V.lod.lowBodyCell,V.lod.lowHeadCell)];
  const materials=[
   new T.MeshStandardMaterial({color:athlete.skin,vertexColors:true,roughness:.9}),
   new T.MeshStandardMaterial({map:jerseyTexture(team,slot),roughness:.82}),
   new T.MeshStandardMaterial({color:keeper?TEAMS[team].keeper:team===0?'#dededc':'#142652',roughness:.84}),
   new T.MeshStandardMaterial({color:team===0?'#e2e1d8':'#1b315e',roughness:.8}),
   new T.MeshStandardMaterial({color:look.boot,roughness:.55})
  ];
  this.body=new T.SkinnedMesh(this.lodGeometry[0],materials);this.body.add(this.rig.pelvis);this.body.bind(new T.Skeleton(this.bones));this.body.boundingSphere=this.lodGeometry[0].boundingSphere!.clone();this.body.frustumCulled=true;this.body.castShadow=false;this.root.add(this.body);
  this.root.scale.setScalar(athlete.height/1.8);
  if(keeper)this.gloves(team);this.animator=new AthleteAnimator(this.rig,this.joints,keeper);
 }
 private createHead(team:number,slot:number,positions:T.BufferAttribute|T.InterleavedBufferAttribute){
  const athlete=TEAMS[team].players[slot],look=ATHLETE_LOOKS[team][slot],origin=this.joints.neck,hp:number[]=[],hi:number[]=[],hc:number[]=[],lookup=new Map<number,number>(),hairColor=new T.Color(athlete.hair),tip=new T.Color(look.tips??athlete.hair);
  const hairline=(x:number,z:number)=>1.685+Math.cos(Math.atan2(x,z-.045))*.045+(look.hair==='quiff'?.008:0)-(look.hair==='fringe'?smooth(.05,.14,z)*.027:0);
  for(let n=0;n<data.indices.length;n+=3){const ids=data.indices.slice(n,n+3);if(!ids.every(i=>positions.getY(i)>hairline(positions.getX(i),positions.getZ(i))))continue;
   for(const id of ids){let i=lookup.get(id);if(i===undefined){i=hp.length/3;lookup.set(id,i);const x=positions.getX(id),y=positions.getY(id),z=positions.getZ(id),top=smooth(1.71,1.79,y);let h=look.hairHeight*top;
    const curl=(Math.sin(x*390+z*91)*Math.sin(z*313+y*91)+Math.sin(x*171-y*281))*.0025;
    if(look.hair==='coils'||look.hair==='taper')h+=curl*1.8*top;
    if(look.hair==='braids')h+=Math.pow(Math.max(0,Math.cos(x*240+Math.sin(z*20)*.45)),3)*.009*top;
    if(look.hair==='quiff')h*=.6+smooth(.04,.13,z)*.65;
    if(look.hair==='parted')h*=.7+Math.sin(x*30)*.25;
    if(look.hair==='fringe')h+=curl*2.5+smooth(.07,.14,z)*.009;
    hp.push(x-origin.x+Math.sign(x)*.002,y-origin.y+.003+h,z-origin.z+Math.sign(z-.045)*.002);
    const col=hairColor.clone().lerp(tip,look.tips?top*.6:0).multiplyScalar(.85+(Math.sin(x*827+z*737)*.5+.5)*.25);hc.push(col.r,col.g,col.b);
   }hi.push(i);}
  }
  const hg=new T.BufferGeometry();hg.setAttribute('position',new T.Float32BufferAttribute(hp,3));hg.setAttribute('color',new T.Float32BufferAttribute(hc,3));hg.setIndex(hi);hg.computeVertexNormals();
  const hair=new T.Mesh(hg,new T.MeshStandardMaterial({vertexColors:true,roughness:.88}));hair.castShadow=false;this.rig.head.add(hair);
 }
 private gloves(team:number){
  const geometry=new T.SphereGeometry(.052,8,6),material=new T.MeshStandardMaterial({color:team===0?'#e3d5b4':'#d7e8da',roughness:.73});
  for(const side of ['r','l']){const glove=new T.Mesh(geometry,material);glove.scale.set(.68,1.22,.45);glove.position.set(0,-.025,.015);this.rig[side+'-hand'].add(glove);}
 }
 update(p:VisualPlayer,dt:number,projectedHeight=80){
  this.animator.update(p,dt,this.root);
  let wanted=this.lodLevel;
  if(wanted<0)wanted=projectedHeight>=V.lod.highEnterPixels?0:projectedHeight>=V.lod.lowExitPixels?1:2;
  else if(wanted===0&&projectedHeight<V.lod.highExitPixels)wanted=projectedHeight<V.lod.lowEnterPixels?2:1;
  else if(wanted===1){if(projectedHeight>V.lod.highEnterPixels)wanted=0;else if(projectedHeight<V.lod.lowEnterPixels)wanted=2;}
  else if(wanted===2&&projectedHeight>V.lod.lowExitPixels)wanted=projectedHeight>V.lod.highEnterPixels?0:1;
  if(wanted!==this.lodLevel){this.lodLevel=wanted;this.body.geometry=this.lodGeometry[wanted];}
 }
}
