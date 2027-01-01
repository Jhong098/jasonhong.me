// Draws the Traveller's panorama for src/landing/backdrops/trip.ts, and lists where each stop's
// landmark is in it:
//   node scripts/trip-layers.mjs
// Rows of 240 that stand on their bottom edge: the street with the landmarks (2048 wide), then far
// town (left half) and hills (right half), then sky (left half) and new landmarks (right half).
// Red is light, green a lit window, blue solid; alpha means it covers what is behind it.
// To add a landmark for a new stop, see NEW_PLACES. The same code always draws the same picture.
import fs from 'fs';import zlib from 'zlib';

// Landmarks for stops added later: the stop's id in stops.yaml, and a function that draws it. `c` is
// the middle of a tile 250 wide; the ground is at GY (239) and the tile is 240 high. Use the pens
// below: R box, P polygon, G line, E ellipse, block, roof, lantern, tree, palm, lamp. Stay within 95
// of `c`. To reuse a landmark, give its id instead: 'taipei-again':'taipei'. A stop that is not here, or in PLACES, rests on an ordinary street.
//   seoul(c){street(c-125,c+125,lowTaiwan);block(c-20,GY-90,40);roof(c,GY-104,14,30,14)},
const NEW_PLACES={
};
// Drawn in the PoC, west to east.
const PLACES=['taipei','jiufen','kaohsiung','taichung','osaka','kyoto'];
const SHARED=Object.entries(NEW_PLACES).filter(([,p])=>typeof p==='string'),NEW=Object.entries(NEW_PLACES).filter(([,p])=>typeof p!=='string'),IN_SKY_ROW=4,IN_ROW=8;
const W=2048,RH=240,H=720+240*Math.ceil(Math.max(0,NEW.length-IN_SKY_ROW)/IN_ROW),GY=239,STOP=250,X0=240;   // landmark i stands at X0 + i * STOP
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
const h2=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)},noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return mix(mix(h2(i,j),h2(i+1,j),a),mix(h2(i,j+1),h2(i+1,j+1),a),b)};
const fbm=(x,y,o=5)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=a*noise(x,y);x=x*2.03+17;y=y*2.03+9;a*=.5}return s},ridge=(x,y,o=6)=>{let s=0,a=.5,w=1;for(let i=0;i<o;i++){let n=1-Math.abs(noise(x,y)*2-1);n*=n*w;w=cl(n*1.6);s+=a*n;x=x*2.07+31;y=y*2.07+7;a*=.52}return s};
let seed=4711;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,rr=(a,b)=>a+rnd()*(b-a),ri=(a,b)=>Math.round(rr(a,b));
const OUT=new URL('../src/landing/images/',import.meta.url);
const out=Buffer.alloc(W*H*4);let ox=0,oy=0,ow=W;   // the layer being drawn
// a paint is [light, lit yellow, solid]
const put=(x,y,[r,g,b])=>{x=Math.round(x);y=Math.round(y);if(x<0||x>=ow||y<0||y>=RH)return;const i=((y+oy)*W+x+ox)*4;out[i]=cl(r)*255;out[i+1]=g*255;out[i+2]=b*255;out[i+3]=255};
const D=[0,0,1],L=[1,0,0],Y=[1,1,0],S=t=>[t,0,1],M=S(.3),HI=S(.55),LO=S(.16);
const R=(x,y,w,h,p)=>{x=Math.round(x);y=Math.round(y);w=Math.round(w);h=Math.round(h);for(let j=0;j<h;j++)for(let i=0;i<w;i++)put(x+i,y+j,typeof p==='function'?p(i,j):p)};
const P=(pts,p)=>{const ys=pts.map(q=>q[1]);for(let y=Math.round(Math.min(...ys));y<=Math.max(...ys);y++){const xs=[];pts.forEach((a,i)=>{const b=pts[(i+1)%pts.length];if((a[1]<=y+.01)!==(b[1]<=y+.01))xs.push(a[0]+(y+.01-a[1])/(b[1]-a[1])*(b[0]-a[0]))});xs.sort((a,b)=>a-b);for(let k=0;k+1<xs.length;k+=2)for(let x=Math.round(xs[k]);x<=Math.round(xs[k+1]);x++)put(x,y,p)}};
const G=(a,b,p,w=1)=>{const n=Math.max(Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]),1);for(let i=0;i<=n;i++)for(let k=0;k<w;k++)put(mix(a[0],b[0],i/n)+k,mix(a[1],b[1],i/n),p)};
const E=(cx,cy,rx,ry,p,edge)=>{for(let y=-Math.ceil(ry);y<=ry;y++)for(let x=-Math.ceil(rx);x<=rx;x++){const q=(x/rx)**2+(y/ry)**2;if(q<=1)put(cx+x,cy+y,edge&&((Math.abs(x)+1)/rx)**2+(y/ry)**2>1||edge&&(x/rx)**2+((Math.abs(y)+1)/ry)**2>1?edge:p)}};
// a block with a light top edge, a lit left side, windows
const block=(x,y,w,{win=.3,lit=.12,sx=4,sy=5,side=3,base=GY}={})=>{const h=base-y+1;R(x,y,w,h,D);R(x,y,side,h,HI);R(x,y,w,1,L);const s=rnd()*99;for(let j=4;j<h-3;j+=sy)for(let i=side+2;i<w-3;i+=sx){const q=h2(i+s,j*1.7+s);if(q<win)R(x+i,y+j,2,2,q<win*lit*2?Y:L)}};
// a curved East Asian roof: half width w at the eaves, t at the ridge, eaves turn up at the tips
const roof=(cx,y,t,w,h,{up=3,rib=4,tone=LO,ridgeP=L}={})=>{for(let j=0;j<=h;j++){const k=j/h,half=mix(t,w,k**1.7);for(let x=-Math.round(half);x<=half;x++)put(cx+x,y+j,(Math.round(x+400)%rib===0&&j>0)?S(.5):tone)}
 for(let x=-w;x<=w;x++){const e=Math.max(0,(Math.abs(x)-w*.6)/(w*.4)),yy=y+h-Math.round(e*e*up);put(cx+x,yy,L);if(e>.05)for(let q=yy+1;q<=y+h;q++)put(cx+x,q,D)}R(cx-t,y-1,2*t+1,1,ridgeP)};
