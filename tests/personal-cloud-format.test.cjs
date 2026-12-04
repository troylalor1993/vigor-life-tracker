const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const {packPersonal,unpackPersonal}=require('../personal-cloud-format.mjs');

const fixture=()=>({
 anchor:'2026-11-28',activities:[],measurements:[],trainingPlans:{
  8:{4:{workouts:[['core','Light core'],['walk','Easy recovery walk']],minutes:0},
   6:{workouts:[['athletic','Hybrid Athletic + Police Prep','Athletic performance','Shuttles last']],minutes:30}},
  7:{0:{workouts:[['custom-1','Mobility circuit']],minutes:20}}
 },
 dailyCheckins:{'2026-12-03':{habits:[true,false],saved:true}},
 completions:[{id:'daily-training-example',date:'2026-12-03',mode:'small'}],
 zone2Logs:[{id:'zone2-example',date:'2026-12-03',minutes:24}]
});
function checkFirestoreArrays(value,parentIsArray=false){
 if(Array.isArray(value)){
  if(parentIsArray)throw Object.assign(new Error('Nested arrays are not supported'),{code:'invalid-argument'});
  for(const item of value)checkFirestoreArrays(item,true);
 } else if(value&&typeof value==='object'){
  for(const child of Object.values(value))checkFirestoreArrays(child);
 }
}
const copy=value=>JSON.parse(JSON.stringify(value));
const cleanModule=file=>readFileSync(join(__dirname,'..',file),'utf8')
 .replace(/^import\b[\s\S]*?\bfrom\s+["'][^"']+["'];\s*/gm,'');
function harness(local,remote){
 const user={uid:'sample-user',email:'sample@example.test'},flags=new Map(),elements=new Map(),handlers=new Map();
 const timerCallbacks=new Map();
 let cloud=remote&&copy(remote),current=copy(local),signIn,liveCallback;
 const writes=[],confirmations=[],statuses=[];
 const docSnapshot=()=>({exists:()=>Boolean(cloud),data:()=>cloud&&copy(cloud)});
 function write(_ref,record){checkFirestoreArrays(record);cloud=copy(record);writes.push(copy(record))}
 function Event(type,options){this.type=type;this.detail=options?.detail}
 const auth={currentUser:user};
 const window={
  addEventListener:(type,fn)=>handlers.set(type,[...(handlers.get(type)||[]),fn]),
  dispatchEvent:event=>{if(event.type==='vigor-sync-status')statuses.push(event.detail.label);for(const fn of handlers.get(event.type)||[])fn(event)},
  vigorCloudBridge:{read:()=>copy(current),applyPersonal:v=>{current=copy(v)},restore:v=>{current=copy(v)}}
 };
 const context={
  packPersonal,unpackPersonal,window,Event,CustomEvent:Event,navigator:{onLine:true},
  localStorage:{getItem:k=>flags.get(k)??null,setItem:(k,v)=>flags.set(k,v),removeItem:k=>flags.delete(k)},
  document:{getElementById(id){if(!elements.has(id))elements.set(id,{});return elements.get(id)},addEventListener(){}},
  initializeApp:()=>({}),getApp:()=>({}),getAuth:()=>auth,getFirestore:()=>({}),doc:()=>({}),
  getDoc:async()=>docSnapshot(),setDoc:async(...args)=>write(...args),
  runTransaction:async(_db,callback)=>callback({get:async()=>docSnapshot(),set:write}),
  serverTimestamp:()=>null,onAuthStateChanged:(_auth,callback)=>{signIn=callback},
  onSnapshot:(_doc,callback)=>{liveCallback=callback;return ()=>{liveCallback=null}},
  confirm:question=>{confirmations.push(question);return true},
  setTimeout:fn=>{timerCallbacks.set(1,fn);return 1},clearTimeout:id=>timerCallbacks.delete(id)
 };
 vm.runInNewContext('(()=>{'+cleanModule('firebase-sync.js')+'\n})()',context);
 vm.runInNewContext('(()=>{'+cleanModule('personal-live.js')+'\n})()',context);
 return {
  async start(){signIn(user);await new Promise(setImmediate)},
  async click(id){await elements.get(id).onclick()},
  current:()=>copy(current), cloud:()=>copy(cloud), edit:v=>{current=copy(v)},
  remote:v=>{cloud={payload:copy(v),format:1};liveCallback(docSnapshot())},
  confirmations,writes,statuses
 };
}
test('old format rejected the exact workout shape; packed format round-trips losslessly',()=>{
 const input=fixture(),before=copy(input);
 assert.throws(()=>checkFirestoreArrays({payload:input}),{code:'invalid-argument'});
 const packed=packPersonal(input);
 assert.doesNotThrow(()=>checkFirestoreArrays({payload:packed}));
 assert.deepEqual(unpackPersonal(packed),before);
 assert.deepEqual(input,before,'does not modify iPhone data in memory');
 const {trainingPlans,...old}=input;
 assert.deepEqual(unpackPersonal(old),old);
 assert.deepEqual(packPersonal(old),old);
});
test('first upload, cross-device restore and automatic sync preserve workouts and checkmarks',async()=>{
 const input=fixture(), {trainingPlans,...legacy}=input;
 const phone=harness(input,{payload:legacy,format:1});
 await phone.start();
 assert.equal(phone.statuses.at(-1),'Choose a copy');
 await phone.click('cloudActionUpload');
 assert.equal(phone.confirmations.length,2);
 assert.equal(phone.statuses.at(-1),'Saved to cloud');
 assert.deepEqual(unpackPersonal(phone.cloud().payload),input);
 const other=harness(legacy,phone.cloud());
 await other.start();
 await other.click('cloudActionRestore');
 assert.deepEqual(other.current(),input);
 assert.equal(other.writes.length,0,'restore only reads cloud');
 const edited=copy(input);
 edited.dailyCheckins['2026-12-03'].habits[1]=true;
 phone.edit(edited);
 await phone.click('cloudSyncNow');
 assert.equal(phone.statuses.at(-1),'Saved to cloud');
 assert.deepEqual(unpackPersonal(phone.cloud().payload),edited);
 other.remote(phone.cloud().payload);
 assert.deepEqual(other.current(),edited);
 assert.equal(other.statuses.at(-1),'Updated from cloud');
});
test('invalid packed cloud data cannot overwrite the local copy',async()=>{
 const input=fixture();
 const broken=harness(input,{payload:{...input,trainingPlansJson:'{'},format:1});
 await broken.start();
 assert.equal(broken.statuses.at(-1),'Connection issue');
 assert.deepEqual(broken.current(),input);
 assert.equal(broken.writes.length,0);
});
