import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {trackingStart} from '../tracking-period.mjs';
import {deviceNamespace,activeNamespace,plannerPrefix,restorePointer,readDeviceData,prepareDevicePeriod,parseBackup,createBackup} from '../device-data.mjs';
import {createGuestPlanner} from '../guest-store.js';
import {emptyCatalog,weekday,addDays} from '../model.mjs';
import {fixedPeriod} from '../harvest-calendar.mjs';
import {deriveBracelet,braceletStart} from '../bracelet-model.mjs';

const namespace=deviceNamespace('demo-period-reset','/'),previous=namespace.slice(0,namespace.indexOf(':period-'));
function storage(){const values=new Map();return {values,get length(){return values.size;},key:i=>[...values.keys()][i]??null,getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)};}
function seed(local){
  const restore=previous+':restore:aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const keys=[previous+':tracking-2026-10-16:planner:catalog',previous+':tracking-2026-10-16:planner:day:2026-11-29',previous+':planner:catalog',previous+':forms:wa3i_daily_report_state_v1',previous+':forms:wa3i_guest_streak',restore+':tracking-2026-10-16:planner:catalog',restore+':tracking-2026-10-16:planner:day:2026-11-29',restore+':forms:wa3i_pulse_48_state_v1'];
  for(const key of keys)local.setItem(key,'dummy old personal record');
  local.setItem(restorePointer(previous),restore);return keys;
}
test('new tracking period starts Monday Nov 30 and public configuration agrees',()=>{
  assert.equal(trackingStart,'2026-11-30');assert.equal(weekday(trackingStart),0);
  const scope={window:{}};vm.runInNewContext(readFileSync(new URL('../session-config.js',import.meta.url),'utf8'),scope);
  assert.equal(scope.window.__WA3I_SESSION_CONFIG.officialLaunchDate,trackingStart);
  assert.equal(scope.window.__WA3I_SESSION_CONFIG.adminUid,'OpXzKToeVbd9xp1KHuqnD95yXlm2');
  assert.deepEqual(fixedPeriod(7,trackingStart,trackingStart),{start:trackingStart,end:'2026-12-06',index:0,length:7});
  assert.equal(braceletStart,'2026-12-01');
  assert.equal(deriveBracelet({catalog:emptyCatalog(),days:{},today:trackingStart}).tier,'neutral');
});
test('reset removes only the owned old planner, reports and restore copies, not admin or shared data',()=>{
  const local=storage(),old=seed(local),keep=new Map([
    ['firebase:authUser:dummy','dummy saved login'],['wa3i-public-v2:demo-period-reset:wa3i_qa_content_cache_v1','shared dummy content'],
    ['wa3i-public-directory-removals-v1:demo-period-reset','[]'],[previous+':admin-setting','keep'],
    [deviceNamespace('other-project','/').replace(':period-'+trackingStart,'')+':forms:wa3i_daily_report_state_v1','other project'],
    [deviceNamespace('demo-period-reset','/pilot/').replace(':period-'+trackingStart,'')+':forms:wa3i_daily_report_state_v1','other site path']
  ]);
  for(const [key,value] of keep)local.setItem(key,value);
  assert.equal(activeNamespace(local,namespace),namespace);
  for(const key of old)assert.equal(local.getItem(key),null);
  for(const [key,value] of keep)assert.equal(local.getItem(key),value);
  assert.notEqual(activeNamespace(local,previous),previous); // Old tabs cannot write through their prior active generation.
  const data=readDeviceData(local,namespace);assert.equal(data.catalog.habits.length,0);assert.deepEqual(data.days,{});assert.deepEqual(data.forms,{});
});
test('new habits, answers and report survive repeated opening; reset is not repeated on new records',async()=>{
  const local=storage(),old=seed(local),open=()=>createGuestPlanner({storage:local,namespace,events:new EventTarget(),today:trackingStart});
  let store=open();assert.equal(store.snapshot().catalog.habits.length,0);
  store.dispatch({type:'habit',id:'new_habit',name:'New dummy habit',days:[0,1,2,3,4,5,6]});
  store.dispatch({type:'habitStatus',id:'new_habit',date:trackingStart,status:'done'});
  store.dispatch({type:'report',date:trackingStart,fields:{summary:'New dummy summary'}});await store.flush();const expected=store.snapshot();store.close();
  const forms=namespace+':forms:wa3i_pulse_48_state_v1';local.setItem(forms,'new dummy form');
  const raw=new Map(local.values);prepareDevicePeriod(local,namespace);store=open();assert.deepEqual(store.snapshot(),expected);assert.deepEqual(local.values,raw);
  assert.equal(readDeviceData(local,namespace).forms.wa3i_pulse_48_state_v1,'new dummy form');
  for(const key of old)assert.equal(local.getItem(key),null);
  assert.equal(plannerPrefix(namespace),namespace+':tracking-2026-11-30:planner:');store.close();
});
test('partial cleanup failure cannot be marked complete and can be retried without clearing new data',()=>{
  const local=storage(),old=seed(local),remove=local.removeItem,untouched=namespace+':forms:wa3i_daily_report_state_v1';local.setItem(untouched,'new period');
  local.removeItem=key=>{if(key===old[1])throw new DOMException('Dummy blocked storage','SecurityError');remove(key);};
  assert.throws(()=>activeNamespace(local,namespace),error=>error.name==='SecurityError');
  assert.equal(local.getItem(namespace+':reset-complete-v1'),null);assert.equal(local.getItem(untouched),'new period');
  local.removeItem=remove;activeNamespace(local,namespace);
  assert.equal(local.getItem(namespace+':reset-complete-v1'),trackingStart);
  assert.equal(local.getItem(untouched),'new period');for(const key of old)assert.equal(local.getItem(key),null);
});
test('old-period backup is refused while new backups still work',()=>{
  const local=storage(),current=createBackup(readDeviceData(local,namespace));
  assert.deepEqual(parseBackup(JSON.stringify(current)),current);
  const old=structuredClone(current);old.trackingPeriod='2026-10-16';old.data.catalog.trackingPeriod='2026-10-16';
  assert.throws(()=>parseBackup(JSON.stringify(old)),/INVALID_BACKUP/);
  const next=addDays(trackingStart,1);assert.equal(next,braceletStart);
});
