/* The Today checklist uses the shared habit check-in records. */
(()=>{'use strict';
 const $=id=>document.getElementById(id);
 const key=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 const dateFormat=new Intl.DateTimeFormat(undefined,{weekday:'short',month:'short',day:'numeric'});
 let showingYesterday=false;
 function selectedDay(){
  const day=new Date();
  if(showingYesterday)day.setDate(day.getDate()-1);
  return day;
 }
 function priority(name){
  const n=String(name).trim().toLowerCase();
  return [
   [/^(bible reading|read (the )?bible)$/,'10 minutes','Read one verse and reflect'],
   [/^(prayer|pray)$/,'5 minutes','1 minute'],
   [/^family time$/,'30 minutes','5 minutes of undistracted connection'],
   [/^healthy eating$/,'Balanced, nutritious meals throughout the day','Make one nutritious food choice'],
   [/^(7\+ hours of sleep|sleep and recovery)$/,'7+ hours','Prepare for and protect your next sleep opportunity'],
   [/^mobility$/,'10 minutes','Complete one mobility movement'],
   [/^police study$/,'3 questions','Answer one police-related question'],
   [/^business development$/,'30 minutes','Complete one meaningful business task'],
   [/^book reading$/,'10 minutes','Read one page'],
   [/^spanish$/,'15 minutes','5 minutes of practice']
  ].map(([pattern,target,minimum],rank)=>({pattern,target,minimum,rank})).find(x=>x.pattern.test(n));
 }
 function weeklyHabits(data,end){
  const labels=data.habitLabels||[], settings=data.discipline?.settings||{};
  let full=0,min=0,missed=0;
  for(let offset=6;offset>=0;offset--){
   const d=new Date(end+'T12:00:00');d.setDate(d.getDate()-offset);
   const day=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
   labels.forEach((_,i)=>{
    const c=settings[i]||{};
    if((c.createdAt&&day<c.createdAt.slice(0,10))||(c.archivedAt&&day>=c.archivedAt)||(c.archivePeriods||[]).some(p=>p&&day>=p.start&&(!p.end||day<p.end))||data.discipline?.restDays?.[day])return;
    if(data.dailyCheckins?.[day]?.habits?.[i])full++;
    else if(data.discipline?.minimums?.[day]?.[i])min++;
    else missed++;
   });
  }
  return {full,min,missed,total:full+min+missed};
 }
 function todayHabits(data,day){
  const labels=Array.isArray(data.habitLabels)?data.habitLabels:[];
  const full=data.dailyCheckins?.[day]?.habits||[];
  const mins=data.discipline?.minimums?.[day]||{};
  return labels.map((name,index)=>{
   const settings=data.discipline?.settings?.[index]||{};
   if(settings.archivedAt)return null;
   const status=full[index]?'full':mins[index]?'min':'none';
   const plan=priority(name);
   return {name,index,status,rank:plan?.rank??100,target:plan?.target,minimum:settings.minimum||plan?.minimum||'Take one small meaningful action',
    cue:settings.cue||'After a routine I already have',
    kind:settings.kind==='replace'?'Replacing':'Building'};
  }).filter(Boolean).sort((a,b)=>Number(a.status!=='none')-Number(b.status!=='none')||a.rank-b.rank||a.index-b.index);
 }
 const anchor=$('neverTwice');
 if(!anchor)return;
 const deck=document.createElement('section');deck.id='vigorAllHabits';deck.className='vigor-all-habits';
 deck.setAttribute('aria-labelledby','vigorHabitsTitle');
 anchor.before(deck);
 const read=()=>{try{return window.vigorCloudBridge?.read?.()}catch{return null}};
 function make(tag,text,cls){
  const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node;
 }
 const heading=make('div','','vah-heading');
 const title=make('h2','Today’s habits');title.id='vigorHabitsTitle';
 const date=make('time','','vah-date');
 const dayLabel=make('div','','vah-day-label');
 dayLabel.setAttribute('aria-live','polite');dayLabel.append(title,date);
 const toggle=make('button','Yesterday','secondary vah-day-toggle');
 toggle.type='button';toggle.setAttribute('aria-controls','vigorHabitsTrack');
 toggle.onclick=()=>{showingYesterday=!showingYesterday;render()};
 heading.append(dayLabel,toggle);
 const counter=make('p','','vah-count');counter.setAttribute('aria-live','polite');
 const list=make('ul','','vah-track');list.id='vigorHabitsTrack';
 const feedback=make('p','','vah-feedback');feedback.setAttribute('role','status');
 const manage=make('button','','secondary vah-manage');
 manage.type='button';manage.onclick=()=>window.VigorNavigate?.('journey');
 const weekly=make('section','','vah-weekly');
 deck.append(heading,counter,list,manage,feedback,weekly);
 function renderWeekly(data){
  const end=new Date();end.setDate(end.getDate()-1);
  const start=new Date(end);start.setDate(start.getDate()-6);
  const stats=weeklyHabits(data,key(end));
  const participation=stats.total?((stats.full+stats.min)/stats.total*100).toFixed(1)+'%':'—';
  const title=make('h3','Weekly habit performance');
  const period=make('p',dateFormat.format(start)+' – '+dateFormat.format(end),'vah-count');
  const bar=make('div','','vah-weekly-bar');bar.setAttribute('aria-hidden','true');
  const counts=make('div','','vah-weekly-counts');
  for(const [label,count,cls] of [['Completed',stats.full,'full'],['Small steps',stats.min,'min'],['Missed',stats.missed,'missed']]){
   const part=make('span','','vah-'+cls);part.style.width=(stats.total?count/stats.total*100:0)+'%';bar.append(part);
   const cell=make('div','');cell.append(make('strong',String(count)),make('small',label));counts.append(cell);
  }
  weekly.replaceChildren(title,period,bar,counts,make('p','Habit participation: '+participation),make('small','Last 7 completed days; today is not counted as missed. Historical totals use available habit dates.','vah-step'));
 }
 function render(){
  const data=read();if(!data||!Array.isArray(data.habitLabels)){deck.hidden=true;return}
  const day=selectedDay(),dayKey=key(day),dateLabel=dateFormat.format(day);
  const items=todayHabits(data,dayKey);
  deck.hidden=false;
  title.textContent=showingYesterday?'Yesterday’s habits':'Today’s habits';
  date.dateTime=dayKey;date.textContent=dateLabel;
  toggle.textContent=showingYesterday?'Back to Today':'Yesterday';
  counter.textContent=items.filter(item=>item.status==='full').length+' of '+items.length+' done · '+items.filter(item=>item.status==='min').length+' small steps';
  manage.textContent=items.length?'Manage habits':'Add a habit';
  feedback.textContent='';
  const rows=document.createDocumentFragment();
  for(const item of items){
   const row=make('li','','vah-card');
   row.dataset.habitIndex=String(item.index);row.dataset.status=item.status;
   const actions=make('div','','vah-actions');
   for(const [mode,label] of [['full','Done'],['minimum','Small step']]){
    const checked=item.status===(mode==='full'?'full':'min');
    const button=make('button',checked?'✓ '+label:label,'vah-action');
    button.type='button';button.dataset.mode=mode;
    button.setAttribute('aria-pressed',String(checked));button.setAttribute('aria-label',label+' for '+item.name);
    button.title=mode==='minimum'?item.minimum:(item.target||'Complete the full habit');
    button.onclick=()=>{
     if(dayKey!==key(selectedDay())){render();return}
     try{
      if(window.vigorCloudBridge.recordJourneyHabit(item.index,mode,dayKey))render();
     }catch(error){feedback.textContent=String(error?.message||'Could not save this habit.')}
    };
    actions.append(button);
   }
   const label=make('div','');
   label.append(make('h3',item.name));
   if(item.target)label.append(make('small','Done: '+item.target,'vah-step'));
   label.append(make('small','Small step: '+item.minimum,'vah-step'));
   row.append(label,actions);rows.append(row);
  }
  list.replaceChildren(rows);renderWeekly(data);
 }
 render();
 window.addEventListener('vigor-local-changed',()=>queueMicrotask(render));
 window.addEventListener('vigor-sync-status',()=>queueMicrotask(render));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
 window.VigorAllHabits={todayHabits,refresh:render};
})();
