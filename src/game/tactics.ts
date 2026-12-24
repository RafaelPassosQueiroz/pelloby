import {CONFIG as C,type TeamId} from '../config.ts';
import {clamp,dist,segmentDistance} from './math.ts';
import type {Ball,InputFrame,Player,Restart} from './types.ts';
import {profileFor,type KeeperRatings} from '../ratings.ts';
import {attackDirection,positionSlot} from './orientation.ts';
import {goalMouthThreat} from './defending.ts';

type Point={x:number;z:number};
interface Anchor extends Point {minX:number;maxX:number;minZ:number;maxZ:number;roam?:number;spacing?:number;}
const P=C.ai.positioning;
const OFFSETS=[0,-1,1] as const;

/** Regiões de cada função em coordenadas relativas ao sentido de ataque. */
function attackingAnchor(slot:number,bx:number,bz:number):Anchor{
 if(slot===1)return {x:clamp(bx-P.supportBehind,-13.8,10.5),z:clamp(bz*.18,-2.5,2.5),minX:-16,maxX:clamp(bx-3,-11.5,12),minZ:-4,maxZ:4};
 if(slot===2||slot===3){const side=slot===2?1:-1;
  if(bx>9&&bz*side< -4)return {x:clamp(bx+1.8,13,17),z:side*3.8,minX:12,maxX:17.5,minZ:side>0?2.5:-6,maxZ:side>0?6:-2.5};
  return {x:clamp(bx+1.8+(bz*side>2?-1:1.5),-9,15),z:side*P.width,minX:-13,maxX:16.5,minZ:side>0?5.6:-10.7,maxZ:side>0?10.7:-5.6};}
 return {x:clamp(bx+P.pivotAhead,-2,17),z:clamp(bx>9&&Math.abs(bz)>4?bz*.18:-bz*.22,-2.2,2.2),minX:clamp(bx+2,-5,15),maxX:17.5,minZ:-3.8,maxZ:3.8};
}
function defensiveAnchor(p:Player,players:Player[],ball:Point,chaser:number,assignedMark?:Player):Anchor{
 const slot=positionSlot(p),dir=attackDirection(p),bx=ball.x*dir,bz=ball.z*dir,lookAhead=C.ai.defence.markLookAhead*(.35+profileFor(p).skills.anticipation*.01);
 const markX=assignedMark?(assignedMark.x+assignedMark.vx*lookAhead)*dir:undefined,markZ=assignedMark?(assignedMark.z+assignedMark.vz*lookAhead)*dir:undefined;
 const limit=Math.max(-18.9,Math.min(bx-P.defensiveBallGap,markX!==undefined?markX-P.goalSideGap:14)),roam=assignedMark?C.ai.defence.markRoam:2;
 if(slot===1)return {x:clamp(Math.min(bx-5,markX!==undefined?markX-P.goalSideGap-1:Infinity),-18.9,Math.min(-3.5,limit)),z:clamp((markZ??bz)*.35,-3,3),minX:-18.9,maxX:limit,minZ:-4,maxZ:4,roam};
 if(slot===2||slot===3){
  const side=slot===2?1:-1;let x=clamp(bx-3,-15,9),z=side*P.defensiveWidth+clamp(bz*.14,-1,1),mark=assignedMark,score=Infinity;
  if(!mark)for(const q of players){if(q.team===p.team||q.slot===0||q.z*dir*side<1)continue;const value=(q.x*dir-x)**2+(q.z*dir-z)**2;if(value<score){score=value;mark=q;}}
  if(mark){x=(mark.x+mark.vx*lookAhead)*dir-P.goalSideGap;z=clamp((mark.z+mark.vz*lookAhead)*dir,-10.5,10.5);}
  const maxX=Math.max(-18.9,Math.min(limit,mark?(mark.x+mark.vx*lookAhead)*dir-P.goalSideGap:limit));
  return {x:clamp(x,-18.9,maxX),z,minX:-18.9,maxX,minZ:mark?clamp(z-1.6,-10.5,10.5):side>0?4.2:-10.5,maxZ:mark?clamp(z+1.6,-10.5,10.5):side>0?10.5:-4.2,roam};
 }
 const covering=chaser>=0&&players[chaser].slot===1;
 return {x:clamp(covering?bx-6:bx-3.5,-18.9,limit),z:clamp(markZ!==undefined?markZ*.65:-bz*.2,-3,3),minX:-18.9,maxX:limit,minZ:-4,maxZ:4,roam};
}

