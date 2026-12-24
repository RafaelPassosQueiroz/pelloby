import * as T from 'three';
import type {AthleteLook} from './visual-config.ts';
const ease=(a:number,b:number,x:number)=>{const t=T.MathUtils.clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export const hairline=(look:AthleteLook,x:number,z:number)=>1.685+Math.cos(Math.atan2(x,z-.045))*.045+(look.hair==='quiff'?.008:0)-(look.hair==='fringe'?ease(.05,.14,z)*.027:0);
const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.86});

/** Uses the actual skull surface; trims crossing triangles at the hairline. */
export function createHair(source:T.BufferGeometry,origin:T.Vector3,look:AthleteLook,color:string){
 const p=source.getAttribute('position'),index=source.index!,points:number[]=[],indices:number[]=[],lookup=new Map<string,number>();
 const vertex=(x:number,y:number,z:number)=>{const key=x.toFixed(6)+','+y.toFixed(6)+','+z.toFixed(6);let id=lookup.get(key);if(id===undefined){id=points.length/3;lookup.set(key,id);points.push(x,y,z);}return id;};
 for(let n=0;n<index.count;n+=3){
  const tri=[0,1,2].map(k=>{const i=index.getX(n+k);return [p.getX(i),p.getY(i),p.getZ(i)];}),poly:number[][]=[];
  for(let k=0;k<3;k++){
   const a=tri[k],b=tri[(k+1)%3],da=a[1]-hairline(look,a[0],a[2]),db=b[1]-hairline(look,b[0],b[2]);
   if(da>=0)poly.push(a);if(da*db<0){const t=da/(da-db);poly.push(a.map((v,i)=>v+(b[i]-v)*t));}
  }
  for(let k=1;k<poly.length-1;k++)indices.push(...[poly[0],poly[k],poly[k+1]].map(v=>vertex(v[0],v[1],v[2])));
 }
 const colors:number[]=[],base=new T.Color(color),tips=new T.Color(look.tips??color);
 for(let i=0;i<points.length;i+=3){
  const x=points[i],y=points[i+1],z=points[i+2],top=ease(1.68,1.79,y),front=ease(.025,.14,z),edge=ease(0,.018,y-hairline(look,x,z));
  let height=look.hairHeight*top,spread=.002;
  // Low frequency clumps shape the silhouette; no individual strands or alpha cards.
  const clump=(Math.cos(x*255+Math.sin(z*130))*.5+.5)*(Math.cos(z*245)*.5+.5);
  if(look.hair==='coils'){height+=clump*.012*top;spread+=clump*.004*top;}
  if(look.hair==='taper'){height*=.7+.3*front;height+=clump*.006*top;}
  if(look.hair==='cropped')height*=.6+.25*front;
  if(look.hair==='quiff')height*=.6+front*.95;
  if(look.hair==='parted'){const part=Math.exp(-Math.pow((x+.024)/.009,2));height*=.8+.25*Math.cos(x*48-z*26);height-=part*.008*top;}
  if(look.hair==='fringe'){height*=.8+front*.25;height+=Math.sin(x*150+z*45)*.003*top;}
  if(look.hair==='braids'){height+=Math.pow(Math.max(0,Math.cos(x*225+Math.sin(z*18)*.35)),4)*.009*top;}
  points[i]=x-origin.x+Math.sign(x)*spread*edge;points[i+1]=y-origin.y+.0015+height*edge;points[i+2]=z-origin.z+Math.sign(z-.045)*spread*edge;
  const variation=.85+clump*.16,tipWeight=look.tips?top*clump*.65:0,c=base.clone().lerp(tips,tipWeight).multiplyScalar(variation);colors.push(c.r,c.g,c.b);
 }
 const high=new T.BufferGeometry();high.setAttribute('position',new T.Float32BufferAttribute(points,3));high.setAttribute('color',new T.Float32BufferAttribute(colors,3));high.setIndex(indices);high.computeVertexNormals();
 const simplify=(cell:number)=>{
  const lookup=new Map<string,number>(),clusters:{p:number[];c:number[];n:number}[]=[],remap:number[]=[],out:number[]=[];
  for(let i=0;i<points.length;i+=3){const key=[0,1,2].map(k=>Math.round(points[i+k]/cell)).join(',');let id=lookup.get(key);if(id===undefined){id=clusters.length;lookup.set(key,id);clusters.push({p:[0,0,0],c:[0,0,0],n:0});}const v=clusters[id];v.n++;for(let k=0;k<3;k++){v.p[k]+=points[i+k];v.c[k]+=colors[i+k];}remap.push(id);}
  for(let i=0;i<indices.length;i+=3){const a=remap[indices[i]],b=remap[indices[i+1]],c=remap[indices[i+2]];if(a!==b&&a!==c&&b!==c)out.push(a,b,c);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(clusters.flatMap(v=>v.p.map(x=>x/v.n)),3));g.setAttribute('color',new T.Float32BufferAttribute(clusters.flatMap(v=>v.c.map(x=>x/v.n)),3));g.setIndex(out);g.computeVertexNormals();return g;
 };
 const geometries=[high,simplify(.014),simplify(.024)],mesh=new T.Mesh(high,material);mesh.name='cabelo-lod';return {mesh,geometries};
}
