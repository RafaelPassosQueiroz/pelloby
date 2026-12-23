import * as T from 'three';
import base from '../../assets/athlete-gameplay.json';
import type {AthleteLook} from './visual-config.ts';
import {clamp} from '../game/math.ts';
export const smooth=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
export const humanData=base;
export function buildHuman(look:AthleteLook,boneIndices:Record<string,number>,joints:Record<string,T.Vector3>,build=1){
 const g=new T.BufferGeometry(),pos=new Float32Array(base.positions),uv=new Float32Array(base.positions.length/3*2),colors:number[]=[],skinIds:number[]=[],skinWeights:number[]=[];
 for(let i=0;i<pos.length;i+=3){
  let x=pos[i]+base.ancestry[i]*look.ancestry,y=pos[i+1]+base.ancestry[i+1]*look.ancestry,z=pos[i+2]+base.ancestry[i+2]*look.ancestry;
  const head=smooth(1.53,1.59,y),jaw=(1-smooth(1.64,1.71,y))*head;
  const bodyWidth=build*(1+(look.shoulders-1)*smooth(.96,1.28,y));x*=T.MathUtils.lerp(bodyWidth,1,head);
  x*=T.MathUtils.lerp(1,look.headWidth,head)*T.MathUtils.lerp(1,look.jaw,jaw*.7);y+=head*(y-1.68)*(look.faceLength-1);
  const nose=Math.exp(-Math.pow(x/.025,2)-Math.pow((y-1.665)/.032,2))*smooth(.13,.16,z);x*=T.MathUtils.lerp(1,look.noseWidth,nose);z+=nose*.03*(look.noseDepth-1);
  pos[i]=x;pos[i+1]=y;pos[i+2]=z;
  const lips=Math.exp(-Math.pow(x/.028,2)-Math.pow((y-1.626)/.009,2))*smooth(.13,.15,z),stubble=look.beard*smooth(1.59,1.615,y)*(1-smooth(1.65,1.675,y))*smooth(.06,.13,z)*(.35+Math.abs(x)*4),pore=.975+Math.sin(x*931+y*743+z*533)*.025;
  const tattoo=look.tattoos&&Math.abs(x)>.28&&y>1.03&&y<1.36?(Math.pow(Math.max(0,Math.sin(y*137+x*91+Math.sin(z*57)*2.3)),8)*.29+Math.pow(Math.max(0,Math.sin(z*173-y*37+x*23)),12)*.22):0;
  colors.push(pore*(1-lips*.13-stubble*.35-tattoo),pore*(1-lips*.3-stubble*.35-tattoo),pore*(1-lips*.26-stubble*.35-tattoo));
  const weights=new Map<number,number>(),add=(bone:string,w:number)=>{const id=boneIndices[bone];if(w>0)weights.set(id,(weights.get(id)??0)+w);};
  const side=x<0?'r':'l',p=new T.Vector3(x,y,z);
  if(y>1.535){const w=smooth(1.535,1.575,y);add('chest',1-w);add('head',w);}
  else if(Math.abs(x)>.225&&y>1.0){
   const shoulder=joints[side+'-shoulder'],elbow=joints[side+'-elbow'],hand=joints[side+'-hand'],upper=elbow.clone().sub(shoulder),fore=hand.clone().sub(elbow),t=p.clone().sub(shoulder).dot(upper)/upper.lengthSq(),s=p.clone().sub(elbow).dot(fore)/fore.lengthSq(),e=smooth(.78,1.15,t),w=smooth(.82,1.06,s),sh=smooth(.215,.29,Math.abs(x));
   add('chest',1-sh);add(side+'-arm',sh*(1-e));add(side+'-forearm',sh*e*(1-w));add(side+'-hand',sh*e*w);
  }else if(y<.99){const h=1-smooth(.88,.995,y),k=smooth(.465,.57,y),a=1-smooth(.08,.16,y);add('pelvis',1-h);add(side+'-thigh',h*k);add(side+'-shin',h*(1-k)*(1-a));add(side+'-foot',h*(1-k)*a);}
  else{const c=smooth(1.16,1.36,y),s=smooth(1.0,1.15,y);add('pelvis',1-s);add('lumbar',s*(1-c));add('chest',s*c);}
  const ws=[...weights.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4),total=ws.reduce((s,e)=>s+e[1],0)||1;
  for(let n=0;n<4;n++){skinIds.push(ws[n]?.[0]??0);skinWeights.push((ws[n]?.[1]??0)/total);}
  if(y>.96&&y<1.54){uv[i/3*2]=.5+Math.atan2(x,z+.015)/(Math.PI*2);uv[i/3*2+1]=clamp((y-.965)/.56,0,1);}
 }
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(base.indices);g.computeVertexNormals();
 const normals=g.getAttribute('normal'),sums=new Map<string,T.Vector3>();
 const key=(i:number)=>`${pos[i*3].toFixed(5)},${pos[i*3+1].toFixed(5)},${pos[i*3+2].toFixed(5)}`;
 for(let i=0;i<pos.length/3;i++){const n=sums.get(key(i))??new T.Vector3();n.add(new T.Vector3().fromBufferAttribute(normals,i));sums.set(key(i),n);}
 for(let i=0;i<pos.length/3;i++){const n=sums.get(key(i))!.clone().normalize();normals.setXYZ(i,n.x,n.y,n.z);}
 const region=(x:number,y:number,z:number)=>{
  if(y<.108)return 4;if(y<.435)return 3;if(y>.71&&y<1.015&&Math.abs(x)<.285)return 2;
  const side=x<0?'r':'l',shoulder=joints[side+'-shoulder'],elbow=joints[side+'-elbow'],v=new T.Vector3(x,y,z),axis=elbow.clone().sub(shoulder),t=v.clone().sub(shoulder).dot(axis)/axis.lengthSq(),d=v.distanceTo(shoulder.clone().addScaledVector(axis,clamp(t,0,1)));
  if(y>.998&&y<1.515&&(Math.abs(x)<.215*build*look.shoulders||(t<.64&&d<.108*build)))return 1;return 0;
 };
 const groups:number[][]=[[],[],[],[],[]];
 for(let i=0;i<base.indices.length;i+=3){const a=base.indices[i],b=base.indices[i+1],c=base.indices[i+2],r=region((pos[a*3]+pos[b*3]+pos[c*3])/3,(pos[a*3+1]+pos[b*3+1]+pos[c*3+1])/3,(pos[a*3+2]+pos[b*3+2]+pos[c*3+2])/3);groups[r].push(a,b,c);}
 const indices:number[]=[];for(let r=0;r<5;r++){g.addGroup(indices.length,groups[r].length,r);for(const index of groups[r])indices.push(index);}g.setIndex(indices);
 for(let i=0;i<pos.length/3;i++){const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2],r=region(x,y,z);if(r===0)continue;const ease=r===1?.017:r===2?.025:r===3?.004:.008,fold=r===1||r===2?Math.sin(y*92+x*31)*Math.sin(x*55+z*41)*.0025:0;pos[i*3]+=normals.getX(i)*(ease+fold);pos[i*3+1]+=normals.getY(i)*(ease+fold);pos[i*3+2]+=normals.getZ(i)*(ease+fold);}
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIds,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeights,4));return g;
}