const lantern=(x,y,r=2)=>{G([x,y-r-2],[x,y-r],L);E(x,y,r,r+.3,Y)};
const tree=(x,h,r)=>{R(x,GY-h,2,h+1,HI);for(const[a,b,c]of[[0,-h,r],[-r*.7,-h+r*.5,r*.75],[r*.7,-h+r*.45,r*.7]])E(x+1+a,GY+b,c,c*.8,D);for(let i=0;i<r*r*1.3;i++){const a=rr(-1.3,1.1)*r,b=rr(-.85,.5)*r;if((a/1.4)**2+b*b<r*r*.6)put(x+1+a,GY-h+b,L)}};
const palm=(x,h)=>{for(let i=0;i<h;i++)R(x+Math.round(Math.sin(i/h*1.4)*4),GY-i,2,1,i%3?L:M);const tx=x+4,ty=GY-h;for(const[a,b]of[[-11,3],[-9,-4],[-3,-8],[4,-8],[10,-4],[12,3],[-7,8],[8,8]])for(let k=0;k<=1;k+=.08){const px=tx+a*k,py=ty+b*k+k*k*3;put(px,py,L);put(px,py+1,D)}};
const lamp=(x)=>{R(x,GY-24,1,25,L);R(x-3,GY-25,7,1,L);R(x-3,GY-24,2,2,Y);R(x+2,GY-24,2,2,Y)};

