import * as T from 'three';
import baseData from '../../assets/athlete-gameplay.json';
import type {AthleteLook} from './visual-config.ts';
import {clamp} from '../game/math.ts';
import {surfaceUV} from './player-surfaces.ts';
import {hairline} from './hair-geometry.ts';
export const smooth=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
export const humanData=baseData;
export function buildHuman(look:AthleteLook,boneIndices:Record<string,number>,joints:Record<string,T.Vector3>,build=1,source=baseData){
 const base=source;
 const g=new T.BufferGeometry(),pos=new Float32Array(base.positions),uv=new Float32Array(base.positions.length/3*2),colors:number[]=[],skinIds:number[]=[],skinWeights:number[]=[];
 for(let i=0;i<pos.length;i+=3){
  // The source morph also translates/stretches the entire body. Apply only its
  // local facial shape so mesh landmarks remain aligned with the fixed skeleton.
  const face=smooth(1.53,1.59,pos[i+1])*look.ancestry;
  let x=pos[i]+base.ancestry[i]*face,y=pos[i+1]+(base.ancestry[i+1]-.066)*face,z=pos[i+2]+base.ancestry[i+2]*face;
  const head=smooth(1.53,1.59,y),jaw=(1-smooth(1.64,1.71,y))*head;
  const bodyWidth=build*(1+(look.shoulders-1)*smooth(.96,1.28,y));x*=T.MathUtils.lerp(bodyWidth,1,head);
  x*=T.MathUtils.lerp(1,look.headWidth,head)*T.MathUtils.lerp(1,look.jaw,jaw*.7);y+=head*(y-1.68)*(look.faceLength-1);
  const nose=Math.exp(-Math.pow(x/.025,2)-Math.pow((y-1.665)/.032,2))*smooth(.13,.16,z);x*=T.MathUtils.lerp(1,look.noseWidth,nose);z+=nose*.03*(look.noseDepth-1);
  pos[i]=x;pos[i+1]=y;pos[i+2]=z;
  const lips=Math.exp(-Math.pow(x/.028,2)-Math.pow((y-1.626)/.009,2))*smooth(.13,.15,z),stubble=look.beard*smooth(1.59,1.615,y)*(1-smooth(1.65,1.675,y))*smooth(.06,.13,z)*(.35+Math.abs(x)*4),pore=.975+Math.sin(x*931+y*743+z*533)*.025;
  const fade=['cropped','coils','taper','braids'].includes(look.hair)?head*smooth(-.03,.004,y-hairline(look,x,z))*.46:0;
  const tattoo=look.tattoos&&Math.abs(x)>.28&&y>1.03&&y<1.36?(Math.pow(Math.max(0,Math.sin(y*137+x*91+Math.sin(z*57)*2.3)),8)*.29+Math.pow(Math.max(0,Math.sin(z*173-y*37+x*23)),12)*.22):0;
  colors.push(pore*(1-lips*.13-stubble*.35-tattoo-fade),pore*(1-lips*.3-stubble*.35-tattoo-fade),pore*(1-lips*.26-stubble*.35-tattoo-fade));
  const weights=new Map<number,number>(),add=(bone:string,w:number)=>{const id=boneIndices[bone];if(w>0)weights.set(id,(weights.get(id)??0)+w);};
  const side=x<0?'r':'l',p=new T.Vector3(x,y,z);
  if(y>1.535){const w=smooth(1.535,1.575,y);add('chest',1-w);add('head',w);}
  else if(Math.abs(x)>.225&&y>.92){
   const shoulder=joints[side+'-shoulder'],elbow=joints[side+'-elbow'],hand=joints[side+'-hand'],upper=elbow.clone().sub(shoulder),fore=hand.clone().sub(elbow),t=p.clone().sub(shoulder).dot(upper)/upper.lengthSq(),s=p.clone().sub(elbow).dot(fore)/fore.lengthSq(),e=smooth(.78,1.15,t),w=smooth(.82,1.06,s),sh=smooth(.215,.29,Math.abs(x));
   add('chest',1-sh);add(side+'-arm',sh*(1-e));add(side+'-forearm',sh*e*(1-w));add(side+'-hand',sh*e*w);
  }else if(y<.99){const h=1-smooth(.88,.995,y),k=smooth(.465,.57,y),a=1-smooth(.08,.16,y);add('pelvis',1-h);add(side+'-thigh',h*k);add(side+'-shin',h*(1-k)*(1-a));add(side+'-foot',h*(1-k)*a);}
  else{const c=smooth(1.16,1.36,y),s=smooth(1.0,1.15,y);add('pelvis',1-s);add('lumbar',s*(1-c));add('chest',s*c);}
  const ws=[...weights.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4),total=ws.reduce((s,e)=>s+e[1],0)||1;
  for(let n=0;n<4;n++){skinIds.push(ws[n]?.[0]??0);skinWeights.push((ws[n]?.[1]??0)/total);}
  uv[i/3*2]=.5+Math.atan2(x,z+.015)/(Math.PI*2);uv[i/3*2+1]=clamp((y-.965)/.56,0,1);
 }
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(base.indices);g.computeVertexNormals();
 const normals=g.getAttribute('normal'),sums=new Map<string,T.Vector3>();
 const key=(i:number)=>`${pos[i*3].toFixed(5)},${pos[i*3+1].toFixed(5)},${pos[i*3+2].toFixed(5)}`;
 for(let i=0;i<pos.length/3;i++){const n=sums.get(key(i))??new T.Vector3();n.add(new T.Vector3().fromBufferAttribute(normals,i));sums.set(key(i),n);}
 for(let i=0;i<pos.length/3;i++){const n=sums.get(key(i))!.clone().normalize();normals.setXYZ(i,n.x,n.y,n.z);}
 const region=(x:number,y:number,z:number)=>{
  if(y<.108)return 4;if(y<.435)return 3;if(y>=.73&&y<1.015&&Math.abs(x)<.31*build)return 2;
  const side=x<0?'r':'l',shoulder=joints[side+'-shoulder'],elbow=joints[side+'-elbow'],v=new T.Vector3(x,y,z),axis=elbow.clone().sub(shoulder),t=v.clone().sub(shoulder).dot(axis)/axis.lengthSq(),d=v.distanceTo(shoulder.clone().addScaledVector(axis,clamp(t,0,1)));
  const collar=1.54;
  if(y>=1.015&&y<collar&&(Math.abs(x)<.235*build*look.shoulders||(t<.64&&d<.12*build)))return Math.abs(x)>.235*build*look.shoulders?5:1;return 0;
 };
 const groups:number[][]=[[],[],[],[],[],[]];
 for(let i=0;i<base.indices.length;i+=3){const a=base.indices[i],b=base.indices[i+1],c=base.indices[i+2],r=region((pos[a*3]+pos[b*3]+pos[c*3])/3,(pos[a*3+1]+pos[b*3+1]+pos[c*3+1])/3,(pos[a*3+2]+pos[b*3+2]+pos[c*3+2])/3);groups[r].push(a,b,c);}
 const indices:number[]=[];for(let r=0;r<groups.length;r++){g.addGroup(indices.length,groups[r].length,r);for(const index of groups[r])indices.push(index);}g.setIndex(indices);
 for(let i=0;i<pos.length/3;i++){
  const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2],r=region(x,y,z);if(r===0)continue;
  const hem=1-smooth(1.015,1.12,y),ease=r===1?.015+hem*.009:r===5?.017:r===2?.024+(1-smooth(.73,.89,y))*.013:r===3?.004:.008;
  const fold=r===1||r===2||r===5?Math.sin(y*35+x*22)*Math.sin(x*32+z*29)*.002:0;
  pos[i*3]+=normals.getX(i)*(ease+fold);pos[i*3+1]+=normals.getY(i)*(ease+fold);pos[i*3+2]+=normals.getZ(i)*(ease+fold);
  // Less cling across the abdomen and groin; keep the clothing's outer contour.
  if(r===1&&Math.abs(x)<.18&&z>0)pos[i*3+2]+=.008*(1-smooth(1.17,1.36,y))*smooth(1.015,1.07,y);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIds,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeights,4));
 g.computeVertexNormals();
 // Split only material boundaries: avoids interpolating between separate atlas islands.
 const out=new T.BufferGeometry(),attrs:Record<string,number[]>={},remap=new Map<string,number>(),outIndex:number[]=[];
 for(const name of Object.keys(g.attributes))attrs[name]=[];
 for(const group of g.groups){const r=group.materialIndex!,start=outIndex.length;
  for(let j=group.start;j<group.start+group.count;j++){
   const id=g.index!.getX(j),key=id+':'+r;let n=remap.get(key);
   if(n===undefined){n=attrs.position.length/3;remap.set(key,n);
    for(const [name,a] of Object.entries(g.attributes))for(let k=0;k<a.itemSize;k++)attrs[name].push(a.getComponent(id,k));
    const [u,v]=surfaceUV(r===5?1:r,pos[id*3],pos[id*3+1],pos[id*3+2],uv[id*2],uv[id*2+1]);attrs.uv[n*2]=u;attrs.uv[n*2+1]=v;
    if(r===5){
     const side=pos[id*3]<0?'r':'l',s=joints[side+'-shoulder'],e=joints[side+'-elbow'],ax=e.x-s.x,ay=e.y-s.y,az=e.z-s.z,t=clamp(((pos[id*3]-s.x)*ax+(pos[id*3+1]-s.y)*ay+(pos[id*3+2]-s.z)*az)/(ax*ax+ay*ay+az*az),0,.64)/.64;
     const wrap=.5+Math.atan2(pos[id*3+2]-s.z,pos[id*3+1]-(s.y+(e.y-s.y)*t*.64))/(Math.PI*2);
     attrs.uv[n*2]=(388+wrap*120)/512;attrs.uv[n*2+1]=1-(420+t*55)/512;
    }
    if(r!==0)for(let k=0;k<3;k++)attrs.color[n*3+k]=1;
   }outIndex.push(n);
  }out.addGroup(start,outIndex.length-start,r);
 }
 // A narrow collar is part of the skinned body and shares its atlas/material.
 let rx=0,zMin=Infinity,zMax=-Infinity;
 for(let i=0;i<pos.length;i+=3)if(Math.abs(pos[i+1]-1.54)<.002&&Math.abs(pos[i])<.11){rx=Math.max(rx,Math.abs(pos[i]));zMin=Math.min(zMin,pos[i+2]);zMax=Math.max(zMax,pos[i+2]);}
 if(rx>.025&&zMax>zMin){
  const start=attrs.position.length/3,rz=(zMax-zMin)*.5,cz=(zMax+zMin)*.5,steps=24;
  for(let i=0;i<=steps;i++)for(let j=0;j<4;j++){
   const a=i/steps*Math.PI*2,b=j/4*Math.PI*2,rad=.0045,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
   attrs.position.push(ca*(rx+.001+rad*cb),1.54+rad*sb,cz+sa*(rz+.001+rad*cb));attrs.normal.push(ca*cb,sb,sa*cb);attrs.uv.push(.875,1-496/512);attrs.color.push(1,1,1);attrs.skinIndex.push(boneIndices.chest,boneIndices.head,0,0);attrs.skinWeight.push(.957,.043,0,0);
  }
  const begin=outIndex.length;for(let i=0;i<steps;i++)for(let j=0;j<4;j++){const a=start+i*4+j,b=start+i*4+(j+1)%4,c=start+(i+1)*4+j,d=start+(i+1)*4+(j+1)%4;outIndex.push(a,c,b,b,c,d);}out.addGroup(begin,outIndex.length-begin,6);
 }
 for(const [name,a] of Object.entries(g.attributes))out.setAttribute(name,name==='skinIndex'?new T.Uint16BufferAttribute(attrs[name],a.itemSize):new T.Float32BufferAttribute(attrs[name],a.itemSize));
 out.setIndex(outIndex);g.dispose();return out;
}
