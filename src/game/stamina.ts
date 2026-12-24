import {CONFIG as C} from '../config.ts';
import type {AthleteProfile} from '../ratings.ts';
import {clamp} from './math.ts';
import type {EnduranceState,Player} from './types.ts';

export const newEndurance=():EnduranceState=>({capacity:1,effort:0,recoveryWait:0});

/** Fôlego do pique e capacidade de recuperação são reservas diferentes.
 * A capacidade só perde pontos pelo esforço acumulado, sem ciclos de recarga
 * completa. Descansar recupera o pique até o teto atual de cada atleta. */
export function updateStamina(p:Player,dt:number,sprinting:boolean,hasBall:boolean,moving:number,shielding:boolean,physical:Pick<AthleteProfile['physical'],'drain'|'recovery'>){
 const state=p.endurance,s=C.stamina;
 if(sprinting){
  const intensity=clamp((moving-.15)/.85,.05,1),spent=physical.drain*s.drainScale*(hasBall?1:s.offBallDrain)*intensity*dt;
  const before=Math.max(0,state.effort-s.capacityGrace);state.effort+=spent;
  const fatigue=Math.max(0,state.effort-s.capacityGrace)-before;
  state.capacity=Math.max(s.capacityFloor,state.capacity-fatigue*s.capacityLossPerEffort);
  p.stamina=clamp(p.stamina-spent,0,state.capacity);state.recoveryWait=s.recoveryDelay;
 }else if(shielding){
  p.stamina=clamp(p.stamina-C.duels.holdDrain*s.shieldDrainScale*dt,0,state.capacity);state.recoveryWait=s.recoveryDelay;
 }else{
  const recoveringDt=Math.max(0,dt-state.recoveryWait);state.recoveryWait=Math.max(0,state.recoveryWait-dt);
  const headroom=clamp((state.capacity-p.stamina)/state.capacity,0,1),taper=.55+.45*headroom;
  const recovery=physical.recovery*s.recoveryScale*(hasBall?1:s.offBallRecovery)*(moving<.1?s.idleRecovery:1)*taper;
  p.stamina=clamp(p.stamina+recovery*recoveringDt,0,state.capacity);
 }
}

/** Curva contínua: o cansaço reduz um pouco o pique, sem desligá-lo num limiar
 * que faria o jogador alternar automaticamente entre correr e recuperar. */
export function staminaSpeed(p:Player){
 const s=C.stamina,capacity=p.endurance.capacity,energy=clamp(p.stamina/(capacity*.75),0,1),smooth=energy*energy*(3-2*energy);
 const accumulated=(1-capacity)/(1-s.capacityFloor);
 return (1-s.maxSpeedLoss*(1-smooth))*(1-s.capacitySpeedLoss*accumulated);
}
