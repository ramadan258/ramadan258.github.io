import {dateKey,firstScheduledDate,habitsFor} from './model.mjs';
import {personalPeriod} from './harvest-calendar.mjs';
import {analyze,columnBalance,quickPeriod} from './harvest-model.mjs';
import {deriveBracelet} from './bracelet-model.mjs';
import {reportState,reportSteps,reportProgress} from './report-wizard.mjs';
export function mainProgress({catalog,days,today=dateKey(),cursor=''}){
  const current=deriveBracelet({catalog,days,today,scope:'today'});
  const first=firstScheduledDate(catalog),period=personalPeriod(7,first,today);
  const steps=reportSteps(catalog,today),report=reportState(steps,days[today]);
  const position=cursor?steps.findIndex(step=>step.id===cursor):-1;
  if(position>0&&report.state!=='saved'){
    report.state='draft';
    report.percent=Math.max(report.percent,reportProgress(position,steps.length));
  }
  const base={today,current,first,period,report,groups:[]};
  if(!period)return {...base,view:first?'upcoming':'empty'};
  if(first===today){
    const habits=habitsFor(catalog,today).map(({id,name})=>({id,name,done:days[today]?.habitStatus[id]==='done'}));
    return {...base,view:'first',habits};
  }
  const analysis=analyze({catalog,days,...period,today,unit:'day',compare:false,width:320});
  return {...base,view:'chart',stats:analysis.stats,groups:analysis.groups.map(group=>({...group,...columnBalance(group)}))};
}
// Reuse the existing owner's range cache/listeners; a miniature chart loads at most seven days.
export function createMainProgressTracker({store,isCurrent=()=>true,clock=dateKey,launchDate,place,onChange=()=>{},schedule=queueMicrotask}){
  let closed=false,queued=false,last='',failed='',loading=null;
  const current=()=>!closed&&isCurrent();
  const publish=value=>{if(current())onChange(value);};
  async function refresh(force=false){
    if(!current())return;const today=clock(),cursor=place?.read(today)||'',key=today+':'+store.status().dataVersion+':'+cursor;
    if(key===last||!force&&key===failed)return;
    try{
      const period=quickPeriod(7,today),end=today;
      const start=launchDate&&launchDate>period.start?(launchDate>today?today:launchDate):period.start;
      if(!store.hasRange(start,end)){
        publish({phase:'loading'});loading||=store.ensureRange(start,end).finally(()=>{loading=null;});await loading;
        if(!current())return;if(clock()!==today)return refresh();
      }
      if(store.status().readError||!store.hasRange(start,end))throw Error('INCOMPLETE_RANGE');
      const result=mainProgress({...store.snapshot({start,end}),today,cursor});
      last=today+':'+store.status().dataVersion+':'+cursor;failed='';publish({...result,phase:'ready'});
    }catch{failed=key;publish({phase:'unavailable'});}
  }
  const unsubscribe=store.subscribe(()=>{if(!queued&&current()){queued=true;schedule(()=>{queued=false;void refresh();});}});
  return {refresh,close(){closed=true;unsubscribe();}};
}
