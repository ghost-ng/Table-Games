import sharp from 'sharp';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const scenes={
 aurora:{sky:'#071620',haze:'#426d65',ridge:'#294b49',front:'#152f31',light:'#8cc8b1',peaks:[340,220,310,180,290,240,330,210,340]},
 sunset:{sky:'#191e21',haze:'#84735c',ridge:'#585449',front:'#303d38',light:'#d4b883',peaks:[320,320,230,230,340,260,260,320,300]},
 forest:{sky:'#101e21',haze:'#48665e',ridge:'#344e42',front:'#1a342d',light:'#a4c5a4',peaks:[350,280,310,240,200,290,330,250,350]},
 coast:{sky:'#10242c',haze:'#577d86',ridge:'#3d5a60',front:'#223e44',light:'#9fcad0',peaks:[290,350,390,400,400,410,390,280,240]},
 alpine:{sky:'#15232b',haze:'#718d95',ridge:'#526970',front:'#263e47',light:'#c4d4cd',peaks:[350,220,310,130,290,185,310,210,350]},
};
for(const [id,c] of Object.entries(scenes)){
 const ridge=c.peaks.map((y,i)=>`${i*160},${y}`).join(' ');
 const facets=c.peaks.slice(1,-1).map((y,i)=>`<path d="M${(i+1)*160} ${y}l-90 190 170 30Z" fill="${c.light}" opacity=".09"/>`).join('');
 const contours=Array.from({length:12},(_,i)=>`<path d="M-20 ${405+i*23} C180 ${300+i*26} 280 ${530+i*14} 480 ${405+i*20} S820 ${340+i*23} 1320 ${430+i*18}" fill="none" stroke="${c.light}" opacity="${i%3===0?.12:.055}" stroke-width="${i%3===0?1.4:.7}"/>`).join('');
 const trees=id==='forest'?Array.from({length:55},(_,i)=>{const x=i*26,y=360+Math.sin(i*.65)*28,h=28+(i*17%45);return `<path d="M${x} ${y-h}l-10 22h5l-14 25h12l-16 23h47l-17-23h11l-14-25h5Z" fill="#15342c" opacity=".9"/>`;}).join(''):'';
 const buildings=id==='coast'||id==='aurora'?Array.from({length:12},(_,i)=>{const x=740+i*42,h=22+i*19%78;return `<g fill="#1c3338"><path d="M${x} 410v-${h}h30v${h}Z"/><path d="M${x+12} ${410-h}v-18h2v18Z"/><path d="M${x+4} ${418-h}h4v3h-4zm11 0h4v3h-4z" fill="#a8bea0" opacity=".45"/></g>`}).join(''):'';
 const snow=id==='alpine'?c.peaks.slice(1,-1).map((y,i)=>y<250?`<path d="M${(i+1)*160} ${y}l-38 55 30-14 10 20 12-26 35 40Z" fill="#aabbb9" opacity=".6"/>`:'').join(''):'';
 const water=id==='coast'?'<path d="M170 418L1280 410v310H0V505Z" fill="#274c58" opacity=".65"/><path d="M180 440h640m-590 20h500m80 23h420m-510 20h330" stroke="#8cb5bd" opacity=".16"/>':'';
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${c.sky}"/><stop offset="1" stop-color="${c.haze}"/></linearGradient><linearGradient id="ground" x2="0" y2="1"><stop stop-color="${c.front}"/><stop offset="1" stop-color="#0b181d"/></linearGradient><pattern id="grid" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M80 0H0V80" fill="none" stroke="#85b8aa" stroke-width=".7" opacity=".12"/></pattern></defs><rect width="1280" height="720" fill="url(#sky)"/><circle cx="1010" cy="145" r="38" fill="${c.light}" opacity=".13"/><circle cx="1010" cy="145" r="48" fill="none" stroke="${c.light}" opacity=".13"/><path d="M-30 425L${ridge} 1320,720 -30,720Z" fill="${c.ridge}"/>${facets}${snow}<path d="M0 443C190 355 240 490 460 407S740 450 940 385S1120 400 1280 340V720H0Z" fill="url(#ground)"/>${trees}${buildings}${water}${contours}<rect width="1280" height="720" fill="url(#grid)"/><g stroke="${c.light}" fill="none" opacity=".28"><path d="M34 62V34h28m1156 0h28v28M34 658v28h28m1156 0h28v-28" stroke-width="2"/><path d="M640 40v12m-6-6h12M640 668v12m-6-6h12M40 360h12m-6-6v12m1182-6h12m-6-6v12"/><path d="M80 664h1120" stroke-dasharray="1 39" stroke-width="8"/></g></svg>`;
 await writeFile(join(root,'assets/artillery/source',`digital-${id}.svg`),svg);
 await sharp(Buffer.from(svg)).webp({quality:86}).toFile(join(root,'assets/artillery',`digital-${id}.webp`));
}
console.log('Built five Digital Warfare landscapes.');
