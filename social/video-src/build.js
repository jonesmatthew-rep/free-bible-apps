// usage: node build.js spec.json out.mp4
const {chromium}=require('playwright');const fs=require('fs');const {execFileSync}=require('child_process');
(async()=>{const spec=JSON.parse(fs.readFileSync(process.argv[2]));const out=process.argv[3];const dir='/tmp/vid';
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});const segs=[];
for(const [i,s] of spec.entries()){const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><link rel="stylesheet" href="base.css"></head><body>${s.html}<div class="brand">Word and Lamp · wordandlamp.app</div></body></html>`;
fs.writeFileSync(`${dir}/scene.html`,html);await p.goto(`file://${dir}/scene.html`);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(800);
const png=`${dir}/sc${i}.png`;await p.screenshot({path:png});const seg=`${dir}/seg${i}.mp4`;
const fade=`fade=t=in:st=0:d=0.3,fade=t=out:st=${s.dur-0.3}:d=0.3`;
const args=['-v','error','-y','-loop','1','-t',String(s.dur),'-i',png];
if(s.audio){args.push('-i',`${dir}/${s.audio}`);args.push('-filter_complex',`[0:v]${fade},format=yuv420p[v];[1:a]adelay=${(s.delay||0.5)*1000}|${(s.delay||0.5)*1000},apad[a]`,'-map','[v]','-map','[a]');}
else{args.push('-f','lavfi','-t',String(s.dur),'-i','anullsrc=r=44100:cl=stereo','-filter_complex',`[0:v]${fade},format=yuv420p[v]`,'-map','[v]','-map','1:a');}
args.push('-t',String(s.dur),'-r','30','-c:v','libx264','-preset','medium','-crf','20','-c:a','aac','-ar','44100','-ac','2',seg);execFileSync('ffmpeg',args);segs.push(seg);}
await b.close();fs.writeFileSync(`${dir}/list.txt`,segs.map(s=>`file '${s}'`).join('\n'));
execFileSync('ffmpeg',['-v','error','-y','-f','concat','-safe','0','-i',`${dir}/list.txt`,'-c','copy','-movflags','+faststart',out]);})();