// ---- near: the landmarks and their streets
ox=0;oy=0;ow=W;const at=i=>X0+i*STOP;
const lowTaiwan=x=>{const w=ri(20,34),y=GY-ri(24,48);block(x,y,w,{win:.42});R(x+ri(4,w-9),y-4,5,4,D);R(x+ri(4,w-9),y-5,6,1,L);if(rnd()>.4){const X=x+w-1,q=y+6;R(X,q,5,18,D);R(X,q,5,1,L);R(X,q+17,5,1,L);R(X+4,q,1,18,L);for(let j=3;j<15;j+=4)R(X+1,q+j,2,2,Y)}R(x+3,GY-9,w-5,1,L);for(let i=3;i<w-4;i+=4)R(x+i,GY-8,2,2,HI);return w};
const lowJapan=x=>{const w=ri(28,42),y=GY-ri(18,28),c=x+(w>>1);R(x+3,y,w-6,GY-y+1,D);R(x+3,y,2,GY-y+1,HI);for(let i=8;i<w-8;i+=5)R(x+i,y+7,3,6,rnd()<.35?Y:M);for(let i=5;i<w-5;i+=3)R(x+i,GY-6,1,6,S(.4));roof(c,y-7,Math.round(w*.28),(w>>1)+2,9,{up:2});return w+3};
const street=(a,b,f)=>{for(let x=a;x<b-14;)x+=f(x)+ri(0,3)};
// everyday streets first, so landmarks stand in front
street(-6,at(0)+20,lowTaiwan);street(at(0)+20,at(1)-75,lowTaiwan);street(at(1)+70,at(2)-70,lowTaiwan);street(at(2)+72,at(3)-70,lowTaiwan);street(at(3)+70,at(4)-70,lowTaiwan);street(at(4)+66,at(5)-66,lowJapan);street(at(5)+66,W,lowJapan);

// Taipei 101: eight flared sections, each leaning outwards, on a tall base
{const c=at(0);block(c-52,GY-34,34,{win:.5});block(c+22,GY-28,38,{win:.5});
 P([[c-19,GY],[c-15,GY-38],[c+15,GY-38],[c+19,GY]],D);P([[c-19,GY],[c-15,GY-38],[c-11,GY-38],[c-14,GY]],HI);for(let y=GY-34;y<GY-2;y+=4)for(let x=c-9;x<c+13;x+=3)if(h2(x,y)<.6)R(x,y,2,1,h2(y,x)<.13?Y:L);R(c-16,GY-39,33,1,L);
 E(c,GY-32,4,4,D,L);
 for(let i=0;i<8;i++){const y=GY-40-i*10,b=12-i*.35,t=16-i*.45;P([[c-b,y],[c-t,y-9],[c+t,y-9],[c+b,y]],D);P([[c-b,y],[c-t,y-9],[c-t+5,y-9],[c-b+4,y]],HI);R(c-t-1,y-9,2*t+3,1,L);R(c-t-2,y-10,3,2,L);R(c+t,y-10,3,2,L);for(let q=2;q<8;q+=3)for(let x=-6;x<=9;x+=3)if(h2(x+i*7,q+i)<.72)R(c+x,y-q-1,2,1,h2(q+i*3,x)<.14?Y:L)}
 let y=GY-121;R(c-9,y-5,19,6,D);R(c-9,y-5,19,1,L);R(c-9,y-5,4,6,HI);R(c-6,y-12,13,7,D);R(c-6,y-12,13,1,L);R(c-6,y-12,3,7,HI);R(c-3,y-18,7,6,D);R(c-3,y-18,7,1,L);R(c-1,y-26,3,8,HI);R(c,y-34,1,9,D);put(c,y-35,Y);lamp(c+66);tree(c-62,15,7)}

// Jiufen: the teahouse climbing the hill, lanterns on every floor, the stairs beside it
{const c=at(1);for(let x=-88;x<96;x++){const h=mix(22,128,ss(-88,34,x))*(1-ss(58,98,x)*.72)+fbm(x*.09+5,2)*18-8;for(let y=0;y<h;y++){const q=fbm(x*.16,y*.16+9,3);put(c+x,GY-y,y>h-1.6?L:q>.52&&y>h*.2?S(.5):D)}}
 for(const[X,Y0]of[[-74,38],[-56,54],[46,108],[62,84],[70,54],[52,60]]){const w=18;R(c+X,GY-Y0,w,16,D);R(c+X,GY-Y0,2,16,HI);R(c+X+5,GY-Y0+5,3,4,Y);R(c+X+11,GY-Y0+5,3,4,L);P([[c+X-3,GY-Y0],[c+X+4,GY-Y0-6],[c+X+w-4,GY-Y0-6],[c+X+w+3,GY-Y0]],LO);G([c+X-3,GY-Y0],[c+X+w+3,GY-Y0],L);G([c+X+4,GY-Y0-6],[c+X+w-4,GY-Y0-6],L)}
 for(let i=0;i<4;i++){const w=[43,37,31,23][i],y=GY-6-i*28,x=c+i*4-4;R(x-w+6,y-19,2*w-11,20,D);R(x-w+6,y-19,3,20,HI);for(let q=-w+12;q<w-9;q+=7){R(x+q,y-15,5,9,h2(q,i)<.62?Y:M);R(x+q+2,y-15,1,9,D)}R(x-w+4,y-4,2*w-7,1,L);for(let q=-w+5;q<w-4;q+=3)R(x+q,y-3,1,3,L);roof(x,y-28,Math.round(w*.55),w+4,9,{up:4});for(let q=-w+3;q<=w-3;q+=Math.max(8,Math.round(w/4)))lantern(x+q,y-14,2)}
 for(let i=0;i<22;i++){R(c-60+i*.8,GY-i*3,17-i*.35,1,L);R(c-60+i*.8,GY-i*3+1,17-i*.35,2,D)}for(let i=0;i<7;i++)lantern(c-62+i*3,GY-14-i*10,2)}

