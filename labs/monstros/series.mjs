// Results live above the replay engine. A draw plays another round.
export function newSeries(target=2){
  return { target:target===1?1:2, wins:[0,0], round:1, recorded:false, done:false };
}
export function recordRound(series,winner){
  if(series.recorded||series.done)return series;
  if(![0,1,null].includes(winner))throw new RangeError('Unexpected winner');
  const wins=series.wins.slice();
  if(winner!==null)wins[winner]++;
  return {...series,wins,recorded:true,done:wins.includes(series.target)};
}
export function nextRound(series){
  if(!series.recorded)return series;
  return series.done?newSeries(series.target):{...series,recorded:false,round:series.round+1};
}
export const nextSeed=seed=>(Math.imul(seed,1664525)+1013904223)>>>0;
