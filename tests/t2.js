const H=require('./harness'); const {frame,pixels,at,sleep}=H;
let pass=0,fail=0; const ok=(c,m,x='')=>{ if(c){pass++;} else {fail++; console.log('FAIL',m,x);} if(c&&process.env.V)console.log('ok  ',m,x)};
const near=(a,b,t=6)=>a.every((v,i)=>Math.abs(v-b[i])<=t);
(async()=>{
 const store={}, eErr=[], oErr=[];
 const ed=H.open({storage:store,errors:eErr}); const S=ed.__um361x, $=i=>ed.document.getElementById(i);
 const out=H.open({hash:'#output',w:1024,h:768,storage:store,errors:oErr});
 const {outRef}=H.link(ed,out); S.out.win=outRef;
 const both=async(n=2)=>{for(let i=0;i<n;i++){await sleep(2);frame(ed);frame(out)}};
 await sleep(1200); await both(4); await sleep(1100); await both(2);
 const ogl=out.document.getElementById('outCanvas').__gl, egl=S.R.gl;
 ok(ogl,'output has webgl2'); ok(ogl.drawingBufferWidth===1024&&ogl.drawingBufferHeight===768,'output is native 1024x768',[ogl.drawingBufferWidth,ogl.drawingBufferHeight]);
 ok($('linkPill').className.includes('on'),'link pill live',$('linkPill').textContent);
 // --- same picture in both windows at one instant
 const over=$('overlay');
 const ev=(t,x,y,o={})=>{const r=over.getBoundingClientRect(); over.dispatchEvent(new ed.PointerEvent(t,{clientX:r.left+x*r.width,clientY:r.top+y*r.height,bubbles:true,button:0,...o}))};
 const key=(k,o={})=>ed.document.body.dispatchEvent(new ed.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true,...o}));
 const click=e=>e.dispatchEvent(new ed.MouseEvent('click',{bubbles:true}));
 // use solid mattes for exact pixels
 const L=()=>S.doc.layers;
 const matte=(l,c)=>{l.source='shader';l.preset='matte';l.glsl=null;l.color=c;};
 matte(L()[0],'#ff0000'); matte(L()[1],'#0000ff'); click($('laser')); await both();
 ok(near(at(ogl,.25,.5),[255,0,0]),'left wall red on projector',at(ogl,.25,.5)); ok(near(at(ogl,.75,.5),[0,0,255]),'right wall blue'); ok(near(at(ogl,.02,.5),[0,0,0],0),'outside is pure black');
 ok(near(at(ogl,.4995,.5),[255,0,0],140)&&at(ogl,.5005,.5)[2]>100,'shared edge has no dark seam',[at(ogl,.4985,.5),at(ogl,.5005,.5)]);
 // --- drag a corner: projector follows before its next frame, and shows only the laser dot
 click($('laser')); // off
 const p0={...L()[0].points[0]};
 ev('pointerdown',p0.x,p0.y); ev('pointermove',.21,.27); 
 const lag0=ed.performance.now(); frame(out); // no timers in between: the message must already be there
 ok(Math.abs(L()[0].points[0].x-.21)<.01,'pin moved',L()[0].points[0]);
 ok(near(at(ogl,.1,.15),[0,0,0],0),'projector cut the old corner in the very next frame',at(ogl,.1,.15));
 const colours=()=>{const p=pixels(ogl),s=new Set();for(let i=0;i<p.length;i+=4)s.add((p[i]>>4)+','+(p[i+1]>>4)+','+(p[i+2]>>4));return [...s]};
 let c=colours(); ok(c.every(k=>{const [r,g,b]=k.split(',').map(Number);return g===0}),'no outline, pin, label or loupe colour on the projector mid-drag',c.slice(0,8));
 // editor canvas (GL) has no overlay either; overlay is a separate canvas with something on it
 frame(ed); const ov=over.__native; const od=ov.getContext('2d').getImageData(0,0,ov.width,ov.height).data; let inkd=0;for(let i=3;i<od.length;i+=4)if(od[i])inkd++; ok(inkd>5000,'designer overlay is drawn in the studio',inkd);
 H.fs.writeFileSync('/tmp/overlay_drag.png',(()=>{const g=H.glToCanvas(egl),x=g.getContext('2d');x.drawImage(ov,0,0);return g.toBuffer('image/png')})());
 ev('pointerup',.21,.27); await both();
 // laser dot
 $('laser').click(); ev('pointerdown',L()[0].points[0].x,L()[0].points[0].y); ev('pointermove',.3,.3,{altKey:true}); await both(1);
 let n=0;{const p=pixels(ogl);for(let i=0;i<p.length;i+=4)if(p[i]>200&&p[i+1]>40&&p[i+1]<90&&p[i+2]<80)n++} ok(n>8&&n<60,'laser dot is a pinpoint',n+' px'); ev('pointerup',.3,.3); await both(1);
 n=0;{const p=pixels(ogl);for(let i=0;i<p.length;i+=4)if(p[i]>200&&p[i+1]>40&&p[i+1]<90)n++} ok(n===0,'dot is gone after the drag',n); $('laser').click();
 // --- undo/redo
 const xs=L()[0].points[0].x; key('z',{ctrlKey:true}); ok(Math.abs(L()[0].points[0].x-.21)<.01,'undo restores',L()[0].points[0].x); key('z',{ctrlKey:true}); ok(Math.abs(L()[0].points[0].x-p0.x)<1e-9,'undo twice restores the start'); key('y',{ctrlKey:true}); key('y',{ctrlKey:true}); ok(Math.abs(L()[0].points[0].x-xs)<1e-9,'redo'); key('z',{ctrlKey:true});key('z',{ctrlKey:true}); await both();
 ok(near(at(ogl,.1,.15),[255,0,0]),'projector followed undo',at(ogl,.1,.15));
 // --- snapping to another corner, alt skips
 S.ui.sel=[L()[0].id]; ev('pointerdown',L()[0].points[1].x,L()[0].points[1].y); ev('pointermove',.94+.006,.10+.007); ok(L()[0].points[1].x===L()[1].points[1].x&&L()[0].points[1].y===L()[1].points[1].y,'corner snaps exactly onto a corner',L()[0].points[1]); ev('pointermove',.946,.107,{altKey:true}); ok(L()[0].points[1].x!==L()[1].points[1].x,'Alt skips snapping'); ev('pointerup',.946,.107); key('z',{ctrlKey:true});
 // --- nudge by one projector pixel
 S.ui.sel=[L()[0].id];S.ui.pins=new ed.Set([0]); let a=L()[0].points[0].x,b=L()[0].points[0].y; key('ArrowRight'); ok(Math.abs((L()[0].points[0].x-a)*1024-1)<1e-6,'nudge is 1 px'); key('ArrowDown',{shiftKey:true}); ok(Math.abs((L()[0].points[0].y-b)*768-10)<1e-6,'Shift nudge is 10 px'); key('z',{ctrlKey:true}); ok(Math.abs(L()[0].points[0].x-a)<1e-9&&Math.abs(L()[0].points[0].y-b)<1e-9,'a run of nudges is one undo');
 // --- homography: calibration of centre crossing. Diagonal intersection must map to uv .5,.5
 const pts=[{x:.1,y:.2},{x:.8,y:.05},{x:.95,y:.9},{x:.2,y:.7}]; const inv=S.invHFor(pts); const map=(x,y)=>{const m=inv,w=m[2]*x+m[5]*y+m[8];return [(m[0]*x+m[3]*y+m[6])/w,(m[1]*x+m[4]*y+m[7])/w]};
 ok([[0,0],[1,0],[1,1],[0,1]].every((u,i)=>{const r=map(pts[i].x,pts[i].y);return Math.abs(r[0]-u[0])<1e-5&&Math.abs(r[1]-u[1])<1e-5}),'u_invH carries all four corners');
 const X=(p,q,r,s)=>{const d=(p.x-q.x)*(r.y-s.y)-(p.y-q.y)*(r.x-s.x),t=((p.x-r.x)*(r.y-s.y)-(p.y-r.y)*(r.x-s.x))/d;return{x:p.x+t*(q.x-p.x),y:p.y+t*(q.y-p.y)}}; const mid=X(pts[0],pts[2],pts[1],pts[3]); const mm=map(mid.x,mid.y); ok(Math.abs(mm[0]-.5)<1e-5&&Math.abs(mm[1]-.5)<1e-5,'perspective is exact at the crossing of the diagonals',mm);
 // --- mesh
 S.ui.sel=[L()[1].id]; S.ui.tab='shape'; key('g');key('g'); click(ed.document.querySelector('[data-do=mesh]')); ok(L()[1].warp==='mesh'&&L()[1].mesh.pts.length===16,'mesh on, 4x4'); await both(); ok(near(at(ogl,.75,.5),[0,0,255]),'mesh draws on the projector',at(ogl,.75,.5));
 const mp=L()[1].mesh.pts[7]; // right edge, row 2
 ok(near(at(ogl,.97,mp.y),[0,0,0],0),'before the bend'); ev('pointerdown',mp.x,mp.y); ev('pointermove',.995,mp.y,{altKey:true}); frame(out); ok(near(at(ogl,.975,mp.y),[0,0,255]),'dragging a mesh point bends the projector picture in the next frame',at(ogl,.975,mp.y)); c=colours(); ok(c.every(k=>+k.split(',')[1]===0),'no mesh lines on the projector',c.slice(0,6)); ev('pointerup',.995,mp.y);
 const old=L()[1].mesh, sel=ed.document.querySelector('[data-mesh=cols]'); sel.value='6'; sel.dispatchEvent(new ed.Event('change',{bubbles:true})); ok(L()[1].mesh.cols===6&&L()[1].mesh.rows===4&&L()[1].mesh.pts.length===24,'resize mesh to 6x4'); ok(Math.hypot(S.meshPoint(L()[1].mesh,.5,.5).x-S.meshPoint(old,.5,.5).x)<.01,'shape kept when resized');
 {const m=S.meshFromQuad([{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}],4,4); let e=0;for(let i=0;i<=10;i++)for(let j=0;j<=10;j++){const p=S.meshPoint(m,i/10,j/10);e=Math.max(e,Math.abs(p.x-i/10),Math.abs(p.y-j/10))} ok(e<1e-9,'a flat mesh is exactly flat',e)}
 // --- mask
 S.doc.layers.splice(1,1); matte(L()[0],'#ffffff'); L()[0].points=[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}]; click($('addMask')); const M=L()[1]; ok(M.type==='mask','mask added'); M.points=[{x:.3,y:.3},{x:.7,y:.3},{x:.7,y:.7},{x:.3,y:.7}]; key('ArrowRight');key('ArrowLeft'); await both(1);
 ok(near(at(ogl,.5,.5),[0,0,0],0),'mask cuts to black'); ok(near(at(ogl,.2,.5),[255,255,255]),'outside the mask is lit');
 const fe=ed.document.querySelector('[data-f=feather]'); fe.value='100'; fe.dispatchEvent(new ed.Event('input',{bubbles:true})); frame(out); const g=[.24,.27,.3,.33,.36].map(x=>at(ogl,x,.5)[0]); ok(g[0]>g[1]&&g[1]>g[2]&&g[2]>g[3]&&g[3]>=g[4]&&Math.abs(g[2]-128)<8,'feather is a soft ramp, half way at the edge',g);
 const iv=ed.document.querySelector('[data-c=invert]'); iv.checked=true; iv.dispatchEvent(new ed.Event('change',{bubbles:true})); await both(1); ok(near(at(ogl,.5,.5),[255,255,255])&&near(at(ogl,.05,.5),[0,0,0],0),'invert projects only inside',[at(ogl,.5,.5),at(ogl,.05,.5)]);
 M; const before=L()[1].points.length; S.ui.pins.clear(); ev('pointerdown',.5,.3); ok(L()[1].points.length===before+1,'click on an edge adds a point'); ev('pointermove',.5,.15,{altKey:true}); frame(out); ok(at(ogl,.5,.25)[0]>200,'the new point drags at once',at(ogl,.5,.25)); ev('pointerup',.5,.15); key('Delete'); ok(L()[1].points.length===before,'Delete removes the selected point');
 // concave mask
 L()[1].invert=false;L()[1].feather=0;L()[1].points=[{x:.2,y:.2},{x:.8,y:.2},{x:.8,y:.8},{x:.5,y:.4},{x:.2,y:.8}];key('ArrowRight');key('ArrowLeft');await both(1); ok(near(at(ogl,.5,.7),[255,255,255])&&near(at(ogl,.5,.3),[0,0,0],0),'concave masks are right');
 // --- blackout
 key('b'); frame(out); ok(pixels(ogl).every((v,i)=>i%4===3||v===0),'blackout is fully black'); key('b'); await both(1);
 // --- calibration
 L().splice(1,1); L()[0].color='#808080'; S.ui.sel=[L()[0].id]; const setF=(k,v)=>{S.ui.tab='shape';key('g');key('g');const e=ed.document.querySelector(`[data-f="${k}"]`);e.value=String(v);e.dispatchEvent(new ed.Event('input',{bubbles:true}));e.dispatchEvent(new ed.Event('change',{bubbles:true}));frame(out)};
 setF('cal.gamma',2); ok(Math.abs(at(ogl,.5,.5)[0]-181)<3,'gamma 2 lifts mid grey to 181',at(ogl,.5,.5)); setF('cal.gamma',1); setF('cal.bright',.5); ok(Math.abs(at(ogl,.5,.5)[0]-64)<3,'brightness halves',at(ogl,.5,.5)); setF('cal.bright',1); setF('cal.black',.2); ok(Math.abs(at(ogl,.5,.5)[0]-153)<3,'black level lifts',at(ogl,.5,.5)); setF('cal.black',-.2); ok(Math.abs(at(ogl,.5,.5)[0]-96)<4,'black level deepens',at(ogl,.5,.5)); setF('cal.black',0);
 // --- scenes and crossfade
 const mkScene=(col)=>{L()[0].color=col;}; L()[0].color='#ff0000'; click($('addScene')); key('Enter'); ed.document.querySelector('[data-do=scSave]')&&click(ed.document.querySelector('[data-do=scSave]')); const s1=S.doc.scenes[S.doc.scenes.length-1].id; L()[0].color='#00ff00'; click($('addScene')); click(ed.document.querySelector('[data-do=scSave]')); const s2=S.doc.scenes[S.doc.scenes.length-1].id; ok(S.doc.scenes.length===6,'six scenes'); 
 $('fade').value='0.5'; $('fade').dispatchEvent(new ed.Event('input',{bubbles:true}));
 S.playScene(s1); await sleep(250); frame(ed);frame(out); let q=at(ogl,.5,.5), qe=at(egl,.5,.5); ok(q[0]>40&&q[1]>40&&q[0]+q[1]>235&&q[0]+q[1]<275,'half way through a fade both scenes are mixed',q); ok(q[0]>=qe[0]-14&&q[0]<=qe[0]+70,'studio and projector are at the same point of the fade (allowing the test machine draw time)',[q,qe]);
 // interrupt mid-fade: no jump
 S.playScene(s2); frame(out); const q2=at(ogl,.5,.5); ok(q2[0]>=q[0]-10&&q2[0]<=q[0]+75,'a cue fired mid-fade starts from the picture on screen',[q,q2]); await sleep(900); await both(2); ok(near(at(ogl,.5,.5),[0,255,0]),'and ends on the new scene',at(ogl,.5,.5));
 key('4'); ok(S.doc.black,'key 4 plays Blackout'); await sleep(800); await both(2); ok(pixels(ogl).every((v,i)=>i%4===3||v===0),'Blackout scene fades to black'); ok(L().length===1,'surfaces are kept during Blackout'); key('3'); await sleep(800); await both(2); ok(!S.doc.black&&pixels(ogl).some((v,i)=>i%4!==3&&v>30),'key 3 plays Party Mode');
 // --- audio
 key('5'); await sleep(700); L()[0].glsl='vec3 design(vec2 uv){ return vec3(u_bass,u_beat,uv.x<.5?u_high:u_spectrum[2]); }'; click($('audioBtn')); click(ed.document.querySelector('[data-au=test]')); let mx=[0,0,0],mn=[255,255,255]; for(let i=0;i<70;i++){await sleep(14);frame(ed);frame(out);const v=at(ogl,.25,.5);v.forEach((x,j)=>{mx[j]=Math.max(mx[j],x);mn[j]=Math.min(mn[j],x)})} ok(mx[0]-mn[0]>90&&mx[1]-mn[1]>90&&mx[2]>30,'bass, beat and highs move the projector picture',[mn,mx]); click(ed.document.querySelector('[data-au=off]')); await both(3); ok(at(ogl,.25,.5)[0]===0,'sound off, uniforms at rest',at(ogl,.25,.5));
 // --- live GLSL: error lines, last good kept
 S.ui.tab='code'; key('g');key('g'); const ta=$('code'); const type=async v=>{ta.value=v;ta.dispatchEvent(new ed.Event('input',{bubbles:true}));await sleep(360);await both(1)};
 await type('vec3 design(vec2 uv) {\n  return vec3(1.0, 0.0, 1.0);\n}'); ok($('codeStat').className.includes('ok'),'compiles while typing',$('codeStat').textContent); ok(near(at(ogl,.5,.5),[255,0,255]),'and is live on the projector',at(ogl,.5,.5));
 await type('vec3 design(vec2 uv) {\n  float a = 1.0;\n  return vec3(oops);\n}'); ok(/Line 3/.test($('codeStat').textContent)&&/oops/.test($('codeStat').textContent),'error names line 3',$('codeStat').textContent.slice(0,90)); ok(near(at(ogl,.5,.5),[255,0,255]),'projector keeps the last good version',[at(ogl,.5,.5),at(egl,.5,.5),L()[0].glsl]); ok(ta===$('code'),'editor was not rebuilt');
 // legacy v2 shader through the editor
 const P=JSON.parse(H.fs.readFileSync('old-presets.json')); await type(P.scanlines.code); ok($('codeStat').className.includes('ok'),'v2 shader text still compiles',$('codeStat').textContent); ok(pixels(ogl).some((v,i)=>i%4!==3&&v>60),'and draws');
 await type('precision mediump float;varying vec2 v_canvasPos;uniform mat3 u_invH;uniform float u_opacity;void main(){vec3 h=u_invH*vec3(v_canvasPos,1.);vec2 uv=h.xy/h.z;gl_FragColor=vec4(uv.x>.5?1.:0.,uv.y>.5?1.:0.,0.,u_opacity);}'); ok(near(at(ogl,.25,.25),[0,0,0],1)&&near(at(ogl,.75,.25),[255,0,0],1)&&near(at(ogl,.25,.75),[0,255,0],1),'v2 shader is the right way up',[at(ogl,.75,.25),at(ogl,.25,.75)]);
 // --- save / load round trip
 let saved=null; ed.HTMLAnchorElement.prototype.click=function(){}; const oB=ed.Blob; const cap=[]; ed.URL.createObjectURL=b=>{cap.push(b);return 'blob:x'}; await S.exportProject(); saved=await new Promise(r=>{const f=new ed.FileReader();f.onload=()=>r(f.result);f.readAsText(cap[cap.length-1])}); const J=JSON.parse(saved); ok(J.layers.length===S.doc.layers.length&&J.scenes.length===6,'JSON has layers and scenes');
 const snap=JSON.stringify(S.doc.layers.map(l=>({...l,clock:0,video:0}))); click(ed.document.querySelector('[data-room=triptych]')); ok(L().length===3,'layout replaced'); const file=new ed.File([saved],'p.json'); file.text=async()=>saved; await S.importProject(file); ok(JSON.stringify(S.doc.layers.map(l=>({...l,clock:0,video:0})))===snap,'load gives back the same project');
 const badf=new ed.File(['{oops'],'b.json'); badf.text=async()=>'{oops'; await S.importProject(badf); ok(/not valid JSON/.test($('toast').textContent),'a broken file is explained',$('toast').textContent);
 const evil=JSON.parse(saved); evil.layers[0].name='<img src=x onerror=alert(1)>'; evil.layers[0].id='"><b>x'; evil.layers.push({type:'quad',points:'no'},null,{type:'mask',points:[{x:0,y:0}]}); const ef=new ed.File(['x'],'e.json'); ef.text=async()=>JSON.stringify(evil); await S.importProject(ef); ok(L().length===J.layers.length&&!ed.document.querySelector('#layers img'),'damaged and hostile files are cleaned'); 
 // --- autosave and reload
 await sleep(450); ok(store['um361x_studio_state_v3'],'autosaved'); const ed2=H.open({storage:{...store}}); ok(ed2.__um361x.doc.layers.length===L().length,'reload brings the project back');
 // --- group / multi / solo / lock
 click(ed.document.querySelector('[data-room=triptych]')); key('a',{ctrlKey:true}); key('g',{ctrlKey:true}); ok(L().every(l=>l.group&&l.group===L()[0].group),'group'); S.ui.sel=[]; ev('pointerdown',.2,.5); ok(S.ui.sel.length===3,'clicking one selects its group'); const px0=L().map(l=>l.points[0].x); ev('pointermove',.2+.02,.5,{altKey:true}); ev('pointerup',.22,.5); ok(L().every((l,i)=>Math.abs(l.points[0].x-px0[i]-.02)<1e-6),'group moves together'); key('g',{ctrlKey:true}); ok(L().every(l=>!l.group),'ungroup');
 L().forEach((l,i)=>matte(l,['#ff0000','#00ff00','#0000ff'][i])); const row=i=>ed.document.querySelectorAll('#layers .lay')[i]; click(row(0).querySelector('[data-a=solo]')); await both(1); ok(at(ogl,.2,.5)[0]===0&&at(ogl,.85,.5)[2]>200,'solo projects one surface'); click(row(0).querySelector('[data-a=solo]')); click(row(0).querySelector('[data-a=lock]')); S.ui.sel=[L()[2].id]; const lx=L()[2].points[0].x; key('ArrowRight'); ok(L()[2].points[0].x===lx,'locked surfaces do not move');
 // --- aspect
 $('aspect').value='16:9'; $('aspect').dispatchEvent(new ed.Event('change')); await both(1); ok(ogl.drawingBufferWidth===1024&&ogl.drawingBufferHeight===576,'16:9 is 1024x576 on the projector',[ogl.drawingBufferWidth,ogl.drawingBufferHeight]); $('aspect').value='4:3'; $('aspect').dispatchEvent(new ed.Event('change')); await both(1);
 console.log('editor errors',eErr.length,eErr.slice(0,3)); console.log('output errors',oErr.length,oErr.slice(0,3)); ok(!eErr.length&&!oErr.length,'no console errors in either window');
 // output DOM contains no visible designer nodes
 ok(out.document.body.classList.contains('is-output')&&out.document.getElementById('output').children.length===1&&!out.document.getElementById('output').textContent.trim(),'projector window holds one canvas and no text');
 console.log(`${pass} passed, ${fail} failed`); process.exit(fail?1:0);
})().catch(e=>{console.log('CRASH',e);process.exit(2)})
