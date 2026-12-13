import {activeNamespace,deviceNamespace,restorePointer} from './device-data.mjs?v=start20261130';

const standaloneKeys=new Set(['wa3i_slip_report_state_v1','wa3i_pulse_48_state_v1','wa3i_weekly_mirror_state_v1']);

export function deviceForm(key,storage=localStorage,project=window.__WA3I_FIREBASE_CONFIG.projectId,folder=new URL('./',location.href).pathname){
  if(!project||!standaloneKeys.has(key))throw Error('INVALID_DEVICE_FORM');
  const namespace=deviceNamespace(project,folder);
  const active=storage.getItem(restorePointer(namespace))?activeNamespace(storage,namespace):namespace;
  const scoped=active+':forms:'+encodeURIComponent(key);
  return {
    read(){
      // Only the original form may display its old local draft. Never replay it over a restore.
      return storage.getItem(scoped)??(active===namespace?storage.getItem(key):null);
    },
    save(value){
      if((storage.getItem(restorePointer(namespace))||namespace)!==active)throw Error('LOCAL_DATA_RESTORED_RELOAD_REQUIRED');
      storage.setItem(scoped,JSON.stringify(value));
    }
  };
}
