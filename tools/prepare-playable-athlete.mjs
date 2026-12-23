// Recurso de execução reduzido; a malha completa continua disponível como fonte.
import {readFileSync,writeFileSync} from 'node:fs';
const source=JSON.parse(readFileSync('assets/athlete-base.json','utf8'));
const clusters=[],lookup=new Map(),remap=[],indices=[];
for(let i=0;i<source.positions.length;i+=3){
 const x=source.positions[i],y=source.positions[i+1],z=source.positions[i+2],cell=y>1.5?.009:.028;
 // Mantém separadas as transições de camisa, shorts, meiões e chuteiras.
 const band=y<.108?0:y<.435?1:y<.71?2:y<.998?3:y<1.515?4:5;
 const key=`${Math.round(x/cell)},${Math.round(y/cell)},${Math.round(z/cell)}:${x<0?-1:1}:${band}`;
 let id=lookup.get(key);if(id===undefined){id=clusters.length;lookup.set(key,id);clusters.push({position:[0,0,0],ancestry:[0,0,0],count:0});}
 const c=clusters[id];c.count++;for(let k=0;k<3;k++){c.position[k]+=source.positions[i+k];c.ancestry[k]+=source.ancestry[i+k];}remap.push(id);
}
for(let i=0;i<source.indices.length;i+=3){const a=remap[source.indices[i]],b=remap[source.indices[i+1]],c=remap[source.indices[i+2]];if(a!==b&&a!==c&&b!==c)indices.push(a,b,c);}
const positions=[],ancestry=[];for(const c of clusters)for(let k=0;k<3;k++){positions.push(+(c.position[k]/c.count).toFixed(5));ancestry.push(+(c.ancestry[k]/c.count).toFixed(5));}
const result={license:source.license,source:source.source+'; gameplay mesh',height:source.height,positions,ancestry,indices,joints:source.joints};
writeFileSync('assets/athlete-gameplay.json',JSON.stringify(result));
console.log(`Malha de execução preparada: ${source.positions.length/3} -> ${positions.length/3} vértices; ${source.indices.length/3} -> ${indices.length/3} triângulos.`);
