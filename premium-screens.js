/* Premium Vigor Life Journey/Fitness screens: accessible presentations
   of existing logged data. Never modify Firebase records or workout goals. */
(()=>{'use strict';
 const $=id=>document.getElementById(id);
 const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
 const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const panel=$('panel-today');if(!panel||!window.VigorCoaching)return;
 const main=document.querySelector('main');if(!main)return;
 const journey=document.createElement('section');journey.className='vigor-screen';journey.id='vigorJourneyScreen';journey.setAttribute('aria-label','Habits');
 const fitness=document.createElement('section');fitness.className='vigor-screen';fitness.id='vigorFitnessScreen';fitness.setAttribute('aria-label','Fitness');
 main.append(journey,fitness);
 // Move the ORIGINAL collapsible sections, not their inner controls.
 // Otherwise empty "Cardio minutes" and "All workouts & session logs" shells
 // remain behind on Today. Retaining the elements also retains every event listener.
 const journeyContent=document.createElement('div');
 journey.append(journeyContent);
 const habitHistory=$('habitHistoryTools');
 if(habitHistory)journey.append(habitHistory);
 const fitnessContent=document.createElement('div');
 fitnessContent.className='vigor-fitness-content';
 const zone2Movement=$('zone2');
 const resistanceMovement=$('resistanceTraining');
 const resistanceSection=resistanceMovement?.closest('details.compact-details');
 const training=$('training');
 const zoneSection=zone2Movement?.closest('details.compact-details');
 const trainingSection=training?.closest('details.compact-details');
 const routineMount=document.createElement('div');routineMount.id='fitnessRoutineEditor';
 const routineStatus=document.createElement('p');routineStatus.id='fitnessRoutineStatus';routineStatus.setAttribute('role','status');
 const workoutHistory=document.createElement('details');workoutHistory.id='fitnessWorkoutHistory';workoutHistory.className='compact-details';
 const historyTitle=document.createElement('summary');historyTitle.textContent='Workout history';
 const historyList=document.createElement('ul');historyList.className='fitness-history-list';
 workoutHistory.append(historyTitle,historyList);
 fitness.append(fitnessContent,routineMount,routineStatus,workoutHistory);
 if(zoneSection){
   fitness.append(zoneSection);
   zoneSection.open=true;
 }else if(zone2Movement)fitness.append(zone2Movement);
 if(resistanceSection){fitness.append(resistanceSection);resistanceSection.open=true;}else if(resistanceMovement)fitness.append(resistanceMovement);
 if(trainingSection){
   fitness.append(trainingSection);
   trainingSection.open=false;
 }else if(training)fitness.append(training);
 let selectedHabit=0;
 function read(){try{return window.vigorCloudBridge?.read?.()}catch(e){return null}}
 function setRoute(route){document.querySelector('#vigorNav [data-vigor-route="'+route+'"]')?.click()}
 function expandAndScroll(id){
  const target=$(id);if(!target)return;
  const details=target.closest('details');if(details)details.open=true;
  target.scrollIntoView({behavior:'smooth',block:'start'});
 }
 function navigateToSetup(name,config){
  setRoute('more');
  $('vigorMoreMenu')?.querySelector('[data-vigor-old="settings"]')?.click();
  const details=$('setupDetails');if(details)details.open=true;
  const list=$('setupTopHabit');if(list)list.value=name;
  const cue=$('setupCue');if(cue)cue.value=config.cue||'';
  const minimum=$('setupMinimum');if(minimum)minimum.value=config.minimum||'';
  details?.scrollIntoView({behavior:'smooth',block:'start'});
 }
 function renderJourney(data,day){
  const labels=Array.isArray(data.habitLabels)?data.habitLabels:[];
  const active=labels.map((name,i)=>({name,i})).filter(x=>!data.discipline?.settings?.[x.i]?.archivedAt);
  if(!active.some(x=>x.i===selectedHabit))selectedHabit=active[0]?.i??0;
  const h=active.length?window.VigorCoaching.habitJourney(data,day,selectedHabit):null;
  const stepDesc=['Choose a meaningful habit and why it matters','Attach a small action to a reliable cue','Repeat with minimum or full efforts','Learn from obstacles and recent check-ins','Protect your routine before adding more'];
  journeyContent.innerHTML=`<div class="vigor-screen-header"><h2>Habits</h2></div>
      ${active.length?`<label class="vigor-habit-select">Habit you're building
       <select id="vigorJourneySelect" aria-label="Choose a habit to develop">${active.map(({name:x,i})=>'<option value="'+i+'"'+(i===selectedHabit?' selected':'')+'>'+escape(x)+'</option>').join('')}</select></label>`:'<div class="vigor-summary">Add or restore a habit to begin.</div>'}
      ${h?`<div class="vigor-steps">${h.steps.map((step,i)=>`<div class="vigor-step${step.complete?' complete':''}">
       <span class="vigor-step-index">${step.complete?'✓':i+1}</span>
       <div><strong>${escape(step.label)}</strong><small>${escape(stepDesc[i])}</small></div>
       <span class="vigor-step-state">${step.complete?'Done':'Next'}</span></div>`).join('')}</div>
       <div class="vigor-summary"><strong>${escape(h.headline)}</strong><p>${escape(h.suggestion)}</p>
       <div class="vigor-mini-progress"><span style="width:${Math.round(h.steps.filter(x=>x.complete).length/h.steps.length*100)}%"></span></div>
       <p>${h.steps.filter(x=>x.complete).length} of ${h.steps.length} journey steps · ${h.recordedDays} recorded days in the recent window</p>
       ${h.configured?'<p><strong>Cue:</strong> '+escape(h.cue)+' · <strong>Minimum:</strong> '+escape(h.minimum)+'</p>':''}</div>` :''}
      <div class="vigor-action-row"><button id="vigorJourneySetup" type="button">Make this habit easier</button>
      <button id="vigorJourneyLog" type="button" class="secondary">Log a small win</button>
      <button id="vigorJourneyGrowth" type="button" class="secondary">Review progress</button></div>
      <p class="vigor-detail-note">These stages respond to recorded check-ins, not a clinical measure of habit automaticity. Blank and designated rest days are not treated as failures.</p>`;
  journey.querySelector('#vigorJourneySelect')?.addEventListener('change',e=>{selectedHabit=Number(e.target.value)||0;render()});
  journey.querySelector('#vigorJourneySetup')?.addEventListener('click',()=>navigateToSetup(h?.name||labels[0]||'',h||{}));
  journey.querySelector('#vigorJourneyLog')?.addEventListener('click',()=>{setRoute('today');expandAndScroll('vigorAllHabits')});
  journey.querySelector('#vigorJourneyGrowth')?.addEventListener('click',()=>{setRoute('growth');expandAndScroll('habitCalendar')});
 }
 function renderFitness(data,day){
  const schedule=window.vigorCloudBridge.getTrainingSchedule(day);
  const planned=schedule.some(entry=>entry.workouts.length);
  const editor=$('trainingRoutineEditor');
  const editLabel=planned?'Edit workout plan':'Set up my workouts';
  fitnessContent.innerHTML=`<div class="vigor-screen-header"><h2>Fitness</h2></div>
    <section class="vigor-summary" aria-labelledby="fitnessPlanHeading">
      <div class="row"><h3 id="fitnessPlanHeading">My workout plan</h3>
      <button type="button" id="fitnessEditPlan" class="secondary">${editLabel}</button></div>
      ${`<ul class="fitness-plan-list">${schedule.map(entry=>{
        const tasks=entry.workouts.map(([,label])=>escape(label));
        tasks.push('Cardio · 30 min minimum','Resistance training · 30 min minimum');
        return '<li'+(entry.date===day?' aria-current="date"':'')+'><strong>'+escape(entry.label)+
          (entry.date===day?' · Today':'')+'</strong>'+(tasks.length?'<ul><li>'+tasks.join('</li><li>')+'</li></ul>':'<span>Rest day</span>')+'</li>';
      }).join('')}</ul>`}
    </section>`;
  const names=new Map((data.activities||[]).map(workout=>[workout.id,workout.name]));
  const sessions=(data.completions||[]).slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,10);
  historyList.replaceChildren();
  for(const session of sessions){
    const item=document.createElement('li');
    const date=document.createElement('time');date.dateTime=session.date;
    date.textContent=new Date(session.date+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
    item.append(names.get(session.activityId)||'Workout',date);historyList.append(item);
  }
  if(!sessions.length){
    const empty=document.createElement('li');empty.textContent='Your workouts will show here after you log them.';historyList.append(empty);
  }
  $('fitnessEditPlan').onclick=()=>{
    if(!routineMount.contains(editor))routineMount.append(editor);
    if(!editor.open)editor.querySelector('summary').click();
    editor.scrollIntoView({block:'start',behavior:'smooth'});
  };
 }
 function render(){
  const data=read();if(!data)return;
  const day=today();
  renderJourney(data,day);renderFitness(data,day);
 }
 render();
 window.addEventListener('vigor-sync-status',render);
 window.addEventListener('vigor-local-changed',render);
 document.addEventListener('change',event=>{if(event.target?.closest?.('#vigorJourneyManager'))return;queueMicrotask(render)});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
 window.VigorPremiumScreens={refresh:render,selectHabit:index=>{if(Number.isInteger(index)&&index>=0)selectedHabit=index;render()}};
})();
