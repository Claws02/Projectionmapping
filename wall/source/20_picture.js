/* ============================ 2. SOMETHING IN THE WALL: THE PICTURE ============================
   The wall, its shards and the rooms behind it are in 02_rooms.js. New here: things moving under
   the plaster, treasure hanging in front of it, the Thing seen through a hole, and its arm coming out.
   wallPack() turns the game into 80 rows of four numbers, u_g. */
const WALL_MAIN = `
/* ---- under the plaster: a back, and two paws that press in turn ---- */
float press(vec2 q,vec4 b,float ph){
  float r=b.w; float h=exp(-dot(q,q)/(r*r)); float a=ph*.9; for(int k=0;k<2;k++){ float s=float(k)*3.1416, u=.5+.5*sin(ph*3.1416+s); vec2 o=r*1.45*vec2(cos(a+s*.62),sin(a+s*.62)); vec2 d=q-o; h+=.55*u*exp(-dot(d,d)/(r*r*.13)); }
  return h*b.z*.046; }
float swell(vec2 p,out vec2 slope,out float crack){
  float h=0.; slope=vec2(0.); crack=0.;
  for(int i=0;i<8;i++){ vec4 b=u_g[36+i]; if(b.z<=.01) continue; vec2 q=p-b.xy; if(dot(q,q)>.05) continue; vec4 m=u_g[44+i]; float e=.004, h0=press(q,b,m.y); h+=h0; slope+=vec2(press(q+vec2(e,0.),b,m.y)-h0,press(q+vec2(0.,e),b,m.y)-h0)/e; crack=max(crack,m.x*ss(.150,.030,length(q))); }
  return h; }

/* ---- treasure on its nail ---- */
float hang(vec2 p,int i){ vec4 a=u_g[52+i], b=u_g[60+i]; vec2 d=p-a.xy-CAST*max(-a.z,0.); if(dot(d,d)>.022) return 0.; d=rot(b.x)*d/b.y; float s=thing(vec3(d,0.),a.w)*b.y; float soft=.006+.10*max(-a.z,0.); return ss(soft,-soft*.35,s); }

/* ---- its arm ---- */
vec3 ARMA,ARMB,ARMF,ARMS; float CURL;
float cap(vec3 p,vec3 a,vec3 b,float r0,float r1){ vec3 u=p-a,v=b-a; float t=sat(dot(u,v)/dot(v,v)); return length(u-v*t)-mix(r0,r1,t); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
void setArm(){ vec4 a=u_g[70], b=u_g[71]; float o=a.z; vec2 way=b.xy-a.xy; float L=max(length(way),.05); way=length(way)<1e-4?vec2(1.,0.):way/length(way);
  ARMA=vec3(a.xy,.10); vec2 w=a.xy+way*(L-.045)*o; ARMB=vec3(w,mix(.06,-.085,ss(.0,.5,o))); ARMF=normalize(vec3(way,.10+.25*CURL)); ARMS=vec3(-way.y,way.x,0.); CURL=b.z; }
float armD(vec3 p){
  vec3 el=mix(ARMA,ARMB,.50)+vec3(ARMS.xy*.018,-.055*ss(.1,.8,u_g[70].z)); float d=smin(cap(p,ARMA,el,.017,.0125),cap(p,el,ARMB,.0125,.011),.012);
  vec3 up=cross(ARMF,ARMS); vec3 q=p-ARMB; vec3 l=vec3(dot(q,ARMF),dot(q,ARMS),dot(q,up)); if(length(l-vec3(.04,0.,0.))>.13) return d;
  if(up.z>0.) l.z=-l.z;                                             // l.z points at the players
  d=smin(d,length((l-vec3(.012,0.,0.))/vec3(1.25,1.15,.75))-.0165,.012);
  for(int i=0;i<4;i++){ float k=float(i)-1.5, s=k*(.0105), fan=k*mix(.26,.13,CURL), len=(.040-.004*abs(k-.4))*1.05; vec3 a=vec3(.024,s,.002); float b1=mix(-.05,.75,CURL)+.10*sin(GT*5.+k*1.9)*(1.-CURL), b2=b1+mix(.35,1.35,CURL); vec3 b=a+len*vec3(cos(b1)*cos(fan),sin(fan),-sin(b1)*.9+.25*(1.-CURL)), c=b+len*1.05*vec3(cos(b2)*cos(fan*1.3),sin(fan*1.3),-sin(b2)); d=smin(d,min(cap(l,a,b,.0068,.0058),cap(l,b,c,.0060,.0030)),.005); }
  { vec3 a=vec3(.004,-.014,0.); float t=mix(.9,.35,CURL); vec3 b=a+.030*vec3(cos(t),-sin(t),.1), c=b+.030*vec3(cos(t*.4+.2),-sin(t*.4)*.6+.5*CURL,-.8*CURL); d=smin(d,min(cap(l,a,b,.0075,.0062),cap(l,b,c,.0062,.0034)),.006); }
  return d; }
float armNear(vec2 p){ vec2 a=ARMA.xy, b=ARMB.xy+ARMF.xy*.09, u=p-a, v=b-a; return length(u-v*sat(dot(u,v)/max(dot(v,v),1e-5))); }
vec3 hide(vec3 n,vec3 rd,vec3 p){ vec3 l=normalize(vec3(-.62,.55,-.62)); float f=pow(1.-sat(-dot(n,rd)),2.5), v=noise(p.xy*70.+p.z*50.); vec3 al=mix(vec3(.050,.040,.060),vec3(.105,.080,.100),v); float tip=ss(.055,.105,dot(p-ARMB,ARMF)); al=mix(al,vec3(.34,.27,.24),tip*.75); return al*(.25+1.5*sat(dot(n,l)))+vec3(.62,.60,.72)*f*.20+vec3(1.)*pow(sat(dot(reflect(rd,n),l)),22.)*.16; }

/* ---- the Thing itself, just behind the plaster ---- */
vec3 lurk(vec3 c,vec2 p,float back){
  vec4 a=u_g[68], b=u_g[69]; if(a.z<=0.) return c; float z=.17; vec2 q=p+(p-E)*z/VD-a.xy; if(dot(q,q)>.045) return c; float ph=a.w;
  float fur=.010*(noise(vec2(atan(q.y,q.x)*9.,GT*1.2))-.5)+.006*(noise(q*190.)-.5);
  float d=length(q*vec2(1.,.92))-.060; d=smin(d,length((q-vec2(0.,-.055))*vec2(.80,1.05))-.058,.03);
  for(int k=0;k<4;k++){ float s=k<2?-1.:1., m=float(k)-2.*step(1.5,float(k)); float w=ph*3.1416+float(k)*1.7; vec2 j=vec2(s*(.085+.015*sin(w)),-.02+.065*m+.02*cos(w)), e=j+vec2(s*(.030+.012*cos(w)),(m<.5?-.055:.050)+.02*sin(w)); vec2 u=q-vec2(s*.03,-.03+.02*m); d=smin(d,min(length(u-(j-vec2(s*.03,-.03+.02*m))*sat(dot(u,j-vec2(s*.03,-.03+.02*m))/dot(j-vec2(s*.03,-.03+.02*m),j-vec2(s*.03,-.03+.02*m))))-.012,length((q-j)-(e-j)*sat(dot(q-j,e-j)/dot(e-j,e-j)))-.009),.012); }
  d+=fur; float in1=ss(.004,-.004,d)*a.z; vec3 body=vec3(.012,.008,.016)+vec3(.30,.28,.38)*ss(-.016,.0,d)*.45+vec3(.05,.04,.06)*noise(q*60.); c=mix(c,body,in1);
  vec2 look=clamp((b.xy-a.xy)*.05,-.0065,.0065); float shut=b.z, blink=ss(.965,.985,fract(GT*.23))*ss(1.,.985,fract(GT*.23)); float lid=max(shut,blink);
  for(int k=0;k<2;k++){ float s=float(k)*2.-1., R=k==0?.0205:.0165; vec2 o=q-vec2(s*.0265,.012+.004*s); float e=length(o*vec2(1.,1.+5.*lid)); float white=ss(R,R-.003,e)*a.z; vec3 iris=mix(vec3(1.,.93,.70),vec3(1.,.66,.16),ss(.0,R,e)); float pup=ss(.0075,.0055,length(o-look)); c=mix(c,iris*(1.25+.25*sin(GT*3.))*(1.-.96*pup*(1.-lid)),white); c+=vec3(1.,.70,.25)*.00007/(e*e+.0005)*a.z*(1.-.7*lid); }
  { vec2 m=q-vec2(.001,-.026); float y=m.y-7.*m.x*m.x*(1.-2.*shut)-.0; float grin=ss(.0034,.0014,abs(y))*ss(.026,.022,abs(m.x)); float tooth=ss(.25,.40,abs(fract(m.x*150.)-.5)); c=mix(c,vec3(.93,.88,.74)*tooth,grin*b.w*a.z); }
  return c; }

vec3 behind(vec2 p,float rim){
  vec3 ro=vec3(p,0.), rd=normalize(vec3(p-E,VD));
  if(rim<.10){ vec2 mid; for(int j=1;j<6;j++){ float f=float(j)/5.; vec2 q=p+(p-E)/VD*TH*f; if(solid(q,mid)){ vec2 n=normalize(q-mid+1e-5); float up=sat(dot(n,normalize(vec2(-.55,.75)))); vec3 al=f<.3?vec3(.86,.83,.78):f<.5?vec3(.50,.47,.43):mix(vec3(.42,.17,.10),vec3(.30,.13,.09),noise(q*40.)); vec3 c=al*(.10+.62*up)*(1.15-.55*f)*(.8+.4*noise(q*70.+f*9.)); return c+al*AMB*2.; } } }
  float t; vec3 c=room(ro,rd,t); return lurk(c,p,t);
}
vec3 skin(vec2 p,vec2 q,Shard s,float e,float hole){
  vec2 slope; float crk, h=swell(q,slope,crk); vec3 g=grain(q); vec3 n=normalize(vec3(-g.yz*.0095-slope*1.35,1.));
  vec2 w=vec2(hc(s.g+5.),hc(s.g+9.))-.5; float push=max(e*2.2,crk*crk*.9); if(push>0.) n=normalize(n+vec3(w*push,0.));
  vec2 to=normalize(s.s2-s.s+1e-5); float crack=0.; if(hole<.16){ float open=away(s.s2/SN), lip=ss(.13,.02,s.e)*step(.5,open); n=normalize(mix(n,vec3(to*.95,.45),lip*.85)); crack=ss(.16,.0,hole); crack*=crack; }
  vec4 ink=textureLod(u_ink,inkAt(q),0.); vec3 al=vec3(.95,.93,.90)*(.89+.13*g.x)*(1.-ink.r*vec3(.93,.92,.88));
  vec3 l=vec3(-.80,.58,.78)-vec3(q,0.); float r=dot(l,l), nl=max(dot(n,l)/sqrt(r),0.), dim=u_g[33].x;
  float sh=0.; if(h>.0015||dot(slope,slope)>.0){ vec2 s2; float c2, up=swell(q+vec2(-.045,.034),s2,c2); sh=max(sh,.55*ss(.004,.020,up-h)); }                          // a bump throws its own shade
  for(int i=0;i<8;i++) if(u_g[52+i].w>.5) sh=max(sh,.62*hang(p,i));
  if(u_g[70].w>.5&&armNear(p-CAST*.06)<.10){ float d=9.; for(int k=1;k<4;k++){ float z=.035*float(k); d=min(d,armD(vec3(p-CAST*z,-z))+.002*float(k)); } sh=max(sh,.66*ss(.012,-.006,d)); }
  vec2 a=u_g[2].xy; float d=length(p-a), pool=exp(-d*d*26.), lift=u_g[3].z; vec2 hp=p-u_g[3].xy-CAST*lift; hp=rot(u_g[3].w)*hp/(1.+.55*lift); sh=max(sh,hammerAt(hp,.004+.055*lift)*(.80-.22*lift)*u_g[1].w);
  float key=1.-sh; vec3 lamp=mix(vec3(1.,.42,.22),vec3(1.,.92,.81),dim), torch=vec3(1.,.90,.74)*exp(-d*d*20.)*(1.-dim)*.85*(.35+.65*nl/(.34+r)*1.3)*u_g[1].w;
  vec3 c=al*(lamp*(.78*nl/(.34+r)+.16)*key*(.10+.90*dim)+(lamp*pool*.13+torch)*key+vec3(.055,.065,.085)*(1.-.3*sh)*(.35+.65*dim));
  float cr=ss(.055*crack+.004,.0,s.e)*crack; cr=max(cr,ss(.050*crk+.002,.0,s.e)*ss(.05,.45,crk)*.85); c*=1.-.80*cr;
  c*=1.-.32*exp(-max(hole,0.)*34.)*ss(.0,.02,hole+.02); if(e>0.) c*=1.-.45*e; return c;
}
vec3 design(vec2 uv){
  float k=max(1.,1.2/u_aspect); HALF=.5*k*vec2(u_aspect,1.); GT=u_g[0].x; E=u_g[1].xy; begin(); CURL=u_g[71].z; setArm();
  vec2 p=stageP(uv)+u_g[0].zw; float hole=9.; for(int i=0;i<8;i++){ vec4 a=u_g[8+i]; if(a.z>0.) hole=min(hole,length(p-a.xy)-a.z); }
  vec3 c; bool wall=true; vec2 q=p; float e=0.; Shard s=shardAt(rough(p));
  if(hole<.07){ e=away(s.s/SN); if(e>.96) wall=false; else if(e>.002){ vec2 w=rough(p), d=rot((hc(s.g+3.)-.5)*1.8*e)*(w-s.s)/(1.-.82*e); Shard z=shardAt(s.s+d); if(z.g!=s.g) wall=false; else { q=p+(s.s+d-w)/SN; s.e=z.e; } } }
  if(wall) c=skin(p,q,s,e,hole); else c=behind(p,-hole);
  float dim=u_g[33].x; vec3 ro=vec3(E,-VD), rd=normalize(vec3(p-E,VD));
  /* what hangs on the wall */
  for(int i=0;i<8;i++){ vec4 a=u_g[52+i], b=u_g[60+i]; if(a.w<.5) continue; vec2 m=E+(a.xy-E)*VD/(VD+a.z); float d=length(p-m); if(d>.17) continue;
    if(b.w<.5){ vec2 nail=vec2(a.x,a.y)+rot(-b.x)*vec2(0.,.0)+vec2(0.,.098*b.y/1.05); float str=length(p-nail-vec2(0.,-.0)-(m-nail)*sat(dot(p-nail,m-nail)/dot(m-nail,m-nail))); c=mix(c,vec3(.10,.07,.05)*(.3+.7*dim),ss(.0022,.0010,str)*step(m.y+.045,p.y)); c=mix(c,vec3(.20,.18,.17)*(.3+dim),ss(.0062,.0048,length(p-nail))); c+=vec3(.5)*ss(.0022,.0008,length(p-nail-vec2(-.0015,.0018)))*dim; }
    c+=tintOf(a.w)*(b.z*(.0011/(d*d+.006))+.0)*(.35+.65*(wall?1.:0.));
    mat2 R=rot(b.x); vec3 o=ro-a.xyz, u=rd; o.xy=R*o.xy; u.xy=R*u.xy; vec3 n; float t=meet(o+a.xyz,u,a.xyz,a.w,.35*sin(GT*.9+float(i)*1.7),b.y,n); if(t>-9.) c=gild(n,u,a.w,.10+.35*b.z)*(.22+.78*max(dim,exp(-dot(p-u_g[2].xy,p-u_g[2].xy)*20.)*.9)); }
  /* the arm */
  if(u_g[70].w>.5&&u_g[70].z>.01){ float d=armNear(p); if(d<.12){ float t=(VD-.26)/rd.z*1., m=9.; bool on=false; for(int i=0;i<30;i++){ m=armD(ro+rd*t); if(m<.0009){ on=true; break; } t+=m*.9; if((ro+rd*t).z>.10) break; }
    vec3 P=ro+rd*t; if(on&&(P.z<.0||!wall)){ vec2 u=vec2(1.,-1.)*.0012; vec3 n=normalize(u.xyy*armD(P+u.xyy)+u.yyx*armD(P+u.yyx)+u.yxy*armD(P+u.yxy)+u.xxx*armD(P+u.xxx)); c=hide(n,rd,P)*(.30+.70*dim); } } }
  /* the mark: where the next blow lands. Rings run inward while it listens */
  vec2 a=u_g[2].xy; float on=u_g[1].z; if(on>0.){ vec2 d=p-a; float r=length(d), R=u_g[2].z, w=abs(r-R), ear=u_g[2].w; float ring=ss(.0060,.0028,w), halo=ss(.014,.0045,w);
    if(ear>.02){ float f=fract(r*9.+GT*1.3); float wave=ss(.10,.0,abs(f-.5))*ss(R*2.6,R*.9,r)*ear; ring=max(ring,wave*.8); halo=max(halo,wave*.5); }
    c=mix(c,c*.22,halo*on*.8); c=mix(c,vec3(1.,.97,.90),ring*on); }
  c=rubble(c,p,wall);
  vec4 ink=textureLod(u_ink,uv,0.); c=film(c*1.22); c*=1.-.78*ink.b; c=mix(c,vec3(1.,.985,.95),ink.g); return c*melt(uv,.10)*u_g[33].y;
}`;
const WALL_CODE = room => BRK_WALL.replace('u_g[36]', 'u_g[80]') + D['brk' + room].room + BRK_ROOM + WALL_MAIN;

