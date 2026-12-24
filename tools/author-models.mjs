import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const portable=fileURLToPath(new URL('.cache/blender-4.5.3-windows-x64/blender.exe',import.meta.url));
const executable=process.env.BLENDER_BIN??(existsSync(portable)?portable:'blender');
const result=spawnSync(executable,['--background','--factory-startup','--python-exit-code','1','--python','tools/author-athletes.py'],{cwd:root,stdio:'inherit'});
if(result.error){console.error('Defina BLENDER_BIN com o caminho do Blender 4.5 ou coloque o Blender portátil em tools/.cache.');console.error(result.error.message);process.exit(1);}
process.exit(result.status??1);
