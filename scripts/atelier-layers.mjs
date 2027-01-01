// Draws his studio for src/landing/backdrops/atelier.ts, the walls all the way round, unrolled:
//   node scripts/atelier-layers.mjs
// 2048 x 960, rows of 320 that stand on their bottom edge: furniture, wall (windows are holes), and
// the view outside. Red is light, green accent paint, blue solid; alpha means it covers what is
// behind it. The camera looks at x 1760 as he starts, 1021 at the canvas, 293 as he leaves.
import fs from 'fs';import zlib from 'zlib';
const W=2048,RH=320,H=960,GY=319,cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
const h2=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)},noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return mix(mix(h2(i,j),h2(i+1,j),a),mix(h2(i,j+1),h2(i+1,j+1),a),b)};
const fbm=(x,y,o=5)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=a*noise(x,y);x=x*2.03+17;y=y*2.03+9;a*=.5}return s},ridge=(x,y,o=6)=>{let s=0,a=.5,w=1;for(let i=0;i<o;i++){let n=1-Math.abs(noise(x,y)*2-1);n*=n*w;w=cl(n*1.6);s+=a*n;x=x*2.07+31;y=y*2.07+7;a*=.52}return s};
let seed=977;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,rr=(a,b)=>a+rnd()*(b-a),ri=(a,b)=>Math.round(rr(a,b));
const out=Buffer.alloc(W*H*4);let oy=0;
const put=(x,y,p)=>{x=Math.round(x);y=Math.round(y);if(x<0||x>=W||y<0||y>=RH)return;const i=((y+oy)*W+x)*4;if(!p){out.fill(0,i,i+4);return}out[i]=cl(p[0])*255;out[i+1]=p[1]*255;out[i+2]=p[2]*255;out[i+3]=255};   // null cuts a hole
const S=t=>[t,0,1],D=S(0),L=[1,0,0],A=[0,1,0],M=S(.3),HI=S(.55),LO=S(.16);
const R=(x,y,w,h,p)=>{for(let j=0;j<h;j++)for(let i=0;i<w;i++)put(x+i,y+j,typeof p==='function'?p(i,j):p)},B=(x,y,w,h,p,e=L)=>{R(x,y,w,h,e);R(x+1,y+1,w-2,h-2,p)};
const P=(pts,p)=>{const ys=pts.map(q=>q[1]);for(let y=Math.round(Math.min(...ys));y<=Math.max(...ys);y++){const xs=[];pts.forEach((a,i)=>{const b=pts[(i+1)%pts.length];if((a[1]<=y+.01)!==(b[1]<=y+.01))xs.push(a[0]+(y+.01-a[1])/(b[1]-a[1])*(b[0]-a[0]))});xs.sort((a,b)=>a-b);for(let k=0;k+1<xs.length;k+=2)for(let x=Math.round(xs[k]);x<=Math.round(xs[k+1]);x++)put(x,y,p)}};
const G=(a,b,p,w=1)=>{const n=Math.max(Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]),1);for(let i=0;i<=n;i++)for(let k=0;k<w;k++)put(mix(a[0],b[0],i/n)+k,mix(a[1],b[1],i/n),p)};
const E=(cx,cy,rx,ry,p,e)=>{for(let y=-Math.ceil(ry);y<=ry;y++)for(let x=-Math.ceil(rx);x<=rx;x++)if((x/rx)**2+(y/ry)**2<=1)put(cx+x,cy+y,e&&(((Math.abs(x)+1)/rx)**2+(y/ry)**2>1||(x/rx)**2+((Math.abs(y)+1)/ry)**2>1)?e:p)};

// ---- outside: low sun, clouds, the mountain, roofs
oy=2*RH;for(let y=0;y<RH;y++)for(let x=0;x<1024;x++){const e=(GY-y)/RH,c=fbm(x*.012+3,e*11+2);let t=.5-.38*ss(.25,1,e)+ss(.5,.7,c)*.5;const d=Math.hypot(x-660,y-120);if(d<26)t=1;const u=Math.abs(x-500),m=GY-92-138*Math.exp(-((u/120)**1.15))-22*fbm(x*.04,3);let p=[t,0,0];if(y>m){const v=(y-m)/110,r=ridge(x*.03+v*2,v*3+4),r2=ridge(x*.03+v*2+.06,v*3+3.97),snow=1-ss(.3,.62,v+fbm(x*.08,v*6)*.3);p=y-m<1?L:[mix(.14,.42+(r2-r)*4+(x<500?.4:-.2),snow),0,.75]}put(x,y,p)}
for(let x=0;x<1024;){const w=ri(16,34),h=ri(62,104),y=GY-h;R(x,y,w,h+1,D);R(x,y,2,h+1,HI);R(x,y,w,1,L);for(let j=5;j<h;j+=6)for(let i=4;i<w-3;i+=5)if(rnd()<.55)R(x+i,y+j,2,3,rnd()<.1?A:L);if(rnd()<.35){R(x+4,y-9,8,9,D);R(x+3,y-10,10,1,L)}x+=w}

