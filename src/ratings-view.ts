import {TEAMS,type TeamId} from './config.ts';
import {PROFILES,type AthleteProfile} from './ratings.ts';

const descriptions:Record<string,string>={VEL:'Velocidade: aceleração e velocidade máxima',FIN:'Finalização: precisão e força do chute',PAS:'Passe: passe curto, longo, cruzamento e visão',DRI:'Drible: domínio, agilidade e condução',DEF:'Defesa: bote, marcação e antecipação',FIS:'Físico: força, equilíbrio e resistência',REF:'Reflexos',POS:'Posicionamento',CAP:'Captação e segurança da defesa',SAI:'Saídas do gol',ALC:'Alcance',REP:'Reposição de bola'};
export function attributesHTML(profile:AthleteProfile){
 return `<span class="athlete-attributes">${Object.entries(profile.ratings).map(([key,value])=>`<span class="athlete-attribute" title="${descriptions[key]}" aria-label="${descriptions[key]}: ${value}"><small>${key}</small><b>${value}</b><i style="--rating:${value}%"></i></span>`).join('')}</span>`;
}
export function rosterHTML(team:TeamId){
 return `<span class="rated-roster">${TEAMS[team].players.map((player,slot)=>{
  const profile=PROFILES[team][slot];
  return `<span class="athlete-card"><span class="athlete-heading"><span class="athlete-overall" title="Overall ponderado pela posição"><b>${profile.overall}</b><small>GER</small></span><span class="athlete-name"><strong>${player.name}</strong><small>${player.role} · #${player.number} · ${profile.foot==='right'?'Destro':'Canhoto'}</small></span></span>${attributesHTML(profile)}</span>`;
 }).join('')}</span>`;
}
