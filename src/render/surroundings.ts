import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {canvasTexture} from './textures.ts';

export function createSurroundings(parent:T.Group){
 let seed=147;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};const dummy=new T.Object3D();
 const pavement=canvasTexture(512,512,c=>{c.fillStyle='#99988b';c.fillRect(0,0,512,512);for(let y=0;y<512;y+=32)for(let x=0;x<512;x+=64){c.strokeStyle='#6d746a';c.lineWidth=1;c.strokeRect(x+(y%64?32:0),y,64,32);}for(let i=0;i<15000;i++){c.fillStyle=rand()>.5?'#ffffff0c':'#1820140c';c.fillRect(rand()*512,rand()*512,1,1);}});pavement.wrapS=pavement.wrapT=T.RepeatWrapping;pavement.repeat.set(16,14);
 const apron=new T.Mesh(new T.PlaneGeometry(70,58),new T.MeshStandardMaterial({map:pavement,roughness:.95}));apron.rotation.x=-Math.PI/2;apron.position.y=-.025;apron.receiveShadow=true;parent.add(apron);
 const terrain=new T.Mesh(new T.PlaneGeometry(600,600,32,32),new T.MeshStandardMaterial({color:'#777c58',roughness:1}));terrain.rotation.x=-Math.PI/2;terrain.position.y=-.15;parent.add(terrain);
 const concrete=new T.MeshStandardMaterial({color:'#a3a493',roughness:.94});
 const rail=new T.MeshStandardMaterial({color:'#354641',metalness:.55,roughness:.64});
 // Perimeter wall and pedestrian paths anchor the arena in a neighbourhood.
 for(const s of [-1,1]){const wall=new T.Mesh(new T.BoxGeometry(72,1.6,.24),concrete);wall.position.set(0,.8,s*29);wall.receiveShadow=true;parent.add(wall);}
 const buildingWalls:T.BufferGeometry[]=[],buildingColors:number[]=[];const windows:T.Matrix4[]=[];
 for(let i=0;i<22;i++){
  const side=i<12?0:i<17?-1:1,x=side===0?(i-5.5)*13:side*(45+rand()*12),z=side===0?-47-rand()*20:(i%5-2)*15,w=7+rand()*6,d=7+rand()*6,h=6+rand()*11;
  const geometry=new T.BoxGeometry(w,h,d);geometry.translate(x,h/2,z);const col=new T.Color(['#c4b59c','#bdbba8','#bba18b','#aeb2a3','#d3c6ae'][i%5]);const colors=[];for(let j=0;j<geometry.getAttribute('position').count;j++)colors.push(col.r,col.g,col.b);geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));buildingWalls.push(geometry);
  // Recessed window strips have varied widths and dark, reflective glazing.
  for(let floor=0;floor<Math.floor(h/2.6);floor++)for(let col=0;col<Math.floor(w/2);col++){dummy.position.set(x-w/2+1.2+col*2,floor*2.6+1.5,z+d/2+.025);dummy.rotation.set(0,0,0);dummy.scale.set(.85+rand()*.22,1.05,.08);dummy.updateMatrix();windows.push(dummy.matrix.clone());}
  const roof=new T.Mesh(new T.BoxGeometry(w+.35,.22,d+.35),new T.MeshStandardMaterial({color:i%3===0?'#8d634c':'#8e8f7e',roughness:.9}));roof.position.set(x,h+.08,z);parent.add(roof);
  if(i%3===0){const enclosure=new T.Mesh(new T.BoxGeometry(w*.55,1.1,d*.4),concrete);enclosure.position.set(x,h+.7,z);parent.add(enclosure);}
 }
 const buildings=new T.Mesh(mergeGeometries(buildingWalls)!,new T.MeshStandardMaterial({vertexColors:true,roughness:.93}));parent.add(buildings);
 const glass=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshPhysicalMaterial({color:'#3d5556',roughness:.25,metalness:.3}),windows.length);windows.forEach((m,i)=>glass.setMatrixAt(i,m));parent.add(glass);
 // Trees with branched trunks and many irregular foliage clusters, not isolated green balls.
 const trees:{x:number;z:number;height:number;width:number}[]=[];
 for(let i=0;i<64;i++){const a=i/64*Math.PI*2;trees.push({x:Math.cos(a)*(38+rand()*22),z:Math.sin(a)*(35+rand()*21),height:6+rand()*7,width:2.5+rand()*2.5});}
 const trunks=new T.InstancedMesh(new T.CylinderGeometry(.11,.2,1,7),new T.MeshStandardMaterial({color:'#625d47',roughness:1}),trees.length);
 const leafGeometry=new T.IcosahedronGeometry(1,1),lp=leafGeometry.getAttribute('position');for(let i=0;i<lp.count;i++){const v=new T.Vector3().fromBufferAttribute(lp,i).multiplyScalar(.82+rand()*.3);lp.setXYZ(i,v.x,v.y,v.z);}leafGeometry.computeVertexNormals();
 const foliage=new T.InstancedMesh(leafGeometry,new T.MeshStandardMaterial({color:'#ffffff',roughness:1}),trees.length*28);
 trees.forEach((t,i)=>{dummy.position.set(t.x,t.height*.4,t.z);dummy.rotation.set(0,0,0);dummy.scale.set(1,t.height*.8,1);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);
  for(let k=0;k<28;k++){const a=rand()*Math.PI*2,r=Math.sqrt(rand())*t.width;dummy.position.set(t.x+Math.cos(a)*r,t.height*(.66+rand()*.28),t.z+Math.sin(a)*r);dummy.rotation.set(rand(),rand(),rand());const size=.7+rand()*.9;dummy.scale.set(size,size*.75,size);dummy.updateMatrix();foliage.setMatrixAt(i*28+k,dummy.matrix);foliage.setColorAt(i*28+k,new T.Color().setHSL(.22+rand()*.045,.18+rand()*.2,.19+rand()*.09));}
 });parent.add(trunks,foliage);
 // Low hills and a layered treeline soften the horizon without crowding the stadium.
 for(let i=0;i<9;i++){const hill=new T.Mesh(new T.SphereGeometry(1,24,12),new T.MeshStandardMaterial({color:new T.Color().setHSL(.21,.13,.4+i*.008),roughness:1}));hill.position.set((i-4)*58,-16,-155-rand()*35);hill.scale.set(65+rand()*35,23+rand()*18,35+rand()*20);parent.add(hill);}
 // Small perimeter fixtures: drainage grates, pedestrian lights and exterior fence.
 const fenceParts:T.BufferGeometry[]=[];for(let x=-34;x<=34;x+=2){const p=new T.BoxGeometry(.035,1.1,.035);p.translate(x,1.8,-29);fenceParts.push(p);}for(const y of [1.4,2.2]){const p=new T.BoxGeometry(68,.03,.03);p.translate(0,y,-29);fenceParts.push(p);}parent.add(new T.Mesh(mergeGeometries(fenceParts)!,rail));
 for(const x of [-31,31])for(const z of [-22,0,22]){const pole=new T.Mesh(new T.CylinderGeometry(.045,.07,4.5,7),rail);pole.position.set(x,2.25,z);parent.add(pole);const lamp=new T.Mesh(new T.BoxGeometry(.5,.12,.8),new T.MeshStandardMaterial({color:'#c9c8b6',roughness:.45}));lamp.position.set(x,4.5,z);parent.add(lamp);}
}