// ---- the wall
oy=RH;R(0,0,W,RH,(i,j)=>[.03+.10*ss(120,319,j)+(j>GY-46?.06:0),0,0]);
R(0,GY-47,W,1,L);R(0,GY-44,W,1,L);for(let x=0;x<W;x+=24)R(x,GY-43,1,43,[.5,0,0]);   // panelling
R(0,22,W,7,D);R(0,21,W,1,L);R(0,29,W,1,L);for(let x=30;x<W;x+=128){R(x,0,9,22,D);R(x,0,1,22,L);R(x+8,0,1,22,L)}   // beams
const win=(x,w,top,sill,cols,arch)=>{const r=w/2,cx=x+r,in_=(i,j,g)=>i>=g&&i<w-g&&j<sill-top-g&&(!arch||j>=r*arch||((i-r+.5)/(r-g))**2+((j-r*arch)/(r*arch-g))**2<=1)&&j>=g;
 for(let j=-5;j<sill-top+5;j++)for(let i=-5;i<w+5;i++){const q=(g)=>in_(i,j,g);if(q(4))put(x+i,top+j,null);else if(q(3))put(x+i,top+j,L);else if(q(1))put(x+i,top+j,D);else if(q(0))put(x+i,top+j,L)}
 for(let k=1;k<cols;k++){const X=Math.round(x+w*k/cols);for(let y=top;y<sill;y++)if(in_(X-x,y-top,4)){put(X-1,y,L);put(X,y,D);put(X+1,y,D)}}for(let y=sill-34;y>top+10;y-=34)for(let i=0;i<w;i++)if(in_(i,y-top,4)){put(x+i,y,D);put(x+i,y+1,D);put(x+i,y-1,L)}
 R(x-7,sill,w+14,5,D);R(x-7,sill,w+14,1,L);R(x-7,sill+5,w+14,1,L)};
win(1530,250,66,GY-58,6,.42);win(772,112,44,GY-66,3,.8);win(400,150,70,GY-60,4,.6);win(1300,92,74,GY-72,2,.9);
// framed pictures
const pic=(x,y,w,h,k)=>{B(x,y,w,h,D);B(x+3,y+3,w-6,h-6,[.92,0,0],L);const X=x+5,Y=y+5,w2=w-10,h2_=h-10,cx=X+w2/2,cy=Y+h2_/2;
 if(k===0){for(let i=0;i<w2;i++){const m=Math.abs(i/w2-.45);R(X+i,Y+h2_*.3+m*h2_*.9,1,Math.max(1,h2_*.7-m*h2_*.9),HI)}E(X+w2*.78,Y+h2_*.24,3,3,A)}
 if(k===1){E(cx,cy+h2_*.12,w2*.3,h2_*.24,D);P([[cx-w2*.1,Y+h2_*.2],[cx+w2*.1,Y+h2_*.2],[cx+w2*.14,cy],[cx-w2*.14,cy]],D);E(cx-w2*.18,Y+h2_*.2,3,3,A);E(cx+w2*.14,Y+h2_*.15,3,3,A);E(cx,Y+h2_*.12,3,3,A)}
 if(k===2){for(let j=2;j<h2_-1;j+=6)for(let i=0;i<w2;i++)put(X+i,Y+j+Math.round(Math.sin(i*.35+j)*2),D);E(cx,cy,5,5,A)}
 if(k===3){E(cx,cy-h2_*.08,w2*.27,h2_*.25,HI,D);R(cx-w2*.34,cy+h2_*.2,w2*.68,h2_*.3-1,D);R(cx-4,cy-3,2,2,D);R(cx+3,cy-3,2,2,D)}
 if(k===4){R(X+3,Y+3,w2*.45,h2_*.5,A);R(X+w2*.5,Y+h2_*.3,w2*.42,h2_*.62,D);R(X+4,Y+h2_*.66,w2*.36,h2_*.24,HI)}};
