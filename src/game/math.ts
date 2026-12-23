export const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export const length=(x:number,z:number)=>Math.hypot(x,z);
export const dist=(a:{x:number;z:number},b:{x:number;z:number})=>length(a.x-b.x,a.z-b.z);
export const norm=(x:number,z:number)=>{const d=length(x,z)||1;return {x:x/d,z:z/d};};
export const approach=(a:number,b:number,amount:number)=>a<b?Math.min(b,a+amount):Math.max(b,a-amount);
export const angleDelta=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export const segmentDistance=(p:{x:number;z:number},a:{x:number;z:number},b:{x:number;z:number})=>{const dx=b.x-a.x,dz=b.z-a.z;const t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz);};