function restartAnchor(p:Player,players:Player[],r:Restart):Anchor{
 const slot=positionSlot(p),dir=attackDirection(p),bx=r.x*dir,bz=r.z*dir,side=bz>=0?1:-1,own=p.team===r.team;
 let a=own?attackingAnchor(slot,bx,bz):defensiveAnchor(p,players,r,-1);
 if(r.kind==='SAÍDA DE BOLA'){
  const x=slot===1?-9:slot===4?-3.5:-4.5,z=slot===2?P.width:slot===3?-P.width:0;
  return {x,z,minX:-15,maxX:-.5,minZ:z>0?5.5:z<0?-10.5:-3,maxZ:z>0?10.5:z<0?-5.5:3,roam:.8};
 }
 if(r.kind==='PÊNALTI'){
  const z=slot===2?8:slot===3?-8:0,x=own?(slot===1?3:9):(slot===4?-4:-9.5);
  return {x,z,minX:own?0:-11,maxX:own?10.7:1,minZ:z>0?6:z<0?-10:-3,maxZ:z>0?10:z<0?-6:3,roam:.7};
 }
 if(own&&r.kind==='LATERAL'){
  if(slot===1)a={x:clamp(bx-5,-14,12),z:side*5,minX:-16,maxX:clamp(bx-2,-10,15),minZ:side>0?2:-7,maxZ:side>0?7:-2};
  else if(slot===4)a={x:clamp(bx+5,-3,16.5),z:side*2.8,minX:-5,maxX:17.5,minZ:-5,maxZ:5};
  else{const channel=slot===2?1:-1;const near=channel===side;a={x:clamp(bx+(near?1.5:3),-10,15.5),z:near?side*7.5:channel*8.5,minX:-13,maxX:17,minZ:channel>0?5.5:-10.5,maxZ:channel>0?10.5:-5.5};}
 }else if(own&&r.kind==='ESCANTEIO'){
  if(slot===1)a={x:12.3,z:side*7.1,minX:9,maxX:14.8,minZ:side>0?5:-9,maxZ:side>0?9:-5};
  else if(slot===4)a={x:16.5,z:side*1.5,minX:14,maxX:18,minZ:-3.7,maxZ:3.7};
  else{const channel=slot===2?1:-1;a={x:channel===side?15.8:16,z:channel===side?side*7.3:-side*4.7,minX:13,maxX:18,minZ:channel===side?(side>0?5:-9):(side>0?-7:2.5),maxZ:channel===side?(side>0?9:-5):(side>0?-2.5:7)};}
 }else if(!own&&r.kind==='ESCANTEIO'){
  const z=slot===1?side*1.8:slot===4?0:(slot===2?1:-1)*5.8;
  a={x:slot===4?-8.5:-15.7,z,minX:slot===4?-11:-17.5,maxX:slot===4?-5:-12.5,minZ:z>3?4:z< -3?-8:-4,maxZ:z>3?8:z< -3?-4:4};
 }else if(own&&r.kind==='TIRO DE META'){
  const z=slot===2?P.width:slot===3?-P.width:slot===1?2:0;
  a={x:slot===1?-10.8:slot===4?1:-5,z,minX:slot===1?-13:slot===4?-2:-8,maxX:slot===1?-8:slot===4?4:-2,minZ:z>4?5.6:z< -4?-10.7:-4,maxZ:z>4?10.7:z< -4?-5.6:4};
 }else if(!own&&r.kind==='TIRO DE META'){
  a.x=slot===1?2:slot===4?10:6;a.minX=a.x-2;a.maxX=a.x+2;
 }else if(!own&&r.kind==='FALTA'&&bx< -7&&Math.abs(bz)<8){
  const nearWing=bz>=0?2:3;
  if(slot===1||slot===nearWing){const dx=-C.pitch.length/2-bx,dz=-bz,l=Math.hypot(dx,dz)||1,offset=slot===1?-.68:.68;a={x:bx+dx/l*3.5-dz/l*offset,z:bz+dz/l*3.5+dx/l*offset,minX:-18.5,maxX:5,minZ:-10,maxZ:10,roam:.35,spacing:.95};}
 }
 // O apoio alterna pequenas corridas por sua região, em vez de parar após chegar.
 const run=Math.sin(r.wait*1.35+slot*1.8);a.x=clamp(a.x+run*.85,a.minX,a.maxX);a.z=clamp(a.z+Math.cos(r.wait*1.1+slot)*.5,a.minZ,a.maxZ);return a;
}

