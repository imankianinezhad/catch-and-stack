const fs=require('fs'),vm=require('vm'),D=__dirname+'/../classic-edition/js/';
for(const f of['config.js','physics.js','sim.js'])vm.runInThisContext(fs.readFileSync(D+f,'utf8'),f);
const rngf=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const T=CS.THEMES.kitchen,mk=(s,d=50)=>{const x=new CS.Sim(T,CS.CFG,rngf(s||1));x.reset(d);return x};let bad=0;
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
// balance: a ready-made stack, a way of moving, a wind (0 none, 1 low, 2 high)
const run=(d,type,share,move,wind=0,o={})=>{const s=mk(1,d),n=Math.max(1,Math.round(s.neededFor(type)*share));s.packs=o.packs||0;s.type=type;
 for(let i=0;i<n;i++)s.stack.push({off:(o.crooked||0)*(i%2?1:-1),from:{dx:0,y:0},at:0});const r={max:0,sway:0,mean:0,k:0};
 for(;s.t<(o.sec||8)&&s.state==='play';){s.spawnT=9;s.falling=[];s.wind.power=wind;s.wind.dir=o.dir||1;s.wind.left=9;move(s,s.t);s.step(1/120);if(s.state==='play'){const x=s.top.x;r.sway=Math.max(r.sway,Math.abs(x));r.mean+=x;r.k++}}
 r.fell=s.state==='fail';r.mean/=r.k;return r};
