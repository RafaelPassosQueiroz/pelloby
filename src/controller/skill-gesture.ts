import type {Dribble} from '../game/types.ts';

export const GESTURE={deadzone:9,cutRadius:14,cutDelayMs:90,circleAngle:Math.PI*1.5,circleExitMs:105,exitExtension:1.4} as const;
type GestureAction={skill:Dribble;owner:number};
interface GestureState {pointer:number;x:number;y:number;owner:number|null;dx:number;dy:number;radius:number;angle:number|null;turn:number;nextCircle:number;lastTurn:number;candidateAt:number;sentCut:boolean;circling:boolean;circleRadius:number;maxRadius:number;}
const cutDirection=(dx:number,dy:number):Dribble=>Math.abs(dx)>Math.abs(dy)?dx>0?'cutRight':'cutLeft':dy<0?'cutForward':'cutBack';
/** Direção na imagem: os nomes recebidos do celular não são relativos ao corpo. */
export const screenCutDirection=(kind:Dribble)=>kind==='cutLeft'?{x:-1,z:0}:kind==='cutRight'?{x:1,z:0}:kind==='cutForward'?{x:0,z:-1}:kind==='cutBack'?{x:0,z:1}:null;

/** Reconhece o arco antes de decidir um corte; permite pedalar e sair pelo mesmo gesto. */
export class SkillGesture {
 private start:GestureState|null=null;
 begin(pointer:number,x:number,y:number,owner:number|null,now=performance.now()){
  if(this.start)return false;
  this.start={pointer,x,y,owner,dx:0,dy:0,radius:0,angle:null,turn:0,nextCircle:GESTURE.circleAngle,lastTurn:now,candidateAt:now,sentCut:false,circling:false,circleRadius:0,maxRadius:0};return true;
 }
 offset(pointer:number,x:number,y:number){const s=this.start;return s?.pointer===pointer?{x:x-s.x,y:y-s.y}:null;}
 move(pointer:number,x:number,y:number,now=performance.now()):GestureAction|null{
  const s=this.start;if(!s||s.pointer!==pointer)return null;
  s.dx=x-s.x;s.dy=y-s.y;s.radius=Math.hypot(s.dx,s.dy);s.maxRadius=Math.max(s.maxRadius,s.radius);
  if(s.radius<GESTURE.deadzone){s.angle=null;if(!s.circling){s.sentCut=false;s.turn=0;s.candidateAt=now;}return null;}
  const angle=Math.atan2(s.dy,s.dx);
  if(s.angle!==null){
   const delta=Math.atan2(Math.sin(angle-s.angle),Math.cos(angle-s.angle));
   if(Math.abs(delta)>.001){s.lastTurn=now;if(delta*s.turn<0&&Math.abs(delta)>.09){s.turn=0;s.nextCircle=GESTURE.circleAngle;}s.turn+=delta;}
  }else{s.candidateAt=now;s.lastTurn=now;}
  s.angle=angle;
  if(Math.abs(s.turn)>=s.nextCircle&&s.owner!==null){
   s.circling=true;s.sentCut=false;s.circleRadius=s.radius;s.lastTurn=now;s.nextCircle+=Math.PI*2;
   return {skill:s.turn>0?'stepoverRight':'stepoverLeft',owner:s.owner};
  }
  if(s.circling&&s.radius>s.circleRadius*GESTURE.exitExtension+4)return this.cut(s);
  return this.tick(now);
 }
 tick(now=performance.now()):GestureAction|null{
  const s=this.start;if(!s||s.owner===null||s.sentCut||s.radius<GESTURE.cutRadius)return null;
  if(s.circling){if(now-s.lastTurn>=GESTURE.circleExitMs)return this.cut(s);return null;}
  if(now-s.lastTurn>=GESTURE.cutDelayMs)return this.cut(s);
  return null;
 }
 private cut(s:GestureState):GestureAction|null{
  if(s.owner===null||s.sentCut)return null;s.sentCut=true;s.circling=false;s.turn=0;s.nextCircle=GESTURE.circleAngle;
  return {skill:cutDirection(s.dx,s.dy),owner:s.owner};
 }
 end(pointer:number,cancelled=false):GestureAction|null{
  const s=this.start;if(!s||s.pointer!==pointer)return null;this.start=null;
  if(cancelled||s.owner===null||s.sentCut||s.circling||Math.abs(s.turn)>.48)return null;
  if(s.radius>=GESTURE.cutRadius)return {skill:cutDirection(s.dx,s.dy),owner:s.owner};
  return s.maxRadius<GESTURE.cutRadius?{skill:'touch',owner:s.owner}:null;
 }
 clear(){this.start=null;}
}
export function directedSkill(x:number,z:number,facing:number):Dribble{
 if(Math.hypot(x,z)<.15)return 'touch';
 const forward=Math.sin(facing)*x+Math.cos(facing)*z,right=Math.cos(facing)*x-Math.sin(facing)*z;
 return Math.abs(right)>Math.abs(forward)?right>0?'cutRight':'cutLeft':forward>0?'cutForward':'cutBack';
}
