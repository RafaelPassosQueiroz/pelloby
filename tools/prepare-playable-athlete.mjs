// Recurso de execução reduzido; a malha completa continua disponível como fonte.
import {readFileSync,writeFileSync} from 'node:fs';
const source=JSON.parse(readFileSync('assets/athlete-base.json','utf8'));
const clusters=[],lookup=new Map(),remap=[],indices=[];
for(let i=0;i<source.positions.length;i+=3){
 const x=source.positions[i],y=source.positions[i+1],z=source.positions[i+2],cell=y>1.5?.0045:.028;
 // Mantém separadas as transições de camisa, shorts, meiões e chuteiras.
 const band=y<.108?0:y<.435?1:y<.71?2:y<.998?3:y<1.515?4:5;
 const key=`${Math.round(x/cell)},${Math.round(y/cell)},${Math.round(z/cell)}:${x<0?-1:1}:${band}`;
 let id=lookup.get(key);if(id===undefined){id=clusters.length;lookup.set(key,id);clusters.push({position:[0,0,0],ancestry:[0,0,0],count:0});}
 const c=clusters[id];c.count++;for(let k=0;k<3;k++){c.position[k]+=source.positions[i+k];c.ancestry[k]+=source.ancestry[i+k];}remap.push(id);
}
for(let i=0;i<source.indices.length;i+=3){const a=remap[source.indices[i]],b=remap[source.indices[i+1]],c=remap[source.indices[i+2]];if(a!==b&&a!==c&&b!==c)indices.push(a,b,c);}
const positions=[],ancestry=[];for(const c of clusters)for(let k=0;k<3;k++){positions.push(+(c.position[k]/c.count).toFixed(5));ancestry.push(+(c.ancestry[k]/c.count).toFixed(5));}
// Cut garment hems into the topology rather than flattening nearby anatomy.
let cutIndices=indices;
for(const height of [.108,.435,.73,1.015,1.54]){
 const next=[],edges=new Map();
 const crossing=(a,b)=>{
  const key=Math.min(a,b)+':'+Math.max(a,b);if(edges.has(key))return edges.get(key);
  const t=(height-positions[a*3+1])/(positions[b*3+1]-positions[a*3+1]),id=positions.length/3;
  for(let k=0;k<3;k++){positions.push(k===1?height:positions[a*3+k]+(positions[b*3+k]-positions[a*3+k])*t);ancestry.push(ancestry[a*3+k]+(ancestry[b*3+k]-ancestry[a*3+k])*t);}edges.set(key,id);return id;
 };
 for(let i=0;i<cutIndices.length;i+=3){
  const tri=cutIndices.slice(i,i+3),ys=tri.map(id=>positions[id*3+1]-height);
  if(!ys.some(y=>y< -1e-7)||!ys.some(y=>y>1e-7)){next.push(...tri);continue;}
  for(const side of [-1,1]){const polygon=[];
   for(let j=0;j<3;j++){const a=tri[j],b=tri[(j+1)%3],da=ys[j],db=ys[(j+1)%3];if(da*side>=-1e-7)polygon.push(a);if(da*db< -1e-14)polygon.push(crossing(a,b));}
   for(let j=1;j<polygon.length-1;j++)next.push(polygon[0],polygon[j],polygon[j+1]);
  }
 }cutIndices=next;
}
const result={license:source.license,source:source.source+'; gameplay mesh',height:source.height,positions,ancestry,indices:cutIndices,joints:source.joints};
writeFileSync('assets/athlete-gameplay.json',JSON.stringify(result));
console.log(`Malha de execução preparada: ${source.positions.length/3} -> ${positions.length/3} vértices; ${source.indices.length/3} -> ${cutIndices.length/3} triângulos.`);
