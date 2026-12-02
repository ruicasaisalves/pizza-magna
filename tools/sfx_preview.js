#!/usr/bin/env node
/* Records the game's sound effects (SFX in index.html) into a WAV to listen to them away from the game:
   each topping category three times, then the sales, the door, the combo, the till, the day's close and the prize,
   with a spoken-free gap between them. Usage: node tools/sfx_preview.js [out.wav] (default sfx-preview.wav) */
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),outFile=process.argv[2]||'sfx-preview.wav',SR=44100;
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const code=html.slice(html.indexOf('const SFX=(()=>'),html.indexOf('/* A burst of pixel sparks'));
(async()=>{const b=await chromium.launch(),pg=await b.newPage();await pg.setContent('<!doctype html><body></body>');
  const data=await pg.evaluate(async([code,SR])=>{const DEV=true;const SFX=eval(code+';SFX');
    const list=[];let t=.3;const add=(k,arg,gap=.45)=>{list.push([k,t,arg]);t+=gap};
    for(const c of ['queijo','carne','peixe','vegetal','ervas','doce','extras']){for(let i=0;i<3;i++)add('put',c,.22);t+=.5}
    for(let i=0;i<3;i++)add('coin',null,.3);t+=.4;
    add('good',null,.9);add('meh',null,.7);add('bad',null,.9);
    add('combo',null,1.3);add('save',null,1.5);
    for(let i=0;i<14;i++)add('tick',null,.05);t+=.3;add('win',null,1.8);add('lose',null,1.6);add('record',null,2.2);
    add('star',null,2);add('prize',null,1.5);
    const ctx=new OfflineAudioContext(1,Math.ceil((t+.5)*SR),SR);SFX.render(ctx,list);const buf=await ctx.startRendering();return Array.from(buf.getChannelData(0))},[code,SR]);
  const n=data.length,wav=Buffer.alloc(44+n*2);wav.write('RIFF',0);wav.writeUInt32LE(36+n*2,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(SR,24);wav.writeUInt32LE(SR*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(n*2,40);
  for(let i=0;i<n;i++)wav.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(data[i]*32767))),44+i*2);
  fs.writeFileSync(outFile,wav);console.log(outFile,(n/SR).toFixed(1)+' s');await b.close()})();