/* ---- the game as numbers ---- */
function wallPack(G) {
  const g = new Float32Array(320), put = (r, ...v) => { for (let i = 0; i < v.length; i++) g[r * 4 + i] = v[i]; }, h = G.ham, m = G.me, on = G.mode === 'play', sh = G.shake * G.shake * 0.010, sway = G.calm ? 0 : 1;
  put(0, G.t % 3600, 0, sh * Math.sin(G.t * 71), sh * Math.cos(G.t * 83)); put(1, sway * 0.045 * Math.sin(G.t * 0.31), 0.02 + sway * 0.02 * Math.sin(G.t * 0.23 + 1), on && h.s !== 'gone' ? 1 : 0, on && h.s !== 'gone' ? 1 : 0);
  put(2, h.x, h.y, (WG.small + (WG.big - WG.small) * (h.s === 'wind' ? h.c : 0)) * 1.02, h.ear); put(3, h.x, h.y, h.lift, h.a);
  G.holes.forEach((o, i) => { put(8 + i, o.x, o.y, o.r, Math.min(o.t, 9)); put(16 + i, o.old, o.k, 0, 0); }); put(32, G.chip.x, G.chip.y, Math.min(G.chip.t, 9), G.chip.w); put(33, G.dim, G.fade === undefined ? 1 : G.fade, 0, 0);
  G.bumps().forEach((b, i) => { put(36 + i, b.x, b.y, b.a, b.r); put(44 + i, b.c, b.ph % 200, 0, 0); });
  const arm = G.arm(), pop = G.mode === 'play' ? 1 : G.mode === 'count' ? Math.max(0, Math.min(1, (G.mt - WG.SHOW) * 3)) : 0; let n = 0;      // the treasure waits until the words have gone
  for (const i of G.items) {
    if (i.s === 'gone' || n > 7 || pop <= 0) continue; let x = i.x, y = i.y, z = -0.034, off = 0; const back = i.s === 'back' ? i.t / 0.35 : 1;
    if (i.s === 'held' && arm) { const L = Math.hypot(arm.tx - arm.x, arm.ty - arm.y) || 1, k = 1 - (1 - arm.out) * 1; x = arm.x + (arm.tx - arm.x) * k; y = arm.y + (arm.ty - arm.y) * k; z = -0.075 * Math.min(1, arm.out * 2) + 0.12 * Math.max(0, 1 - arm.out * 2); off = 1; if (L < 0.01) y += 0.01; } else if (back < 1) { off = 1; z = -0.08 + 0.046 * back; }
    const shiver = i.near > 0.1 ? 0.10 * i.near * Math.sin(G.t * 47 + i.id) : 0; put(52 + n, x, y, z, i.kind); put(60 + n, i.sway * 0.35 + shiver, (i.worth > 1 ? 1.32 : 1.02) * (pop * (1.6 - 0.6 * pop)) * (off ? Math.max(0.55, arm ? 0.55 + 0.45 * arm.out : 1) : 1), i.worth > 1 ? 0.75 + 0.25 * Math.sin(G.t * 2.4) : 0, off); n++;
  }
  const look = on ? h : { x: 0.3 * Math.sin(G.t * 0.4), y: 0.1 }; put(68, m.x, m.y, G.mode === 'won' && G.why === 'caught' ? 0 : 1, m.step % 200); put(69, look.x, look.y, m.s === 'hurt' ? 1 : 0, m.s === 'pull' || !on ? 1 : 0.55);
  if (arm) { put(70, arm.x, arm.y, arm.out, 1); put(71, arm.tx, arm.ty, arm.curl, arm.has); }
  return g;
}

