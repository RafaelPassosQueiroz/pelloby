import {CONFIG as C} from '../config.ts';
import {clamp,dist,length} from './math.ts';
import type {Ball,Player} from './types.ts';
import {releaseSource} from './defending.ts';
import {anchorKeeperBall} from './keeper-possession.ts';
import {profileFor} from '../ratings.ts';
import {dribbleOffset,shieldOffset} from './duels.ts';

/** Tempo do primeiro toque varia com a velocidade recebida, sem sorteio de erro. */
export function controlDuration(speed:number,height:number=C.ball.radius){
 const r=C.control;let time:number;
 if(speed<=r.softSpeed)time=r.minTime;
 else if(speed<=r.strongSpeed)time=r.minTime+(r.mediumTime-r.minTime)*(speed-r.softSpeed)/(r.strongSpeed-r.softSpeed);
 else time=r.mediumTime+(r.maxTime-r.mediumTime)*clamp((speed-r.strongSpeed)/(r.maxRelativeSpeed-r.strongSpeed),0,1);
 return Math.max(time,Math.sqrt(2*Math.max(0,height-C.ball.radius)/C.ball.gravity)*.7);
}
export function cancelReception(p:Player){p.controlTime=0;p.controlDuration=0;}
export function clearPass(b:Ball){b.receiver=null;b.passTime=0;b.delivery=null;}
export function startReception(p:Player,b:Ball){
 if(b.heldBy!==null)return false;
 const incoming=Math.hypot(b.vx-p.vx,b.vz-p.vz,b.vy);
 if(incoming>C.control.maxRelativeSpeed||b.y>C.control.height||p.anim==='fall'||p.anim==='slide'||p.anim==='save')return false;
 const quality=profileFor(p).skills.control,duration=controlDuration(incoming,b.y)*(.72+(99-quality)*.009),keep=(.12+.18*clamp(incoming/C.control.maxRelativeSpeed,0,1))*(1.25-quality*.003);
 p.controlTime=p.controlDuration=duration;p.possessionTime=0;p.anim='control';p.animTime=0;
 b.vx=p.vx+(b.vx-p.vx)*keep;b.vz=p.vz+(b.vz-p.vz)*keep;b.vy*=.12;b.spin*=.15;
 b.owner=p.id;b.lastTouch=p.id;clearPass(b);return true;
}

/** Amortecimento físico: a bola continua tendo posição e velocidade próprias. */
export function updateBallControl(players:Player[],b:Ball,dt:number,humanTeam?:number,controlledPlayerId?:number|ReadonlySet<number>){
 if(b.heldBy!==null){const keeper=players[b.heldBy];if(keeper?.slot===0&&b.owner===keeper.id){anchorKeeperBall(b,keeper);return;}b.heldBy=null;}
 if(b.owner!==null){
  const p=players[b.owner],receiving=p.controlTime>0;
  const retention=p.anim==='slide'?Math.max(C.control.retentionReach,C.player.slideReach+.15):p.slot===0&&p.anim==='save'?Math.max(C.control.retentionReach,1.22+C.goalkeeping.extraReach+.2):C.control.retentionReach;
  if(dist(p,b)>retention||(!receiving&&b.y>.75)||p.anim==='fall'){cancelReception(p);b.owner=null;return;}
  if(receiving){p.controlTime=Math.max(0,p.controlTime-dt);if(b.y>.35)p.controlTime=Math.max(p.controlTime,.025);}
  const quality=profileFor(p).skills.control,speed=length(p.vx,p.vz),offset=receiving?.43:.46+(speed>5?.11+(99-quality)*.002:.03),special=dribbleOffset(p)??shieldOffset(p,players),tx=p.x+(special?.x??Math.sin(p.angle)*offset),tz=p.z+(special?.z??Math.cos(p.angle)*offset),spring=C.control.spring*(.65+quality*.005);
  b.vx+=((tx-b.x)*spring+(p.vx-b.vx)*C.control.damping)*dt;b.vz+=((tz-b.z)*spring+(p.vz-b.vz)*C.control.damping)*dt;
  if(receiving&&b.y>C.ball.radius)b.vy-=(b.y-C.ball.radius)*26*dt;
  if(b.y<.36&&b.vy>0)b.vy*=Math.exp(-24*dt);
  return;
 }
 let candidate:Player|undefined,best=Infinity;const released=releaseSource(players,b),source=players[b.lastTouch];
 for(const p of players){
  // O intervalo do chute protege só o autor do toque; o recebedor já pode dominar.
  if((p.id===b.lastTouch&&b.lock>0)||p.anim==='fall'||p.anim==='slide'||p.anim==='save'||b.y>C.control.height)continue;
  if(p.slot!==0&&b.delivery==='cross'&&b.y>C.passing.crossControlHeight)continue;
  if(p.slot!==0&&released&&p.team!==released.team)continue;
  const intercept=p.slot!==0&&source?.team!==p.team&&(b.receiver!==null||(source?.action==='shot'&&b.lock>0));
  if(intercept&&b.y>C.defending.interceptHeight)continue;
  const controlled=typeof controlledPlayerId==='number'?p.id===controlledPlayerId:controlledPlayerId?.has(p.id)??false,interceptReach=controlled?C.defending.userInterceptReach:C.defending.interceptReach,reach=interceptReach&&intercept?interceptReach+(profileFor(p).skills.anticipation-65)*.0035:p.id===b.receiver&&(p.team===humanTeam||controlled)?C.passing.userReceiveReach:C.control.reach;
  const d=dist(p,b);if(d>reach||Math.hypot(b.vx-p.vx,b.vz-p.vz,b.vy)>C.control.maxRelativeSpeed)continue;
  const score=d-(p.id===b.receiver ? .15 : 0);if(score<best){best=score;candidate=p;}
 }
 if(candidate)startReception(candidate,b);
}
