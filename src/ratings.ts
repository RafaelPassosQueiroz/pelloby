import {CONFIG as C,type TeamId} from './config.ts';

export interface OutfieldRatings {VEL:number;FIN:number;PAS:number;DRI:number;DEF:number;FIS:number;}
export interface KeeperRatings {REF:number;POS:number;CAP:number;SAI:number;ALC:number;REP:number;}
export interface Skills {
 acceleration:number;sprint:number;ballPace:number;finishing:number;shotPower:number;weakFoot:number;
 shortPass:number;longPass:number;through:number;cross:number;vision:number;control:number;agility:number;
 tackling:number;marking:number;anticipation:number;strength:number;balance:number;endurance:number;recovery:number;
}
export interface AthleteProfile {
 kind:'outfield'|'keeper';overall:number;ratings:OutfieldRatings|KeeperRatings;foot:'left'|'right';skills:Skills;
 physical:{walk:number;sprint:number;acceleration:number;deceleration:number;turn:number;ballPace:number;drain:number;recovery:number;
  markingSpeed:number;shieldSpeed:number;tackleReach:number;tackleCooldown:number;tackleRecovery:number;slideWindup:number;slideRecovery:number;
  skillDuration:number;skillCooldown:number;keeperSpeed:number;catchReach:number;catchHeight:number;reflexDelay:number;};
}
type Actor={team:TeamId;slot:number};
type Row={ratings:OutfieldRatings|KeeperRatings;foot:'left'|'right';acc?:number;top?:number;strength?:number;endurance:number;weak:number;};
const rows:Row[][]=[
 [
  {ratings:{REF:95,POS:95,CAP:94,SAI:86,ALC:97,REP:76},foot:'left',endurance:76,weak:55},
  {ratings:{VEL:82,FIN:48,PAS:76,DRI:61,DEF:92,FIS:93},foot:'right',acc:-5,top:5,strength:97,endurance:88,weak:60},
  {ratings:{VEL:95,FIN:86,PAS:83,DRI:96,DEF:49,FIS:76},foot:'right',acc:2,strength:66,endurance:84,weak:70},
  {ratings:{VEL:83,FIN:88,PAS:88,DRI:88,DEF:81,FIS:90},foot:'right',strength:90,endurance:92,weak:84},
  {ratings:{VEL:97,FIN:95,PAS:83,DRI:94,DEF:44,FIS:82},foot:'right',top:1,strength:78,endurance:84,weak:84}
 ],
 [
  {ratings:{REF:91,POS:88,CAP:89,SAI:91,ALC:86,REP:84},foot:'right',endurance:80,weak:60},
  {ratings:{VEL:75,FIN:43,PAS:86,DRI:71,DEF:90,FIS:79},foot:'right',strength:77,endurance:84,weak:68},
  {ratings:{VEL:78,FIN:79,PAS:95,DRI:93,DEF:74,FIS:70},foot:'right',acc:3,strength:57,endurance:87,weak:86},
  {ratings:{VEL:90,FIN:87,PAS:91,DRI:97,DEF:53,FIS:68},foot:'left',acc:4,top:-1,strength:59,endurance:80,weak:66},
  {ratings:{VEL:91,FIN:90,PAS:88,DRI:89,DEF:73,FIS:83},foot:'left',acc:1,strength:74,endurance:93,weak:70}
 ]
];
const limit=(v:number)=>Math.max(0,Math.min(99,v));
const bounded=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
function build(row:Row,team:number,slot:number):AthleteProfile{
 const keeper=slot===0,k=keeper?row.ratings as KeeperRatings:null;
 const r:OutfieldRatings=k?{VEL:55+(k.SAI-86)*2.2,FIN:25,PAS:k.REP,DRI:44+(k.SAI-75)*.45+(k.REP-70)*.25,DEF:43+(k.SAI-86)*.6,FIS:team===0?88:81}:row.ratings as OutfieldRatings;
 const skill:Skills={acceleration:limit(r.VEL+(row.acc??0)),sprint:limit(r.VEL+(row.top??0)),ballPace:r.VEL*.65+r.DRI*.35,
  finishing:r.FIN,shotPower:limit(r.FIN+(slot===1?18:team===1&&slot===4?3:0)),weakFoot:row.weak,
  shortPass:limit(r.PAS+2),longPass:r.PAS,through:limit(r.PAS+(team===1&&slot===2?3:0)),cross:limit(r.PAS+(team===1&&slot>=3?4:slot===3?-4:0)),vision:limit(r.PAS+2),
  control:limit(r.DRI+2),agility:limit(r.DRI-(slot===1?5:team===0&&slot===3?5:0)),tackling:r.DEF,marking:r.DEF,anticipation:limit(r.DEF+(team===1&&slot===1?5:2)),
  strength:row.strength??r.FIS,balance:r.FIS*.55+r.DRI*.45,endurance:row.endurance,recovery:r.FIS*.4+row.endurance*.6};
 const overall=k?Math.round(k.REF*.25+k.POS*.25+k.CAP*.2+k.SAI*.1+k.ALC*.15+k.REP*.05):slot===1?
  Math.round(r.VEL*.15+r.FIN*.03+r.PAS*.17+r.DRI*.05+r.DEF*.35+r.FIS*.25):slot===4?
  Math.round(r.VEL*.2+r.FIN*.35+r.PAS*.1+r.DRI*.15+r.DEF*.03+r.FIS*.17):Math.round(r.VEL*.2+r.FIN*.2+r.PAS*.2+r.DRI*.25+r.DEF*.05+r.FIS*.1);
 const walk=(C.player.walkSpeed+(skill.acceleration-82)*.016)*C.pace.movement;
 return {kind:keeper?'keeper':'outfield',overall,ratings:row.ratings,foot:row.foot,skills:skill,physical:{
  walk,sprint:walk*C.pace.sprintAdvantage*C.pace.sprint,acceleration:bounded(C.player.acceleration+(skill.acceleration-82)*.30,9,22),deceleration:C.player.deceleration+(skill.balance-80)*.11,turn:bounded(C.player.turnRate+(skill.agility-80)*.12,6.5,13),
  ballPace:.80+skill.ballPace*.0019,drain:C.player.staminaDrain*bounded(1.30-(skill.endurance-65)*.02,.65,1.65),recovery:C.player.staminaRecovery*bounded(.75+(skill.recovery-65)*.015,.65,1.4),
  markingSpeed:(C.player.walkSpeed-1+(skill.marking-75)*.026)*C.pace.movement,shieldSpeed:(2.4+(skill.strength-70)*.015)*C.pace.movement,tackleReach:C.player.tackleReach+(skill.tackling-75)*.005,tackleCooldown:bounded(C.defending.tackleCooldown+(75-skill.tackling)*.007,.36,1.1),tackleRecovery:.34+(75-skill.tackling)*.004,
  slideWindup:C.defending.slideWindup+(75-skill.tackling)*.001,slideRecovery:C.defending.slideRecovery+(75-skill.tackling)*.006,skillDuration:bounded(.43-(skill.control-60)*.0045,.25,.48),skillCooldown:bounded(.5-(skill.control-60)*.008,.16,.6),
  keeperSpeed:k?C.ai.keeperSpeed+(k.SAI-88)*.09:C.ai.keeperSpeed,catchReach:k?.96+(k.ALC-80)*.018:1.22,catchHeight:k?2.25+(k.ALC-80)*.012:2.45,reflexDelay:k?.07+(99-k.REF)*.007:.12
 }};
}
export const PROFILES:readonly (readonly AthleteProfile[])[]=rows.map((team,id)=>team.map((row,slot)=>build(row,id,slot)));
export const profileFor=(p:Actor)=>PROFILES[p.team][p.slot];

/** Pé fraco e desequilíbrio só pesam em batidas exigentes; não mudam o destinatário escolhido. */
export function executionQuality(p:Actor&{angle:number},target:{x:number;z:number}){
 const profile=profileFor(p),cross= Math.sin(p.angle)*target.z-Math.cos(p.angle)*target.x;
 const weaker=profile.foot==='right'?cross<-.3:cross>.3;
 const backwards=Math.sin(p.angle)*target.x+Math.cos(p.angle)*target.z<-.35;
 return Math.max(.82,1-(weaker?(99-profile.skills.weakFoot)*.0012:0)-(backwards?.025:0));
}
