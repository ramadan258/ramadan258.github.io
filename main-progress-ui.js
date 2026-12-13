import {dateKey} from './model.mjs';
import {createMainProgressTracker} from './main-progress-model.mjs';
import {reportPlace} from './report-place.mjs';

const number=new Intl.NumberFormat('ar-EG',{maximumFractionDigits:1}).format;
const count=({completed,required})=>`${number(completed)} من ${number(required)}`;
const dateFormat=new Intl.DateTimeFormat('ar-EG',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
const dayName=new Intl.DateTimeFormat('ar-EG',{weekday:'long',timeZone:'UTC'});

function renderChart(card,{current,groups,stats,period}){
  const meter=card.querySelector('.main-progress-meter');
  const description=current.required?`إنجاز عادات اليوم ${number(current.percentage)}٪، ${count(current)}. فتح يومي.`:'لا توجد عادات مجدولة اليوم. فتح يومي.';
  meter.title=description;
  meter.setAttribute('aria-label',description);
  const progress=meter.querySelector('[role="progressbar"]');
  progress.setAttribute('aria-valuenow',current.percentage||0);
  progress.setAttribute('aria-valuetext',description);
  progress.querySelector('span').style.height=(current.percentage||0)+'%';
  meter.querySelector('[data-day-percent]').textContent=current.required?number(current.percentage)+'٪':'—';
  const chart=card.querySelector('[data-mini-columns]');
  card.querySelector('.journey-period span').textContent=groups.length<7?'منذ بدايتك':'آخر ٧ أيام';
  card.querySelector('.journey-period strong').textContent=count(stats);
  card.querySelector('.main-progress-chart').setAttribute('aria-label',`فتح حصادي: ${period.start} إلى ${period.end}، ${count(stats)}. الأقدم يمينًا.`);
  const existing=new Map([...chart.children].map(el=>[el.dataset.date,el]));
  const bars=groups.map(g=>{
    let bar=existing.get(g.start);
    if(!bar){
      bar=document.createElement('span');bar.className='mini-column';bar.dataset.date=g.start;
      bar.innerHTML='<i class="mini-done"></i><i class="mini-remaining"></i><small></small>';
      bar.querySelector('small').textContent=dayName.format(new Date(g.start+'T12:00:00Z')).replace(/^ال/,'');
    }
    bar.style.setProperty('--mini-done',(g.done||0)/2+'%');
    bar.style.setProperty('--mini-remaining',(g.remaining||0)/2+'%');
    bar.classList.toggle('is-empty',!g.required);
    return bar;
  });
  if(bars.length!==chart.children.length||bars.some((b,i)=>chart.children[i]!==b))chart.replaceChildren(...bars);
}

function renderFirst(panel,{current,habits}){
  const all=current.completed===current.required;
  panel.querySelector('h2').textContent=all?(habits.length===1?'أنجزت أول عادة':'أتممت عادات اليوم'):habits.length===1?'خطوة واحدة اليوم':'عاداتك اليوم';
  panel.querySelector('p').textContent=all?'أنجزت كل ما جدولتَه اليوم.':habits.length>2?'افتح يومي لعرض كل العادات.':'سجّل إنجازك عندما تنتهي.';
  const ring=panel.querySelector('.journey-ring');
  ring.classList.toggle('done',all);
  ring.style.setProperty('--fill',current.percentage+'%');
  ring.querySelector('b').textContent=count(current);
  const checks=panel.querySelector('.journey-checks');
  const visible=habits.slice(0,2);
  for(const [index,habit] of visible.entries()){
    let button=checks.children[index];
    if(!button){
      button=document.createElement('button');button.type='button';
      button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12 4 4 8-8"/></svg><span></span><small></small>';
      checks.append(button);
    }
    button.dataset.id=habit.id;
    button.setAttribute('aria-pressed',String(habit.done));
    button.querySelector('span').textContent=habit.name;
    button.querySelector('small').textContent=habit.done?'منجزة':'سجّل الإنجاز';
  }
  while(checks.children.length>visible.length)checks.lastChild.remove();
}

export function mountMainProgress({store,isCurrent,launchDate}){
  const card=document.getElementById('personalProgress'),report=document.querySelector('.report-launch');
  const intro=card.querySelector('.journey-intro'),first=card.querySelector('.journey-first');
  const form=intro.querySelector('form'),input=form.querySelector('input'),error=card.querySelector('[data-journey-error]');
  let state;
  function warn(text=''){error.hidden=!text;error.textContent=text;}
  function updateReport({state,percent}){
    report.dataset.state=state;
    report.style.setProperty('--answered',(state==='new'?100:percent)+'%');
    const hint=report.querySelector('small');
    hint.textContent=state==='saved'?'تم الحفظ':state==='draft'?'متابعة':'اليومي';
    report.setAttribute('aria-label',state==='saved'?'التقرير اليومي محفوظ، فتح للتعديل':state==='draft'?'متابعة التقرير اليومي':'التقرير اليومي');
  }
  function render(next){
    state=next;
    const {view,phase}=next;
    card.hidden=phase==='loading';
    card.dataset.tier=next.current?.tier||'neutral';
    card.dataset.view=view||'';
    intro.hidden=view!=='empty'&&view!=='upcoming';
    first.hidden=view!=='first';
    card.querySelector('.main-progress-meter').hidden=view!=='chart';
    card.querySelector('.main-progress-chart').hidden=view!=='chart';
    if(phase!=='ready'){
      warn(phase==='unavailable'?'تعذر قراءة عاداتك. افتح خُطاي للمراجعة.':'');
      return;
    }
    const date=document.getElementById('homeDate');
    date.dateTime=next.today;
    date.textContent=dateFormat.format(new Date(next.today+'T12:00:00Z'));
    warn(store.status().error?'لم يكتمل الحفظ. افتح خُطاي وأعد المحاولة.':'');
    updateReport(next.report);
    if(!intro.hidden){
      const upcoming=view==='upcoming';
      form.hidden=upcoming;
      intro.querySelector('h2').textContent=upcoming?'موعدك الأول قريب':'ما العادة التي تودّ أن تبدأ بها؟';
      intro.querySelector('p').textContent=upcoming?'تبدأ المتابعة يوم '+dateFormat.format(new Date(next.first+'T12:00:00Z'))+'.':'اختر عادة صغيرة تقدر على تكرارها كل يوم.';
      intro.querySelector('.journey-schedule').textContent=upcoming?'مراجعة عاداتي':'اختيار أيام محددة';
    }
    if(view==='first')renderFirst(first,next);
    if(view==='chart')renderChart(card,next);
  }
  const tracker=createMainProgressTracker({store,isCurrent,launchDate,place:reportPlace(window.WA3I_SESSION),onChange:render});
  async function save(command){
    if(!isCurrent()||state?.today!==dateKey()){void tracker.refresh(true);return;}
    try{store.dispatch(command);await store.flush();if(isCurrent())warn();}
    catch{if(isCurrent())warn('تعذر الحفظ. افتح خُطاي للمراجعة قبل المغادرة.');}
  }
  form.onsubmit=event=>{
    event.preventDefault();
    const name=input.value.trim();
    if(!name||state?.view!=='empty')return input.focus();
    void save({type:'habit',name,id:crypto.randomUUID(),days:[0,1,2,3,4,5,6]});
  };
  first.querySelector('.journey-checks').onclick=event=>{
    const button=event.target.closest('button');
    if(!button||state?.view!=='first')return;
    void save({type:'habitStatus',id:button.dataset.id,date:state.today,status:button.getAttribute('aria-pressed')==='true'?'no':'done'});
  };
  return {refresh:tracker.refresh,close(){
    tracker.close();card.hidden=true;form.onsubmit=null;form.reset();
    first.querySelector('.journey-checks').onclick=null;
    first.querySelector('.journey-checks').replaceChildren();
    card.querySelector('[data-mini-columns]').replaceChildren();
    updateReport({state:'new',percent:0});
  }};
}