for(const a of[[1815,64,54,42,0],[1880,58,40,54,1],[1932,76,56,40,2],[1996,60,42,56,3],[1424,80,52,66,3],[1484,96,34,44,4],[1140,52,46,58,1],[1196,64,62,44,0],[1206,118,40,36,4],[904,60,60,46,2],[976,48,48,62,4],[1040,64,74,50,0],[566,70,48,60,1],[624,84,62,44,2],[698,66,48,56,3],[704,132,38,34,4],[352,86,36,48,3],[70,64,66,50,0]])pic(...a);
// shelves of jars, bottles and books
const shelf=(x,y,w)=>{R(x,y,w,5,D);R(x,y,w,1,L);R(x,y+5,w,1,L);for(const q of[x+8,x+w-10])R(q,y+6,2,8,D);let X=x+4;while(X<x+w-16){const k=ri(0,5),h=ri(12,24),b=ri(8,13);
 if(k<2){B(X,y-h,b,h,k?M:D);R(X+1,y-h*.55,b-2,h*.55,rnd()<.45?A:HI);R(X-1,y-h-2,b+2,3,L)}else if(k===2){B(X,y-13,11,13,D);for(let i=0;i<5;i++){const tx=X+1+i*2.4+(i-2)*2,ty=y-27-ri(0,6);G([X+3+i*1.4,y-13],[tx,ty],L);R(tx-1,ty-3,3,4,i%2?A:D)}}else if(k===3){for(let i=0;i<3;i++){const hh=ri(15,24);B(X+i*5,y-hh,5,hh,[D,HI,A][ri(0,2)])}X+=5}else if(k===4){E(X+6,y-6,6,6,M,L);R(X+4,y-17,5,7,D);R(X+3,y-18,7,1,L)}else{E(X+6,y-5,7,5,D,L)}X+=b+ri(3,6)}};
shelf(1812,152,138);shelf(1822,196,118);shelf(1136,186,128);shelf(1128,232,142);shelf(900,150,96);shelf(560,176,130);shelf(1408,190,100);shelf(330,200,60);
// the door he leaves by, a cap and a bag on the hooks, a map
{const x=196,y=GY-190;R(x-6,y-6,92,197,D);R(x-6,y-6,92,1,L);R(x-6,y-6,1,197,L);R(x+85,y-6,1,197,L);B(x,y,80,191,M);for(const[a,b,w,h]of[[8,10,28,70],[44,10,28,70],[8,96,28,80],[44,96,28,80]])B(x+a,y+b,w,h,b<20?HI:D);E(x+72,y+92,3,3,A,L);
 B(92,132,86,58,[.95,0,0]);for(let j=0;j<54;j++)for(let i=0;i<82;i++)if(fbm(i*.07+8,j*.09+3,4)>.5)put(94+i,134+j,HI);G([108,170],[130,150],A,2);G([130,150],[160,162],A,2);for(const[a,b]of[[108,170],[130,150],[160,162]])E(a,b,2,2,A);
 R(300,176,44,3,D);R(300,175,44,1,L);for(const q of[306,320,336])R(q,179,2,5,L);P([[314,184],[330,184],[336,222],[308,222]],D);G([314,184],[308,222],L);G([330,184],[336,222],L);G([308,222],[336,222],L);R(312,204,20,1,L)}