// Kaohsiung: the Dragon and Tiger pagodas on the lotus pond, zigzag bridge, palms
{const c=at(2);for(const s of[-1,1]){const x=c+s*27;R(x-21,GY-10,43,11,D);R(x-21,GY-10,43,1,L);R(x-21,GY-5,43,1,M);
  for(let i=0;i<7;i++){const w=16-i*1.35,y=GY-11-i*16;R(x-w+3,y-11,2*w-5,12,D);R(x-w+3,y-11,3,12,HI);for(let q=-w+7;q<w-5;q+=5)R(x+q,y-8,3,6,h2(q+i,s)<.4?Y:L);R(x-w+1,y,2*w-1,1,L);roof(x,y-16,Math.round(w*.62),Math.round(w+4),5,{up:3,rib:3})}
  const y=GY-11-7*16;P([[x-6,y],[x,y-12],[x+6,y]],LO);G([x-6,y],[x,y-12],L);G([x+6,y],[x,y-12],L);R(x,y-20,1,9,L);E(x,y-15,2,2,Y)}
 // dragon at the left door, tiger at the right
 E(c-27,GY-6,9,6,D,L);R(c-32,GY-8,3,2,Y);R(c-24,GY-8,3,2,Y);R(c-31,GY-3,9,1,L);for(const k of[-1,1])G([c-27+k*5,GY-11],[c-27+k*9,GY-17],L);
 E(c+27,GY-6,9,6,HI,L);R(c+22,GY-8,3,2,D);R(c+30,GY-8,3,2,D);R(c+23,GY-3,9,1,D);for(const k of[-1,0,1])R(c+27+k*4,GY-11,1,3,D);
 for(let i=0;i<9;i++){const x=c-74+i*5;G([x,GY-3-(i%2)*4],[x+5,GY-3-((i+1)%2)*4],L);R(x,GY-3-(i%2)*4,1,8,L)}palm(c-66,46);palm(c+58,54);palm(c+74,36)}

// Taichung: the painted Rainbow Village
{const c=at(3);const house=(x,w,h,rf,k)=>{const y=GY-h;R(x,y,w,h+1,(i,j)=>{const b=Math.floor(j/7);return k===0?(b%2?S(.62):D):k===1?(Math.floor((i+j)/6)%2?S(.6):D):k===2?((i%10-5)**2+(j%10-5)**2<9?((i/10|0)+(j/10|0))%3?L:Y:D):(Math.floor(i/6)%2?S(.55):D)});
  R(x,y,1,h,L);R(x+w-1,y,1,h,L);const dx=x+(w>>1)-4;R(dx-1,GY-17,10,18,L);R(dx,GY-16,8,17,D);R(dx+5,GY-8,1,2,Y);for(const q of[5,w-14]){R(x+q-1,y+7,11,11,L);R(x+q,y+8,9,9,Y);R(x+q+4,y+8,1,9,D);R(x+q,y+12,9,1,D)}
  if(rf){P([[x-4,y],[x+w/2,y-rf],[x+w+3,y]],LO);G([x-4,y],[x+w/2,y-rf],L,2);G([x+w+3,y],[x+w/2,y-rf],L,2);E(x+w/2,y-rf*.4,4,4,Y,L)}else{R(x-2,y-3,w+4,4,D);R(x-2,y-3,w+4,1,L)}};
 house(c-78,40,58,18,1);house(c+34,46,64,20,3);house(c-42,40,82,24,2);house(c-6,44,46,16,0);
 // the painted cat and a bird on the walls
 E(c+58,GY-36,9,8,L);P([[c+50,GY-40],[c+51,GY-49],[c+56,GY-43]],L);P([[c+66,GY-40],[c+65,GY-49],[c+60,GY-43]],L);R(c+54,GY-38,2,3,D);R(c+61,GY-38,2,3,D);R(c+57,GY-33,3,1,D);
 tree(c+88,20,9);lamp(c-88);for(let i=0;i<=12;i++){const x=c-86+i*15,y=GY-92+Math.sin(i/12*Math.PI)*16;if(i<12)G([x,y],[x+15,GY-92+Math.sin((i+1)/12*Math.PI)*16],L);P([[x+4,y+2],[x+12,y+2],[x+8,y+10]],i%2?Y:L)}}