/* ---- letters scratched into the plaster from the inside: strokes on a 4 by 6 grid, each drawn as three claws ---- */
const SCRATCH = { A: ['0,6 2,0 4,6', '.8,4 3.2,4'], B: ['0,0 0,6', '0,0 3,.6 3,2.4 0,3', '0,3 3.6,3.6 3.4,5.6 0,6'], C: ['4,.8 2,0 0,2 0,4 2,6 4,5.2'], D: ['0,0 0,6', '0,0 3,.8 3.8,3 3,5.2 0,6'], E: ['4,0 0,.2 0,6 4,5.8', '0,3 3,2.9'], F: ['4,0 0,.2 0,6', '0,3 3,2.9'], G: ['4,.8 2,0 0,2 0,4 2,6 4,5 4,3.2 2.3,3.3'], H: ['0,0 0,6', '4,0 4,6', '0,3.1 4,2.9'], I: ['0,0 0,6'], J: ['3,0 3,4.6 1.6,6 0,5'], K: ['0,0 0,6', '4,0 0,3.4', '1.2,2.6 4,6'], L: ['0,0 0,6 3.6,5.8'], M: ['0,6 .4,0 2.4,3.6 4.4,0 4.8,6'], N: ['0,6 0,0 4,6 4,0'], O: ['2,0 0,2 0,4 2,6 4,4 4,2 2,0'], P: ['0,6 0,0 3.4,.6 3.4,2.8 0,3.4'], Q: ['2,0 0,2 0,4 2,6 4,4 4,2 2,0', '2.4,4 4.2,6.4'], R: ['0,6 0,0 3.4,.6 3.2,2.6 0,3.2', '1.4,3 4,6'], S: ['4,.7 1.6,0 0,1.5 3.8,4.2 2.4,6 0,5.3'], T: ['0,.2 4.4,0', '2.2,0 2.2,6'], U: ['0,0 0,4.4 1.8,6 4,4.4 4,0'], V: ['0,0 2,6 4,0'], W: ['0,0 1.2,6 2.6,2 4,6 5.2,0'], X: ['0,0 4,6', '4,0 0,6'], Y: ['0,0 2,3 4,0', '2,3 2,6'], Z: ['0,.2 4,0 0,6 4,5.8'], 0: ['2,0 0,2 0,4 2,6 4,4 4,2 2,0'], 1: ['.2,1.2 1.6,0 1.6,6'], 2: ['0,1.2 2,0 3.8,1.4 0,6 4,5.8'], 3: ['0,.4 3.6,.6 1.4,2.6 3.8,4.2 2,6 0,5.2'], 4: ['3,6 3,0 0,4 4.2,3.9'], '!': ['0,0 .2,4', '.2,5.6 .3,6'], "'": ['0,0 0,1.4'] };
function scratch(x, text, cx, y, size, ink, most = 1e9) {
  const wide = c => (c === ' ' ? 2.2 : (c === 'I' || c === '!' || c === "'") ? 0.6 : c === '1' ? 1.8 : c === 'W' ? 5.2 : c === 'M' ? 4.8 : 4) + 1.55, S = text.toUpperCase(); let w = 0; for (const c of S) w += wide(c); w -= 1.55; const u = Math.min(size / 6, most / w); let px = cx - w * u / 2, n = 0;
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = ink;
  for (const c of S) { for (const st of SCRATCH[c] || []) { const P = st.split(' ').map(q => q.split(',').map(Number)); n++;
    for (let k = -1; k <= 1; k++) { x.lineWidth = u * (k ? 0.30 : 0.46); x.beginPath(); P.forEach(([a, b], i) => { const end = i === 0 ? -0.18 * Math.abs(k) : i === P.length - 1 ? 0.25 * (k + 0.4) : 0, jx = 0.12 * Math.sin(n * 7.1 + i * 3.3 + k * 1.7), jy = 0.12 * Math.cos(n * 5.3 + i * 2.1 + k * 2.9), X = px + (a + k * 0.40 + jx) * u, Y = y - size / 2 * (u * 6 / size) + (b + k * 0.22 + jy + end) * u; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.stroke(); } }
    px += wide(c) * u; }
  x.restore(); return w * u;
}
const SEAT = ['Red', 'Blue'];
/* ---- the lettering: red is paint on the plaster, green is light in front of it, blue is shade behind that light ---- */
function wallInk(x, W, H, v) {
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); const u = H / 768, INK = '#ff0000', FONT = "'Avenir Next', 'Gill Sans', 'Trebuchet MS', 'Segoe UI', sans-serif";
  const text = (s, px, py, size, o = {}) => { x.font = `${o.w || 700} ${Math.round(size * u)}px ${FONT}`; x.textAlign = o.a || 'center'; x.textBaseline = 'middle'; x.fillStyle = INK; const m = x.measureText(s).width, k = Math.min(1, (o.most || W * 0.8) / m); x.save(); x.translate(px, py); x.scale(k, k); x.fillText(s, 0, 0); x.restore(); };
  const claws = (cx, cy, r, on) => { x.strokeStyle = on ? INK : '#480000'; x.lineCap = 'round'; for (let k = -1; k <= 1; k++) { x.lineWidth = r * (k ? 0.24 : 0.32); x.beginPath(); x.moveTo(cx + (k * 0.5 + 0.28) * r, cy - r * (0.95 - 0.2 * Math.abs(k))); x.lineTo(cx + (k * 0.5 - 0.28) * r, cy + r * (0.95 - 0.2 * Math.abs(k))); x.stroke(); } };
  const top = H * 0.105, low = H * 0.895, side = W * 0.095;
  if (v.mode === 'lobby') {
    scratch(x, 'Something', W * 0.5, H * 0.155, 82 * u, INK, W * 0.8); scratch(x, 'in the wall', W * 0.5, H * 0.285, 82 * u, INK, W * 0.8);
    if (v.qr) { const n = v.qr.length, s = Math.floor(H * 0.40 / n), X = Math.round(W * 0.5 - W * 0.21 - s * n / 2), Y = Math.round(H * 0.62 - s * n / 2); x.fillStyle = INK; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (v.qr[r][c]) x.fillRect(X + c * s, Y + r * s, s, s); }
    const rx = W * 0.685; if (v.qr) { text('Scan with two phones', rx, H * 0.465, 34, { most: W * 0.42 }); text('or open the same page and type', rx, H * 0.525, 23, { w: 600, most: W * 0.42 }); text(v.code, rx, H * 0.595, 66, { most: W * 0.4 }); } else { text(v.link || 'Getting a room ready', rx, H * 0.53, 30, { most: W * 0.42 }); }
    [0, 1].forEach(i => { const y = H * (0.695 + i * 0.062), p = v.seats[i]; x.beginPath(); x.arc(rx - W * 0.185, y, 10 * u, 0, 7); if (p) { x.fillStyle = INK; x.fill(); } else { x.lineWidth = 3 * u; x.strokeStyle = INK; x.stroke(); } text(p ? `${SEAT[i]} ${i === v.thing ? 'hides' : 'hunts'}${v.ready[i] ? ', ready' : ''}` : `Waiting for ${SEAT[i]}`, rx - W * 0.155, y, 28, { a: 'left', w: 600, most: W * 0.36 }); });
    text(v.hint, W / 2, low, 27, { w: 600 }); return;
  }
  if (v.paused) { scratch(x, 'Paused', W / 2, H * 0.46, 90 * u, INK, W * 0.8); text(v.paused, W / 2, H * 0.60, 34, { w: 600 }); return; }
  const line = `${SEAT[0]} ${v.score[0]}`, line2 = `${SEAT[1]} ${v.score[1]}`;
  text(line, side, low, 40, { a: 'left' }); text(line2, W - side, low, 40, { a: 'right' });
  if (v.mode === 'count' && v.words) {
    scratch(x, 'Round ' + (v.round + 1), W / 2, H * 0.30, 84 * u, INK, W * 0.8); text(`${SEAT[v.thing]} hides in the wall`, W / 2, H * 0.44, 46); text(`${SEAT[1 - v.thing]} has the hammer`, W / 2, H * 0.52, 46);
    if (v.note) text(v.note, W / 2, H * 0.62, 32, { w: 600 }); text(v.name, W / 2, low, 28, { w: 600, most: W * 0.36 }); return;
  }
  if (v.mode === 'play' || v.mode === 'count') { for (let i = 0; i < WG.HITS; i++) claws(side + (16 + i * 44) * u, top, 19 * u, i < WG.HITS - v.hits); text(String(v.secs), W / 2, top, v.secs <= 10 ? 66 : 50); text(`${v.left} left`, W - side, top, 34, { a: 'right' }); text(`Round ${v.round + 1} of ${WG.ROUNDS}`, W / 2, low, 26, { w: 600 }); return; }
  const why = { caught: `${SEAT[1 - v.thing]} beat it back`, empty: `${SEAT[v.thing]} took everything`, time: 'The wall goes quiet' }[v.why] || '';
  scratch(x, v.mode === 'won' ? (v.winner < 0 ? 'Dead even' : SEAT[v.winner] + ' wins') : v.why === 'caught' ? 'Caught' : v.why === 'empty' ? 'Stripped bare' : 'Time', W / 2, H * 0.32, 92 * u, INK, W * 0.8);
  text(v.mode === 'won' ? `${Math.max(...v.score)} to ${Math.min(...v.score)}` : why, W / 2, H * 0.48, 46); text(`${SEAT[0]} +${v.gain[0]}    ${SEAT[1]} +${v.gain[1]}`, W / 2, H * 0.565, 34, { w: 600 }); text(v.ready.some(Boolean) ? 'Waiting for the other phone' : v.go || (v.mode === 'won' ? 'Press Again on your phones for the next room' : 'Press Next on your phones to swap sides'), W / 2, H * 0.655, 30, { w: 600 });
}
const wallView = (G, room = {}) => ({ mode: G.mode, words: G.mode === 'count' && G.mt < WG.SHOW, thing: G.thing, score: G.score, gain: G.gain, secs: Math.max(0, Math.ceil(G.secs)), hits: G.hits, left: G.items.filter(i => i.s !== 'gone').length, round: G.round, name: G.N.name, note: G.N.note, why: G.why, winner: G.winner, paused: G.paused ? (room.why || 'Press Carry on') : '', seats: room.seats || [false, false], ready: room.ready || [false, false], qr: room.qr || null, code: room.code || '', link: room.link || '', hint: room.hint || '', go: room.go || '' });
