// MIT · ai_assisted: true · human_reviewed: true
import {localSnapshot} from './standalone-host.js';

const validClock=ms=>Number.isFinite(ms)&&Math.abs(ms)<8.64e15-86400000;
const seasons=['spring','plum','summer','autumn','winter'];
const skies=['clear','rain','storm','overcast','snow','fog'];

export function forecast(ms,services){
  let data;
  try{data=services?.almanac?.now()}catch{/* Suspended or unavailable host. */}
  if(data?.floor!=null&&data.floor!==54)data=null;
  if(validClock(data?.ms))ms=data.ms;
  if(!validClock(ms))ms=Date.UTC(2024,2,4,1);

  // A partial host may supply only the clock or only a story override.
  const towerSeason=seasons.includes(data?.season)?data.season:localSnapshot(ms)?.season||'spring';
  const sky=skies.includes(data?.weather?.kind)?data.weather:localSnapshot(ms)?.weather;
  const kind=sky?.kind||'overcast';
  // S45 includes dry thunder. Only a scheduled wet spell is certainly rain.
  // Other unsupported events use cloud cover without inventing precipitation.
  const wet=kind==='rain'||kind==='storm'&&sky.source==='schedule';
  const weather=wet?'rain':kind==='clear'?'clear':'overcast';
  // The four local palettes use early summer for the plum-rain period.
  const season=towerSeason==='plum'?'summer':towerSeason;
  const hour=new Date(ms+32400000).getUTCHours();
  return {ms,season,hour,weather,towerSeason,kind};
}
