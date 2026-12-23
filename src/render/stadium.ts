import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createPitch} from './pitch.ts';
import {createCrowd,type Spectator} from './crowd.ts';
import {createGoals} from './goals.ts';
import {createSurroundings} from './surroundings.ts';
import {canvasTexture} from './textures.ts';
import {VISUAL as V} from './visual-config.ts';

export function createStadium(scene:T.Scene){
 const group=new T.Group();scene.add(group);createSurroundings(group);const pitch=createPitch(group),goals=createGoals(group);
 const concreteMap=canvasTexture(256,256,c=>{c.fillStyle='#a8a89b';c.fillRect(0,0,256,256);let seed=17;for(let i=0;i<24000;i++){seed=(seed*1664525+1013904223)>>>0;const x=seed%256;seed=(seed*1664525+1013904223)>>>0;c.fillStyle=i%2?'#313a2a0b':'#ffffff0d';c.fillRect(x,seed%256,1,1);}});concreteMap.wrapS=concreteMap.wrapT=T.RepeatWrapping;concreteMap.repeat.set(4,3);
 const materials:Record<string,T.MeshStandardMaterial>={concrete:new T.MeshStandardMaterial({map:concreteMap,roughness:.94}),dark:new T.MeshStandardMaterial({color:'#253735',roughness:.76,metalness:.18}),steel:new T.MeshStandardMaterial({color:'#b9bdb0',roughness:.43,metalness:.65}),white:new T.MeshStandardMaterial({color:'#d2d0bc',roughness:.75}),roof:new T.MeshStandardMaterial({color:'#758682',metalness:.65,roughness:.55}),shadow:new T.MeshStandardMaterial({color:'#162320',roughness:1}),terracotta:new T.MeshStandardMaterial({color:'#a0876b',roughness:.95})};
 const buckets:Record<string,T.BufferGeometry[]>={};
 const add=(g:T.BufferGeometry,material:string)=>{(buckets[material]??=[]).push(g);};
 const box=(w:number,h:number,d:number,x:number,y:number,z:number,material='concrete',rotation=0)=>{const g=new T.BoxGeometry(w,h,d);if(rotation)g.rotateY(rotation);g.translate(x,y,z);add(g,material);};
 const tube=(a:T.Vector3,b:T.Vector3,r=.025,material='steel')=>{const d=b.clone().sub(a),g=new T.CylinderGeometry(r,r,d.length(),8),m=new T.Matrix4().compose(a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()),new T.Vector3(1,1,1));g.applyMatrix4(m);add(g,material);};
 const textPanel=(text:string,w:number,h:number,x:number,y:number,z:number,rotation=0,inverse=false)=>{
  const map=canvasTexture(1024,128,c=>{c.fillStyle=inverse?'#d0c9b0':'#203633';c.fillRect(0,0,1024,128);c.fillStyle=inverse?'#30453e':'#d9ddc3';c.textAlign='center';c.textBaseline='middle';c.font='500 47px Arial';c.fillText(text,512,67);});
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,roughness:.8}));m.position.set(x,y,z);m.rotation.y=rotation;group.add(m);return m;
 };
 // A compact built venue: concourse, central player tunnel, aisles and concrete risers.
 const spectators:Spectator[]=[],seats:T.Matrix4[]=[],seatColors:T.Color[]=[];const dummy=new T.Object3D();
 const seat=(x:number,y:number,z:number,angle:number,color:string)=>{dummy.position.set(x,y,z);dummy.rotation.set(0,angle,0);dummy.scale.set(1,1,1);dummy.updateMatrix();seats.push(dummy.matrix.clone());seatColors.push(new T.Color(color));};
 for(const side of [-1,1]){
  for(let row=0;row<V.crowd.rows;row++){
   const z=side*(17+row*.86),floor=.24+row*.45;box(47,.45,.88,0,floor-.225,z);box(47,.045,.07,0,floor+.015,z-side*.4,'white');
   for(let i=0;i<V.crowd.countPerLongRow;i++){
    const block=Math.floor(i/18),x=(i-34.5)*.59+(block-1.5)*.58;if(Math.abs(x)<.9&&row<3)continue;
    const angle=side<0?0:Math.PI;seat(x,floor,z,angle,i%7===0?'#9da28d':side<0?'#3b5a60':'#455d65');spectators.push({x,y:floor,z,angle,standing:row===V.crowd.rows-1&&i%5<2});
   }
  }
  // Openings interrupt the facade and rows instead of a solid uniform wall.
  for(const x of [-18,-9,9,18]){box(7.8,4.8,.28,x,2.4,side*24.1);box(6.8,.15,.25,x,4.92,side*24.05,'dark');textPanel('TRIBUNA '+(side<0?'NORTE':'SUR')+' / '+String(Math.abs(x)),5.9,.47,x,5.35,side*23.95,side<0?0:Math.PI);}
  box(3.2,2.35,4.7,0,1.15,side*20.1,'shadow');box(3.9,.25,4.9,0,2.5,side*20.1);box(.23,2.5,4.8,-1.8,1.22,side*20.1);box(.23,2.5,4.8,1.8,1.22,side*20.1);
  textPanel('ACESSO AO CAMPO',2.7,.24,0,2.26,side*17.72,side<0?0:Math.PI);
  // Aisle rails, step edges and safety barriers, sized for people.
  for(const x of [-22,-11,11,22]){
   for(let row=0;row<8;row++){const z=side*(17+row*.86),floor=.24+row*.45;box(.72,.035,.12,x,floor+.03,z-side*.35,'white');}
   tube(new T.Vector3(x,1.1,side*16.6),new T.Vector3(x,4.3,side*23.5),.026);for(let row=0;row<8;row+=2){const z=side*(17+row*.86),floor=.24+row*.45;tube(new T.Vector3(x,floor,z),new T.Vector3(x,floor+1,z),.025);}
  }
  box(47,.12,.15,0,.93,side*16.1,'steel');for(let x=-23;x<=23;x+=1.8)box(.028,.8,.028,x,.52,side*16.1,'steel');
 }
 for(const side of [-1,1])for(let row=0;row<6;row++){
  const x=side*(25.5+row*.86),floor=.24+row*.45;box(.88,.45,29,x,floor-.225,0);box(.07,.045,29,x-side*.4,floor+.015,0,'white');
  for(let i=0;i<44;i++){if(i===10||i===32)continue;const z=(i-21.5)*.61,angle=side<0?Math.PI/2:-Math.PI/2;seat(x,floor,z,angle,'#405b64');spectators.push({x,y:floor,z,angle,standing:row===5&&i%4===0});}
 }
 for(const side of [-1,1]){box(.22,3.8,30,side*31,1.9,0);for(const z of [-14.8,14.8])tube(new T.Vector3(side*25.1,1,z),new T.Vector3(side*30.8,3.7,z),.027);}
 // Moulded seat shells have backs, curved pans and individual mounts.
 const seatParts:T.BufferGeometry[]=[];const pan=new T.SphereGeometry(.24,12,6,0,Math.PI*2,Math.PI*.38,Math.PI*.28);pan.scale(1,.28,1);pan.translate(0,.46,0);seatParts.push(pan);
 const back=new T.BoxGeometry(.43,.37,.047,2,2,1);back.rotateX(.12);back.translate(0,.67,-.19);seatParts.push(back);const stem=new T.BoxGeometry(.09,.38,.09);stem.translate(0,.22,-.08);seatParts.push(stem);
 const chair=new T.InstancedMesh(mergeGeometries(seatParts)!,new T.MeshStandardMaterial({color:'#ffffff',side:T.DoubleSide,roughness:.64}),seats.length);seats.forEach((m,i)=>{chair.setMatrixAt(i,m);chair.setColorAt(i,seatColors[i]);});chair.receiveShadow=true;group.add(chair);
 const crowd=createCrowd(group,spectators);
 // Light metal roof, corrugated deck and open triangular trusses on the far stand.
 box(48,.1,8.8,0,6.7,-20,'roof');box(48,.38,.13,0,6.45,-15.6,'dark');box(48,.22,.14,0,6.8,-24.4,'steel');
 for(let x=-23.5;x<=23.5;x+=.34)box(.035,.06,8.8,x,6.78,-20,'steel');
 for(let x=-23;x<=23;x+=5.75){box(.12,7,.12,x,3.5,-24.1,'steel');tube(new T.Vector3(x,6.65,-24),new T.Vector3(x,6.65,-15.6),.04);tube(new T.Vector3(x,5.9,-24),new T.Vector3(x,6.65,-15.6),.036);for(let k=0;k<6;k++){const z=-24+k*1.4;tube(new T.Vector3(x,6.65,z),new T.Vector3(x,6.05+k*.1,z+1.4),.022);}}
 textPanel('C A M P O   D E L   C L Á S I C O',25,.8,0,6.35,-15.5);
 // Low, modular boundary boards with clear feet; the ground remains visible behind them.
 const boardMap=canvasTexture(2048,128,c=>{c.fillStyle='#253a36';c.fillRect(0,0,2048,128);c.fillStyle='#c5d2af';c.textBaseline='middle';c.font='bold 42px Arial';for(let i=0;i<3;i++)c.fillText(i===1?'FÚTBOL EN SU ESENCIA':'CLÁSICO / FIVE',38+i*690,67);});
 const boardMaterial=new T.MeshStandardMaterial({map:boardMap,roughness:.74});
 for(const s of [-1,1]){
  for(let i=0;i<8;i++){const b=new T.Mesh(new T.BoxGeometry(5.25,.58,.075),boardMaterial);b.position.set((i-3.5)*5.4,.37,s*14.55);b.rotation.y=s<0?0:Math.PI;b.castShadow=true;group.add(b);for(const x of [-1.9,1.9])box(.06,.3,.34,b.position.x+x,.15,s*14.55,'dark');}
  for(let k=0;k<4;k++){const b=new T.Mesh(new T.BoxGeometry(5.5,.58,.075),boardMaterial);b.position.set(s*23.4,.37,(k-1.5)*5.8);b.rotation.y=-s*Math.PI/2;group.add(b);}
 }
 // Technical areas: translucent dugouts, benches, markings, equipment and drainage.
 const canopyMaterial=new T.MeshPhysicalMaterial({color:'#8eaeb1',roughness:.25,metalness:.12,transparent:true,opacity:.34,side:T.DoubleSide,depthWrite:false});
 for(const s of [-1,1]){const x=s*7;box(4.3,.1,.55,x,.49,-15.3,'dark');box(4.3,.46,.07,x,.76,-15.65,'dark');for(const off of [-2.2,2.2]){tube(new T.Vector3(x+off,0,-14.9),new T.Vector3(x+off,2,-15.8),.026);tube(new T.Vector3(x+off,2,-15.8),new T.Vector3(x+off,1.8,-14.65),.026);}const canopy=new T.Mesh(new T.PlaneGeometry(4.5,1.8),canopyMaterial);canopy.position.set(x,1.78,-15.26);canopy.rotation.x=-Math.PI*.38;group.add(canopy);for(let i=0;i<5;i++)box(.025,.08,.6,x-1.7+i*.85,.55,-15.3,'steel');}
 for(const x of [-20,20])for(const z of [-12.5,12.5]){tube(new T.Vector3(x,0,z),new T.Vector3(x,1.5,z),.013,'white');const flag=new T.Mesh(new T.PlaneGeometry(.31,.23,4,2),new T.MeshStandardMaterial({color:'#d8c67c',side:T.DoubleSide,roughness:.9}));flag.position.set(x+.14,1.35,z);group.add(flag);}
 for(const s of [-1,1])for(let x=-20;x<=20;x+=1.2)box(.72,.012,.12,x,.005,s*13.75,'dark');
 // Floodlights complete the structure even in a sunlit match.
 for(const x of [-24,24])for(const z of [-15,15]){box(.15,10.6,.15,x,5.3,z,'steel');box(1.8,.55,.22,x,10.6,z,'dark');for(let n=0;n<5;n++)box(.25,.3,.035,x-.65+n*.33,10.62,z+.13,'white');}
 for(const [name,geometries] of Object.entries(buckets)){const mesh=new T.Mesh(mergeGeometries(geometries)!,materials[name]);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);}
 const scoreTexture=canvasTexture(512,192,c=>{c.fillStyle='#13221f';c.fillRect(0,0,512,192);}),scoreboard=new T.Mesh(new T.PlaneGeometry(4.6,1.72),new T.MeshStandardMaterial({map:scoreTexture,roughness:.68,emissive:'#c4ceae',emissiveMap:scoreTexture,emissiveIntensity:.13}));scoreboard.position.set(18.4,5.55,-24.05);group.add(scoreboard);let lastScore='';
 return {group,goals:goals.groups,update:(time:number,score:number[]=[0,0],remaining=300,goalAge=100,goalSide=1,dt=1/60)=>{
  pitch.update(time);crowd.update(time,goalAge<5?1:0,dt);if(goalAge<.15)goals.impact(time,goalSide);goals.update(time);
  const key=score.join(':')+':'+Math.ceil(remaining);if(key!==lastScore){lastScore=key;const c=scoreTexture.image.getContext('2d') as CanvasRenderingContext2D;c.fillStyle='#13221f';c.fillRect(0,0,512,192);c.textAlign='center';c.fillStyle='#a6b7a0';c.font='18px Arial';c.fillText('CAMPO DEL CLÁSICO',256,30);c.fillStyle='#dce8c9';c.font='bold 50px Arial';c.fillText(`RMA  ${score[0]} : ${score[1]}  BAR`,256,101);c.font='28px monospace';const sec=Math.ceil(remaining);c.fillText(`${Math.floor(sec/60).toString().padStart(2,'0')}:${(sec%60).toString().padStart(2,'0')}`,256,157);scoreTexture.needsUpdate=true;}
 }};
}
