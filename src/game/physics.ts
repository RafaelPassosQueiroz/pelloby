import {CONFIG as C} from '../config.ts';
import {clamp,dist,length} from './math.ts';
import type {Ball,Player,MatchEvent} from './types.ts';
import {clearPass} from './ball-control.ts';
import {profileFor} from '../ratings.ts';
/** Bola independente; integração semi-implícita a 120 Hz. */
export function integrateBall(b:Ball,dt:number,events:MatchEvent[]) {
 if(b.heldBy!==null)return;
 b.lock=Math.max(0,b.lock-dt);const oldY=b.y;
 if(b.y>C.ball.radius+0.005||b.vy>0)b.vy-=C.ball.gravity*dt;
 const drag=b.y>C.ball.radius+0.02?C.ball.airDrag:C.ball.rollDrag,curve=b.spin*0.012,ox=b.vx;
 b.vx+=(-drag*b.vx-curve*b.vz)*dt;b.vz+=(-drag*b.vz+curve*ox)*dt;
 if(b.y<=C.ball.radius+0.015){const s=length(b.vx,b.vz),d=Math.max(0,s-C.ball.grassFriction*dt)/(s||1);b.vx*=d;b.vz*=d;}
 b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt;
 if(b.y<C.ball.radius){b.y=C.ball.radius;if(b.vy< -0.6){b.vy=-b.vy*C.ball.restitution;if(oldY>0.3)events.push({type:'kick',power:0.08});}else b.vy=0;}
 b.spin*=Math.exp(-dt*0.6);
 for(const side of [-1,1]){const gx=side*C.pitch.length/2;
  for(const gz of [-C.pitch.goalWidth/2,C.pitch.goalWidth/2]){const dx=b.x-gx,dz=b.z-gz,d=Math.hypot(dx,dz),r=C.ball.radius+0.06;
   if(d<r&&b.y<C.pitch.goalHeight+0.06){const nx=dx/(d||1),nz=dz/(d||1),dot=b.vx*nx+b.vz*nz;if(dot<0){b.vx-=1.8*dot*nx;b.vz-=1.8*dot*nz;b.x=gx+nx*r;b.z=gz+nz*r;clearPass(b);events.push({type:'post'});}}}
  const dx=b.x-gx,dy=b.y-C.pitch.goalHeight,d=Math.hypot(dx,dy),r=C.ball.radius+0.06;
  if(d<r&&Math.abs(b.z)<C.pitch.goalWidth/2){const nx=dx/(d||1),ny=dy/(d||1),dot=b.vx*nx+b.vy*ny;if(dot<0){b.vx-=1.8*dot*nx;b.vy-=1.8*dot*ny;b.x=gx+nx*r;b.y=C.pitch.goalHeight+ny*r;clearPass(b);events.push({type:'post'});}}
 }
}
export function collidePlayers(players:Player[],events:MatchEvent[]){
 for(let i=0;i<players.length;i++)for(let j=i+1;j<players.length;j++){const a=players[i],b=players[j],d=dist(a,b),r=C.player.radius*2;if(d>=r)continue;
  const ma=45+profileFor(a).skills.strength*.8+(a.duel.shielding?22:0),mb=45+profileFor(b).skills.strength*.8+(b.duel.shielding?22:0),wa=mb/(ma+mb),wb=ma/(ma+mb);
  const nx=d>0.001?(b.x-a.x)/d:1,nz=d>0.001?(b.z-a.z)/d:0,overlap=r-d;a.x-=nx*overlap*wa;a.z-=nz*overlap*wa;b.x+=nx*overlap*wb;b.z+=nz*overlap*wb;
  const rel=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;if(rel>0){a.vx-=nx*rel*wa;a.vz-=nz*rel*wa;b.vx+=nx*rel*wb;b.vz+=nz*rel*wb;if(rel>7)events.push({type:'collision',power:0.2});}}
 for(const p of players){p.x=clamp(p.x,-21,21);p.z=clamp(p.z,-13.3,13.3);}
}
