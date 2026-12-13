import {reportCursorKey} from './report-wizard.mjs';
import {restorePointer} from './device-data.mjs';

// Persist only the question ID, scoped to this device's active backup generation.
export function reportPlace(runtime,storage=window){
  const {session,guestNamespace,projectId}=runtime;
  const guest=session.kind==='guest';
  let scope=guest?guestNamespace:projectId;
  try{if(guest)scope=storage.localStorage.getItem(restorePointer(guestNamespace))||scope;}catch{}
  const key=date=>reportCursorKey(scope,session.uid,date);
  return {
    read(date){
      try{
        if(guest)return storage.localStorage.getItem(key(date))||storage.sessionStorage.getItem(key(date))||'';
        return storage.sessionStorage.getItem(key(date))||'';
      }catch{return '';}
    },
    save(date,id){
      try{(guest?storage.localStorage:storage.sessionStorage).setItem(key(date),id);}catch{}
    }
  };
}