/** Restrições valem também para o defensor controlado pelo usuário durante a cobrança. */
export function constrainRestartPosition(p:Player,r:Restart){
 if(p.id===r.taker)return;
 const oldX=p.x,oldZ=p.z,dir=attackDirection(p),attackDir=(r.team===p.team?dir:-dir);
 p.x=clamp(p.x,-18.9,18.9);p.z=clamp(p.z,-11.4,11.4);
 if(r.kind==='SAÍDA DE BOLA')p.x=dir*Math.min(p.x*dir,-.4);
 if(r.kind==='PÊNALTI'){
  if(p.slot===0&&p.team!==r.team){p.x=attackDir*(C.pitch.length/2-.25);p.z=clamp(p.z,-C.pitch.goalWidth/2+.2,C.pitch.goalWidth/2-.2);}
  else if(p.slot!==0)p.x=attackDir*Math.min(p.x*attackDir,r.x*attackDir-3);
 }else{
  const min=p.team===r.team?2.3:P.restartDistance,dx=p.x-r.x,dz=p.z-r.z,d=Math.hypot(dx,dz);
  if(d<min){const nx=d>.001?dx/d:-attackDir,nz=d>.001?dz/d:0;p.x=r.x+nx*min;p.z=r.z+nz*min;}
  if(r.kind==='SAÍDA DE BOLA')p.x=dir*Math.min(p.x*dir,-.4);
  p.x=clamp(p.x,-18.9,18.9);p.z=clamp(p.z,-11.4,11.4);
 }
 if(Math.abs(oldX-p.x)>.0001)p.vx=0;if(Math.abs(oldZ-p.z)>.0001)p.vz=0;
}

