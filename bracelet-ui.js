import {planner} from './planner-store.js';
import {createBraceletTracker} from './bracelet-model.mjs';
import {createPublicBraceletReader} from './public-bracelet.mjs';
import {dateKey,addDays} from './model.mjs';
const runtime=window.WA3I_SESSION;
const publicEnabled=window.__WA3I_SESSION_CONFIG?.publicBracelets===true;
const publicDeferred=window.__WA3I_SESSION_CONFIG?.publicBraceletsDeferred===true;
const labels={gold:'سوار ذهبي: إنجاز أمس أكثر من ٩٠٪',green:'سوار أخضر: إنجاز أمس أكثر من ٧٠٪ وحتى ٩٠٪',blue:'سوار أزرق: إنجاز أمس من ٥٠٪ وحتى ٧٠٪',red:'سوار أحمر: إنجاز أمس أقل من ٥٠٪',neutral:'لا توجد عادات مؤهلة أمس',private:'مؤشر الالتزام العام لم يُفعّل بعد'};
let owner=null,tracker=null,starting=null,epoch=0,state=null,timer=null;
let publicReader=null,publicStarting=null,publicTimer=null;
let todayTracker=null;
function label(){return state?.phase==='before-start'?'يبدأ السوار في 17 أكتوبر بناءً على إنجاز اليوم السابق':state?.phase==='unconfirmed'?'ننتظر تأكيد حفظ البيانات قبل تحديث السوار':state?.phase==='loading'?'جارٍ حساب سوارك':state?.phase==='unavailable'?'تعذر تحديث سوارك':labels[state?.tier||'neutral'];}
function clear(){epoch++;tracker?.close();tracker=null;todayTracker?.close();todayTracker=null;starting=null;owner=null;state=null;publicReader?.close();publicReader=null;publicStarting=null;clearInterval(publicTimer);publicTimer=null;clearInterval(timer);timer=null;document.querySelectorAll('[data-personal-bracelet],#braceletVisibilityNotice').forEach(el=>el.remove());paint();}
function view(memberId){
  const own=runtime.session===owner&&['guest','member'].includes(runtime.state)&&owner?.member.id===memberId;
  if(own&&(owner.kind==='guest'||!publicEnabled||publicDeferred)){
    const stale=state?.phase==='ready'&&state.end!==addDays(dateKey(),-1);
    return {tier:state?.phase==='ready'&&!stale?state.tier:'neutral',text:(owner.kind==='guest'?'تجريبي على هذا الجهاز: ':'')+(stale?'جارٍ إعادة حساب سوار اليوم':label())};
  }
  if(publicDeferred)return {tier:'neutral',text:'الأساور العامة غير مفعّلة بعد؛ اللون المحايد ليس تقييمًا.'};
  if(publicEnabled){
    const result=publicReader?.view(memberId)||{tier:'neutral',phase:'loading'};
    const text=result.phase==='ready'?labels[result.tier]:result.phase==='stale'?'مؤشر قديم؛ ننتظر إعادة الحساب':result.phase==='loading'?'جارٍ تحميل مؤشر الالتزام':'مؤشر الالتزام غير متاح';
    return {tier:result.tier,text};
  }
  return {tier:'private',text:labels.private};
}
function personalAvatar(){
  document.querySelector('[data-personal-bracelet]')?.remove();
}
function visibilityNotice(){
  if(!publicEnabled||!owner||owner.kind==='guest'||document.getElementById('braceletVisibilityNotice'))return;
  const anchor=document.querySelector('#accountLabel')?.parentElement||document.querySelector('.member-canvas-hub');
  if(!anchor)return;
  const notice=document.createElement('p');notice.id='braceletVisibilityNotice';notice.className='bracelet-visibility-notice';
  notice.textContent='لون سوار أمس ظاهر للجميع؛ عاداتك وتقاريرك تبقى خاصة.';
  if(anchor.matches('.member-canvas-hub'))anchor.after(notice);else {anchor.title=notice.textContent;return;}
}
function paint(){
  personalAvatar();visibilityNotice();
  document.querySelectorAll('[data-bracelet-member-id]').forEach(image=>{
    const {tier:raw,text}=view(image.dataset.braceletMemberId),tier=raw==='private'?'neutral':raw;
    for(const name of ['gold','green','blue','red','neutral'])image.classList.toggle('habit-ring-'+name,tier===name);
    image.setAttribute('title',text);image.setAttribute('aria-label',(image.alt?image.alt+'، ':'')+text);image.dataset.braceletTier=tier;
  });
  // Older rendering entry points are compatibility readers, never status writers.
  window.refreshMemberStatusUI?.();
}
window.WA3I_BRACELET=Object.freeze({
  get(memberId){return view(memberId).tier;},
  label(memberId){return view(memberId).text;},
});
async function startPublic(){
  if(!publicEnabled||publicDeferred||publicReader||publicStarting||!document.querySelector('[data-bracelet-member-id]:not([data-bracelet-member-id="guest"])'))return;
  const generation=epoch;
  const pending=(async()=>{
    try{
      if(generation!==epoch)return;
      publicReader=createPublicBraceletReader({onChange:paint});
      void publicReader.refresh();
      publicTimer=setInterval(()=>publicReader?.refresh(),60000);
    }catch{if(generation===epoch)paint();}
  })();
  publicStarting=pending;try{await pending;}finally{if(publicStarting===pending)publicStarting=null;}
}
async function start(){
  const session=runtime.session;
  if(!session){void startPublic();paint();return;}
  if(session===owner){paint();void startPublic();return;}
  if(starting)return starting;
  clear();owner=session;const generation=epoch;
  state={tier:'neutral',phase:'loading'};paint();
  void startPublic();
  const pending=(async()=>{
    try{
      const store=await planner();if(generation!==epoch||runtime.session!==session)return;
      const isCurrent=()=>generation===epoch&&runtime.session===session&&['guest','member'].includes(runtime.state);
      if(document.getElementById('personalProgress')){
        const {mountMainProgress}=await import('./main-progress-ui.js');
        if(!isCurrent())return;
        todayTracker=mountMainProgress({store,isCurrent,launchDate:window.__WA3I_SESSION_CONFIG?.officialLaunchDate});void todayTracker.refresh();
      }
      if(session.kind==='guest'||!publicEnabled||publicDeferred){
        tracker=createBraceletTracker({store,isCurrent,onChange:next=>{state=next;paint();}});await tracker.refresh();
      }
      if(generation!==epoch)return;
      timer=setInterval(()=>{void tracker?.refresh(true);void todayTracker?.refresh(true);},60000);
    }catch{if(generation===epoch){state={tier:'neutral',phase:'unavailable'};paint();}}
  })();
  starting=pending;try{await pending;}finally{if(starting===pending)starting=null;}
}
window.addEventListener('wa3i-session-cleared',clear);
window.addEventListener('wa3i-bracelet-start',()=>{void start();});
window.addEventListener('wa3i-permissions-changed',()=>{void start();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){void tracker?.refresh(true);void todayTracker?.refresh(true);publicReader?.refresh();}});
if(!runtime.adminMode){await runtime.ready;void start();}
