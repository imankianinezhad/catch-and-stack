const fs=require('fs'),vm=require('vm'),D=__dirname+'/../classic-edition/js/';
for(const f of['config.js','sim.js'])vm.runInThisContext(fs.readFileSync(D+f,'utf8'),f);
const rngf=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const T=CS.THEMES.kitchen,mk=s=>new CS.Sim(T,CS.CFG,rngf(s||1));let bad=0;
const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
const drop=(s,type,dx=0)=>{const f=s.add(type,s.topX+dx);f.y=s.topY-f.h/2-1;s.spawnT=9;s.step(1/60)};
const ev=s=>{const e=s.events;s.events=[];return e.map(x=>x.t)};
let s=mk();for(const t in T.objects)console.log('  need',t,s.neededFor(t),'pack',s.neededFor(t)*T.objects[t].points);
drop(s,'plate');ok(s.type==='plate'&&s.stack.length===1,'first catch sets type');
drop(s,'plate',10);ok(s.stack.length===2&&s.score===0,'match stacks, no points yet');
drop(s,'glass');ok(s.state==='fail'&&s.lives===2&&!s.stack.length&&s.score===0,'wrong object destroys pack, costs one life, zero points');
for(let i=0;i<120;i++){s.spawnT=9;s.step(1/60)}ok(s.state==='play'&&!s.type,'can start a new pack');
drop(s,'cup');ok(s.type==='cup','new pack may be another type');
while(s.state==='play')drop(s,'cup');ok(s.state==='complete'&&s.lives===2,'target height completes');
ok(s.stackH/s.playH>=.65&&s.stackH/s.playH<=.705,'height share '+(s.stackH/s.playH).toFixed(3));
const r=s.result;ok(r.base===r.n*30&&s.score===r.total,'score formula '+JSON.stringify(r));
s.step(1/60);ok(s.falling.length===0,'nothing falls while celebrating');
for(let i=0;i<230;i++){s.spawnT=9;s.step(1/60)}ok(s.state==='play'&&!s.stack.length,'area cleared');
for(let k=0;k<2;k++){drop(s,'plate');drop(s,'spoon');for(let i=0;i<120;i++){s.spawnT=9;s.step(1/60)}}ok(s.state==='over'&&s.lives===0,'three lost lives end the game');
// star
s=mk();drop(s,'plate');drop(s,'star');ok(s.type==='plate'&&s.stack.length===1&&s.stars===1&&s.lives===3&&s.score===0,'star never breaks a pack, pays later');
// balance at heights
const shake=(n,move,sec,lev=0)=>{const s=mk();s.packs=lev;drop(s,'plate');while(s.stack.length<n)drop(s,'plate');ev(s);let w=0,t=0;for(;t<sec&&s.state==='play';t+=1/60){s.spawnT=9;s.falling=[];move(s,t);s.step(1/60);w=Math.max(w,s.sway)}return{fell:s.state==='fail',t:+t.toFixed(2),w:+w.toFixed(3),warn:ev(s).includes('wobble')}};
const M={gentle:(s,t)=>s.dragTo(195+90*Math.sin(t*2)),dodge:(s,t)=>s.dragTo(t%2<1?120:270),keysTap:(s,t)=>s.keys(t%1.6<.4?1:t%1.6<.8?0:t%1.6<1.2?-1:0),oneFlick:(s,t)=>s.dragTo(t<.05?40:350),keysFlip:(s,t)=>s.keys(t%.6<.3?1:-1),frantic:(s,t)=>s.dragTo(t%.5<.25?60:330)};
for(const n of[3,10,14,20,24,28])console.log('  plates',n,Object.entries(M).map(([k,m])=>{const r=shake(n,m,6,k==='gentle'?10:0);return k+':'+(r.fell?'FELL@'+r.t:r.warn?'warn':'ok')+' '+r.w}).join(' | '));
ok(!shake(3,M.frantic,20).fell&&!shake(10,M.frantic,20).fell,'short stacks never fall');
ok(!shake(28,M.gentle,20,10).warn,'gentle movement never warns, even at top level');
ok(shake(28,M.frantic,6).fell,'frantic shaking drops a tall stack');
// a careful player
let res=[];for(let seed=1;seed<=30;seed++){const s=mk(seed);let c={bal:0,wrong:0},first=0;while(s.state!=='over'&&s.t<240){
 let tg=null;const own=s.falling.filter(f=>!f.passed&&(f.type===s.type||!s.type||f.type==='star')).sort((a,b)=>b.y-a.y)[0];
 const danger=s.falling.filter(f=>!f.passed&&s.type&&f.type!==s.type&&f.type!=='star'&&s.topY-f.y<130&&s.topY-f.y>-15).sort((a,b)=>b.y-a.y)[0];
 let x=own?own.x:s.hero.x;if(danger&&(!own||own.y<danger.y||Math.abs(own.x-danger.x)<70)&&Math.abs(danger.x-x)<70)x=danger.x<s.W/2?danger.x+85:danger.x-85;
 const d=CS.clamp(x-s.hero.x,-1,1)*Math.min(5.5,Math.abs(x-s.hero.x)*.2);s.dragTo(s.hero.x+d*4);s.step(1/60);
 for(const e of s.events){if(e.t==='fail')c[e.reason==='wrong'?'wrong':'bal']++;if(e.t==='complete'&&!first)first=s.t}s.events=[]}
 res.push([s.packs,c.wrong,c.bal,Math.round(first),s.score])}
const avg=i=>(res.reduce((a,r)=>a+r[i],0)/res.length).toFixed(1);console.log('bot 4min: packs',avg(0),'wrong',avg(1),'balance',avg(2),'first pack s',avg(3),'score',avg(4));
console.log(bad?bad+' FAILED':'all passed');