/** Planejamento compartilhado no ritmo da reação; movimento segue o passo da física. */
export class TacticalPlanner {
 targets:Point[]=Array.from({length:10},()=>({x:0,z:0}));chaser=[-1,-1];
 marks=new Int8Array(10).fill(-1);private defending=[false,false];private focus:Point[]=[{x:0,z:0},{x:0,z:0}];
 private pressureUntil=[0,0];private nextUpdate=0;private lastRestart:Restart|null=null;private lastOwner:number|null=-1;private lastHeldBy:number|null=-1;private assigned=new Uint8Array(10);
 update(players:Player[],ball:Ball,time:number,restart:Restart|null=null){
  if(time<this.nextUpdate&&restart===this.lastRestart&&ball.owner===this.lastOwner&&ball.heldBy===this.lastHeldBy)return;
  this.nextUpdate=time+C.ai.reaction;this.lastRestart=restart;this.lastOwner=ball.owner;this.lastHeldBy=ball.heldBy;this.assigned.fill(0);this.marks.fill(-1);
  const owner=ball.owner===null?null:players[ball.owner],receiver=ball.owner===null&&ball.receiver!==null?players[ball.receiver]:undefined;
  for(let team=0;team<2;team++){
   const dir=attackDirection(players[team*5]),own=owner?.team===team||(owner===null&&players[ball.lastTouch]?.team===team&&Math.hypot(ball.vx,ball.vz)>2);
   if(restart||ball.heldBy!==null||(owner&&own))this.chaser[team]=-1;else this.selectChaser(team as TeamId,players,ball,time);
   this.defending[team]=restart?restart.team!==team:!own;const focus=restart??owner??receiver??ball;this.focus[team]={x:focus.x,z:focus.z};
   if(this.defending[team])this.assignMarks(team as TeamId,players,owner?.id??receiver?.id??-1);
   for(let index=0;index<5;index++){
    const p=players[team*5+index],slot=positionSlot(p),target=this.targets[p.id];
    if(slot===0){const pos=(profileFor(p).ratings as KeeperRatings).POS/99;target.x=-dir*18.5+dir*clamp((ball.x*dir+17)*(.04+pos*.016),0,1.2);target.z=clamp(ball.z*(.28+pos*.11),-1.8,1.8);if(restart?.kind==='PÊNALTI'&&restart.team!==team)target.x=-dir*(C.pitch.length/2-.25);continue;}
    if(p.id===owner?.id||p.id===restart?.taker){target.x=p.x;target.z=p.z;this.assigned[p.id]=1;continue;}
    if(p.id===this.chaser[team]){
     const emergency=!restart&&goalMouthThreat(players[team*5],owner??undefined,ball),read=profileFor(p).skills.anticipation/99,anticipation=this.defending[team]&&owner&&!emergency?C.ai.defence.carrierLookAhead*Math.min(1,dist(p,owner)/4)*(.35+read*.85):0,standOff=emergency?C.defending.goalMouthStandOff:C.defending.pressStandOff+(75-profileFor(p).skills.marking)*.007;
     // Lê corpo e bola observados. Uma finta pode deslocar a previsão, sem ler o comando futuro.
     const bodyWeight=owner?.duel.skill?1-read*.65:1,vx=(owner?.vx??0)*bodyWeight+ball.vx*(1-bodyWeight),vz=(owner?.vz??0)*bodyWeight+ball.vz*(1-bodyWeight);
     const limit=emergency?C.pitch.length/2-C.player.radius:19;
     target.x=clamp(this.defending[team]&&(owner||receiver)?focus.x+vx*anticipation-dir*standOff:receiver?.id===p.id?ball.targetX:ball.x,-limit,limit);
     target.z=clamp(receiver?.id===p.id?ball.targetZ:focus.z+vz*anticipation,-11.5,11.5);this.assigned[p.id]=1;continue;
    }
    const anchor=restart?restartAnchor(p,players,restart):own?attackingAnchor(slot,ball.x*dir,ball.z*dir):defensiveAnchor(p,players,ball,this.chaser[team],this.marks[p.id]>=0?players[this.marks[p.id]]:undefined);
    this.chooseSpace(p,anchor,players,ball,own||restart?.team===team);this.assigned[p.id]=1;
   }
  }
 }
 private selectChaser(team:TeamId,players:Player[],ball:Ball,time:number){
  if(ball.receiver!==null&&players[ball.receiver].team===team){this.chaser[team]=players[ball.receiver].slot===0?-1:ball.receiver;this.pressureUntil[team]=time+P.pressureHold;return;}
  const focus=ball.owner!==null?players[ball.owner]:ball.receiver!==null?players[ball.receiver]:ball;
  const owner=ball.owner===null?undefined:players[ball.owner],emergency=goalMouthThreat(players[team*5],owner,ball),dir=attackDirection(players[team*5]);
  // Quem já foi ultrapassado não mantém a pressão enquanto a cobertura olha o gol vazio.
  let best=-1,bestCost=Infinity;const cost=(p:Player)=>dist(p,focus)+(p.anim==='fall'||p.anim==='slide'?5:0)+(emergency&&owner&&(p.x-owner.x)*dir>-.15?C.defending.beatenDefenderPenalty:0);
  for(const p of players){if(p.team!==team||p.slot===0)continue;const d=cost(p);if(d<bestCost){best=p.id;bestCost=d;}}
  const current=this.chaser[team];if(emergency||current<0||time>=this.pressureUntil[team]||cost(players[current])>bestCost+P.pressureSwitchAdvantage){this.chaser[team]=best;this.pressureUntil[team]=time+P.pressureHold;}
 }
 private assignMarks(team:TeamId,players:Player[],presserTarget:number){
  const available=players.filter(p=>p.team!==team&&p.slot!==0&&p.id!==presserTarget),dir=attackDirection(players[team*5]);
  for(const slot of [1,2,3,4]){const p=players[team*5+slot];if(p.id===this.chaser[team]||!available.length)continue;
   const role=positionSlot(p),channel=role===2?P.defensiveWidth:role===3?-P.defensiveWidth:0;let best=0,score=Infinity;
   available.forEach((q,i)=>{const value=dist(p,q)*.35+Math.abs(q.z*dir-channel)*.8+q.x*dir*.12;if(value<score){score=value;best=i;}});
   this.marks[p.id]=available.splice(best,1)[0].id;
  }
 }
 private chooseSpace(p:Player,a:Anchor,players:Player[],ball:Ball,attacking:boolean){
  const dir=attackDirection(p),spacing=a.spacing??P.spacing,roam=a.roam??2;let best=Infinity,bx=a.x,bz=a.z;
  for(const dx of OFFSETS)for(const dz of OFFSETS){
   const x=clamp(a.x+dx*roam,a.minX,a.maxX),z=clamp(a.z+dz*roam*.8,a.minZ,a.maxZ),point={x:x*dir,z:z*dir};let score=(x-a.x)**2*.18+(z-a.z)**2*.22;
   for(const q of players){if(q.id===p.id)continue;const d=dist(q,point);
    if(q.team===p.team){if(d<spacing)score+=(spacing-d)**2*2.2;if(this.assigned[q.id]){const d2=dist(this.targets[q.id],point);if(d2<spacing*.85)score+=(spacing*.85-d2)**2*2.8;}}
    else{const separation=attacking?2.8:C.ai.defence.opponentSpacing;if(d<separation)score+=(separation-d)**2*.9;if(attacking){const vx=point.x-ball.x,vz=point.z-ball.z,t=((q.x-ball.x)*vx+(q.z-ball.z)*vz)/(vx*vx+vz*vz||1);if(t>.08&&t<.94&&segmentDistance(q,ball,point)<1.15)score+=2.5;}}
   }
   if(attacking){const d=dist(point,ball);if(d<3.5)score+=(3.5-d)**2*3;if(d>18)score+=(d-18)**2*.035;}
   if(score<best){best=score;bx=x;bz=z;}
  }
  this.targets[p.id].x=bx*dir;this.targets[p.id].z=bz*dir;
 }
 movement(p:Player,players:Player[]):InputFrame{
  const target=this.targets[p.id];let dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);
  const facing=this.defending[p.team]?{faceX:this.focus[p.team].x-p.x,faceZ:this.focus[p.team].z-p.z}:{};
  if(d<.3)return {x:0,z:0,sprint:false,...facing};
  dx/=d;dz/=d;
  if(p.slot!==0)for(const q of players){if(q.team!==p.team||q.id===p.id)continue;const x=p.x-q.x,z=p.z-q.z,l=Math.hypot(x,z);if(l<P.steeringSpacing){const weight=(P.steeringSpacing-l)/P.steeringSpacing*.9,side=l>.01?x/l:p.slot%2?1:-1;dx+=side*weight;dz+=(l>.01?z/l:0)*weight;}}
  const magnitude=Math.hypot(dx,dz)||1,speed=Math.min(d/1.5,1),attack=C.ai.attack;
  const attackingRun=!this.defending[p.team]&&!this.lastRestart&&p.slot>=2&&p.stamina>attack.supportSprintStamina&&d>attack.supportSprintDistance&&(target.x-p.x)*attackDirection(p)>attack.supportSprintGap;
  const defence=C.ai.defence,mark=this.marks[p.id]>=0?players[this.marks[p.id]]:undefined;
  const recovering=this.defending[p.team]&&!this.lastRestart&&this.lastHeldBy===null&&p.slot!==0&&p.stamina>defence.recoveryStamina&&d>defence.recoveryDistance&&((target.x-p.x)*attackDirection(p)<-defence.recoverySprintGap||!!mark&&Math.hypot(mark.vx,mark.vz)>C.player.walkSpeed);
  return {x:dx/magnitude*speed,z:dz/magnitude*speed,sprint:(p.id===this.chaser[p.team]&&d>2)||attackingRun||recovering,...facing};
 }
}