// Osaka: the castle on its stone base
{const c=at(4);P([[c-64,GY],[c-48,GY-32],[c+48,GY-32],[c+64,GY]],D);for(let j=0;j<32;j+=6)for(let x=-62;x<62;x+=9){const e=mix(64,48,j/32)-2,q=x+(j/6%2)*4;if(Math.abs(q)<e){R(c+q,GY-j,Math.min(8,e-q),1,S(.5));if(Math.abs(q)<e-1)R(c+q,GY-j-5,1,5,S(.5))}}G([c-64,GY],[c-48,GY-32],L,2);G([c+63,GY],[c+47,GY-32],L,2);R(c-48,GY-33,97,1,L);
 const F=[[42,20,0],[34,18,1],[26,16,0],[18,16,1]];let y=GY-34;for(const[i,[w,h,g]]of F.entries()){R(c-w+5,y-h,2*w-9,h+1,L);R(c-w+5,y-h,2*w-9,Math.round(h*.35),HI);R(c+w-9,y-h,5,h,HI);for(let q=-w+10;q<w-10;q+=7)R(c+q,y-h+9,4,5,h2(q,i)<.35?Y:D);R(c-w+5,y,2*w-9,1,D);
  roof(c,y-h-9,Math.round(w*.55),w+4,10,{up:4,rib:3});if(g){P([[c-13,y-h],[c,y-h-13],[c+13,y-h]],D);G([c-14,y-h],[c,y-h-13],L);G([c+14,y-h],[c,y-h-13],L);E(c,y-h-4,2,2,Y)}y-=h+9}
 for(const s of[-1,1]){const x=c+s*9;G([x,y],[x+s*3,y-7],Y,2);put(x+s*4,y-8,Y)}
 for(const[x,h,r]of[[-84,16,8],[-72,24,9],[74,22,10],[88,14,7]])tree(c+x,h,r)}

// Kyoto: the five storey pagoda, the red gate, maples
{const c=at(5)+14;R(c-26,GY-6,53,7,D);R(c-26,GY-6,53,1,L);for(let i=0;i<5;i++){const w=22-i*2.2,y=GY-7-i*23;R(c-w+6,y-13,2*w-11,14,D);R(c-w+6,y-13,3,14,HI);for(let q=-w+10;q<w-9;q+=6)R(c+q,y-10,4,8,h2(q,i+3)<.5?Y:M);R(c-w+3,y-2,2*w-5,1,L);for(let q=-w+4;q<w-3;q+=3)R(c+q,y-1,1,2,L);roof(c,y-23,Math.round(w*.4),Math.round(w+10),10,{up:5,rib:3})}
 {const y=GY-7-5*23;R(c,y-27,1,27,D);for(let i=0;i<7;i++)R(c-3+(i>4),y-5-i*3,7-2*(i>4),1,D);E(c,y-27,1.5,2,Y)}
 const g=at(5)-54;for(const s of[-1,1]){R(g+s*20-3,GY-58,6,59,D);R(g+s*20-3,GY-58,2,59,Y);R(g+s*20+2,GY-58,1,59,L);R(g+s*20-4,GY-4,8,5,D);R(g+s*20-4,GY-4,8,1,L)}R(g-26,GY-51,53,4,Y);R(g-26,GY-47,53,1,D);R(g-2,GY-58,5,8,Y);P([[g-34,GY-68],[g-30,GY-60],[g+30,GY-60],[g+34,GY-68],[g+22,GY-66],[g-22,GY-66]],Y);R(g-30,GY-59,61,2,D);for(let x=-34;x<=34;x++){const e=Math.max(0,(Math.abs(x)-20)/14);R(g+x,GY-69-Math.round(e*e*3),1,2,L)}
 tree(at(5)+58,24,10);tree(at(5)-94,18,9);lamp(at(5)-18)}

