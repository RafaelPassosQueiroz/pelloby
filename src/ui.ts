import {CONFIG as C,TEAMS,type TeamId} from './config.ts';
import type {Match} from './game/match.ts';
import type {Input} from './input.ts';
import {crestData} from './render/textures.ts';
import {matchReportHTML} from './match-report.ts';
import './match-report.css';
import './keeper-possession.css';
import {rosterHTML} from './ratings-view.ts';
import './ratings.css';

export class Interface {
 layer:HTMLDivElement;hud:HTMLDivElement;modal:HTMLDivElement;map:HTMLCanvasElement;ctx:CanvasRenderingContext2D;
 crests=[crestData(0),crestData(1)];onStart=(_players:1|2=1)=>{};onTraining=()=>{};onTrainingMode=(_mode:'shoot'|'keep'|'alternate')=>{};onTeam=(_team:TeamId)=>{};onPause=()=>{};onResume=()=>{};onExit=()=>{};onAgain=()=>{};onSkipReplay=()=>{};
 private elements:Record<string,HTMLElement>={};
 private labels:Record<string,string>={};private playerCrestTeam=-1;private opponentCrestTeam=-1;
 private text(id:string,value:string){if(this.labels[id]===value)return;this.labels[id]=value;this.elements[id].textContent=value;}
 constructor(container:HTMLElement){
  this.layer=document.createElement('div');this.layer.className='screen-layer';container.append(this.layer);
  this.hud=document.createElement('div');this.hud.className='hud hidden';this.hud.innerHTML=`
   <div class="scorebug"><div class="score-club home"><img src="${this.crests[0]}" alt=""><span>RMA</span></div><strong id="score-home">0</strong><span class="score-divider">:</span><strong id="score-away">0</strong><div class="score-club away"><span>BAR</span><img src="${this.crests[1]}" alt=""></div><small class="match-period" id="period">1º T</small><time id="clock">02:00</time></div>
   <button class="pause-button" aria-label="Pausar partida" title="Pausar · Esc"><span></span><span></span></button>
   <div class="keeper-possession hidden" id="keeper-possession"><div class="keeper-countdown" id="keeper-countdown"><strong id="keeper-seconds">5</strong></div><div><small id="keeper-status">GOLEIRO · BOLA NAS MÃOS</small><span id="keeper-hint"></span></div></div>
   <div class="phase-banner hidden" id="phase-banner"><small id="phase-kicker"></small><strong id="phase-title"></strong><span id="phase-subtitle"></span></div>
   <div class="replay-label hidden" id="replay-label"><i></i> REPLAY <span>CLÁSICO / FIVE</span><button id="skip-replay" title="Enter ou Espaço">Pular replay <kbd>↵</kbd></button></div>
   <div class="player-panel"><div class="power-panel hidden" id="power-panel"><span id="power-label">FORÇA</span><div><i id="power-fill"></i></div></div><div class="player-caption"><img id="player-crest" src="${this.crests[0]}" alt=""><div><small id="player-role">PIVÔ</small><strong id="player-name"></strong></div><b id="player-number"></b></div><div class="stamina-track"><i id="stamina-fill"></i></div></div>
   <canvas class="minimap" width="440" height="280" aria-label="Minimapa tático"></canvas>
   <div class="opponent-panel hidden" id="opponent-panel"><small>POSSE ADVERSÁRIA</small><div><strong id="opponent-name"></strong><img id="opponent-crest" src="${this.crests[1]}" alt=""></div></div>`;
  container.append(this.hud);this.hud.querySelector('button')!.onclick=()=>this.onPause();
  this.hud.querySelector<HTMLButtonElement>('#skip-replay')!.onclick=()=>this.onSkipReplay();
  this.modal=document.createElement('div');this.modal.className='modal-layer hidden';container.append(this.modal);
  this.map=this.hud.querySelector('canvas')!;this.ctx=this.map.getContext('2d')!;
  this.hud.querySelectorAll<HTMLElement>('[id]').forEach(el=>this.elements[el.id]=el);
 }
 home(){
  this.hud.classList.add('hidden');this.modal.classList.add('hidden');this.layer.classList.remove('hidden');this.layer.className='screen-layer home-screen';
  this.layer.innerHTML=`<div class="edition"><span class="edition-symbol">///</span> FUTEBOL EM SUA ESSÊNCIA <span class="edition-right">EDIÇÃO 01 / 5 × 5</span></div>
   <div class="hero"><p class="eyebrow"><i></i> DOIS RIVAIS. UM CAMPO.</p><h1>CLÁSICO<span class="title-slash">/</span><br><span class="title-five">FIVE<span class="title-dot">.</span></span></h1><p class="hero-description">O tamanho do campo muda.<br>A grandeza do clássico, nunca.</p><button class="primary-button start-button">Começar <span>↗</span></button></div>
   <div class="home-bottom"><span>REAL MADRID <em>×</em> FC BARCELONA</span><span>3D / 2 TEMPOS DE 2 MINUTOS / TECLADO</span></div>`;
  const solo=this.layer.querySelector<HTMLButtonElement>('.start-button')!;solo.textContent='1 jogador';solo.setAttribute('aria-label','1 jogador — contra a IA');solo.onclick=()=>this.onStart(1);
  const duo=document.createElement('button');duo.className='primary-button multiplayer-button';duo.textContent='2 jogadores';duo.setAttribute('aria-label','2 jogadores — um celular para cada jogador');duo.onclick=()=>this.onStart(2);solo.after(duo);
  const trainingButton=document.createElement('button');trainingButton.className='training-entry';trainingButton.textContent='Treinar pênaltis  ↗';trainingButton.onclick=()=>this.onTraining();this.layer.querySelector('.hero')?.append(trainingButton);
 }
 training(){this.hud.classList.add('hidden');this.layer.className='screen-layer selection-screen';this.layer.innerHTML='<div class="selection-header"><span class="wordmark">CLÁSSICO <em>/</em> FIVE</span><button class="training-entry" id="training-back">← Início</button></div><div class="selection-heading"><p class="eyebrow">TREINO LIVRE</p><h2>Escolha o exercício.</h2><p>Mesma cobrança e física da disputa oficial. O treino reinicia após cada tentativa.</p></div><div class="training-options"><button class="team-card" data-training="shoot"><h3>Cobranças</h3><p>Você bate; o goleiro responde.</p></button><button class="team-card" data-training="keep"><h3>Defesas</h3><p>Você controla o goleiro contra cobranças da IA.</p></button><button class="team-card" data-training="alternate"><h3>Alternar lados</h3><p>Treine cobrança e defesa, uma tentativa de cada vez.</p></button></div>';this.layer.querySelector('#training-back')!.addEventListener('click',()=>this.home());this.layer.querySelectorAll<HTMLButtonElement>('[data-training]').forEach(b=>b.onclick=()=>this.onTrainingMode(b.dataset.training as 'shoot'|'keep'|'alternate'));}
 selection(players:1|2=1,ready=true){
  this.layer.className='screen-layer selection-screen';
  this.layer.innerHTML=`<div class="selection-header"><span class="wordmark">CLÁSICO <em>/</em> FIVE</span><span class="eyebrow">01 — ESCOLHA SEU LADO</span></div><div class="selection-heading"><p class="eyebrow">A RIVALIDADE COMEÇA AQUI</p><h2>Defenda suas cores.</h2><p>Escolha seu clube e entre em campo. Notas de 0 a 99; GER considera a posição.</p></div><div class="team-grid">${TEAMS.map((team,i)=>`<button class="team-card team-${i}" data-team="${i}"><div class="team-card-top"><span>0${i+1} / ${i===0?'LOS BLANCOS':'BLAUGRANA'}</span><span class="team-arrow">↗</span></div><img class="team-crest" src="${this.crests[i]}" alt="Emblema inspirado no ${team.name}"><h3>${team.name}</h3><p class="team-formation">1 GOLEIRO <span> / </span> 4 JOGADORES DE LINHA</p>${rosterHTML(i as TeamId)}<span class="team-enter">JOGAR COM ${team.short}<span>→</span></span></button>`).join('')}</div>
   <div class="control-guide"><div><kbd>W A S D</kbd><span>Mover</span></div><div><kbd>SHIFT</kbd><span>Correr</span></div><div><kbd>K</kbd><span>Passe / Trocar</span></div><div><kbd>J</kbd><span>Alto / Carrinho</span></div><div><kbd>I</kbd><span>Profundidade</span></div><div><kbd>L</kbd><span>Chute / Desarme</span></div><div><kbd>E</kbd><span>Toque / Corte / Marcar</span></div><div><kbd>R</kbd><span>Pedalada</span></div><div><kbd>ESPAÇO</kbd><span>Proteger / Corpo</span></div><div><kbd>ESC</kbd><span>Pausar</span></div><p>E: toque curto para frente; E + direção relativa ao corpo: corte forte. R: pedalada; emende E + direção e L para cortar e chutar. Na defesa, segure E para conter. Espaço: segure para proteger ou disputar o corpo. K/Q troca sem posse; J/K/I passam ao tocar. J também intercepta passes com o carrinho. Enter/Espaço pula o replay.</p></div>`;
  this.layer.querySelectorAll<HTMLButtonElement>('[data-team]').forEach(b=>b.onclick=()=>this.onTeam(Number(b.dataset.team) as TeamId));
  const mode=document.createElement('p');mode.id='selection-mode';mode.className='selection-mode';this.layer.querySelector('.selection-heading')!.append(mode);
  const back=document.createElement('button');back.className='training-entry';back.textContent='← Trocar modo';back.onclick=()=>this.onExit();this.layer.querySelector('.selection-header')!.append(back);
  this.setSelectionReady(players,ready);
 }
 setSelectionReady(players:1|2,ready:boolean){const label=this.layer.querySelector<HTMLElement>('#selection-mode');if(!label)return;label.textContent=players===1?'1 jogador · Você contra a IA':ready?'2 jogadores · Jogador 1 escolhe o time; jogador 2 fica com o rival.':'2 jogadores · Conecte um celular em cada QR Code para escolher o time.';this.layer.querySelectorAll<HTMLButtonElement>('[data-team]').forEach(button=>button.disabled=players===2&&!ready);}
 playing(){this.layer.classList.add('hidden');this.hud.classList.remove('hidden');this.modal.classList.add('hidden');}
 pause(match:Match,canResume=true){this.modal.classList.remove('hidden');this.modal.innerHTML=matchReportHTML(match,this.crests,'pause');const resume=this.modal.querySelector<HTMLButtonElement>('#resume')!;resume.disabled=!canResume;resume.textContent=canResume?'Continuar':'Aguardando os dois jogadores';resume.onclick=()=>{if(!resume.disabled)this.onResume();};this.modal.querySelector<HTMLButtonElement>('#exit')!.onclick=()=>this.onExit();if(canResume)resume.focus({preventScroll:true});}
 setResumeAvailable(available:boolean){const resume=this.modal.querySelector<HTMLButtonElement>('#resume');if(resume){resume.disabled=!available;resume.textContent=available?'Continuar':'Aguardando os dois jogadores';}}
 resume(){this.modal.classList.add('hidden');}
 end(match:Match){
  this.hud.classList.add('hidden');this.modal.classList.remove('hidden');
  this.modal.innerHTML=matchReportHTML(match,this.crests);
  this.modal.querySelector<HTMLButtonElement>('#again')!.onclick=()=>this.onAgain();this.modal.querySelector<HTMLButtonElement>('#home')!.onclick=()=>this.onExit();
 }
 update(match:Match,input:Input){
  const el=this.elements,p=match.controlled,data=TEAMS[p.team].players[p.slot];
  this.text('score-home',String(match.score[0]));this.text('score-away',String(match.score[1]));const seconds=Math.ceil(match.remaining);this.text('clock',`${Math.floor(seconds/60).toString().padStart(2,'0')}:${(seconds%60).toString().padStart(2,'0')}`);el.clock.classList.toggle('clock-final',seconds<31);
  this.text('period',match.phase==='halftime'?'INT':`${match.half}º T`);
  this.text('player-name',data.short);this.text('player-role',match.ball.heldBy===p.id?'BOLA NAS MÃOS':p.controlTime>0?'DOMINANDO A BOLA':p.duel.skill?'DRIBLE':p.duel.shielding?'PROTEGENDO A BOLA':p.duel.marking?'CONTENÇÃO':p.duel.bracing?'DISPUTA DE CORPO':data.role.toUpperCase());this.text('player-number',String(data.number));if(this.playerCrestTeam!==p.team){this.playerCrestTeam=p.team;(el['player-crest'] as HTMLImageElement).src=this.crests[p.team];}el['stamina-fill'].style.width=`${(p.stamina*100).toFixed(1)}%`;el['stamina-fill'].style.background=p.stamina<.25?'#e8a670':'#d5edaa';
  const keeper=match.keeperHolding;el['keeper-possession'].classList.toggle('hidden',!keeper||match.phase!=='live');
  if(keeper){const ours=keeper.team===match.human;this.text('keeper-seconds',String(Math.ceil(match.keeperHoldRemaining)));this.text('keeper-status',`${TEAMS[keeper.team].players[0].short} · ${ours?'REPONHA EM ATÉ 5s':'REPOSIÇÃO ADVERSÁRIA'}`);this.text('keeper-hint',ours?'Y/I conduzir · A/K passe · X/J lançamento · B/L chute':'Bola protegida nas mãos do goleiro');el['keeper-countdown'].style.setProperty('--time',`${match.keeperHoldRemaining/C.goalkeeping.handSeconds*360}deg`);el['keeper-possession'].classList.toggle('is-urgent',match.keeperHoldRemaining<2);}
  el['power-panel'].classList.toggle('hidden',!input.charge);el['power-fill'].style.width=`${Math.max(2,input.power*100).toFixed(1)}%`;
  const powerName=({pass:'PASSE',cross:'PASSE ALTO',shot:'CHUTE',through:'PROFUNDIDADE'} as Record<string,string>)[input.charge?.action??'pass'],receiver=match.pointedReceiver;
  this.text('power-label',input.charge&&input.charge.action!=='shot'?(receiver?`${powerName} → ${TEAMS[receiver.team].players[receiver.slot].short}`:`${powerName} LIVRE`):powerName);
  const opp=match.ball.owner!==null?match.players[match.ball.owner]:null;el['opponent-panel'].classList.toggle('hidden',!opp||opp.team===match.human);if(opp){this.text('opponent-name',TEAMS[opp.team].players[opp.slot].short);if(this.opponentCrestTeam!==opp.team){this.opponentCrestTeam=opp.team;(el['opponent-crest'] as HTMLImageElement).src=this.crests[opp.team];}}
  const banner=el['phase-banner'],isReplay=match.phase==='replay';el['replay-label'].classList.toggle('hidden',!isReplay);
  const lastPlayNotice=match.lastPlay&&match.lastPlayNoticeSeconds>0;
  banner.classList.toggle('hidden',!['kickoff','halftime','restart','celebration','shootout'].includes(match.phase)&&!lastPlayNotice);
  if(lastPlayNotice){this.text('phase-kicker','TEMPO ESGOTADO');this.text('phase-title','ÚLTIMO LANCE');this.text('phase-subtitle',match.half===1?'O primeiro tempo termina quando a bola sair.':'A partida termina quando a bola sair.');}
  else if(match.phase==='halftime'){this.text('phase-kicker','FIM DO PRIMEIRO TEMPO');this.text('phase-title','INTERVALO');this.text('phase-subtitle','Troca de lado · segundo tempo em instantes');}
  else if(match.phase==='shootout'&&match.shootoutScore){const s=match.shootoutScore,a=match.shootoutAttempts!;this.text('phase-kicker',match.penaltyTraining?'TREINO DE PÊNALTIS':'DISPUTA DE PÊNALTIS');this.text('phase-title',`${s[0]}  —  ${s[1]}`);this.text('phase-subtitle',match.shootoutResult??(match.penaltyRole==='keeper'?'Joystick para escolher a direção · A para saltar':match.penaltyRole==='shooter'?'Joystick para mirar · segure e solte B/L para chutar':`Cobranças RMA ${a[0]} · BAR ${a[1]}`));}
  if(match.phase==='kickoff'){this.text('phase-kicker',`${match.half}º TEMPO · SAÍDA DE BOLA`);this.text('phase-title',match.remaining===C.match.halfDuration?(match.half===1?'VAMOS AO JOGO.':'SEGUNDO TEMPO.'):'BOLA EM JOGO.');this.text('phase-subtitle',match.direction(match.human)>0?`${TEAMS[match.human].name} ataca para a direita →`:`← ${TEAMS[match.human].name} ataca para a esquerda`);}
  if(match.phase==='restart'&&match.restart&&!match.lastPlay){const r=match.restart;this.text('phase-kicker',TEAMS[r.team].name.toUpperCase());this.text('phase-title',r.kind);this.text('phase-subtitle',r.kind==='PÊNALTI'?(match.penaltyRole==='keeper'?'Joystick para posicionar · Espaço/A para saltar':'Joystick para mirar · segure e solte L/B para chutar'):r.team===match.human?(r.kind==='SAÍDA DE BOLA'?'A / K: toque obrigatório para o fixo ou um dos alas':r.kind==='ESCANTEIO'?'A/B/X/Y ou K/L/J/I: cobre o escanteio · direção apenas orienta':'Direção para mirar · K passe · J alto · I profundidade'):'Reposição adversária');}
  if(match.phase==='celebration'){this.text('phase-kicker',TEAMS[match.lastScorer].name.toUpperCase());this.text('phase-title','GOOOL!');const scorer=match.players[match.lastScorerId];this.text('phase-subtitle',TEAMS[scorer.team].players[scorer.slot].name);}
  this.drawMap(match);
 }
 drawMap(match:Match){
  const c=this.ctx,w=this.map.width,h=this.map.height;c.clearRect(0,0,w,h);const sx=9.2,sz=8.5,xx=(x:number)=>w/2+x*sx,zz=(z:number)=>h/2+z*sz;
  c.fillStyle='rgba(15,29,29,.53)';c.fillRect(27,27,386,226);c.strokeStyle='rgba(218,229,211,.28)';c.lineWidth=2;c.strokeRect(xx(-20),zz(-12.5),40*sx,25*sz);c.beginPath();c.moveTo(xx(0),zz(-12.5));c.lineTo(xx(0),zz(12.5));c.stroke();c.beginPath();c.ellipse(xx(0),zz(0),3*sx,3*sz,0,0,Math.PI*2);c.stroke();for(const s of [-1,1])c.strokeRect(xx(s>0?14:-20),zz(-6),6*sx,12*sz);
  const frame=match.phase==='replay'?match.replaySnapshot:{players:match.players,ball:match.ball};frame.players.forEach((p,i)=>{c.fillStyle=i<5?'#e9ece2':'#ca6584';c.beginPath();c.arc(xx(p.x),zz(p.z),4.8,0,Math.PI*2);c.fill();if(i===match.selected){c.strokeStyle='#d5ff81';c.lineWidth=2.5;c.beginPath();c.arc(xx(p.x),zz(p.z),8.5,0,Math.PI*2);c.stroke();}});c.fillStyle='#e4ff8e';c.beginPath();c.arc(xx(frame.ball.x),zz(frame.ball.z),3.6,0,Math.PI*2);c.fill();
 }
 error(message:string){this.layer.className='screen-layer error-screen';this.layer.innerHTML='<h2>Não foi possível abrir o campo.</h2><p></p>';this.layer.querySelector('p')!.textContent=message;}
}
