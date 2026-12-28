// Draws Seattle for src/landing/backdrops/seattle.ts, cut into layers that move at their own speed:
//   node scripts/seattle-layers.mjs
// Top to bottom, 480 x 300 each: sky, mountain, far towers, near blocks with the Space Needle, and
// the roof he sits on. Red is light, green a lit window, blue solid building; alpha means the layer
// covers what is behind it. The same seed always gives the same city.
import fs from 'fs';import zlib from 'zlib';
const W=480,H=300,N=5;
const rnd=(s=>()=>(s=s*16807%2147483647)/2147483647)(20231),cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t;
const h2=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return mix(mix(h2(i,j),h2(i+1,j),a),mix(h2(i,j+1),h2(i+1,j+1),a),b)};
const fbm=(x,y,o=5)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=a*noise(x,y);x=x*2.03+17;y=y*2.03+9;a*=.5}return s};const ridge=(x,y,o=6)=>{let s=0,a=.5,w=1;for(let i=0;i<o;i++){let n=1-Math.abs(noise(x,y)*2-1);n*=n*w;w=cl(n*1.6);s+=a*n;x=x*2.07+31;y=y*2.07+7;a*=.52}return s};
function png(name,rgba,H){const c=[...Array(256)].map((_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0}),crc=b=>{let r=~0;for(const x of b)r=c[(r^x)&255]^(r>>>8);return~r>>>0},ch=(t,d)=>{const b=Buffer.concat([Buffer.from(t),d]),o=Buffer.alloc(b.length+8);o.writeUInt32BE(d.length);b.copy(o,4);o.writeUInt32BE(crc(b),b.length+4);return o};const raw=Buffer.alloc((W*4+1)*H);for(let y=0;y<H;y++)rgba.copy(raw,y*(W*4+1)+1,y*W*4,(y+1)*W*4);const ih=Buffer.alloc(13);ih.writeUInt32BE(W);ih.writeUInt32BE(H,4);ih[8]=8;ih[9]=6;fs.writeFileSync(name,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',ih),ch('IDAT',zlib.deflateSync(raw)),ch('IEND',Buffer.alloc(0))]))}
const out=Buffer.alloc(W*H*N*4),put=(L,x,y,r,g,b,a)=>{const i=((y+L*H)*W+x)*4;if(!a)return;out[i]=cl(r)*255;out[i+1]=cl(g)*255;out[i+2]=cl(b)*255;out[i+3]=255};
{
 const F=W*1.02,CY=78,hz=H*.47,B=[];const box=(x,z,w,d,h,k={})=>B.push({x0:x-w/2,x1:x+w/2,z0:z,z1:z+d,h,y0:0,s:rnd()*999,...k});
 // px -> world x at depth z
 const at=(u,z)=>(u-.5)*W/F*z;
 for(let z=1250;z>250;z-=62)for(let u=-.08;u<1.1;u+=.034+rnd()*.04){const down=Math.exp(-(((u-.78)/.2)**2))+.75*Math.exp(-(((u-.12)/.16)**2)),far=ss(420,820,z);let h=12+rnd()*20+down*far*(40+rnd()*rnd()*170);if(Math.abs(u-.575)<.05)h=Math.min(h,26+rnd()*14);const w=(26+rnd()*30)*(1+far*.25);box(at(u,z)+rnd()*8,z+rnd()*20,w,w*.8,h);if(h>90&&rnd()>.45)B.push({...B.at(-1),x0:B.at(-1).x0+w*.2,x1:B.at(-1).x1-w*.2,z0:B.at(-1).z0+4,h:h*1.13});if(h>120&&rnd()>.4){const b=B.at(-1),m=(b.x0+b.x1)/2;B.push({x0:m-.9,x1:m+.9,z0:b.z0+6,z1:b.z0+8,h:b.h+30,y0:0,s:1,mast:1})}}
 // tall landmark towers that frame him and the panel
 for(const[u,z,w,h]of[[.70,820,62,262],[.745,900,50,218],[.955,780,60,285],[.905,900,46,232],[.845,1000,54,250],[.655,960,44,170],[.24,900,54,205],[.115,860,56,238],[.18,980,48,190],[.33,980,46,120],[.05,900,50,180]]){const x=at(u,z);box(x,z,w,w,h*.72);box(x,z+3,w*.8,w*.8,h*.88);box(x,z+6,w*.56,w*.56,h)}
 const NX=at(.578,520),NZ=520,NH=186;const prof=y=>{const t=y/NH;if(t<.74){const k=Math.abs(t/.74-.62);return 3.2+13*Math.pow(k,1.7)*1.6}if(t<.775)return mix(5,20,(t-.74)/.035);if(t<.80)return 22;if(t<.835)return mix(19,8,(t-.80)/.035);if(t<.87)return mix(8,2.2,(t-.835)/.035);return t<1?mix(1.6,.3,(t-.87)/.13):0};
 const sky=(x,y)=>{const e=(hz-y)/H,u=x/W;let t=.40*Math.exp(-e*4.6)+.02;const c=fbm(u*5+3,e*17+2);t+=ss(.50,.74,c)*.34*ss(.05,.22,e);return t};
 const mtn=(x)=>{const u=x/W,d=(u-.445);return H*(.47-.31*Math.exp(-Math.pow(Math.abs(d)/.185,1.2))-.03*fbm(u*9,3)-.022*ridge(u*24,8))};
 for(let L=0;L<N;L++)for(let y=0;y<H;y++)for(let x=0;x<W;x++){let cov=0;const near=L===3,floorY=near?-1e9:-9;const dx=(x-W/2)/F,dy=-(y-hz)/F;let best=1e9,t=0,win=0,dk=0;
  // sky, moon, stars, mountain
  if(L===0){t=sky(x,y);cov=1}const my=mtn(x);if(L===1&&y>my){cov=1;const u=x/W,v=(y-my)/H,r=ridge(u*13+v*5,v*9+u*4),r2=ridge(u*13+v*5+.05,v*9+u*4-.02),snow=1-ss(.10,.27,v+fbm(u*26,v*14)*.09);const sl=cl(.5+(r2-r)*5+(u<.445+v*.12?.24:-.22));t=mix(.10,.14+sl*.86,snow);t=mix(t,.22,ss(.12,.33,v))}
  if(L===2||near)for(const b of B){if((b.z0<=700)!==near)continue;const tz=b.z0,X=dx*tz,Y=CY+dy*tz;if(X>=b.x0&&X<=b.x1&&Y<=b.h&&Y>=floorY&&tz<best){best=tz;const fx=X-b.x0,wd=b.x1-b.x0;if(b.mast){t=1;win=0;dk=0;continue}const px=tz/F,ww=Math.max(5,px*3),hh=Math.max(6,px*3),i=Math.floor(fx/ww),j=Math.floor((b.h-Y)/hh),on=h2(i*1.7+b.s,j*2.3+b.s*3),in1=(fx/ww-i)>.34&&((b.h-Y)/hh-j)>.5,fl=h2(j,b.s)>.93;t=0;dk=1;win=0;if(b.h-Y<px)t=1;else if(in1&&fx>px*1.5&&wd-fx>px*1.5&&(on>.74||fl)){t=1;win=on>.95?1:0}}
   else{ // lit side face: left side if building right of centre, else right side
    const sx=b.x0>0?b.x0:b.x1<0?b.x1:null;if(sx!==null&&dx){const z=sx/dx;if(z>b.z0&&z<b.z1&&z<best){const Y=CY+dy*z;if(Y<=b.h&&Y>=floorY){best=z;t=b.x0>0?.50:.26;win=0;dk=1}}}
    if(dy<0){const z=(b.h-CY)/dy;if(z>b.z0&&z<b.z1&&z<best){const X2=dx*z;if(X2>b.x0&&X2<b.x1){best=z;t=.16;win=0;dk=1}}}}}
  if(near){const X=dx*NZ-NX,Y=CY+dy*NZ;if(NZ<best&&Y>0&&Y<NH){const r=prof(Y),q=X/r,tt=Y/NH;if(Math.abs(q)<1){let on=1;if(tt<.74){const a=Math.abs(q);on=a>.52||a<.17||Math.abs(tt-.46)<.012||Math.abs(tt-.2)<.01;if(!on&&tt<.74)on=0}if(on){best=NZ;win=0;dk=0;t=tt<.74?(q<0?1:.62):tt>.775&&tt<.80?1:tt<.775?.55+.4*(q<0):.75-.4*q;if(tt>.79&&tt<.797){t=(Math.floor((X+50)/2.4)%2)?1:.1;win=t>.5?1:0}}}}}
  if(best<1e8)cov=1;else if(L===2&&y>hz+2){t=.08;cov=1}
  // haze pushes far blocks back
  if(best<1e8&&dk){const hz1=ss(820,1250,best);dk=1-hz1*.75;if(t<.6)t=mix(t,.16,hz1)}
  // rooftop he sits on
  const ry=H*.775;if(L===4&&y>ry-H*.03){cov=1;const v=(y-ry)/H;win=0;dk=1;if(v<0){t=v>-.006||v<-.025?1:.0}else{const z=1/(v+.055),X=(x-W/2)/W*z*6,gx=Math.abs(X-Math.round(X)),gz=Math.abs(z*1.9-Math.round(z*1.9));t=0;dk=.0;if(gx<.045&&v>.012||gz<.045)t=.36}}
  put(L,x,y,t,win,dk,cov)}
}
png(new URL('../src/landing/images/seattle-layers.png',import.meta.url).pathname,out,H*N);