// ---- far town: low roofs and a few towers, half as fast as the street
ox=0;oy=RH;ow=1024;for(let x=-4;x<1024;){const w=ri(12,30),tall=rnd()<.24&&x<650,h=tall?ri(62,96):ri(30,56);block(x,GY-h,w,{win:tall?.34:.22,lit:.1,sx:3,sy:4,side:2});if(tall&&rnd()>.4)R(x+(w>>1),GY-h-9,1,9,L);if(x>600&&!tall)roof(x+(w>>1),GY-h-5,Math.round(w*.25),(w>>1)+2,6,{up:1,rib:3});x+=w+ri(-3,1)}
{for(let i=0;i<out.length;i+=4){const y=Math.floor(i/4/W),x=i/4%W;if(y>=RH&&y<2*RH&&x<1024&&out[i+3]){if(out[i]<150)out[i]=Math.max(out[i],34);else if(out[i+1]<128&&h2(x,y)<.4)out[i]=140;out[i+2]=out[i+2]?190:0}}}   // haze
// ---- hills, two ridges
ox=1024;for(let x=0;x<1024;x++){const a=GY-(78+58*fbm(x*.011+2,1)+18*ridge(x*.022,8)-16),b=GY-(38+52*fbm(x*.017+9,4));for(let y=Math.floor(a);y<=GY;y++){const v=(y-a)/90,r=ridge(x*.03+v*2,v*3+4),r2=ridge(x*.03+v*2+.07,v*3+3.97);put(x,y,y-a<1?L:[y>b?mix(.2,.36,cl((y-b)/60)):cl(.24+(r2-r)*2.2+.12*(1-v*2)),0,y>b?.55:.3])}}
// ---- sky: a low sun, long clouds
ox=0;oy=2*RH;for(let y=0;y<RH;y++)for(let x=0;x<1024;x++){const e=(GY-y)/RH;let t=.42*Math.exp(-e*3)+.015;const c=fbm(x*.0085+3,e*15+2);t+=ss(.5,.72,c)*.4*ss(.1,.3,e);const d=Math.hypot(x-(X0+18),y-(GY-128)),band=(y-(GY-128))>8&&(y%9)<Math.floor((y-(GY-128))/11);if(d<46&&!band)t=1;else if(d<80)t=Math.max(t,.34*(1-(d-46)/34));put(x,y,[t,0,0])}
{// ---- landmarks for stops added later, after everything else so the rest stays as it was
 const tiles=Object.fromEntries(PLACES.map((id,i)=>[id,[X0-STOP/2+i*STOP,0]]));
 NEW.forEach(([id,draw],i)=>{const k=i-IN_SKY_ROW;[ox,oy]=i<IN_SKY_ROW?[1024+i*STOP,480]:[k%IN_ROW*STOP,720+240*Math.floor(k/IN_ROW)];ow=STOP;tiles[id]=[ox,oy];draw(STOP/2)});
 for(const[id,like]of SHARED)tiles[id]=tiles[like];
 fs.writeFileSync(new URL('trip-layers.json',OUT),JSON.stringify({height:H,tiles},null,2)+'\n');
 const c=[...Array(256)].map((_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0}),crc=b=>{let r=~0;for(const x of b)r=c[(r^x)&255]^(r>>>8);return~r>>>0},ch=(t,d)=>{const b=Buffer.concat([Buffer.from(t),d]),o=Buffer.alloc(b.length+8);o.writeUInt32BE(d.length);b.copy(o,4);o.writeUInt32BE(crc(b),b.length+4);return o},raw=Buffer.alloc((W*4+1)*H);for(let y=0;y<H;y++)out.copy(raw,y*(W*4+1)+1,y*W*4,(y+1)*W*4);const ih=Buffer.alloc(13);ih.writeUInt32BE(W);ih.writeUInt32BE(H,4);ih[8]=8;ih[9]=6;fs.writeFileSync(new URL('trip-layers.png',OUT),Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',ih),ch('IDAT',zlib.deflateSync(raw,{level:9})),ch('IEND',Buffer.alloc(0))]))}
