import zlib from 'node:zlib'; import fs from 'node:fs';
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
// Lacivert zemin, beyaz kaset etiketi, sarı şerit
const Z=hex('#1d1b45'),K=hex('#ffffff'),V=hex('#ffc629');
for(const n of [192,512]){const raw=Buffer.alloc((n*3+1)*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=x/n,b=y/n;let c=Z;
  if(a>.2&&a<.8&&b>.33&&b<.67)c=K; if(a>.2&&a<.38&&b>.33&&b<.67)c=V;
  raw.set(c,y*(n*3+1)+1+x*3);}
 const ch=(t,d)=>{const b=Buffer.concat([Buffer.from(t),d]);const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const c=Buffer.alloc(4);c.writeUInt32BE(zlib.crc32(b));return Buffer.concat([l,b,c])};
 const h=Buffer.alloc(13);h.writeUInt32BE(n,0);h.writeUInt32BE(n,4);h[8]=8;h[9]=2;
 fs.writeFileSync(`public/ikon-${n}.png`,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',h),ch('IDAT',zlib.deflateSync(raw,{level:9})),ch('IEND',Buffer.alloc(0))]));}
