import {stickers,colors,types} from './forms-catalog.mjs';
const host=window.frameElement?.formHost;
const closeButton=()=>btn('exit','','box','close','إغلاق النماذج');
const byId=id=>document.getElementById(id);
const root=byId('root'), modal=byId('modal');
const esc=s=>String(s??'').replace(/[<>"'&]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const icon=name=>'<svg aria-hidden="true" class="i" viewBox="0 0 24 24"><use href="#'+name+'"/></svg>';
const btn=(action,text,cls='minor',sym='',label='')=>`<button type="button" class="${cls}" data-act="${action}" ${label?'aria-label="'+esc(label)+'"':''}>${sym?icon(sym):''}${text}</button>`;
const count=n=>new Intl.NumberFormat('ar-EG').format(n);
const qCount=n=>n===1?'سؤال واحد':n===2?'سؤالان':count(n)+(n<=10?' أسئلة':' سؤالًا');
const date=ts=>new Date(ts).toLocaleString('ar-EG',{day:'numeric',month:'long',hour:'numeric',minute:'2-digit'});
const id=()=>crypto.randomUUID();
const q=(title,type='text',options=[])=>({title,type,options});

const moods=['الملل','الوحدة','الغضب','الحزن','القلق','الإرهاق'];
const forms=[
 {id:'slip',name:'تحليل الانتكاسة',desc:'ما الذي سبقها؟ وما الذي سأغيّره؟',tone:'sea',symbol:'compass',questions:[
   q('بماذا كنت تشعر قبل الانتكاسة؟','many',moods),
   q('متى حدثت الانتكاسة تقريبًا؟','date'),
   q('ماذا كان يحدث قبلها مباشرة؟','one',['كنتُ أتصفّح بلا هدف','كنتُ وحدي','لم أستطع النوم','مررتُ بموقف مزعج']),
   q('ما أول إشارة لاحظتها؟'),
   q('ما الذي كان يمكن أن يساعدك في تلك اللحظة؟','many',['أن أغيّر مكاني','أن أضع الهاتف بعيدًا','أن أتحدث مع شخص أثق به','أن أستريح قليلًا']),
   q('إذا تكرّر الموقف، ما أول خطوة ستجرّبها؟')
 ]},
 {id:'day',name:'الجرد اليومي',desc:'لحظة أتأمل فيها كيف مضى يومي.',tone:'sun',symbol:'sun',questions:[
   q('كيف تقيّم يومك بشكل عام؟','rate'),
   q('ما الشيء الذي أسعدك اليوم؟'),
   q('ما أصعب لحظة مررت بها؟'),
   q('ما الذي تودّ فعله غدًا بشكل مختلف؟')
 ]},
 {id:'urge',name:'فهم الرغبة',desc:'ألاحظ متى ظهرت الرغبة وكيف تصرّفت.',tone:'sky',symbol:'wave',questions:[
   q('كم كانت شدة الرغبة؟','rate'),
   q('أين كنت عندما ظهرت؟','one',['في غرفتي','في العمل','خارج المنزل','في الطريق']),
   q('ماذا فعلت حينها؟'),
   q('ما الذي تودّ تذكّره في المرة القادمة؟')
 ]},
 {id:'week',name:'مراجعة الأسبوع',desc:'أراجع تقدّمي وأختار خطوة للأسبوع القادم.',tone:'iris',symbol:'week',questions:[
   q('ما الإنجاز الذي تفتخر به هذا الأسبوع؟'),
   q('ما الذي ساعدك على الاستمرار؟','many',['النوم المنتظم','العبادة','التواصل مع الآخرين','الرياضة','تنظيم الوقت']),
   q('هل واجهت موقفًا صعبًا أكثر من مرة؟','yes'),
   q('ما الخطوة التي اخترتها للأسبوع القادم؟')
 ]},
 {id:'feel',name:'جرد المشاعر',desc:'أسمّي ما أشعر به وأحدّد ما أحتاجه.',tone:'coral',symbol:'heart',questions:[
   q('ما المشاعر الحاضرة الآن؟','many',['الطمأنينة','الفرح',...moods]),
   q('ما الذي حدث قبل هذا الشعور؟'),
   q('ماذا تحتاج في هذه اللحظة؟','many',['راحة','وقت لنفسي','من يستمع إليّ','مساعدة في مهمة'])
 ]},
 {id:'thanks',name:'الامتنان',desc:'أدوّن ثلاث لحظات جميلة من يومي.',tone:'moss',symbol:'leaf',questions:[
   q('ما النعمة التي تشكر الله عليها اليوم؟'),
   q('من ترك أثرًا طيبًا في يومك؟'),
   q('ما اللحظة البسيطة التي تريد تذكّرها؟')
 ]}
];
const prefix='wa3i:forms:personal:v1:';
const memory=new Map();
let sessionOk=true;
function readBucket(temp){
  const list=[];
  try{
    const store=temp?sessionStorage:localStorage;
    for(let i=0;i<store.length;i++){
      const k=store.key(i);
      if(!k?.startsWith(prefix))continue;
      try{
        const obj=JSON.parse(store.getItem(k));
        if(!obj||k!==prefix+obj.id||!/^[a-f0-9-]{36}$/.test(obj.id))continue;
        const form=obj.kind==='template'?obj:obj.form;
        if(!form?.questions?.length||!form.questions.every(item=>Object.hasOwn(types,item.type)&&Array.isArray(item.options)))continue;
        if(obj.kind!=='template'&&(!Array.isArray(obj.answers)||!['draft','final'].includes(obj.kind)))continue;
        list.push(obj);
      }catch{}
    }
  }catch{if(temp)sessionOk=false}
  return list;
}
for(const item of [...readBucket(true),...readBucket(false)])memory.set(item.id,item);
const list=kind=>[...memory.values()].filter(o=>o.kind===kind).sort((a,b)=>b.time-a.time);
const catalog=()=>[...list('template'),...forms];
const findForm=key=>catalog().find(f=>f.id===key);
const toneOf=f=>Object.hasOwn(colors,f.tone)?f.tone:'sea';
const stickerOf=f=>Object.hasOwn(stickers,f.symbol)?f.symbol:'list';
const badge=f=>'<span class="badge '+toneOf(f)+'">'+icon(stickerOf(f))+'</span>';
let toastTimer;
function notify(msg){
  clearTimeout(toastTimer);
  const el=byId('toast');
  el.textContent=msg;el.hidden=false;
  toastTimer=setTimeout(()=>el.hidden=true,3200);
}
function write(obj){
  const temp=obj.kind==='draft'&&!obj.keep;
  try{
    const key=prefix+obj.id;
    (temp?sessionStorage:localStorage).setItem(key,JSON.stringify(obj));
    if(!temp)try{sessionStorage.removeItem(key)}catch{}
    memory.set(obj.id,obj);
    return true;
  }catch{
    if(temp){memory.set(obj.id,obj);sessionOk=false}
    notify('تعذّر الحفظ في المتصفح. لا تغلق الصفحة.');
    return false;
  }
}
function erase(key){
  try{
    sessionStorage.removeItem(prefix+key);
    localStorage.removeItem(prefix+key);
    memory.delete(key);
    return true;
  }catch{notify('تعذّر المسح.');return false}
}
function show(html,narrow=true){
  root.className=narrow?'narrow':'';
  root.innerHTML=html;
  byId('toast').hidden=true;
  const h=root.querySelector('h1');
  if(h){h.tabIndex=-1;h.focus({preventScroll:true})}
  window.scrollTo(0,0);
}
function ask(title,body,yes,fn,danger=false){
  modal.innerHTML='<h2 id="modalHeading">'+title+'</h2><p>'+body+'</p><div class="ops">'+btn('ok',yes,danger?'danger':'main')+btn('no','إلغاء','alt')+'</div>';
  modal.querySelector('[data-act=no]').onclick=()=>modal.close();
  modal.querySelector('[data-act=ok]').onclick=()=>{modal.close();fn()};
  modal.showModal();
}
const brand='<div class="brand">'+icon('star')+'الموحّدون</div>';
const homeBtn=()=>btn('home','','box','right','العودة إلى النماذج');
const head=(name,sub='',back=homeBtn(),end='')=>`<header class="head">${back}<div class="center"><h1>${esc(name)}</h1>${sub?'<p>'+esc(sub)+'</p>':''}</div>${end||'<span class="spacer" aria-hidden="true"></span>'}</header>`;
const foot=msg=>'<p class="notes foot">'+icon('lock')+'<span>'+msg+'</span></p>';
let current=null,builder=null;
function tile(f){
  const draft=list('draft').find(obj=>obj.form.id===f.id);
  const status=draft?(draft.pos===draft.form.questions.length?'مراجعة الإجابات':'متابعة · السؤال '+count(draft.pos+1)+' من '+count(draft.form.questions.length)):qCount(f.questions.length);
  return `<button class="tile${draft?' pending':''}" data-act="${draft?'open:'+draft.id:'new:'+f.id}">
    ${badge(f)}<span class="details ${toneOf(f)}"><strong>${esc(f.name)}</strong>
    <small>${esc(f.desc)}</small><em>${status}</em></span>${icon('left')}</button>`;
}
function home(){
  current=null;builder=null;
  const personal=list('template');
  const group=(title,rows)=>rows.length?'<h2 class="section">'+title+'</h2><div class="tiles">'+rows.map(tile).join('')+'</div>':'';
  show(`<header class="head"><div class="line">${closeButton()}${brand}</div>${btn('history','سجلّي','pill','history')}</header>
   <div class="banner">${byId('scene').innerHTML}<h1>النماذج</h1><p>اختر ما تحتاجه اليوم، وأجب عن سؤال واحد في كل مرة.</p></div>
   <div id="catalog">
    ${group('نماذجي الشخصية',personal)}
    ${btn('studio',personal.length?'إنشاء وتعديل نماذجي':'أنشئ نموذجك الشخصي','try','plus')}
    ${group('نماذج جاهزة',forms)}
    ${foot('إجاباتك في متصفحك فقط ولا تُرسل إلى إدارة القبيلة.')}
   </div>`,false);
}
function entry(o){
  const draft=o.kind==='draft';
  return `<button class="entry" data-act="open:${o.id}">${badge(o.form)}
    <span class="details"><strong>${esc(o.form.name)}</strong><small>${date(o.time)}</small>
    ${draft?'<em>'+(o.keep?'مسودة على الجهاز':'مسودة في هذا التبويب')+'</em>':''}</span>${icon('left')}</button>`;
}
function historyView(){
  current=null;
  const drafts=list('draft'),done=list('final');
  const section=(title,rows)=>rows.length?'<h2 class="section">'+title+'</h2><div class="stack">'+rows.map(entry).join('')+'</div>':'';
  show(head('سجلّي')+section('مسوداتي',drafts)+section('النماذج المحفوظة',done)+
    (!drafts.length&&!done.length?'<div class="empty">'+icon('history')+'<h2>لم تبدأ نموذجًا بعد</h2><p class="muted">ستجد مسوداتك وإجاباتك المحفوظة هنا.</p>'+btn('home','اختر نموذجًا','main')+'</div>':'')+
    foot('لا تُرسل إجاباتك إلى أحد. يمكن لمن يستخدم هذا المتصفح الاطّلاع على ما تحفظه فيه.'));
}
const formatted=(a,t)=>{
  if(t==='date'&&a.value)return date(new Date(a.value).getTime());
  return [...a.options,a.value.trim()].filter(Boolean).join('، ');
};
function start(f){
  current={kind:'draft',id:id(),form:structuredClone(f),time:Date.now(),pos:0,keep:false,
    answers:f.questions.map(()=>({options:[],value:''}))};
  question();
}
function update(){
  current.time=Date.now();
  if(!write(current)&&byId('saveHint'))byId('saveHint').textContent='لم تُحفظ المسودة. احتفظ بالصفحة مفتوحة.';
}
function option(value,chosen,one,idx){
  return `<button class="choice" data-act="choose:${idx}" aria-pressed="${chosen}"><span class="mark ${one?'round':''}">${icon('check')}</span><span>${esc(value)}</span></button>`;
}
const choicesOf=item=>item.type==='yes'?['نعم','لا']:item.options;
function question(){
  const {form,pos,answers,keep}=current;
  const item=form.questions[pos],n=form.questions.length,a=answers[pos],t=item.type;
  const choose=['many','one','yes'].includes(t);
  const multi=t==='many';
  const hints={yes:'اختر إجابة واحدة.',one:'اختر إجابة واحدة أو اكتب إجابتك.',many:'يمكنك اختيار أكثر من إجابة.',text:'اكتب بالقدر الذي ترتاح له.',rate:'١ هو الأقل و١٠ هو الأعلى.',date:'حدّد اليوم والوقت إن كنت تتذكّرهما.'};
  let body='';
  if(choose)body='<div class="choices">'+choicesOf(item).map((v,i)=>option(v,a.options.includes(v),!multi,i)).join('')+'</div>';
  if(t==='rate')body='<div class="rating">'+Array.from({length:10},(_,i)=>'<button aria-pressed="'+(a.value===String(i+1))+'" data-act="rate:'+(i+1)+'">'+count(i+1)+'</button>').join('')+'</div>';
  if(t==='date')body='<input id="answer" aria-labelledby="question" type="datetime-local" value="'+esc(a.value)+'">';
  if(['text','many','one'].includes(t)){
    const custom=t!=='text';
    body+=(custom?'<label for="answer">إجابة أخرى (اختياري)</label>':'')+
      '<textarea id="answer" '+(custom?'':'aria-labelledby="question"')+' autocomplete="off" spellcheck="false" rows="'+(custom?2:6)+'" maxlength="1600" placeholder="اكتب هنا…">'+esc(a.value)+'</textarea>';
  }
  const last=pos===n-1;
  show(head(form.name,'',btn('home','','box','close','إغلاق النموذج'),btn('history','','box','history','سجلّي'))+
    `<div class="stepper"><div class="between"><b>السؤال ${count(pos+1)} من ${count(n)}</b>
    ${btn('skip','تخطّي','switch')}</div><div class="segments" aria-hidden="true">${form.questions.map((_,i)=>'<span class="'+(pos===i?'current':pos>i?'on':'')+'"></span>').join('')}</div></div>
    <div class="block enter"><h2 id="question">${esc(item.title)}</h2><p class="muted">${hints[t]}</p>${body}</div>
    <div class="ops">${pos?btn('prev','السابق','alt','right'):btn('home','النماذج','alt','right')}${btn('next',(last||current.returning?'مراجعة الإجابات':'التالي')+icon('arrow'),'main')}</div>
    <div class="between">${btn('keep',keep?'حفظ وإغلاق':'حفظ ومتابعة لاحقًا','minor','library')}${btn('discard','حذف المسودة','del')}</div>
    <p class="notes foot">${icon('lock')}<span id="saveHint">${keep?'تُحفظ التعديلات تلقائيًا في هذا المتصفح.':sessionOk?'تبقى مسودتك هنا حتى تغلق التبويب، إلا إذا اخترت حفظها.':'الحفظ غير متاح في هذا المتصفح.'}</span></p>`);
  const answer=byId('answer');
  if(answer)answer.oninput=()=>{
    a.value=answer.value;
    if(t==='one'&&a.value.trim()){
      a.options=[];
      root.querySelectorAll('.choice').forEach(el=>el.setAttribute('aria-pressed','false'));
    }
    update();
  };
}
function pick(i){
  const item=current.form.questions[current.pos],a=current.answers[current.pos];
  const val=choicesOf(item)[i];
  if(item.type==='many')a.options=a.options.includes(val)?a.options.filter(v=>v!==val):[...a.options,val];
  else{
    a.options=a.options.includes(val)?[]:[val];
    a.value='';
    if(byId('answer'))byId('answer').value='';
  }
  root.querySelectorAll('.choice').forEach((opt,n)=>opt.setAttribute('aria-pressed',String(a.options.includes(choicesOf(item)[n]))));
  update();
}
function move(step){
  const n=current.form.questions.length;
  if(step>0&&current.returning){current.pos=n;delete current.returning}
  else current.pos=Math.max(0,Math.min(n,current.pos+step));
  update();
  if(current.pos===n)review();else question();
}
function resume(key){
  current=structuredClone(memory.get(key));
  if(current.kind==='final'||current.pos===current.form.questions.length)review();else question();
}
function removeCurrent(){
  const {kind,id:key}=current,done=kind==='final';
  ask(done?'حذف الإجابات المحفوظة؟':'حذف المسودة؟','لن يتأثر النموذج الأصلي أو أي تعبئة أخرى.','حذف',()=>{
    if(erase(key)){done?historyView():home();notify('تم الحذف.')}
  },true);
}
function keepDraft(){
  const persist=()=>{
    const draft={...current,keep:true,time:Date.now()};
    if(write(draft)){home();notify('يمكنك المتابعة من سجلّي.')}
  };
  if(current.keep)persist();
  else ask('حفظ المسودة على جهازك؟','ستبقى بعد إغلاق المتصفح. يمكن لمن يستخدم المتصفح نفسه قراءتها.','حفظ المسودة',persist);
}
function finish(){
  if(!current.answers.some((a,i)=>formatted(a,current.form.questions[i].type))){
    notify('أجب عن سؤال واحد على الأقل قبل الحفظ.');return;
  }
  const obj={...current,kind:'final',time:Date.now(),keep:true};
  if(write(obj)){current=obj;review();notify('تم الحفظ في سجلّي.')}
}
function review(){
  const {form,answers,kind}=current,done=kind==='final';
  const lines=form.questions.map((item,i)=>{
    const text=formatted(answers[i],item.type);
    return `<article><div class="between"><div class="q">${count(i+1)}. ${esc(item.title)}</div>
      ${done?'':btn('edit:'+i,'','minor','edit','تعديل الإجابة '+count(i+1))}</div>
      <div class="ans">${text?esc(text):'<span class="muted">دون إجابة</span>'}</div></article>`;
  }).join('');
  show(head(form.name,done?date(current.time):'مراجعة الإجابات',done?homeBtn():btn('prev','','box','right','العودة للسؤال الأخير'),btn('history','','box','history','سجلّي'))+
    (done?'<p class="done">'+icon('check')+'محفوظ في سجلّي</p>':'<p class="muted">راجع إجاباتك. اضغط على القلم لتعديل أي إجابة.</p>')+
    '<div class="summary">'+lines+'</div><div class="ops">'+
    (done?btn('again','تعبئة جديدة','main','plus'):btn('finish','حفظ في سجلّي','main','check'))+btn('copy','نسخ النص','alt','copy')+'</div>'+
    '<div class="between">'+(done?btn('history','عرض سجلّي','minor','history'):btn('prev','السابق','minor','right'))+btn('discard',done?'حذف الإجابات':'حذف المسودة','del')+'</div>'+
    foot('الحفظ في هذا المتصفح فقط. يمكن لمن يستخدمه قراءة ما تحفظه. لا تتم مشاركة الإجابات تلقائيًا.'));
}
async function copyText(){
  const {form,answers,time}=current;
  const msg=[form.name,date(time),...form.questions.map((item,i)=>count(i+1)+'. '+item.title+'\n'+(formatted(answers[i],item.type)||'دون إجابة'))].join('\n\n');
  try{await navigator.clipboard.writeText(msg);notify('نُسخ النص.')}
  catch{
    modal.innerHTML='<h2 id="modalHeading">انسخ النص يدويًا</h2><textarea rows="9" readonly aria-label="نص النموذج">'+esc(msg)+'</textarea>'+btn('close','إغلاق');
    modal.querySelector('button').onclick=()=>modal.close();
    modal.showModal();modal.querySelector('textarea').select();
  }
}
function studio(){
  builder=null;current=null;
  const items=list('template');
  const note='أنشئ نموذجًا خاصًا بك. يبقى في هذا المتصفح ولا يُنشر للقبيلة.';
  show(head('نماذجي الشخصية','',homeBtn())+
    '<div id="studio"><p class="muted">'+note+'</p>'+
    ('<div class="ops">'+btn('create','إنشاء نموذج جديد','main','plus')+'</div>')+
    (items.length?'<h2 class="section">'+('نماذجي')+'</h2>':'')+items.map(f=>
      '<section class="group"><div class="identity">'+badge(f)+'<h3>'+esc(f.name)+'</h3></div><div class="between">'+btn('build:'+f.id,'تعديل','minor','edit')+(btn('new:'+f.id,'تعبئة','minor','left'))+btn('remove:'+f.id,'حذف','del')+'</div></section>').join('')+'</div>');
}
function picker(group,legend,choices,selected){
  return `<fieldset class="picker"><legend>${legend}</legend><div class="picks">
    ${Object.entries(choices).map(([key,title])=>`
      <label title="${title}">
        <input type="radio" name="${group}" aria-label="${title}" value="${key}" ${key===selected?'checked':''}>
        ${group==='tone'?'<span class="swatch '+key+'">'+icon('check')+'</span>':'<span class="sticker">'+icon(key)+'</span>'}
      </label>`).join('')}
  </div></fieldset>`;
}
function refreshCard(){
  const maker=byId('maker');
  const {symbol,tone}=maker.elements;
  builder.symbol=symbol.value;
  builder.tone=tone.value;
  byId('styleChooser').className='group '+toneOf(builder);
  const label=byId('name').value.trim()||'اسم النموذج';
  const desc=byId('desc').value.trim();
  byId('cardPreview').innerHTML=badge(builder)+'<span class="details"><strong>'+esc(label)+'</strong>'+
    (desc?'<small>'+esc(desc)+'</small>':'')+'<em>'+qCount(builder.questions.length)+'</em></span>'+icon('left');
}
function editTemplate(form){
  builder=form?structuredClone(form):{name:'',desc:'',questions:[q('')]};
  show(head(form?'تعديل النموذج':'نموذج جديد','نماذجي الشخصية',btn('studio','','box','close','إغلاق المحرّر'))+
    '<form id="maker" autocomplete="off"><div class="group"><label for="name">اسم النموذج</label><input id="name" maxlength="64" required placeholder="مثلًا: مراجعة نهاية اليوم" value="'+esc(builder.name)+'">'+
    '<label for="desc">وصف مختصر (اختياري)</label><input id="desc" maxlength="100" placeholder="متى أستخدم هذا النموذج؟" value="'+esc(builder.desc)+'"></div>'+
    '<section id="styleChooser"><div id="cardPreview" class="tile"></div>'+
    picker('symbol','الستيكر',stickers,stickerOf(builder))+picker('tone','اللون',colors,toneOf(builder))+'</section>'+
    '<section id="fields"></section><div class="ops">'+btn('append','إضافة سؤال','alt','plus')+'</div>'+
    '<p class="warn" role="alert" id="err"></p><div class="ops"><button class="main" type="submit">'+icon('check')+('حفظ النموذج')+'</button></div>'+
    foot('يُحفظ في هذا المتصفح فقط.')+'</form>');
  byId('styleChooser').onchange=refreshCard;
  byId('name').oninput=byId('desc').oninput=refreshCard;
  drawFields();
  byId('maker').onsubmit=e=>{
    e.preventDefault();
    const name=byId('name').value.trim(),desc=byId('desc').value.trim();
    const fail=(msg,el)=>{byId('err').textContent=msg;byId(el).focus();notify(msg)};
    if(!name||catalog().some(f=>f.id!==builder.id&&f.name===name))return fail('اكتب اسمًا جديدًا للنموذج.','name');
    const questions=[];
    for(const [i,item] of builder.questions.entries()){
      if(!item.title.trim())return fail('اكتب نص السؤال '+count(i+1)+'.','title'+i);
      const opts=['one','many'].includes(item.type)?[...new Set(item.options.map(o=>o.trim()).filter(Boolean))]:[];
      if(['one','many'].includes(item.type)&&opts.length<2)return fail('أضف خيارين مختلفين، كل خيار في سطر.','options'+i);
      questions.push(q(item.title.trim(),item.type,opts));
    }
    const obj={kind:'template',id:builder.id||id(),name,desc,questions,symbol:stickerOf(builder),tone:toneOf(builder),time:Date.now()};
    if(write(obj)){home();notify('حُفظ النموذج على جهازك.')}
  };
}
function drawFields(focus=-1){
  refreshCard();
  byId('fields').innerHTML=builder.questions.map((item,i)=>`<fieldset class="group">
    <div class="fieldhead"><h3>السؤال ${count(i+1)}</h3>
      ${i>0?btn('up:'+i,'','box','up','رفع السؤال '+count(i+1)):''}
      ${i+1<builder.questions.length?btn('down:'+i,'','box','down','خفض السؤال '+count(i+1)):''}
      ${builder.questions.length>1?btn('drop:'+i,'','box del','trash','حذف السؤال '+count(i+1)):''}
    </div>
    <label for="title${i}">نص السؤال</label><input id="title${i}" value="${esc(item.title)}" maxlength="200" placeholder="ما الذي تشعر به الآن؟" required>
    <label for="kind${i}">نوع الإجابة</label>
    <select id="kind${i}">${Object.entries(types).map(([v,t])=>'<option value="'+v+'" '+(v===item.type?'selected':'')+'>'+t+'</option>').join('')}</select>
    <div id="optionsBox${i}" ${['one','many'].includes(item.type)?'':'hidden'}>
      <label for="options${i}">الخيارات، كل خيار في سطر</label>
      <textarea id="options${i}" rows="3" maxlength="1200" placeholder="الفرح&#10;الهدوء&#10;القلق">${esc(item.options.join('\n'))}</textarea>
    </div></fieldset>`).join('');
  builder.questions.forEach((item,i)=>{
    byId('title'+i).oninput=e=>item.title=e.target.value;
    byId('kind'+i).onchange=e=>{
      item.type=e.target.value;
      byId('optionsBox'+i).hidden=!['one','many'].includes(item.type);
    };
    byId('options'+i).oninput=e=>item.options=e.target.value.split('\n');
  });
  byId('err').textContent='';
  if(focus>=0){byId('title'+focus).focus();byId('title'+focus).closest('fieldset').scrollIntoView({block:'center'})}
}
root.addEventListener('click',e=>{
  const el=e.target.closest('button[data-act]');
  if(!el)return;
  const [action,arg]=el.dataset.act.split(':'),i=Number(arg);
  switch(action){
    case 'exit':if(host)host.close();else location.href='index.html';break;
    case 'home':home();break;
    case 'history':historyView();break;
    case 'open':resume(arg);break;
    case 'new':
      start(findForm(arg));break;
    case 'again':start(findForm(current.form.id)||current.form);break;
    case 'choose':pick(i);break;
    case 'rate':{
      const answer=current.answers[current.pos];
      answer.value=answer.value===arg?'':arg;
      root.querySelectorAll('.rating button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.act==='rate:'+answer.value)));
      update();break;
    }
    case 'prev':move(-1);break;
    case 'next':move(1);break;
    case 'skip':
      if(formatted(current.answers[current.pos],current.form.questions[current.pos].type)){
        ask('تخطّي هذا السؤال؟','ستُزال إجابتك عن هذا السؤال فقط.','تخطّي',()=>{
          current.answers[current.pos]={value:'',options:[]};move(1);
        });
      }else move(1);
      break;
    case 'keep':keepDraft();break;
    case 'discard':removeCurrent();break;
    case 'edit':current.pos=i;current.returning=true;update();question();break;
    case 'finish':finish();break;
    case 'copy':copyText();break;
    case 'studio':studio();break;
    case 'create':editTemplate();break;
    case 'build':editTemplate(findForm(arg));break;
    case 'remove':
      ask('حذف هذا النموذج من جهازك؟','ستبقى الإجابات والمسودات السابقة في سجلّك.','حذف',()=>{if(erase(arg))studio()},true);break;
    case 'append':
      builder.questions.push(q(''));drawFields(builder.questions.length-1);break;
    case 'drop':builder.questions.splice(i,1);drawFields();break;
    case 'up':case 'down':{
      const target=i+(action==='up'?-1:1);
      const [item]=builder.questions.splice(i,1);
      builder.questions.splice(target,0,item);drawFields(target);break;
    }
  }
});
if(!host){
  location.replace('index.html');
}else home();