// ---- furniture, nearer
oy=0;
const plant=(x,h,r)=>{P([[x-11,GY-24],[x+11,GY-24],[x+8,GY],[x-8,GY]],D);R(x-12,GY-25,25,1,L);R(x-12,GY-24,25,3,M);G([x-10,GY-22],[x-8,GY],L);G([x+10,GY-22],[x+8,GY],L);for(let i=0;i<11;i++){const a=-Math.PI*(i+.5)/11,l=r*(.75+.35*h2(i,x)),ex=x+Math.cos(a)*l,ey=GY-24-h*.45+Math.sin(a)*l*(h/r*.55);G([x,GY-24],[ex,ey],L);for(let k=.35;k<=1;k+=.05)E(mix(x,ex,k),mix(GY-24,ey,k),4.6*Math.sin((k-.3)/.75*Math.PI)+.6,3.2*Math.sin((k-.3)/.75*Math.PI)+.6,D);G([mix(x,ex,.35),mix(GY-24,ey,.35)],[ex,ey],L)}};
const stool=(x)=>{for(const s of[-1,1]){G([x+s*7,GY-44],[x+s*13,GY],D,3);G([x+s*7-1,GY-44],[x+s*13-1,GY],L)}R(x-11,GY-18,23,2,D);R(x-11,GY-19,23,1,L);E(x,GY-46,14,4,M,L)};
const lean=(x,w,h,p,t)=>{P([[x,GY],[x+t,GY-h],[x+t+w,GY-h],[x+w,GY]],p);G([x,GY],[x+t,GY-h],L);G([x+t,GY-h],[x+t+w,GY-h],L);G([x+t+w,GY-h],[x+w,GY],L);G([x,GY],[x+w,GY],L)};
const canvasBack=(x,w,h,t)=>{lean(x,w,h,S(.42),t);lean(x+5,w-10,h-10,D,t*.9);G([x+w/2,GY],[x+w/2+t,GY-h],L,2);G([x+t/2,GY-h/2],[x+w+t/2,GY-h/2],L)};
const lampH=(x,y)=>{R(x,0,1,y,L);P([[x-4,y],[x+4,y],[x+20,y+16],[x-20,y+16]],D);G([x-4,y],[x-20,y+16],L);G([x+4,y],[x+20,y+16],L);R(x-20,y+16,41,1,L);R(x-7,y+17,15,3,A)};
const drawers=(x,w,n)=>{const h=n*11+4;B(x,GY-h,w,h+1,D);R(x+1,GY-h+1,3,h,HI);for(let i=0;i<n;i++){B(x+6,GY-h+4+i*11,w-10,9,M);R(x+w/2-4,GY-h+8+i*11,9,1,L)}R(x-3,GY-h-2,w+6,3,D);R(x-3,GY-h-3,w+6,1,L);return GY-h-3};
const brushes=(x,y)=>{B(x,y-16,15,16,A);for(let i=0;i<6;i++){const tx=x+1+i*3+(i-2.5)*3,ty=y-36-h2(i,x)*8;G([x+2+i*2,y-16],[tx,ty],L);R(tx-1,ty-4,3,5,i%2?A:D)}};
const tube=(x,y,p)=>{B(x,y-5,14,5,p);R(x+14,y-4,3,3,L)};
// as he starts (screen centre 1892), at the canvas (1021), as he leaves (163)
{let y=drawers(1660,62,5);brushes(1668,y);tube(1694,y,A);tube(1702,y-5,M);plant(1745,70,34);canvasBack(1955,54,84,10);canvasBack(1985,46,62,12);stool(2030);lampH(1790,58);lampH(2000,50);canvasBack(1590,50,70,-10);stool(1560);lampH(1600,54)}
{plant(812,92,44);lampH(860,64);y1();lampH(1210,58);plant(1262,60,28);canvasBack(900,60,92,-12);stool(1120)}
function y1(){const y=drawers(1150,72,6);brushes(1160,y);tube(1190,y,A);B(1186,y-22,18,16,HI)}
{canvasBack(330,64,100,12);canvasBack(368,50,72,14);plant(300,66,32);lampH(250,54);stool(80);const y=drawers(440,80,4);brushes(450,y);tube(490,y,M);plant(560,80,38);lampH(500,60);canvasBack(640,56,80,-10);lampH(700,56);canvasBack(10,46,66,10);stool(1400);plant(1330,74,34);lampH(1420,56)}
{const c=[...Array(256)].map((_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0}),crc=b=>{let r=~0;for(const x of b)r=c[(r^x)&255]^(r>>>8);return~r>>>0},ch=(t,d)=>{const b=Buffer.concat([Buffer.from(t),d]),o=Buffer.alloc(b.length+8);o.writeUInt32BE(d.length);b.copy(o,4);o.writeUInt32BE(crc(b),b.length+4);return o},raw=Buffer.alloc((W*4+1)*H);for(let y=0;y<H;y++)out.copy(raw,y*(W*4+1)+1,y*W*4,(y+1)*W*4);const ih=Buffer.alloc(13);ih.writeUInt32BE(W);ih.writeUInt32BE(H,4);ih[8]=8;ih[9]=6;fs.writeFileSync(new URL('../src/landing/images/atelier-layers.png',import.meta.url),Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',ih),ch('IDAT',zlib.deflateSync(raw,{level:9})),ch('IEND',Buffer.alloc(0))]))}
