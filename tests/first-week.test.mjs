import test from 'node:test';
import assert from 'node:assert/strict';
import {applyCommand,dayStats,emptyCatalog,emptyDay,firstScheduledDate,habitsFor} from '../model.mjs';
import {trackingStart} from '../tracking-period.mjs';
import {personalPeriod,historicalPeriod} from '../harvest-calendar.mjs';
import {mainProgress,createMainProgressTracker} from '../main-progress-model.mjs';
import {reportSteps,reportState} from '../report-wizard.mjs';
import {reportPlace} from '../report-place.mjs';
import {createGuestPlanner} from '../guest-store.js';
import {deviceForm} from '../device-form.mjs';
import {createBackup,deviceNamespace,readDeviceData,restoreBackup} from '../device-data.mjs';

const sun='2026-12-13',mon='2026-12-14',weekLater='2026-12-20';
const habit=(id,days=[0,1,2,3,4,5,6])=>({type:'habit',name:id,id,days});
const change=(c,cmd,today=sun)=>applyCommand(c,{},cmd,today).catalog;
const daily=change(emptyCatalog(),habit('evening'));
const questions=(catalog,date)=>reportSteps(catalog,date).filter(s=>s.kind==='habit').map(s=>s.habitId);

function memory(){
  const data=new Map();
  return {get length(){return data.size;},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
}
test('a guest resumes across tabs by day and habit ID, never across a backup restore',async()=>{
  const projectId='demo-first-week',guestNamespace=deviceNamespace(projectId,'/'),localStorage=memory();
  const runtime={projectId,guestNamespace,session:{uid:'local-guest',kind:'guest'}};
  const open=()=>reportPlace(runtime,{localStorage,sessionStorage:memory()});
  const earlier=open();
  earlier.save(sun,'habit:evening');
  assert.equal(open().read(sun),'habit:evening');
  assert.equal(open().read(mon),'');
  const data=readDeviceData(localStorage,guestNamespace);
  await restoreBackup({storage:localStorage,namespace:guestNamespace,backup:createBackup(data),confirmed:true,expectedCurrent:JSON.stringify(data)});
  earlier.save(sun,'review');
  assert.equal(open().read(sun),'');
});
test('the account cursor is session-only and isolated from other accounts and guests',()=>{
  const storage={localStorage:memory(),sessionStorage:memory()};
  const place=(uid,kind='member')=>reportPlace({projectId:'demo-first-week',session:{uid,kind},guestNamespace:'guest'},storage);
  place('demo-a').save(sun,'field:notes');
  assert.equal(place('demo-a').read(sun),'field:notes');
  assert.equal(place('demo-b').read(sun),'');
  assert.equal(place('local-guest','guest').read(sun),'');
  assert.equal(storage.localStorage.length,0);
});
test('home report dial distinguishes planning, a draft, and explicit finalization',()=>{
  const record=emptyDay(sun);
  record.habitStatus.evening='done';
  const dial=cursor=>mainProgress({today:sun,catalog:daily,days:{[sun]:record},cursor}).report;
  assert.equal(dial('').state,'new');
  assert.equal(dial('habit:removed').state,'new');
  assert.equal(dial('habit:evening').state,'draft');
  assert.ok(dial('habit:evening').percent>0);
  assert.equal(dial('review').state,'draft');
  record.report.finalized=true;
  assert.deepEqual(dial('habit:evening'),{state:'saved',percent:100});
});

test('standalone forms join backups only on edit and never resurrect older drafts after restore',async()=>{
  const storage=memory();
  const namespace=deviceNamespace('demo-first-week','/'),open=key=>deviceForm(key,storage,'demo-first-week','/');
  const blank=createBackup(readDeviceData(storage,namespace));
  const drafts=['wa3i_pulse_48_state_v1','wa3i_weekly_mirror_state_v1','wa3i_slip_report_state_v1'];
  for(const key of drafts){
    storage.setItem(key,'{"a":"legacy"}');
    assert.equal(open(key).read(),'{"a":"legacy"}');
    assert.equal(readDeviceData(storage,namespace).forms[key],undefined);
    open(key).save({a:'saved'});
    assert.equal(readDeviceData(storage,namespace).forms[key],'{"a":"saved"}');
  }
  const stale=open(drafts[0]),saved=createBackup(readDeviceData(storage,namespace));
  const restore=backup=>restoreBackup({storage,namespace,backup,confirmed:true,expectedCurrent:JSON.stringify(readDeviceData(storage,namespace))});
  await restore(blank);
  assert.throws(()=>stale.save({}),/RESTORED/);
  for(const key of drafts)assert.equal(open(key).read(),null);
  await restore(saved);
  for(const key of drafts)assert.equal(open(key).read(),'{"a":"saved"}');
});

test('new visit shows no fabricated history, scheduled date can be in the future',()=>{
  const catalog=emptyCatalog(),days={};
  assert.equal(mainProgress({catalog,days,today:sun}).view,'empty');
  const mondayOnly=change(catalog,habit('morning',[0]));
  const upcoming=mainProgress({catalog:mondayOnly,days,today:sun});
  assert.equal(upcoming.first,mon);
  assert.equal(upcoming.view,'upcoming');
  assert.equal(upcoming.period,null);
  assert.equal(mainProgress({catalog:mondayOnly,days,today:mon}).view,'first');
});
test('first eligible day survives subsequent schedule edits, archive and deletion',()=>{
  const future=change(emptyCatalog(),habit('monthly',[4]));
  const changed=change(future,habit('monthly',[6]),mon);
  assert.equal(firstScheduledDate(changed),weekLater);
  assert.equal(firstScheduledDate(change(future,{type:'habitArchive',id:'monthly'},mon)),null);
  for(const type of ['habitArchive','habitDelete']){
    const inactive=change(daily,{type,id:'evening'},mon);
    assert.equal(firstScheduledDate(inactive),sun);
    assert.equal(habitsFor(inactive,mon).length,0);
    assert.equal(habitsFor(inactive,sun).length,1);
  }
});
test('late Sunday start grows past Monday, then rolls without losing history',()=>{
  const days={[sun]:emptyDay(sun)};
  days[sun].habitStatus.evening='done';
  const home=today=>mainProgress({catalog:daily,days,today});
  assert.equal(home(sun).habits[0].done,true);
  assert.deepEqual(home(mon).groups.map(g=>g.start),[sun,mon]);
  assert.equal(home(mon).stats.percentage,50);
  assert.equal(home(mon).stats.no,0);
  assert.equal(home(mon).stats.unanswered,1);
  assert.deepEqual(home(weekLater).period,{start:mon,end:weekLater});
  for(const length of [7,14,30,60,90])assert.deepEqual(personalPeriod(length,sun,mon),{start:sun,end:mon});
  assert.deepEqual(historicalPeriod(7,trackingStart,sun,sun,weekLater),{start:sun,end:sun});
  assert.deepEqual(historicalPeriod(7,trackingStart,sun,mon,mon),{start:mon,end:mon});
  assert.throws(()=>historicalPeriod(7,trackingStart,sun,trackingStart,mon));
  assert.deepEqual(days[sun].habitStatus,{evening:'done'});
});
test('moving an active habit skips archived entries, preserves every version and scheduled filter',()=>{
  const list=change(change(change(daily,habit('hidden')),habit('monday',[0])),habit('morning'));
  const original=change(list,{type:'habitArchive',id:'hidden'});
  const move=(catalog,id,direction)=>change(catalog,{type:'habitMove',id,direction});
  const moved=move(move(original,'morning',-1),'morning',-1);
  assert.deepEqual(questions(moved,sun),['morning','evening']);
  assert.deepEqual(questions(moved,mon),['morning','evening','monday']);
  assert.deepEqual(moved.habits[1],original.habits[1]);
  assert.deepEqual(move(moved,'morning',-1),moved);
  assert.deepEqual(move(move(moved,'morning',1),'morning',1),original);
  assert.throws(()=>move(original,'hidden',1));
  assert.throws(()=>move(original,'morning',3));
});
test('report status and resume separate incomplete, no, and saved answers',()=>{
  const day=emptyDay(sun),steps=reportSteps(daily,sun);
  day.habitStatus.evening='done';
  assert.equal(reportState(steps,day).state,'new');
  day.report.dayNo='1';day.habitStatus.evening='unanswered';
  assert.equal(reportState(steps,day).resume,'habit:evening');
  day.habitStatus.evening='no';
  assert.equal(reportState(steps,day).resume,'field:avoided');
  day.report.finalized=true;
  assert.equal(mainProgress({catalog:daily,days:{[sun]:day},today:sun}).report.state,'saved');
});
test('real guest queue saves order and statuses on reload and backup restore, including midnight refresh',async()=>{
  const storage=memory();
  const namespace=deviceNamespace('demo-first-week','/'),open=()=>createGuestPlanner({storage,namespace,events:null,today:sun});
  const planner=open();
  for(const command of [habit('evening'),{type:'habitStatus',id:'evening',date:sun,status:'done'},habit('morning'),
    {type:'report',date:sun,fields:{summary:'test'}},{type:'habitMove',id:'morning',direction:-1}])planner.dispatch(command);
  await planner.flush();planner.close();
  const reloaded=open(),{catalog,days}=reloaded.snapshot();
  assert.deepEqual(dayStats(catalog,days,sun,sun).habits.map(h=>h.id),['morning','evening']);
  assert.deepEqual(days[sun].habitStatus,{evening:'done'});
  let today=sun,result;
  const tracker=createMainProgressTracker({store:reloaded,clock:()=>today,launchDate:trackingStart,onChange:value=>{result=value;}});
  await tracker.refresh();assert.equal(result.view,'first');
  today=mon;await tracker.refresh();assert.equal(result.groups.length,2);
  tracker.close();reloaded.close();
  const backup=createBackup(readDeviceData(storage,namespace));
  const modified=open();modified.dispatch({type:'habitMove',id:'morning',direction:1});await modified.flush();modified.close();
  await restoreBackup({storage,namespace,backup,confirmed:true,expectedCurrent:JSON.stringify(readDeviceData(storage,namespace))});
  assert.deepEqual(open().snapshot(),{catalog,days});
  assert.deepEqual(questions(open().snapshot().catalog,sun),['morning','evening']);
});
