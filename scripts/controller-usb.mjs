import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {startControllerServer,openBrowser} from './controller-server.mjs';

const projectRoot=fileURLToPath(new URL('../',import.meta.url));

export function findAdb({env=process.env,platform=process.platform,exists=existsSync}={}){
 const binary=platform==='win32'?'adb.exe':'adb';
 const candidates=[env.FUTEBOL_ADB,path.join(projectRoot,'tools','android','platform-tools',binary)];
 for(const key of ['ANDROID_HOME','ANDROID_SDK_ROOT'])if(env[key])candidates.push(path.join(env[key],'platform-tools',binary));
 if(env.LOCALAPPDATA)candidates.push(path.join(env.LOCALAPPDATA,'Android','Sdk','platform-tools',binary));
 if(env.USERPROFILE)candidates.push(path.join(env.USERPROFILE,'AppData','Local','Android','Sdk','platform-tools',binary));
 if(env.HOME)candidates.push(path.join(env.HOME,'Android','Sdk','platform-tools',binary),path.join(env.HOME,'Library','Android','sdk','platform-tools',binary));
 for(const folder of (env.PATH??env.Path??'').split(platform==='win32'?';':':'))if(folder)candidates.push(path.join(folder.replace(/^"|"$/g,''),binary));
 return candidates.find(candidate=>candidate&&exists(candidate))??null;
}

export function usbHelp(error){
 const text=String(error?.stderr??'')+' '+String(error?.message??error);
 if(/unauthorized|not authorized/i.test(text))return 'Desbloqueie o Android e aceite "Permitir depuração USB" na tela do celular.';
 if(/more than one/i.test(text))return 'Deixe somente um celular conectado por USB.';
 if(/offline/i.test(text))return 'Android offline. Reconecte o cabo e mantenha o celular desbloqueado.';
 if(/no devices|no device|device not found|unknown/i.test(text))return 'Conecte um cabo de dados, ative a depuração USB no Android e aguarde o reconhecimento. Se necessário, selecione Transferência de arquivos no USB.';
 if(/ENOENT/i.test(text))return 'ADB não encontrado. Confira a instalação do Android SDK Platform-Tools.';
 return 'Não foi possível configurar o USB: '+text.trim().slice(0,240);
}

/** Encaminha somente a porta do jogo e abre o navegador; não instala aplicativos no celular. */
export async function prepareUsbLink({run,port,phoneUrl}){
 const url=new URL(phoneUrl);
 if(!Number.isInteger(port)||port<1||port>65535||url.protocol!=='http:'||url.hostname!=='127.0.0.1'||Number(url.port||80)!==port||url.username||url.password||url.hash||url.pathname!=='/controle'||!/^\?chave=[a-f0-9]{24}$/.test(url.search))throw new Error('Endereço USB inválido.');
 const {stdout}=await run(['-d','get-serialno']);const serial=stdout.trim();
 if(!/^[A-Za-z0-9._:-]+$/.test(serial)||serial==='unknown')throw new Error('Nenhum Android USB autorizado foi encontrado.');
 await run(['-s',serial,'reverse',`tcp:${port}`,`tcp:${port}`]);
 try{await run(['-s',serial,'shell','am','start','-a','android.intent.action.VIEW','-d',url.href]);}catch(error){error.usbSerial=serial;throw error;}
 return serial;
}

export async function startUsbController({port=4176,open=false,adbPath=findAdb(),log=message=>process.stdout.write(message+'\n')}={}){
 if(!adbPath)throw new Error('ADB não encontrado. Instale o Android SDK Platform-Tools ou defina FUTEBOL_ADB com o caminho de adb.exe. Veja CONTROLE-USB.md.');
 if(!existsSync(path.join(projectRoot,'dist','controle.html')))throw new Error('Gere o jogo primeiro: npm run build');
 const run=(args,timeout=8000)=>new Promise((resolve,reject)=>execFile(adbPath,args,{timeout,windowsHide:true,maxBuffer:65536},(error,stdout,stderr)=>{if(error){error.stderr=stderr;reject(error);}else resolve({stdout,stderr});}));
 const app=await startControllerServer({port,host:'127.0.0.1',mode:'usb',addresses:[{name:'USB Android',address:'127.0.0.1'}]});
 let stopped=false,busy=false,activeSerial=null,previousMessage='',pending=Promise.resolve();const configured=new Set();
 const report=message=>{if(previousMessage!==message){previousMessage=message;log(message);}};
 log(`\nCLÁSICO / FIVE — ANDROID POR USB\n\nNo computador: ${app.hostUrl}\n\n1. Conecte o Android ao PC com um cabo de dados.\n2. Ative Opções do desenvolvedor > Depuração USB no celular.\n3. Aceite a autorização do computador na tela do Android.\n\nO controle abrirá automaticamente no navegador do celular.\nWi-Fi e dados móveis não são necessários. Mantenha este terminal aberto.\n`);
 if(open)openBrowser(app.hostUrl);
 const poll=async()=>{
  if(stopped||busy)return;busy=true;
  try{
   const state=await run(['-d','get-state']);if(stopped)return;if(state.stdout.trim()!=='device')throw new Error('Android '+state.stdout.trim());
   if(activeSerial&&!app.connected){const forwards=await run(['-s',activeSerial,'reverse','--list']);if(!forwards.stdout.split(/\r?\n/).some(line=>line.trim().endsWith(`tcp:${app.port} tcp:${app.port}`)))activeSerial=null;}
   if(stopped)return;
   if(!activeSerial){activeSerial=await prepareUsbLink({run,port:app.port,phoneUrl:app.links[0].url});configured.add(activeSerial);if(!stopped)report('USB configurado. O controle foi aberto no Android. Use o celular na horizontal.');}
   else if(app.connected)report('Controle USB conectado ao jogo. Pronto para jogar.');
  }catch(error){if(error.usbSerial)configured.add(error.usbSerial);activeSerial=null;if(!stopped)report(usbHelp(error));}
  finally{busy=false;}
 };
 const schedule=()=>{if(!stopped&&!busy)pending=poll();};const timer=setInterval(schedule,1500);schedule();
 return {...app,close:async()=>{stopped=true;clearInterval(timer);await pending;await app.close();await Promise.allSettled([...configured].map(serial=>run(['-s',serial,'reverse','--remove',`tcp:${app.port}`],2000)));}};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const index=process.argv.indexOf('--port'),port=index<0?4176:Number(process.argv[index+1]);if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Porta inválida.');
  const app=await startUsbController({port,open:process.argv.includes('--open')});
  let closing=false;const stop=async()=>{if(closing)return;closing=true;await app.close();process.exit(0);};process.on('SIGINT',stop);process.on('SIGTERM',stop);
 }catch(error){process.stderr.write(`\nNão foi possível iniciar o USB: ${error.code==='EADDRINUSE'?'a porta está ocupada. Feche o conector USB anterior ou use --port 4177.':error.message}\n`);process.exitCode=1;}
}
