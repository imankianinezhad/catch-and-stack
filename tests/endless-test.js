// Endless Edition rules test. Run: node endless-test.js [folder of endless-edition/js/]
const fs=require('fs'),vm=require('vm'),D=process.argv[2]||__dirname+'/../endless-edition/js/';
for(const f of['config.js','physics.js','scoring.js','powerups.js','sim.js'])vm.runInThisContext(fs.readFileSync(D+f,'utf8'),f);
const rngf=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
const mk=(l=1,s=1)=>new CS.Sim(CS.THEME,CS.CFG,new CS.Progress({level:l}),rngf(s)),DT=1/120;
const drop=(s,t,dx=0,kind='item')=>{const f=s.add(kind,t,s.topX+dx);f.y=s.topY-f.h/2-1;s.spawnT=9;for(let i=0;i<3&&!f.gone;i++)s.step(DT)};
const ev=s=>{const e=s.events;s.events=[];return e},run=(s,sec,mv)=>{for(let t=0;t<sec;t+=DT){s.spawnT=9;s.falling=[];if(mv)mv(s,t);s.step(DT)}};
const frantic=(s,t)=>s.dragTo(t%.5<.25?60:330),build=(s,t,n)=>{while(s.stack.length<n)drop(s,t,(s.stack.length%2?1:-1)*8);run(s,2.5)};
let s=mk();drop(s,'cup');ok(s.type==='cup'&&s.score.total===30,'first catch picks the type and scores at once');
build(s,'cup',60);ok(s.state==='play'&&s.metres>20&&s.lives===3,'no completion limit: '+s.metres.toFixed(1)+' m and still playing');
run(s,2);ok(s.topY>s.hudY+100&&s.topY<s.baseY-100,'camera keeps the top in view at y='+s.topY.toFixed(0)+', camera '+s.cam.toFixed(0));
ok(ev(s).filter(e=>e.t==='milestone').length===new Set(s.score.done.map(d=>d.id)).size,'each milestone pays once');
// wrong object
s=mk();build(s,'plate',12);let t0=s.score.total;for(const k of['glass','knife','cup','spoon','saucer'])drop(s,k);run(s,1);ok(s.state==='play'&&s.lives===3&&s.stack.length===17&&s.score.total>t0,'different objects stack together and score');
const J=(a,b)=>{const s=mk();s.cam=0;drop(s,a);drop(s,b);return s.stack[1].weak},sw=(...k)=>{const s=mk();let i=0;while(s.body.H<400)drop(s,k[i++%k.length]),s.cam=Math.max(0,s.height-s.viewH);return s.body.sensitivity(s.playH,0)};
ok(J('plate','plate')<J('plate','saucer')&&J('plate','saucer')<J('plate','glass')&&J('plate','glass')<J('spoon','glass'),'fit by shape: plate+plate '+J('plate','plate').toFixed(2)+', plate+saucer '+J('plate','saucer').toFixed(2)+', plate+glass '+J('plate','glass').toFixed(2)+', spoon+glass '+J('spoon','glass').toFixed(2));
ok(sw('plate','saucer')<sw('plate','glass','cup')&&sw('plate','glass','cup')<sw('glass','spoon','knife'),'at 4 m, flat shapes '+sw('plate','saucer').toFixed(2)+', mixed '+sw('plate','glass','cup').toFixed(2)+', narrow and round '+sw('glass','spoon','knife').toFixed(2)+' shakiness');
{const a=mk(),b=mk();build(a,'plate',12);build(b,'plate',60);ok(b.body.supple(b.body.H)>a.body.supple(a.body.H)*1.3,'taller stacks bend more')}
CS.CFG.mixTypes=false;s=mk();build(s,'plate',12);let u=s.score.unbanked;t0=s.score.total;drop(s,'glass');ok(s.state==='fail'&&s.lives===2&&s.score.total===t0-u&&!s.stack.length,'(mixTypes off) wrong object: stack gone, one life, its points ('+u+') lost');
run(s,2.5);ok(s.state==='play'&&!s.type,'play goes on after a wrong object');drop(s,'glass');ok(s.type==='glass','new stack can be another type');CS.CFG.mixTypes=true;
// balance
s=mk();build(s,'plate',5);run(s,10,frantic);ok(s.state==='play','short stack survives frantic moves');
s=mk();build(s,'plate',45);ev(s);t0=s.score.total;let warnAt=null,fellAt=null;for(let t=0;t<8&&!fellAt;t+=DT){s.spawnT=9;s.falling=[];frantic(s,t);s.step(DT);for(const e of ev(s)){if(e.t==='wobble'&&warnAt==null)warnAt=t;if(e.t==='fail')fellAt=t}}
ok(fellAt&&fellAt-warnAt>=.9,'tall stack falls only after a warning of '+(fellAt-warnAt).toFixed(2)+' s');ok(s.score.total===t0&&s.lives===2,'score kept after a balance loss');
s=mk();build(s,'plate',45);s.dragTo(40);run(s,.1);s.dragTo(350);run(s,6);ok(s.state==='play'&&ev(s).some(e=>e.t==='wobble')&&!s.body.warning,'one sudden move can be recovered');
s=mk(10);build(s,'plate',150);ev(s);run(s,20,(s,t)=>s.dragTo(195+90*Math.sin(t*2)));ok(!ev(s).some(e=>e.t==='wobble'),'gentle movement never wobbles, even at '+s.metres.toFixed(0)+' m');
// power-ups
s=mk();drop(s,'plate');s.falling=[];let f=s.add('item','cup',60);f.y=0;f.x=58;s.step(DT);const d1=f.y;drop(s,'slow',0,'power');const y=f.y;s.step(DT);ok(Math.abs((f.y-y)/d1-.55)<.05,'Slow Motion slows falling objects');ok(s.type==='plate'&&s.lives===3&&s.stack.length===1,'a power-up never breaks the stack');
run(s,7.2);ok(!s.power.on('slow')&&ev(s).some(e=>e.t==='powerEnd'&&e.id==='slow'),'Slow Motion expires');
{const s=mk();drop(s,'plate');s.falling=[];const f=s.add('item','cup',58);let y=f.y;s.spawnT=9;s.step(DT);const a=f.y-y;drop(s,'speed',0,'power');y=f.y;s.step(DT);ok(Math.abs((f.y-y)/a-1.35)<.03,'Turbo speeds up the whole game');const t=s.score.total;s.cam=0;drop(s,'plate');ok(s.score.total===t+20,'Turbo adds 10 points per catch');drop(s,'slow',0,'power');ok(s.power.on('slow')&&!s.power.on('speed'),'Slow Motion replaces Turbo')}
{const s=mk();build(s,'plate',10);let b=0;s.keys(1);for(let t=0;t<1;t+=DT){if(t>.3)s.keys(0);run(s,DT/2);b=Math.max(b,Math.abs(s.body.bend(s.body.H)))}ok(b>8&&!s.body.warning,'a short stack bends visibly ('+b.toFixed(0)+' units) without danger');run(s,3);ok(Math.abs(s.body.flex)<1,'and springs back')}
const reach=p=>{const s=mk();s.hero.x=s.hero.tx=60;if(p)s.power.start('speed');s.keys(1);run(s,.5);return s.hero.x};ok(reach(1)>reach(0)+40,'Turbo also makes the player faster: '+reach(0).toFixed(0)+' to '+reach(1).toFixed(0)+' in half a second');
const peak=(id)=>{const s=mk();build(s,'plate',40);if(id)drop(s,id,0,'power');s.step(DT);s.dragTo(130);run(s,.5);s.dragTo(280);let w=0,o=0;for(let t=0;t<2.5;t+=DT){run(s,DT/2);w=Math.max(w,s.body.sway)}return{w,left:s.body.sway,off:Math.max(...s.stack.map(i=>Math.abs(i.off)))}};
const P0=peak(),PG=peak('glue'),PB=peak('bandage');console.log('     peak sway / sway left / crookedness  none',Object.values(P0).map(v=>v.toFixed(2)).join(' '),' glue',Object.values(PG).map(v=>v.toFixed(2)).join(' '),' bandage',Object.values(PB).map(v=>v.toFixed(2)).join(' '));
ok(PG.off<P0.off*.5&&PG.left<P0.left*.6&&PG.w>PB.w*1.5,'Glue lines up and settles the stack');ok(PB.w<P0.w*.6&&PB.off>PG.off*2,'Bandage softens the move itself, a different effect');
for(const id of['glue','bandage','speed','star']){const s=mk();build(s,'plate',20);drop(s,id,0,'power');const a=s.power.on(id);run(s,CS.POWERS[id].time+.1);ok(a&&!s.power.on(id),id+' starts and expires')}
// super items
s=mk(3);build(s,'plate',13);ok(s.superDue,'a Super Item is due after 12 catches');s.falling=[];s.spawnT=0;s.step(DT);f=s.falling.find(f=>f.kind==='super');ok(f,'a Super Item falls');f.type='plate';
t0=s.score.total;const two=mk(3);build(two,'plate',14);drop(two,'plate');const sens=two.body.sensitivity(two.playH,0);f.x=s.topX;f.y=s.topY-f.h/2-1;ev(s);s.spawnT=9;s.step(DT);s.step(DT);const e0=ev(s).find(e=>e.t==='super');ok(e0&&e0.pts===40*e0.mult,'Super Item is worth 4 times: '+(e0&&e0.pts));ok(s.body.superStability>0&&s.body.sensitivity(s.playH,0)<sens*.97,'Super Item steadies the stack more than ordinary plates');
// compactor
s=mk(4);build(s,'plate',30);t0=s.score.total;const H=s.body.H,M=s.body.mass;ev(s);drop(s,'compactor',0,'power');ok(s.state==='compact','Compactor starts');run(s,1.5);const g=s.stack[0];ok(s.stack.length===1&&g.kind==='gold'&&g.count===30&&s.body.H<H*.2,'stack '+H.toFixed(0)+' becomes one block '+s.body.H.toFixed(0)+' high');
ok(s.score.total>=t0+300&&s.score.unbanked===0&&s.maxH>=4.5,'score, record height and points kept');ok(g.mass>M*.5&&g.mass<M,'block keeps real weight');build(s,'plate',20);ok(s.body.topHeavy<1,'heavy block lowers the centre of gravity');drop(s,'plate');ok(s.type==='plate'&&s.state==='play','stacking goes on');
// multiplier
s=mk();const quick=n=>{while(s.stack.length<n)drop(s,'spoon')};quick(7);ok(s.score.multiplier===2,'×2 after 6 catches');quick(16);ok(s.score.multiplier===3,'×3 after 15');quick(40);ok(s.score.multiplier===5,'×5 is the ceiling');s.cam=s.height-s.viewH;drop(s,'star',0,'power');ok(s.power.on('star')&&s.score.multiplier===5,'star cannot pass the ceiling');run(s,7.5);ok(s.score.multiplier<5||s.power.on('star'),'multiplier fades without catches');
// levels, saving, game over
const pr=new CS.Progress({level:1,xp:0});ok(pr.add(pr.need+5).join()==='2'&&pr.xp===5,'level up keeps the extra points');ok(new CS.Progress(JSON.parse(JSON.stringify(pr.data))).level===2,'level survives saving');
ok(mk(1).speed<mk(8).speed,'higher level falls faster');s=mk();s.t=1e4;ok(s.heat<=10&&s.speed<=296,'difficulty has a ceiling');
s=mk();for(let i=0;i<3;i++){build(s,'plate',45);s.body.tilt=.4;s.body.danger=2;run(s,2.6)}ok(s.state==='over'&&s.lives===0,'three lost lives end the game');
for(const[l,ids]of[[1,'bandage,compactor,glue,slow,speed,star']]){const s=mk(l),got=new Set;for(let i=0;i<400;i++){s.power.sinceCompact=99;got.add(s.power.pick({level:l,share:1,n:20}))}ok([...got].sort().join()===ids,'level '+l+' helpers: '+ids)}
console.log(bad?bad+' FAILED':'all passed');process.exit(bad?1:0);
