#!/usr/bin/env node
// Usage: node benchmark.cjs START_SEED SEEDS DURATION LOAD INTENSITY OUTPUT_DIR
// Each run returns all controllers and seven scenarios without cherry-picking.
const fs=require('node:fs'),path=require('node:path'),TR=require('./engine.js');
const [start=2000,seeds=100,duration=600,load=.3,intensity=.8,dir='.'] = process.argv.slice(2);
const config={start:Number(start),seeds:Number(seeds),duration:Number(duration),load:Number(load),intensity:Number(intensity)};
if(!Number.isInteger(config.start)||!Number.isInteger(config.seeds)||config.seeds<1||config.seeds>1000||!Number.isInteger(config.duration)||config.duration<30||config.duration>3600||config.load<0||config.load>1||config.intensity<0||config.intensity>1)throw Error('Invalid benchmark config');
let scenarios=[],trials=[];
const id=new Date().toISOString();
for(let scene=0;scene<TR.scenes.length;scene++){
 const rows=TR.batch({...config,scene});
 const summary=TR.summary(rows);
 scenarios.push({scenario:TR.scenes[scene],summary,delayCI:TR.pairedCI(rows),unsafeCI:TR.pairedCI(rows,'unsafe')});
 trials.push(...rows.map(r=>({batch:id,version:'2.0',...r,trialDuration:config.duration,trafficDemand:config.load,faultIntensity:config.intensity})));
}
fs.mkdirSync(dir,{recursive:true});
const batch={id,version:'2.0',...config,scenarios};
fs.writeFileSync(path.join(dir,'batch.json'),JSON.stringify(batch,null,2)+'\n');
const keys=Object.keys(trials[0]);
fs.writeFileSync(path.join(dir,'trial-results.csv'),[keys.join(','),...trials.map(r=>keys.map(k=>'"'+String(r[k]??'').replaceAll('"','""')+'"').join(','))].join('\n')+'\n');
console.log(JSON.stringify({id,config,count:trials.length,scenarios:scenarios.map(s=>({scenario:s.scenario,baselineUnsafe:s.summary[1].unsafe,trustUnsafe:s.summary[4].unsafe,trustOverlap:s.summary[4].overlapSeconds,trustDelay:s.summary[4].meanDelay,baselineDelay:s.summary[1].meanDelay}))},null,2));
