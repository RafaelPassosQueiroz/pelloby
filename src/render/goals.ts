import * as T from 'three';
import {canvasTexture} from './textures.ts';
export function createGoals(parent:T.Group){
 const white=new T.MeshPhysicalMaterial({color:'#dddcd1',metalness:.08,roughness:.28,clearcoat:.3}),steel=new T.MeshStandardMaterial({color:'#939e99',metalness:.65,roughness:.45});
 const netMap=canvasTexture(256,256,c=>{c.clearRect(0,0,256,256);c.strokeStyle='#d2d3bf';c.lineWidth=1.8;for(let i=0;i<=256;i+=64){c.beginPath();c.moveTo(i,0);c.lineTo(i,256);c.moveTo(0,i);c.lineTo(256,i);c.stroke();}c.fillStyle='#c2c8b3';for(let x=0;x<=256;x+=64)for(let y=0;y<=256;y+=64)c.fillRect(x-1.5,y-1.5,3,3);});
 netMap.wrapS=netMap.wrapT=T.RepeatWrapping;netMap.anisotropy=8;
 const netMaterial=new T.MeshStandardMaterial({map:netMap,roughness:.94,transparent:true,opacity:.74,alphaTest:.06,side:T.DoubleSide,depthWrite:false});
 const groups:T.Group[]=[],nets:{geometry:T.BufferGeometry;base:Float32Array;side:number}[]=[];
 const bar=(group:T.Group,a:T.Vector3,b:T.Vector3,r:number,material:T.Material)=>{const axis=b.clone().sub(a),mesh=new T.Mesh(new T.CylinderGeometry(r,r,axis.length(),16),material);mesh.position.copy(a).lerp(b,.5);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);};
 for(const side of [-1,1]){
  const group=new T.Group();groups.push(group);parent.add(group);const x=side*20,back=side*21.5,w=2.25,h=2.2;
  for(const z of [-w,w]){
   bar(group,new T.Vector3(x,.01,z),new T.Vector3(x,h,z),.055,white);bar(group,new T.Vector3(x,h,z),new T.Vector3(back,h*.83,z),.023,steel);bar(group,new T.Vector3(back,.02,z),new T.Vector3(back,h*.83,z),.022,steel);bar(group,new T.Vector3(x,.04,z),new T.Vector3(back,.04,z),.021,steel);
   const mount=new T.Mesh(new T.BoxGeometry(.22,.014,.23),steel);mount.position.set(x,.012,z);group.add(mount);
  }
  bar(group,new T.Vector3(x,h,-w),new T.Vector3(x,h,w),.055,white);bar(group,new T.Vector3(back,.035,-w),new T.Vector3(back,.035,w),.018,steel);
  const netSurface=(width:number,height:number,position:(u:number,v:number)=>T.Vector3)=>{
   const geometry=new T.PlaneGeometry(width,height,32,20),pos=geometry.getAttribute('position'),uv=geometry.getAttribute('uv');for(let i=0;i<pos.count;i++){const p=position(uv.getX(i),uv.getY(i));pos.setXYZ(i,p.x,p.y,p.z);uv.setXY(i,uv.getX(i)*width/.256,uv.getY(i)*height/.256);}geometry.computeVertexNormals();
   const mesh=new T.Mesh(geometry,netMaterial);mesh.receiveShadow=true;mesh.frustumCulled=false;group.add(mesh);nets.push({geometry,base:new Float32Array(pos.array as Float32Array),side});
  };
  netSurface(4.5,h*.83,(u,v)=>new T.Vector3(back+side*.06*Math.sin(u*Math.PI)*Math.sin(v*Math.PI),v*h*.83,(u-.5)*4.5));
  netSurface(4.5,1.5,(u,v)=>new T.Vector3(x+(back-x)*v,h-h*.17*v-.035*Math.sin(v*Math.PI),(u-.5)*4.5));
  for(const s of [-1,1])netSurface(1.5,h,(u,v)=>new T.Vector3(x+(back-x)*u,v*(h-h*.17*u),s*w+s*.025*Math.sin(u*Math.PI)*Math.sin(v*Math.PI)));
 }
 let impactTime=-100,impactSide=1;return {groups,impact:(time:number,side:number)=>{impactTime=time;impactSide=side;},update:(time:number)=>{
  const t=time-impactTime;if(t>2.5)return;for(const net of nets){if(net.side!==impactSide)continue;const p=net.geometry.getAttribute('position');for(let i=0;i<p.count;i++){const x=net.base[i*3],y=net.base[i*3+1],z=net.base[i*3+2],amplitude=Math.sin(Math.max(0,t)*15-z*2)*Math.exp(-Math.max(0,t)*2.7)*.14*Math.sin(y/2.2*Math.PI);p.setXYZ(i,x+net.side*amplitude,y,z);}p.needsUpdate=true;}
 }};
}
