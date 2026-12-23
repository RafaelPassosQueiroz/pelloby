import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CONFIG as C} from '../config.ts';
import {canvasTexture} from './textures.ts';

/** Apenas piso, campo, gols e postes. Toda a geometria é estática. */
export function createCourtyard(scene:T.Scene){
 const group=new T.Group();group.name='patio';scene.add(group);
 let seed=147;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const concrete=canvasTexture(256,256,c=>{
  c.fillStyle='#99988b';c.fillRect(0,0,256,256);
  c.strokeStyle='#7c8076';c.lineWidth=.6;for(let y=0;y<256;y+=32)for(let x=0;x<256;x+=64)c.strokeRect(x+(y%64?32:0),y,64,32);
  for(let i=0;i<6000;i++){c.fillStyle=i%2?'#ffffff0c':'#1820140c';c.fillRect(random()*256,random()*256,1,1);}
 });concrete.wrapS=concrete.wrapT=T.RepeatWrapping;concrete.repeat.set(96,96);concrete.anisotropy=2;
 const floor=new T.Mesh(new T.PlaneGeometry(600,600),new T.MeshLambertMaterial({map:concrete}));floor.rotation.x=-Math.PI/2;floor.position.y=-.025;group.add(floor);
 const length=C.pitch.length,width=C.pitch.width;
 const pitchMap=canvasTexture(1024,640,c=>{
  c.fillStyle='#49763d';c.fillRect(0,0,1024,640);
  for(let i=0;i<10;i++){c.fillStyle=i%2?'#ffffff04':'#152a1205';c.fillRect(i*102.4,0,102.4,640);}
  for(let i=0;i<32000;i++){c.fillStyle=i%2?'#d7d7a316':'#10231013';c.fillRect(random()*1024,random()*640,1,1+random()*2);}
  c.save();c.scale(1024/length,640/width);c.translate(length/2,width/2);c.strokeStyle='#e1e5ce';c.fillStyle='#e1e5ce';c.lineWidth=.075;
  c.strokeRect(-length/2+.04,-width/2+.04,length-.08,width-.08);
  const line=(x:number,z:number,xx:number,zz:number)=>{c.beginPath();c.moveTo(x,z);c.lineTo(xx,zz);c.stroke();};
  const circle=(x:number,z:number,r:number,a=0,b=Math.PI*2)=>{c.beginPath();c.arc(x,z,r,a,b);c.stroke();};
  const spot=(x:number,z:number)=>{c.beginPath();c.arc(x,z,.075,0,Math.PI*2);c.fill();};
  line(0,-width/2,0,width/2);circle(0,0,3);spot(0,0);
  for(const s of [-1,1]){
   const x=s*length/2,inside=x-s*C.pitch.areaDepth,z=C.pitch.areaWidth/2;
   line(x,-z,inside,-z);line(inside,-z,inside,z);line(inside,z,x,z);
   const small=x-s*2.2;line(x,-3.25,small,-3.25);line(small,-3.25,small,3.25);line(small,3.25,x,3.25);
   spot(x-s*C.pitch.penaltyDistance,0);circle(inside,0,2.2,s>0?Math.PI/2:-Math.PI/2,s>0?Math.PI*1.5:Math.PI/2);
  }c.restore();
 });pitchMap.anisotropy=4;
 const pitch=new T.Mesh(new T.PlaneGeometry(length,width),new T.MeshLambertMaterial({map:pitchMap}));pitch.name='campo-plano';pitch.rotation.x=-Math.PI/2;pitch.position.y=-.005;group.add(pitch);
 const polePositions=[[-23,-16],[-23,16],[23,-16],[23,16],[0,-16],[0,16]];
 const poles=new T.InstancedMesh(new T.CylinderGeometry(.055,.095,6.5,6),new T.MeshLambertMaterial({color:'#68736e'}),polePositions.length);
 const lamps=new T.InstancedMesh(new T.BoxGeometry(.5,.18,.3),new T.MeshLambertMaterial({color:'#d2d2c7'}),polePositions.length),dummy=new T.Object3D();
 polePositions.forEach(([x,z],i)=>{dummy.position.set(x,3.25,z);dummy.updateMatrix();poles.setMatrixAt(i,dummy.matrix);dummy.position.y=6.53;dummy.updateMatrix();lamps.setMatrixAt(i,dummy.matrix);});group.add(poles,lamps);
 const bars:T.BufferGeometry[]=[],net:number[]=[];
 const bar=(a:T.Vector3,b:T.Vector3,r:number)=>{const axis=b.clone().sub(a),g=new T.CylinderGeometry(r,r,axis.length(),8);g.applyMatrix4(new T.Matrix4().compose(a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()),new T.Vector3(1,1,1)));bars.push(g);};
 const thread=(a:number[],b:number[])=>net.push(...a,...b);
 for(const s of [-1,1]){
  const x=s*length/2,back=x+s*C.pitch.goalDepth,w=C.pitch.goalWidth/2,h=C.pitch.goalHeight;
  for(const z of [-w,w]){bar(new T.Vector3(x,0,z),new T.Vector3(x,h,z),.055);bar(new T.Vector3(x,h,z),new T.Vector3(back,h*.83,z),.025);bar(new T.Vector3(back,0,z),new T.Vector3(back,h*.83,z),.025);bar(new T.Vector3(x,.025,z),new T.Vector3(back,.025,z),.02);}
  bar(new T.Vector3(x,h,-w),new T.Vector3(x,h,w),.055);
  for(let i=0;i<=30;i++){const z=-w+2*w*i/30;thread([back,0,z],[back,h*.83,z]);thread([x,h,z],[back,h*.83,z]);}
  for(let i=0;i<=12;i++){const y=h*.83*i/12;thread([back,y,-w],[back,y,w]);for(const z of [-w,w])thread([x,h*i/12,z],[back,y,z]);}
  for(let i=0;i<=10;i++){const xx=x+(back-x)*i/10,hh=h-h*.17*i/10;for(const z of [-w,w])thread([xx,0,z],[xx,hh,z]);thread([xx,hh,-w],[xx,hh,w]);}
 }
 group.add(new T.Mesh(mergeGeometries(bars)!,new T.MeshLambertMaterial({color:'#e3e3d6'})));
 const netGeometry=new T.BufferGeometry();netGeometry.setAttribute('position',new T.Float32BufferAttribute(net,3));group.add(new T.LineSegments(netGeometry,new T.LineBasicMaterial({color:'#ccd2c3',transparent:true,opacity:.43,depthWrite:false})));
 return {group};
}