const still=()=>{},dodge=(s,t)=>s.dragTo(t%2<1?120:270),gentle=(s,t)=>s.dragTo(195+90*Math.sin(t*2)),frantic=(s,t)=>s.dragTo(t%1<.5?60:330),types=Object.keys(T.objects);
// laws
{const s=mk(1,50);s.type='cup';for(let i=0;i<9;i++)s.stack.push({off:0,from:{dx:0,y:0},at:0});s.spawnT=9;s.dragTo(330);let m=0;for(let i=0;i<14;i++){s.step(1/120);m=Math.min(m,s.top.x)}ok(m<0,'inertia: moving right throws the top to the left')}
ok(run(100,'cup',.9,still,2).mean>1&&run(100,'cup',.9,still,2,{dir:-1}).mean<-1,'wind leans the stack downwind, both ways');
{const a=run(100,'cup',.9,still,1,{sec:5}).sway,b=run(100,'cup',.9,still,2,{sec:5}).sway;ok(b>a*2,'high wind pushes much harder than low wind '+a.toFixed(1)+' < '+b.toFixed(1))}
ok(types.every(t=>[0,50,100].every(d=>run(d,t,.95,still).sway<.01)),'a straight stack at rest stays at rest');
{const at=(o,n)=>{const s=mk(1,100);s.type='plate';for(let i=0;i<n;i++)s.stack.push({off:i?o:0,from:{dx:0,y:0},at:0});for(let i=0;i<360&&s.state==='play';i++){s.spawnT=9;s.wind.left=9;s.step(1/120)}return s.state};ok(at(30,20)==='play'&&at(60,20)==='fail','centre of gravity: stands inside the base, falls outside it')}
// difficulty
const falls=(d,sh,m,w,o)=>types.filter(t=>run(d,t,sh,m,w,o).fell).length;
ok([0,1,2].every(w=>falls(0,1,frantic,w,{packs:10,crooked:5,sec:12})===0),'Easy: no stack topples from moving, in any wind');
ok(falls(50,.5,dodge,0)===0&&falls(50,.95,gentle,2)===0,'Medium: half stacks and calm moves are safe');
ok(falls(50,.95,frantic,2)>=2,'Medium: tall stack + fast moves can topple ('+falls(50,.95,frantic,2)+' of 5 types)');
ok(falls(50,1,frantic,0,{sec:12})>=1,'Medium: that can happen without wind too ('+falls(50,1,frantic,0,{sec:12})+' of 5 types)');
ok(falls(100,.5,frantic,0,{sec:12})>=3,'Hard: a medium stack collapses from fast moves, no wind ('+falls(100,.5,frantic,0,{sec:12})+' of 5 types)');
ok(falls(100,.8,still,2)===0&&falls(100,.95,gentle,0)===0,'Hard: fair when you move calmly');
// saving a tipping stack
const save=(d,m)=>{const s=mk(1,d);s.type='cup';for(let i=0;i<10;i++)s.stack.push({off:0,from:{dx:0,y:0},at:0});const f=s.phys;f.pivot=1;f.dir=1;f.half=36;f.rock=.16;f.rockV=.3;for(let i=0;i<300&&s.state==='play';i++){s.spawnT=9;s.wind.left=9;m(s,i);s.step(1/120);if(s.state==='play'&&f.pivot<0)return 'saved'}return s.state};
for(const d of[50,100])ok(save(d,still)==='fail'&&save(d,(s,i)=>s.dragTo(330))==='saved','tipping stack at '+d+': falls if you wait, saved by moving under it');
// falling objects
const g=[0,50,100].map(d=>{let own=0,all=0,v=mk(1,d).speed;const s=mk(3,d);s.type='plate';for(let i=0;i<4000;i++){all++;own+=s.pick()==='plate'}return[v,own/all]});console.log('  speed, match share',g.map(x=>x.map(v=>v.toFixed(2)).join('/')).join('  '));
ok(g[0][0]<g[1][0]&&g[1][0]<g[2][0]&&g[0][1]>g[1][1]&&g[1][1]>g[2][1],'faster objects and fewer matches as it gets harder');
{const s=mk(5,50),c=[0,0,0],dirs=new Set;let p=-1;for(let i=0;i<120*600;i++){s.wind.step(1/120,[s.p.calm,s.p.lowWind,s.p.highWind]);c[s.wind.power]++;if(s.wind.power)dirs.add(s.wind.dir)}ok(c.every(x=>x>5000)&&dirs.size===2,'all three winds and both directions happen')}
// helpers
for(const[d,t]of[[0,30],[50,20],[100,10]]){const s=mk(1,d);s.wind.left=99;drop(s,'glue');drop(s,'slow');ok(Math.abs(s.helpers.glue-t)<.02&&Math.abs(s.helpers.slow-t)<.02&&s.lives===3&&!s.type,'helpers last '+t+' s at '+d+' and do not start a pack');
 let k=0;while(s.helpers.slow>0){s.spawnT=9;s.falling=[];s.step(1/60);k++}ok(Math.abs(k/60-t)<.1,'timer really runs '+(k/60).toFixed(1)+' s')}
{const s=mk(1,100);drop(s,'plate');drop(s,'glue');ok(s.type==='plate'&&s.stack.length===1&&s.lives===3,'a helper never breaks a pack')}
{const c={};let all=0;for(let k=1;k<=60;k++){const s=mk(k,50);s.cfg=Object.assign({},s.cfg,{spawn:Object.assign({},s.cfg.spawn,{pairChance:0})});for(let i=0;i<1000;i++){s.spawnT=0;s.falling=[];s.spawn(1/120);for(const f of s.falling){c[f.type]=(c[f.type]||0)+1;all++}}}const a=100*c.glue/all,b=100*c.slow/all;ok(Math.abs(a-3)<.25&&Math.abs(b-5)<.3,'share of falling items: glue '+a.toFixed(2)+'%, slowdown '+b.toFixed(2)+'%')}
ok(types.every(t=>!run(100,t,1,(s,x)=>{s.helpers.glue=5;frantic(s,x)},2,{sec:10}).fell)&&types.every(t=>run(100,t,1,frantic,2).fell),'Glue: a full stack on Hard in high wind holds, and falls without it');
{const s=mk(1,50),f=s.add('plate',100);s.spawnT=99;for(let i=0;i<120;i++)s.runHelpers(1/120);const y0=f.y;s.fall(1/60);const a=f.y-y0;s.helpers.slow=20;for(let i=0;i<240;i++)s.runHelpers(1/120);const y1=f.y;s.fall(1/60);ok(Math.abs((f.y-y1)/a-.5)<.01,'Slowdown halves the falling speed')}
console.log(bad?bad+' FAILED':'all passed');
