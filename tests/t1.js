const H=require('./harness');
(async()=>{
 const w=H.open({storage:{}}); await H.sleep(50);
 console.log('errors',w.__errors.slice(0,5));
 if(!w.__um361x) process.exit(1);
 const S=w.__um361x; const bad=[];
 for(const [k,d] of Object.entries(S.D)){const e=S.R.test(d.code); if(e) bad.push([k,e])}
 console.log('designs',Object.keys(S.D).length,'bad',bad);
 for(let i=0;i<40;i++) H.frame(w);
 console.log('errors',w.__errors.slice(0,5));
 H.save(S.R.gl,'/tmp/stage.png');
 // contact sheet
 const names=Object.keys(S.D),W=240,Hh=160,cols=6,rows=Math.ceil(names.length/cols);const c=H.NC.createCanvas(cols*W,rows*(Hh+18)),x=c.getContext('2d');x.fillStyle='#222';x.fillRect(0,0,c.width,c.height);
 names.forEach((k,i)=>{const p=S.R.thumb(k,W,Hh,7.3);const im=x.createImageData(W,Hh);for(let y=0;y<Hh;y++)im.data.set(p.subarray((Hh-1-y)*W*4,(Hh-y)*W*4),y*W*4);for(let j=3;j<im.data.length;j+=4)im.data[j]=255;const X=(i%cols)*W,Y=Math.floor(i/cols)*(Hh+18);x.putImageData(im,X,Y);x.fillStyle='#fff';x.font='12px sans-serif';x.fillText(S.D[k].name,X+4,Y+Hh+13)});
 H.fs.writeFileSync('/tmp/sheet.png',c.toBuffer('image/png'));
 process.exit(0);
})()
