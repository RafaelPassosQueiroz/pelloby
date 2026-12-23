import {CONFIG as C} from '../config.ts';
import {profileFor} from '../ratings.ts';
import {clamp} from './math.ts';
import type {Ball,Player} from './types.ts';

export interface SlideContact {x:number;y:number;z:number;t:number;nx:number;nz:number;}
/** Primeiro contato da trajetória relativa com a cápsula formada pelo corpo e pela perna. */
export function slideContact(p:Player,start:{x:number;z:number},before:Ball,after:Ball):SlideContact|null{
 const fx=Math.sin(p.angle),fz=Math.cos(p.angle),rx=fz,rz=-fx;
 const ax=before.x-start.x,az=before.z-start.z,bx=after.x-p.x,bz=after.z-p.z;
 const a=ax*fx+az*fz,r=ax*rx+az*rz,da=(bx-ax)*fx+(bz-az)*fz,dr=(bx-ax)*rx+(bz-az)*rz;
 const back=-C.slide.footBack,front=C.slide.footReach*(.9+profileFor(p).skills.tackling*.0015),radius=C.slide.contactRadius;
 let min=0,max=1,hit=Infinity;
 const interval=(origin:number,delta:number,lo:number,hi:number,from:number,to:number):[number,number]|null=>{
  if(Math.abs(delta)<1e-9)return origin>=lo&&origin<=hi?[from,to]:null;
  const x=(lo-origin)/delta,y=(hi-origin)/delta,l=Math.max(from,Math.min(x,y)),h=Math.min(to,Math.max(x,y));return l<=h?[l,h]:null;
 };
 const height=interval(before.y,after.y-before.y,0,C.slide.height,min,max);if(!height)return null;[min,max]=height;
 const lateral=interval(r,dr,-radius,radius,min,max);
 if(lateral){const axial=interval(a,da,back,front,...lateral);if(axial)hit=axial[0];}
 for(const end of [back,front]){
  const x=a-end,A=da*da+dr*dr,B=2*(x*da+r*dr),D=x*x+r*r-radius*radius;
  if(A<1e-12){if(D<=0)hit=Math.min(hit,min);continue;}
  const discriminant=B*B-4*A*D;if(discriminant<0)continue;
  const root=Math.sqrt(discriminant),entry=Math.max(min,(-B-root)/(2*A)),exit=Math.min(max,(-B+root)/(2*A));if(entry<=exit)hit=Math.min(hit,entry);
 }
 if(!Number.isFinite(hit))return null;
 const along=a+da*hit,side=r+dr*hit,normalAlong=along-clamp(along,back,front),nx=fx*normalAlong+rx*side,nz=fz*normalAlong+rz*side,n=Math.hypot(nx,nz)||1;
 return {x:before.x+(after.x-before.x)*hit,y:before.y+(after.y-before.y)*hit,z:before.z+(after.z-before.z)*hit,t:hit,nx:nx/n,nz:nz/n};
}
