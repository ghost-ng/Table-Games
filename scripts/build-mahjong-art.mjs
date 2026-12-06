/** Original Mahjong face illustrations. Geometry is authored here; no fonts or network assets. */
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'assets/mahjong');
await mkdir(resolve(out, 'source'), { recursive: true });
const ink = '#193C45', red = '#B82B37', green = '#187457', blue = '#226693', gold = '#BA812B';
const path = (d, color=ink, width=7) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const circle = (x,y,r,fill,stroke='',sw=1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${stroke ? `stroke="${stroke}" stroke-width="${sw}"` : ''}/>`;
const g = (x,y,scale,body) => `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;
const numeral = [ '', 'M12 48H88', 'M20 28H80 M10 68H90', 'M18 20H82 M25 48H75 M10 78H90', 'M12 15H88V82H12Z M38 17V44L25 59 M62 17V57H84', 'M17 18H83 M40 18L31 77 M23 45H75L69 77 M10 79H90', 'M48 10L57 22 M10 35H90 M35 52L15 82 M65 52L87 82', 'M10 35L90 25 M46 8V68Q46 84 64 82H88', 'M35 18Q33 57 10 83 M63 18Q65 58 91 83', 'M14 32H77L70 72Q70 84 87 82 M40 12Q40 58 14 84' ];
const wan = 'M9 10H91 M31 2V23 M68 2V23 M22 30H78V63H22Z M24 46H76 M50 29V86 M10 76H90V100 M12 77V99 M29 88H75 M75 82L80 97';
const windPaths = {
 we:'M9 18H91 M22 32H78V64H22Z M23 48H77 M50 5V94 M45 68L9 91 M55 68L91 91',
 ws:'M10 20H90 M50 4V34 M17 34H83V94 M18 92V35 M30 46L39 57 M70 46L61 57 M28 64H72 M28 79H72 M50 59V93',
 ww:'M10 17H90 M17 34H83V90H17Z M38 19V47Q38 62 24 67 M62 19V62H80 M18 76H82',
 wn:'M10 34H42 M42 10V90 M10 77L40 64 M63 10V78Q63 91 87 86 M64 47L87 26',
 dr:'M17 28H83V70H17Z M50 5V95',
 dg:'M15 16L33 32 M33 5L57 28 M84 8L65 28 M90 24L77 38 M12 49L42 24H63L90 49 M20 55H44V70H23L20 90H45 M60 55H83 M65 53V68L86 92 M84 60L58 92',
};
function dots(n) {
 const pos={1:[[90,119]],2:[[90,63],[90,177]],3:[[48,61],[90,120],[132,179]],4:[[48,64],[132,64],[48,176],[132,176]],5:[[47,60],[133,60],[90,120],[47,180],[133,180]],6:[[48,53],[132,53],[48,120],[132,120],[48,187],[132,187]],7:[[44,52],[90,52],[136,52],[53,120],[127,120],[53,185],[127,185]],8:[[48,43],[132,43],[48,94],[132,94],[48,146],[132,146],[48,197],[132,197]],9:[[43,53],[90,53],[137,53],[43,120],[90,120],[137,120],[43,187],[90,187],[137,187]]}[n];
 return pos.map(([x,y],i)=> {const c=n===1?blue:[blue,green,red][i%3];const r=n===1?43:n<6?24:18;return circle(x,y,r,c)+circle(x,y,r*.68,'#FFF9ED')+circle(x,y,r*.38,c)+circle(x-2,y-2,2.5,'#FFF9ED');}).join('');
}
function bamboo(n) {
 if(n===1) return `<path d="M79 183Q23 163 40 104Q41 70 69 90Q49 33 88 29Q118 30 114 63L102 89Q155 97 148 146Q136 185 79 183Z" fill="${green}"/>`+path('M83 77Q48 111 66 153Q88 178 124 155 M74 103L122 141 M75 124L113 154','#F5D27A',6)+circle(94,48,5,'#FFF9ED')+circle(95,48,2,ink)+`<path d="M109 47L134 55L109 61Z" fill="${red}"/>`+path('M67 176L53 204 M103 179L108 206 M42 207H66 M99 207H121',gold,6)+path('M46 143L23 184 M51 154L32 205',green,9);
 const cols=n<=3?1:n<=6?2:3;const rows=Math.ceil(n/cols);let s='';for(let i=0;i<n;i++){const col=i%cols,row=Math.floor(i/cols);const h=rows===1?113:rows===2?77:51;const x=90+(col-(cols-1)/2)*(cols===3?46:72),y=120+(row-(rows-1)/2)*(h+14);const c=(n===5&&i===2)||(n===7&&i===0)?red:green;s+=path(`M${x} ${y-h/2}V${y+h/2}`,c,15)+path(`M${x-9} ${y-h/2+6}H${x+9} M${x-9} ${y}H${x+9} M${x-9} ${y+h/2-6}H${x+9}`,c,5)+path(`M${x-2} ${y-h/2+12}V${y-7} M${x-2} ${y+7}V${y+h/2-12}`,'#B9D8AF',3); }return s;
}
function flower(n) {
 const index=g(8,12,.24,path(numeral[((n-1)%4)+1],n<=4?red:blue,10));
 if(n===4)return index+path('M82 212L94 39 M86 161L58 125 M89 109L127 81',green,8)+`<path d="M93 61Q131 23 138 49Q124 70 93 61 M91 95Q44 62 39 89Q57 109 91 95 M88 133Q146 107 143 137Q118 157 88 133 M84 180Q39 147 36 174Q54 198 84 180" fill="${green}"/>`;
 if(n===6){let rays='';for(let i=0;i<12;i++)rays+=`<g transform="rotate(${i*30} 90 107)">${path('M90 31V48',gold,7)}</g>`;return index+rays+circle(90,107,43,'#E5AC36')+circle(77,95,6,'#FFF1C0')+path('M46 197Q95 154 137 199',green,9);}
 if(n===7)return index+`<path d="M90 35L105 77L128 58L124 98L155 96L132 124L146 143L103 150L95 187L83 151L40 146L52 127L27 99L60 101L55 62L79 80Z" fill="#BD542E" stroke="${gold}" stroke-width="4"/>`+path('M90 87L92 209 M91 134L63 109 M91 148L119 118',gold,5);
 if(n===8){let crystal='';for(let i=0;i<6;i++)crystal+=`<g transform="rotate(${i*60} 90 122)">${path('M90 122V41 M90 70L73 55 M90 70L107 55 M90 96L68 77 M90 96L112 77',blue,6)}</g>`;return index+crystal+circle(90,122,11,'#BFDDE4',blue,4);}
 const colors=[red,'#8F4775',gold,green,'#CB6275'],c=colors[n-1];
 let s=path('M88 205Q102 160 85 106',green,6)+`<path d="M92 163Q40 130 45 173Q62 187 92 163 M94 146Q144 117 137 155Q119 170 94 146" fill="${green}"/>`;
 const petals=n===3?14:n===2?3:5;
 for(let i=0;i<petals;i++){const a=i*360/petals;s+=`<ellipse cx="90" cy="76" rx="${n===3?8:17}" ry="31" fill="${c}" transform="rotate(${a} 90 104)"/>`;}
 s+=circle(90,104,15,'#E9C66A')+circle(90,104,7,gold);
 return s+index;
}
function face(code) {
 if(code[0]==='b') return bamboo(+code[1]);
 if(code[0]==='d'&&code.length===2&&/\d/.test(code[1])) return dots(+code[1]);
 if(code[0]==='c') return g(30,10,1.18,path(numeral[+code[1]],ink,7))+g(37,128,1.06,path(wan,red,6));
 if(code==='dw') return `<rect x="35" y="45" width="110" height="150" rx="7" fill="none" stroke="${blue}" stroke-width="9"/>`+path('M46 57H66 M46 57V79 M114 57H134V79 M46 161V183H66 M114 183H134V161',blue,5);
 if(windPaths[code]) return g(24,48,1.33,path(windPaths[code],code==='dr'?red:code==='dg'?green:ink,7));
 if(code[0]==='f') return flower(+code[1]);
 if(code==='j') return `<path d="M90 28L108 76L157 75L120 109L134 157L90 129L47 157L60 109L23 75L73 76Z" fill="${gold}" stroke="${red}" stroke-width="5"/>`+path('M85 76H110 M102 77V112Q102 135 78 131Q66 127 68 116',ink,9)+path('M41 185Q90 213 139 185',blue,7);
 return '';
}
const codes=[...['b','c','d'].flatMap(s=>Array.from({length:9},(_,i)=>s+(i+1))),'we','ws','ww','wn','dr','dg','dw',...Array.from({length:8},(_,i)=>'f'+(i+1)),'j'];
const svg=(content,w=180,h=240)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${content}</svg>`;
for(const code of codes){const source=svg(face(code));await writeFile(resolve(out,'source',code+'.svg'),source);await sharp(Buffer.from(source)).resize(192,256).webp({lossless:true}).toFile(resolve(out,code+'.webp'));}
const registry=`// Generated by scripts/build-mahjong-art.mjs. Original vector illustrations.\nimport type { ImageSourcePropType } from 'react-native';\nexport const MAHJONG_FACES: Record<string, ImageSourcePropType> = {\n${codes.map(code=>`  ${code}: require('../../../../assets/mahjong/${code}.webp'),`).join('\n')}\n};\n`;
await mkdir(resolve(root,'src/components/games/mahjong'),{recursive:true});
await writeFile(resolve(root,'src/components/games/mahjong/assets.ts'),registry);
let thumb='<rect width="640" height="480" rx="38" fill="#123F3B"/><rect x="18" y="18" width="604" height="444" rx="28" fill="none" stroke="#D8B777" stroke-width="3"/><path d="M55 388H585" stroke="#092C29" stroke-width="30" stroke-linecap="round"/>';
for(const [i,code] of ['b1','d5','c8','dr','dw'].entries()) {const x=54+i*105,y=103+Math.abs(2-i)*17;thumb+=`<g transform="translate(${x} ${y}) rotate(${(i-2)*4} 52 130)"><rect x="2" y="10" width="99" height="223" rx="12" fill="#B6A579"/><rect width="99" height="216" rx="12" fill="#FFF8E9"/>${g(10,36,.44,face(code))}</g>`;}
await sharp(Buffer.from(svg(thumb,640,480))).webp({quality:90}).toFile(resolve(root,'assets/games/mahjong.webp'));
console.log(`Generated ${codes.length} original tile faces and Mahjong home thumbnail.`);
