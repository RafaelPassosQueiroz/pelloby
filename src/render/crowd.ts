import * as T from 'three';
import {humanData as data} from './human-geometry.ts';
import {VISUAL as V} from './visual-config.ts';
import {clamp} from '../game/math.ts';

export interface Spectator {x:number;y:number;z:number;angle:number;standing:boolean;}
/** The crowd uses clustered versions of the anatomical mesh, rather than stacked primitives. */
function spectatorGeometry(variant:number){
 const positions:number[]=[],colors:number[]=[],indices:number[]=[],lookup=new Map<string,number>();const remap:number[]=[];
 const skin=new T.Color(['#c5a184','#8e694b','#b58c69','#dec1a2','#72543d','#c39978','#c09c80','#957258'][variant%8]);
 const shirt=new T.Color(['#d3d0c4','#263448','#813e4a','#b6b3a6','#2d4963','#d9d8cc','#8d927c','#486079'][variant%8]);
 const pants=new T.Color(variant%3===0?'#9c9c8b':'#263039');
 const sitting=variant<6;
 for(let i=0;i<data.positions.length;i+=3){
  const ox=data.positions[i],oy=data.positions[i+1],oz=data.positions[i+2];let x=ox,y=oy,z=oz;
  if(oy>.99){y-=sitting?.43:0;
   if(Math.abs(ox)>.23&&oy<1.47){const side=Math.sign(ox),a=-side*(variant%3===0?.82:.62),px=ox-side*.194,py=oy-1.44;x=side*.194+px*Math.cos(a)-py*Math.sin(a);y=1.44+px*Math.sin(a)+py*Math.cos(a)-(sitting?.43:0);
    if(Math.abs(ox)>.35){const bend=(Math.abs(ox)-.35)/.2;z+=bend*(variant%3===0?.11:.06);x-=side*bend*.025;}
    if(variant===7){const xx=x-side*.194,yy=y-1.44;x=side*.194+xx*.35;y=1.44-yy*.85;z+=.07;}
   }
  }else if(sitting){
   if(oy>.52){const t=clamp((.965-oy)/.445,0,1);x=Math.sign(ox)*(.112+(Math.abs(ox)-.113)*.76);y=.535+(oz-.02)*.72;z=.028+t*.4;}
   else{y=oy+.035;z=.41+(oz-.03)*.8;}
  }
  // Tiny posture differences survive clustering but do not form a repeating grid.
  if(oy>1.5){x+=Math.sin(variant*1.8)*.015*(oy-1.5);z+=Math.cos(variant)*.015;}
  const head=oy>1.52,hair=oy>1.745&&oz<.13,hand=Math.abs(ox)>.48;
  const color=hair?new T.Color(variant%3===0?'#4a3b2c':'#251f1b'):head||hand?skin:oy>.98?shirt:oy<.11?new T.Color('#252b2a'):pants;
  const grid=head?.015:.033,key=[Math.round(x/grid),Math.round(y/grid),Math.round(z/grid),head?1:hand?2:oy>.98?3:4].join(',');let id=lookup.get(key);
  if(id===undefined){id=positions.length/3;lookup.set(key,id);positions.push(x,y,z);colors.push(color.r,color.g,color.b);}remap.push(id);
 }
 for(let i=0;i<data.indices.length;i+=3){const a=remap[data.indices[i]],b=remap[data.indices[i+1]],c=remap[data.indices[i+2]];if(a!==b&&a!==c&&b!==c)indices.push(a,b,c);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
export function createCrowd(parent:T.Group,spectators:Spectator[]){
 const time={value:0},energy={value:0};let seed=V.crowd.seed as number;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const batches:Spectator[][]=Array.from({length:8},()=>[]);for(const p of spectators){if(random()>V.crowd.fill)continue;const variant=p.standing?6+Math.floor(random()*2):Math.floor(random()*6);batches[variant].push(p);}
 const matrix=new T.Object3D();
 for(let v=0;v<8;v++){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.92});material.onBeforeCompile=s=>{
   s.uniforms.crowdTime=time;s.uniforms.crowdEnergy=energy;s.vertexShader='uniform float crowdTime;uniform float crowdEnergy;\n'+s.vertexShader;
   s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',/* glsl */`#include <begin_vertex>
    float seed=instanceMatrix[3].x*1.3+instanceMatrix[3].z*2.7;
    float torso=smoothstep(.6,1.35,position.y);
    transformed.x+=sin(crowdTime*(.7+fract(seed)*.5)+seed)*(.006+crowdEnergy*.02)*torso;
    transformed.y+=max(0.0,sin(crowdTime*4.0+seed))*.028*crowdEnergy*torso;
   `);
  };
  const list=batches[v],mesh=new T.InstancedMesh(spectatorGeometry(v),material,list.length);list.forEach((p,i)=>{
   const h=.93+random()*.14;matrix.position.set(p.x+(random()-.5)*.075,p.y,p.z+(random()-.5)*.05);matrix.rotation.set(0,p.angle+(random()-.5)*.14,0);matrix.scale.set(h*(.9+random()*.18),h,h);matrix.updateMatrix();mesh.setMatrixAt(i,matrix.matrix);mesh.setColorAt(i,new T.Color().setScalar(.83+random()*.27));
  });mesh.receiveShadow=true;mesh.castShadow=false;parent.add(mesh);
 }
 return {update:(elapsed:number,cheer:number,dt:number)=>{time.value=elapsed;energy.value=T.MathUtils.lerp(energy.value,cheer,1-Math.exp(-dt*4));}};
}
