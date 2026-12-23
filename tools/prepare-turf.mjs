// Re-encode local CC0 materials for delivery; originals are kept outside public/.
import sharp from 'sharp';
import {mkdir,readFile,copyFile,readdir,rename} from 'node:fs/promises';
import {existsSync} from 'node:fs';
const source='assets/source/turf',target='public/assets/turf';await mkdir(source,{recursive:true});
const maps=['Color','NormalGL','Roughness','AmbientOcclusion'].map(name=>'Grass004_1K-JPG_'+name+'.jpg');
for(const file of await readdir(target)){
 if(maps.includes(file)){if(!existsSync(source+'/'+file))await copyFile(target+'/'+file,source+'/'+file);}
 else if(!existsSync(source+'/'+file))await rename(target+'/'+file,source+'/'+file);
}
await Promise.all(maps.map(async file=>{const buffer=await readFile(source+'/'+file);await sharp(buffer).jpeg({quality:file.includes('Normal')?94:88,mozjpeg:true,chromaSubsampling:'4:4:4'}).toFile(target+'/'+file);}));
console.log('Materiais PBR locais preparados. Originais preservados em assets/source/turf.');
