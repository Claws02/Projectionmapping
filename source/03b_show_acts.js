
/* ============================ 4b. THE WHITE WALL SHOW: ACTS ============================
   Made for one blank wall. Every act keeps time with the music by itself: 100 beats a minute, so a beat is
   0.6 s and a bar is 2.4 s, and u_time is the time since the act began. The picture's edges melt into the
   dark, so nobody sees a screen. Nothing flashes more than three times a second. */
CATS.splice(CATS.length - 1, 0, ['show', 'White wall show']);
const SHOW_LIB = `
const float BEAT=.6, BAR=2.4;
float sat(float x){ return clamp(x,0.,1.); }
float ss(float a,float b,float x){ return smoothstep(a,b,x); }
float hit(float t,float k){ return t<0.?0.:exp(-mod(t,BEAT)*k); }
float h1(float n){ return fract(sin(n*91.17)*4375.85); }
float hc(vec2 c){ return fract(sin(dot(c,vec2(41.31,289.17)))*4758.54); }
vec2 stageP(vec2 uv){ return vec2((uv.x-.5)*u_aspect,.5-uv.y)*max(1.,1.2/u_aspect); }   // on a tall screen, step back so the sides stay in view
float melt(vec2 uv,float w){ vec2 q=abs(uv-.5)*vec2(u_aspect,1.), b=vec2(.5*u_aspect,.5); float R=.17; vec2 k=max(q-b+R,0.); float d=R-length(k); d+=(noise(uv*vec2(u_aspect,1.)*11.)-.5)*w*.22; d=ss(0.,w,d); return d*d*(1.6-.6*d); }
float plaster(vec2 p){ return noise(p*9.)*.6+noise(p*31.)*.28+noise(p*83.)*.12; }
vec3 film(vec3 c){ c=max(c,0.)*.78; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(.50)); float l=dot(c,vec3(.3,.59,.11)); return clamp(mix(vec3(l),c,1.22),0.,1.); }
vec3 hue(float h){ return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67))); }
`;
/* The wall as a field of real blocks: a ray walks the grid, and a second one walks to each light for its shadow. */
const SHOW_WALL = `
const float G=.1111, EYE=2.1;
float rise(vec2 c,float t);
struct Hit{ vec3 p; vec3 n; vec2 c; float h; float side; };
Hit castWall(vec2 p,float t){
  float top=.42; float s0=1.-top/EYE; vec2 o=p*s0/G+vec2(.0,.5), d=p/G; d+=vec2(equal(d,vec2(0.)))*1e-5;
  vec2 c=floor(o), st=sign(d), tm=(c+max(st,0.)-o)/d, td=abs(1./d); float s=0.,z=top; vec3 n=vec3(0,0,1); Hit r;
  float h=0.;
  for(int i=0;i<11;i++){
    h=rise(c,t); z=top-EYE*s;
    if(z<h&&i>0){ r.side=1.; break; }
    float e=min(tm.x,tm.y), k=(top-h)/EYE;
    if(k<=e){ s=max(k,0.); n=vec3(0,0,1); r.side=0.; z=h; break; }
    s=e; if(tm.x<tm.y){ tm.x+=td.x; c.x+=st.x; n=vec3(-st.x,0,0); } else { tm.y+=td.y; c.y+=st.y; n=vec3(0,-st.y,0); }
  }
  r.p=vec3(p*(s0+s),top-EYE*s); r.n=n; r.c=c; r.h=h; return r;
}
float shade(vec3 p,vec2 c0,vec3 l,float t){
  vec3 q=l-p; vec2 o=p.xy/G+vec2(0.,.5), d=q.xy/G; d+=vec2(lessThan(abs(d),vec2(1e-4)))*2e-4;
  vec2 c=c0, st=sign(d), tm=(c+max(st,0.)-o)/d, td=abs(1./d); float a=1.;
  for(int i=0;i<9;i++){
    float s=min(tm.x,tm.y); if(s>=1.) break;
    if(tm.x<tm.y){ tm.x+=td.x; c.x+=st.x; } else { tm.y+=td.y; c.y+=st.y; }
    float z=p.z+q.z*s; if(z>.42) break;
    a=min(a,sat((z-rise(c,t))/(.012+.10*s)+.5));
  }
  return a;
}
vec3 lightWall(Hit h,float t,vec3 l1,vec3 c1,vec3 l2,vec3 c2,vec3 amb,float seam,vec3 seamC,float bump){
  vec2 g=h.p.xy/G+vec2(0.,.5), f=g-h.c-.5; vec3 n=h.n; float ao=1.;
  if(h.side<.5){
    float e=.0035; vec2 b=h.p.xy+h.c*bump*.0; float a=plaster(b);
    n=normalize(vec3((a-plaster(b+vec2(e,0)))/e*.010,(a-plaster(b+vec2(0,e)))/e*.010,1.));
    vec2 v=abs(f), k=smoothstep(.455,.5,v)*bump; n=normalize(n+vec3(sign(f)*k*.9,0.));
    for(int i=0;i<4;i++){ vec2 q=i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.); float up=max(0.,rise(h.c+q,t)-h.h); ao*=1.-.75*sat(up*7.)*exp(-(.5-dot(f,q))*5.); }
  } else ao=.35+.65*ss(-.02,.16,h.p.z-rise(h.c+h.n.xy,t));
  vec3 col=amb*ao;
  vec3 q=l1-h.p; float d=dot(q,q); col+=c1*max(dot(n,q)/sqrt(d),0.)/(.05+d)*shade(h.p+h.n*.002,h.c,l1,t)*mix(ao,1.,.5);
  q=l2-h.p; d=dot(q,q); col+=c2*max(dot(n,q)/sqrt(d),0.)/(.05+d)*shade(h.p+h.n*.002,h.c,l2,t)*mix(ao,1.,.5);
  col*=.86+.14*plaster(h.p.xy*1.7+h.c*.37*bump);
  vec2 v=abs(f); float line=max(ss(.44,.5,v.x),ss(.44,.5,v.y));
  return col+seamC*seam*(line*line+(h.side>.5?1.4*ss(.10,-.25,h.p.z):0.));
}
`;
/* A long vaulted hall behind the wall, lit by lamps that drift through it. */
const SHOW_HALL = `
float hallMap(vec3 p){
  float z=mod(p.z+1.5,3.)-1.5, x=abs(p.x);
  float col=length(vec2(x-1.7,z))-.205;
  float cap=max(max(abs(x-1.7),abs(z))-.31,min(abs(p.y+.92)-.12,abs(p.y-.62)-.09));
  float zz=1.5-abs(z), open=p.y<.7?1.24-zz:1.24-length(vec2(zz,p.y-.7));
  float arc=max(max(abs(x-1.7)-.2,open),.62-p.y); arc=max(arc,p.y-3.);
  float vy=p.y-1.35, rib=.09*ss(.2,.14,abs(z));
  float roof=vy>0.?1.98-rib-length(vec2(p.x,vy)):9.;
  roof=x>1.95?2.3-p.y+.2:roof;
  float side=3.3-x+.12*ss(.9,.86,abs(z))*ss(1.5,1.4,abs(p.y-.4));
  return min(min(min(col,cap),min(arc,roof)),min(side,p.y+1.));
}
vec3 lampAt(float k,float t){ return vec3(.75*sin(k*2.4+t*.5),.15+.45*sin(k*1.7+t*.7),k*4.); }
vec3 hallTrace(vec3 ro,vec3 rd,float t,int steps,out float dist,out vec3 pos){
  float d=0.; vec3 glow=vec3(0.);
  for(int i=0;i<64;i++){ if(i>=steps) break; float m=hallMap(ro+rd*d); if(m<.0022*d+.0015||d>22.) break; d+=m; }
  dist=d; pos=ro+rd*d;
  float k0=floor(ro.z/4.)+0.;
  for(int i=0;i<5;i++){ vec3 l=lampAt(k0+float(i),t); float b=dot(l-ro,rd); if(b>0.&&b<d+.3){ float r=length(ro+rd*b-l); glow+=vec3(1.,.62,.28)*(.0022/(r*r+.0006)+.02/(r+.12))*exp(-b*.09); } }
  return glow;
}
vec3 hallShade(vec3 p,vec3 rd,float d,float t,vec3 warm,bool fine){
  vec2 e=vec2(1.,-1.); float h=.004; vec3 n=normalize(e.xyy*hallMap(p+e.xyy*h)+e.yyx*hallMap(p+e.yyx*h)+e.yxy*hallMap(p+e.yxy*h)+e.xxx*hallMap(p+e.xxx*h));
  if(fine&&p.y>-.8&&p.y<.53&&abs(n.y)<.1){ vec2 v=vec2(abs(p.x)-1.7,mod(p.z+1.5,3.)-1.5); if(dot(v,v)<.046){ float a=atan(v.y,v.x); vec2 side=normalize(vec2(-v.y*sign(p.x),v.x)); n.xz=normalize(n.xz+side*.8*sin(a*12.)); } }   // fluted columns
  vec3 al=vec3(.74,.70,.64)*(.75+.25*noise(p.xy*7.+p.z*3.)); float ao=fine?sat(hallMap(p+n*.16)/.16)*.6+.4*sat(hallMap(p+n*.5)/.5):sat(hallMap(p+n*.3)/.3);
  vec3 c=al*vec3(.016,.026,.055)*ao*(1.+.6*n.y);
  float k=floor(p.z/4.+.5);
  for(int i=-1;i<2;i++){ vec3 q=lampAt(k+float(i),t)-p; float r=dot(q,q); c+=al*warm*max(dot(n,q)/sqrt(r),0.)/(.3+r)*ao; }
  float wz=mod(p.z+1.5,3.)-1.5, win=ss(3.05,3.28,abs(p.x))*ss(1.5,1.44,abs(p.y-.4))*ss(.9,.86,abs(wz)); win*=.12+.88*ss(.03,.05,abs(abs(wz)-.43))*ss(.025,.045,abs(fract(p.y*1.25)-.5)); c*=1.-.8*ss(3.0,3.2,abs(p.x)); c+=mix(vec3(.05,.16,.55),vec3(.45,.62,1.),ss(-.9,1.8,p.y))*.62*win;
  c+=al*vec3(.05,.15,.42)*max(sign(p.x)*n.x,0.)*.5*ao;
  return mix(vec3(.035,.10,.26),c,exp(-d*d*.0045));
}
vec3 hall(vec2 p,float t){
  float over=ss(23.4,32.,t), rushing=over*(1.-over)*4.;                         // the whole room turns over once
  float z=t*.55+1.2+9.*over; vec3 ro=vec3(.35*sin(t*.23)*(1.-rushing),-.05+.12*sin(t*.31)+.25*rushing,z);
  vec3 rd=normalize(vec3(p.x+.10*sin(t*.23+.8),p.y+.03,.82-.20*rushing)); rd.xy=rot(.05*sin(t*.2)+6.2832*over)*rd.xy;
  float d; vec3 q; vec3 g=hallTrace(ro,rd,t,46,d,q); vec3 warm=vec3(1.9,1.05,.5);
  vec3 c=hallShade(q,rd,d,t,warm,true);
  if(q.y<-.985&&d<18.){ vec3 r=reflect(rd,normalize(vec3((noise(q.xz*5.)-.5)*.012,1.,(noise(q.zx*5.+9.)-.5)*.012))); float d2; vec3 q2; vec3 g2=hallTrace(q+vec3(0,.02,0),r,t,20,d2,q2);
    float fr=.16+.6*pow(1.-sat(-rd.y),4.); float tile=ss(.485,.5,max(abs(fract(q.x)-.5),abs(fract(q.z)-.5))); c=c*(1.-.5*tile)+fr*(hallShade(q2,r,d+d2,t,warm,false)+g2); }
  return c+g;
}
`;
const act = (key, name, bars, code) => design(key, 'show', name, ['#ffffff', '#ffb066', '#4cc3ff'], code, { act: true, bars });

/* Acts 1 and 2. A light wakes, finds the wall, and the wall starts to move. */
act('showwall', 'The Wall Wakes', 20, SHOW_LIB + SHOW_WALL + `
float M(float a,float b,float t){ return ss(a-.35,a+.35,t/BAR-8.)*(1.-ss(b-.35,b+.35,t/BAR-8.)); }
float rise(vec2 c,float t){
  float b=t/BAR-8.; if(b<-.2) return 0.;
  float k=floor(t/BEAT), f=fract(t/BEAT), h=0., r=length(c*vec2(1.,1.)), m;
  m=M(0.,3.4,t); if(m>0.){ float env=ss(0.,.18,f)*(1.-ss(.55,1.,f)), q=hc(c+k*3.7); float many=.09+.13*b; h+=m*env*(step(1.-many,q)*.26-step(q,many*.6)*.2); }
  m=M(3.4,6.4,t); if(m>0.) h+=m*.17*sin(r*1.15-(t-26.)*4.2)*ss(0.,2.,r+1.5)*(.75+.35*exp(-f*4.));
  m=M(6.4,8.4,t); if(m>0.) h+=m*(.12*sin(c.x*.62+t*2.1)+.10*sin(c.y*.8-c.x*.3-t*1.7));
  m=M(8.4,12.4,t); if(m>0.){ vec2 q=vec2(4.3*sin(t*.9+.4),2.5*sin(t*1.33)); float push=.62+.38*exp(-f*3.2); h+=m*.36*push*exp(-dot(c-q,c-q)*.10); h+=ss(10.6,12.,b)*(hc(c+floor(t*15.))-.5)*.11; }
  return h;
}
vec3 design(vec2 uv){
  vec2 p=stageP(uv); float t=mod(u_time,48.4), b=t/BAR;
  float wake=ss(.25,1.4,b), grid=ss(5.2,7.6,b)*(1.-ss(8.6,10.,b));
  vec2 o=vec2(.46*sin(t*.41-1.2),.24*sin(t*.63+.2))*ss(.7,2.4,b); o=mix(o,vec2(0.,.02),ss(6.6,7.8,b));
  Hit h=castWall(p,t); float blocks=ss(6.,8.,b);
  float near=.055+.13*ss(1.,5.,b); vec3 warm=vec3(1.,.66,.36), cool=vec3(.42,.70,1.);
  vec3 l1=vec3(o,near), c1=warm*(.012+.05*ss(1.,5.,b))*wake*(1.+.15*sin(t*5.)*.4);
  float ph=t*.55; vec3 a1=vec3(.85*cos(ph),.48*sin(ph*1.3)+.1,.40), a2=vec3(-.8*cos(ph*.8+.6),-.42*sin(ph)-.05,.52);
  float mv=ss(7.4,9.,b); l1=mix(l1,a1,mv); c1=mix(c1,vec3(1.,.60,.30)*.34,mv);
  vec3 c2=vec3(.16,.42,1.)*.24*mv; float br=b-8., leak=ss(9.4,12.,br);
  c1*=1.-.55*leak; c2*=1.-.35*leak;
  vec3 seamC=mix(vec3(1.,.62,.26),vec3(1.,.40,.12),leak);
  float reach=ss(0.,.18,(b-5.2)*.42-length(p-o)); float seam=grid*reach*(1.4+.8*hit(t,4.))+leak*2.6*(.55+.45*hit(t,3.));
  vec3 c=lightWall(h,t,l1,c1,a2,c2,vec3(.006,.010,.02)*(ss(3.,7.,b)+2.2*mv),seam*.5,seamC,blocks);
  float d=length(p-o), orb=(1.-mv)*ss(.0,.5,b); float pop=1.+1.5*exp(-abs(b-.5)*9.);
  c+=warm*orb*pop*(.00016/(d*d+.00006)+.0035/(d+.03));
  for(int i=1;i<9;i++){ float s=float(i)*.11, tt=t-s; vec2 q=vec2(.46*sin(tt*.41-1.2),.24*sin(tt*.63+.2))*ss(.7,2.4,tt/BAR); q=mix(q,vec2(0.,.02),ss(6.6,7.8,tt/BAR)); q+=vec2(h1(float(i))-.5,h1(float(i)+7.)-.5)*.02*s*6.; float e=length(p-q); c+=warm*orb*.00001*(9.-float(i))/(e*e+.00003); }
  return film(c*1.25)*melt(uv,.13);
}`);

/* Act 3. Light finds the cracks, and the wall gives way to the hall behind it. */
const SHOW_SHARDS = `
vec2 seed(vec2 c){ return c+.5+.42*(vec2(hc(c),hc(c+31.7))-.5)*2.; }
/* The nearest two shard centres: x is distance to the crack, yz the shard. */
vec3 shardAt(vec2 q){ vec2 c=floor(q),b=vec2(0.); float d1=9.,d2=9.; vec2 s1=vec2(0.); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=c+vec2(x,y),s=seed(g); float d=dot(q-s,q-s); if(d<d1){ d2=d1; d1=d; b=g; } else if(d<d2) d2=d; } return vec3(sqrt(d2)-sqrt(d1),b); }
`;
act('showbreak', 'The Wall Breaks', 8, SHOW_LIB + SHOW_SHARDS + SHOW_HALL + `
vec3 design(vec2 uv){
  vec2 p=stageP(uv), hitAt=vec2(.10,.03); float t=mod(u_time,19.2), b=t/BAR, N=6.5, go=t-2.*BAR;
  float shake=(exp(-t*3.)+exp(-max(t-BAR,0.)*3.)*step(BAR,t)+1.6*exp(-max(go,0.)*3.)*step(0.,go))*.012; p+=shake*vec2(sin(t*71.),cos(t*83.));
  vec3 c=vec3(0.); float cover=0.; vec3 face=vec3(0.);
  if(go<4.6){
    vec2 q=p*N, base=floor(q); float best=-9.;
    for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){
      vec2 g=base+vec2(x,y), s=seed(g); float r=length(s/N-hitAt), k=hc(g+5.3), T=max(0.,go-r*1.5-k*.28);
      float e=T*T, sc=1./(1.+1.5*T+1.6*e); vec2 mid=s+vec2((k-.5)*.5*min(T,1.2),-min(e*.8,.9))+normalize(s/N-hitAt+1e-4)*min(T*.35,.35);
      vec2 d=q-mid; float a=(hc(g+9.1)-.5)*4.*T; d=rot(a)*d; float tip=cos(T*(1.6+2.*k)); d.x/=max(abs(tip),.12); d/=sc;
      if(dot(d,d)>1.9) continue;
      vec3 v=shardAt(s+d); if(v.y!=g.x||v.z!=g.y) continue;
      if(sc<=best) continue; best=sc; float edge=v.x; vec2 w=(s+d)/N;
      float grow=ss(0.,.10,(b<1.?.16+.30*ss(0.,.25,b):.46+.9*ss(1.,1.22,b))-length(w-hitAt)-.05*noise(w*9.));
      float gap=(.012+.07*ss(1.,2.,b))*grow; float line=ss(gap+.02,gap*.4,edge)*grow, halo=exp(-edge*9.)*grow;
      vec3 lit=vec3(.95,.84,.72)*(.06+.27*exp(-dot(w,w)*2.6))*(.78+.22*plaster(w*1.7));
      lit*=1.+(k-.5)*.35*grow; lit*=mix(1.,.25+.75*abs(tip),ss(0.,.4,T))*mix(1.,.45,sat(T));
      vec3 fire=vec3(1.,.36,.07); lit+=fire*halo*(.35+.9*ss(.8,2.,b))*(1.-sat(T*1.2)); lit+=vec3(1.,.62,.22)*line*(1.8+2.6*ss(1.,2.,b));
      face=lit; cover=1.-ss(1.7,2.7,T);
    }
  }
  vec3 room=vec3(0.); if(go>-.05&&cover<.999) room=hall(p,go)*mix(1.9,1.,ss(0.,2.,go));
  c=mix(room,face,cover);
  if(go>0.){ float d=length(p-hitAt); c+=vec3(1.,.72,.42)*(2.2*exp(-go*2.4)*exp(-d*1.6)); float ring=d-go*1.1; c+=vec3(1.,.8,.55)*exp(-ring*ring*220.)*.5*exp(-go*1.8);
    for(int i=0;i<18;i++){ float k=float(i), a=h1(k)*6.2832, v=.35+.9*h1(k+3.); vec2 q=hitAt+vec2(cos(a),sin(a))*v*(1.-exp(-go*1.6))+vec2(0.,-.16*go*go); float e=length(p-q); c+=vec3(1.,.75,.45)*.00005/(e*e+.00004)*exp(-go*1.1); } }
  c+=vec3(1.,.80,.55)*1.2*exp(-t*8.);
  return film(c*1.15)*melt(uv,.10);
}`);

/* Act 4. Depth where there was none. */
act('showhall', 'The Room Behind', 10, SHOW_LIB + SHOW_HALL + `
vec3 design(vec2 uv){
  vec2 p=stageP(uv); float t=mod(u_time,24.); vec3 c=hall(p,t+14.4);
  float dust=0.; for(int i=0;i<3;i++){ float k=float(i)+1.; vec2 q=p*(5.+3.*k)+vec2(sin(t*.2+k)*.6,-t*.10*k); vec2 g=floor(q); vec2 f=fract(q)-.5-.35*(vec2(hc(g),hc(g+7.))-.5)*2.; dust+=.0009/(dot(f,f)+.0009)*step(.6,hc(g+3.))*(.5+.5*sin(t*1.7+hc(g)*30.)); }
  c+=vec3(1.,.78,.5)*dust*.22;
  return film(c*1.15)*melt(uv,.10);
}`);

/* Act 5. The hall floods, and something glows in the deep. */
act('showflood', 'The Flood', 10, SHOW_LIB + SHOW_HALL + `
float ripple(vec2 q,float t){ float a=0.; mat2 m=mat2(.8,-.6,.6,.8); q*=3.; for(int i=0;i<3;i++){ q=m*q+t*.35; q+=.55*sin(q.yx*1.6+t*.7+float(i)*1.3); a+=.5+.5*sin(q.x)*sin(q.y); } return pow(a/3.,3.)*2.2; }
vec3 jelly(vec2 p,float t,float k){
  float beat=t*1.6+k*2.1, pul=.5+.5*sin(beat); vec2 q=p; q.x/=.80+.20*pul; q.y/=1.08-.16*pul;
  float r=length(q), a=atan(q.x,q.y), dome=ss(1.,.93,r)*ss(-.30,-.12,q.y-.10*cos(a*8.)*.35);
  vec3 tint=mix(vec3(.25,.75,1.),vec3(1.,.38,.85),h1(k+2.)), c=vec3(0.);
  float rim=exp(-abs(r-.95)*13.)*ss(-.3,0.,q.y), ribs=pow(.5+.5*cos(a*11.),6.);
  c+=tint*dome*(.16+.55*pow(r,3.)+.32*ribs*r+.7*exp(-dot(q-vec2(0,.22),q-vec2(0,.22))*9.)*(.6+.6*pul));
  c+=mix(tint,vec3(1.),.5)*rim*.9;
  if(p.y<.2){ for(int i=0;i<7;i++){ float j=float(i)-3., y=-p.y, x=j*.20*(.86+.14*pul)+.13*sin(y*2.4-beat*1.0+j*1.1)*y*.7; float w=.012+.012*y; float len=2.2+.8*h1(j+k); c+=tint*exp(-pow((p.x-x)/w,2.)*.5)*ss(-.12,.1,y)*ss(len,.4,y)*.75; }
    for(int i=0;i<3;i++){ float j=float(i)-1., y=-p.y, x=j*.17+.10*sin(y*4.-beat*1.3+j*2.); float w=.05+.03*sin(y*15.+j*4.-beat); c+=mix(tint,vec3(1.,.8,.9),.4)*exp(-pow((p.x-x)/w,2.))*ss(-.1,.1,y)*ss(1.5,.2,y)*.32; } }
  return c+tint*.10*exp(-dot(p,p)*.9);
}
vec3 design(vec2 uv){
  vec2 p=stageP(uv); float t=mod(u_time,26.6), b=t/BAR;
  float tall=max(1.,1.2/u_aspect), lvl=(-.62+1.35*ss(.1,4.2,b))*tall, wave=.020*sin(p.x*9.+t*2.6)+.012*sin(p.x*17.-t*3.4)+.03*sin(p.x*2.7+t*1.4), line=lvl+wave-p.y;
  float deep=ss(3.4,6.,b); vec3 c=vec3(0.); float under=ss(-.002,.002,line);
  if(deep<1.){ vec2 q=p; if(line>0.) q+=vec2(sin(p.y*22.+t*2.7),cos(p.x*19.+t*2.2))*.011*ss(0.,.12,line); c=hall(q,t+38.4); }
  float fog=1.-exp(-max(line,0.)*2.4); vec3 sea=mix(vec3(.02,.26,.38)*(1.-.45*deep),vec3(.002,.018,.075),sat(.45-p.y*.8+deep*.30));
  vec3 w=mix(c*vec3(.30,.85,.95),sea,max(fog*.65,deep)); w+=vec3(.35,1.,.95)*ripple(p*vec2(1.,1.6),t)*(.30*(1.-deep)+.05)*ss(-.6,.6,p.y+.2);
  c=mix(c,w,under); c+=vec3(.65,1.,1.)*exp(-abs(line)*150.)*(1.-ss(4.,4.4,b))*1.1; c+=vec3(.2,.6,.7)*exp(-abs(line)*18.)*.35*(1.-ss(4.,4.4,b));
  if(deep>0.){
    vec2 s=p-vec2(.1,.95); float a=atan(s.x,-s.y), ray=0.; for(int i=0;i<3;i++){ float k=float(i); ray+=noise(vec2(a*(7.+5.*k)+k*9.+t*.12*(k-1.),t*.18+k)); } ray=pow(ray/3.,2.5)*2.4;
    c+=deep*vec3(.05,.30,.46)*ray*ss(-.75,.5,p.y);
    for(int i=0;i<6;i++){ float k=float(i), z=1.-.13*k; vec2 at=vec2(sin(k*1.9+.4)*.55+.07*sin(t*.31+k),-1.15+.115*(t-8.+k*.9)*(.75+.3*h1(k+4.))+.30*h1(k+9.)); if(k<1.) at=vec2(.04+.05*sin(t*.4),-1.15+1.2*ss(3.6,7.6,b)+.03*(t-18.)*ss(7.,8.,b)); float sz=k<1.?.21:.05+.085*h1(k*3.1+1.); vec2 q=(p-at)/sz; if(dot(q,q)<16.) c+=deep*jelly(rot(.16*sin(t*.5+k))*q,t,k)*(k<1.?1.15:.35+.4*z); }
    for(int i=0;i<3;i++){ float k=float(i)+1.; vec2 q=p*(6.+4.*k)+vec2(.5*sin(t*.3+k),-t*.22*k), g=floor(q), f=fract(q)-.5-.7*(vec2(hc(g),hc(g+7.))-.5); c+=deep*vec3(.4,1.,.9)*.0012/(dot(f,f)+.0012)*step(.62,hc(g+3.))*(.4+.6*pow(.5+.5*sin(t*1.9+hc(g)*40.),3.))*.6; }
  }
  return film(c*1.2)*melt(uv,.10);
}`);

/* Act 6. The lights in the water turn out to be stars. */
act('showsky', 'The Galaxy', 10, SHOW_LIB + `
float stars(vec2 q,float dens){ vec2 g=floor(q), f=fract(q)-.5-.7*(vec2(hc(g),hc(g+7.))-.5); float s=hc(g+3.); float d=dot(f,f), m=.0007+.0022*pow(hc(g+13.),6.); vec2 e=.5-abs(fract(q)-.5); return step(1.-dens,s)*m/(d+.0005)*ss(.0,.16,min(e.x,e.y)); }
vec3 disk(vec2 q,float t){
  float r=length(q), a=atan(q.y,q.x), w=a-2.35*log(r+.05)+t*.22; float arm=pow(.5+.5*cos(w*2.),2.2), arm2=pow(.5+.5*cos(w*2.+1.1),3.);
  vec2 s=rot(-t*.11)*q; s=rot(-.5*log(r+.12))*s; float cl=fbm(s*5.5+3.), fine=fbm(s*15.);
  float body=exp(-r*1.9)*(.10+1.5*arm*(.25+1.15*cl)); float dust=ss(.42,.72,fbm(s*7.+vec2(9.,2.)))*arm2*ss(.12,.4,r);
  vec3 c=mix(vec3(1.,.62,.30),mix(vec3(.12,.30,1.),vec3(.80,.16,.95),ss(.3,.62,cl)),ss(.05,.50,r))*body*(1.-.80*dust)*.85;
  c+=vec3(1.,.30,.48)*pow(fine,5.)*arm*exp(-r*1.5)*5.; c+=vec3(.75,.88,1.)*pow(noise(s*64.),13.)*(arm+.12)*exp(-r*1.1)*5.;
  c+=vec3(1.,.70,.38)*(.0085/(r*r+.010)+.22*exp(-r*6.)); return c;
}
vec3 design(vec2 uv){
  vec2 p=stageP(uv); float t=mod(u_time,24.), b=t/BAR; vec3 c=vec3(0.);
  float born=ss(0.,3.,b), rush=ss(6.6,9.2,b);
  float roll=.35+t*.03+rush*.5; vec2 q=rot(roll)*p; float tilt=mix(.34,.72,ss(1.5,8.,b)), zoom=mix(2.5,1.15,ss(0.,7.5,b));
  float R=.25*ss(6.4,8.9,b)*(1.-ss(9.25,9.72,b)), pr=length(p); vec2 bent=q*(1.-min(R*R*1.9/(pr*pr+1e-4),1.6));
  for(int i=0;i<4;i++){ float k=float(i), z=fract(k*.25+t*(.018+.05*rush)); float g=mix(16.,2.5,z); c+=mix(vec3(.6,.75,1.),vec3(1.,.85,.7),h1(k))*stars(bent*g+k*17.3,.35)*ss(0.,.25,z)*ss(1.,.75,z)*.9; }
  c+=(vec3(.030,.010,.10)*pow(fbm(bent*2.+t*.03),2.)*2.+vec3(.0,.025,.07)*pow(fbm(bent*3.-t*.02+7.),2.)*2.)*born;
  if(born>0.){ vec2 d=vec2(bent.x,bent.y/tilt)*zoom; for(int i=0;i<3;i++){ vec2 o=d+vec2(0.,(float(i)-1.)*.045*(1.-tilt)); c+=disk(o,t*(1.+rush*.8))*born*.36*(1.-.55*rush); } }
  if(R>.0005){
    float a=atan(q.y,q.x), x=(pr-R)/R; c*=ss(-.02,.10,x);                       // nothing leaves the hole
    vec2 e=rot(-.25)*p; float side=1.-.62*e.x/(pr+.001);                           // the side turning toward us is brighter
    float swirl=.55+.45*noise(vec2(a*3.+t*3.-x*2.,x*9.-t*.6))+.35*noise(vec2(a*9.+t*5.,x*22.));
    vec3 hot=mix(vec3(1.,.30,.05),vec3(1.,.86,.62),exp(-abs(x-.10)*4.));
    c+=hot*(1.9*exp(-abs(x-.055)*34.)+.75*exp(-max(x,0.)*3.4)*ss(-.03,.06,x)*swirl)*side;
    float band=e.y/(R*.13), run=abs(e.x)/R; vec3 front=hot*exp(-band*band)*ss(2.6,1.1,run)*(.55+.65*noise(vec2(e.x*30.-t*9.,e.y*120.)))*side*1.5; c=mix(c,c*.25,exp(-band*band)*ss(2.4,1.1,run)*.6)+front;
  }
  float burst=ss(9.45,9.70,b)*(1.-ss(9.70,9.76,b)); c+=vec3(1.,.85,.65)*burst*.0012/(pr*pr+.0004);
  return film(c*1.25)*melt(uv,.10)*(1.-ss(9.70,9.76,b));
}`);

/* Act 7. Everything the projector has. Six looks, two bars each, cut on the beat. */
act('showpower', 'Full Power', 12, SHOW_LIB + SHOW_WALL + `
float rise(vec2 c,float t){ float f=fract(t/BEAT), k=floor(t/BEAT); float r=max(abs(c.x),abs(c.y)); float a=.18*sin(r*1.3-t*5.236)*(.4+.9*exp(-f*3.)); return a+step(.80,hc(c+k*2.3))*.20*exp(-f*2.6); }
vec3 look0(vec2 p,float t){ vec3 c=vec3(0.); float fly=t*1.65; float A=atan(p.y,p.x)*7.64, ra=length(p), id0=floor(A); for(int j=0;j<2;j++){ float m=float(j), lane=hc(vec2(id0,m)); float run=fract(log(ra+.02)*.9-t*(1.1+lane)+lane*7.); c+=hue(lane*.35+.55)*ss(.5,.1,abs(fract(A)-.5))*pow(run,9.)*ss(.05,.5,ra)*1.1; } for(int i=0;i<13;i++){ float k=float(i), z=k*.8-fract(fly)*.8+.12, id=floor(fly)+k; float s=.62/z; vec2 q=rot(.20*sin(id*.35+t*.4)+id*.13)*p; float d=max(abs(q.x)/1.25,abs(q.y))-s*.72; float w=.011*s+.0015; vec3 h=hue(id*.071+.55); float fog=exp(-z*.20)*ss(.0,.35,z); c+=h*fog*(ss(w*1.6,w*.4,abs(d))*1.7+.010*s/(abs(d)+.012*s+.004)*.55)*(.55+1.1*step(.66,h1(id))*hit(t,3.)+.35); } return c+vec3(1.)*.02/(dot(p,p)*14.+.04)*(.5+hit(t,4.)); }
vec3 look1(vec2 p,float t){ Hit h=castWall(p,t); float a=t*1.31; vec3 l1=vec3(.8*cos(a),.45*sin(a),.46), l2=vec3(-.8*cos(a),-.45*sin(a),.46); float k=floor(t/BEAT); vec3 c1=mix(vec3(1.,.06,.42),vec3(1.,.42,.03),mod(k,2.)), c2=mix(vec3(.02,.55,1.),vec3(.25,.10,1.),mod(k,2.)); return lightWall(h,t,l1,c1*1.05,l2,c2*1.15,vec3(.012,.01,.03),.55*hit(t,4.),vec3(1.,.9,.8),1.); }
vec3 look2(vec2 p,float t){ vec3 c=vec3(0.); float haze=.35+.9*fbm(p*3.+vec2(t*.4,-t*.15)); for(int s=0;s<3;s++){ vec2 o=s==0?vec2(-.74,-.56):s==1?vec2(.74,-.56):vec2(0.,.60); float dir=s==0?.86:s==1?2.28:-1.5708; float open=.17+.11*sin(t*1.309+float(s)*2.); vec2 q=p-o; float r=length(q), a=atan(q.y,q.x)-dir-.34*sin(t*.873+float(s)*1.7); for(int i=0;i<7;i++){ float j=float(i)-3., d=sin(a-j*open)*r; if(cos(a-j*open)<0.) continue; float on=.45+.9*step(.45,h1(j+float(s)*9.+floor(t/BEAT)))*hit(t,2.); vec3 h=s==2?vec3(.25,1.,.45):s==0?vec3(1.,.10,.45):vec3(.12,.50,1.); c+=h*on*(.0000075/(d*d+.0000045)+.0035/(abs(d)+.012)*haze)*exp(-r*.35); } c+=vec3(1.)*.0016/(r*r+.0016); } return c; }
vec3 look3(vec2 p,float t,float px){ float k=floor(t/BEAT); vec2 ctr=.30*vec2(sin(t*1.047),sin(t*1.571)*.6); vec2 q=p-ctr; float r=length(q), R=.40+.03*hit(t,5.); vec2 u=p; float sh=1.; if(r<R){ float z=sqrt(R*R-r*r); u=ctr+q*(asin(r/R)/(r/R+1e-4))*.72; sh=.35+.65*pow(sat(dot(vec3(q,z)/R,normalize(vec3(-.45,.6,.75)))),.8); u+=vec2(t*.12,0.); } else sh=.35+.65*ss(R,R+.22,length(p-ctr-vec2(.05,-.07))); u=rot(.785)*u; vec2 g=u*7.; vec2 w=vec2(7.*1.42*px*(r<R?min(1.3/sqrt(max(1.-r*r/(R*R),.02)),5.):1.)); vec2 tri=abs(fract(g*.5)-.5)*2.-.5; vec2 e=clamp(tri/w,-.5,.5); float chk=.5+2.*e.x*e.y; vec3 a=vec3(.95), b=mix(vec3(.9,.01,.12),vec3(.015,.08,.95),mod(floor(k*.5),2.))*.75; return mix(b,a,chk)*sh*mix(1.,.25,ss(px*2.,0.,abs(r-R))); }
vec3 look4(vec2 p,float t){ vec2 q=p*1.7; float s=t*.55; vec2 a=vec2(fbm(q+s*.6),fbm(q+vec2(5.2,1.3)-s*.5)); vec2 b=vec2(fbm(q+3.4*a+vec2(1.7,9.2)+s*.35),fbm(q+3.4*a+vec2(8.3,2.8)-s*.3)); float f=fbm(q+3.2*b); vec3 c=mix(vec3(.02,.05,.55),vec3(1.,.03,.35),ss(.25,.62,b.x)); c=mix(c,vec3(1.,.55,.02),ss(.45,.75,a.y)*.9); c=mix(c,vec3(.0,.95,.85),ss(.52,.72,b.y)*.8); float line=.5+.5*sin(f*46.-t*2.); c*=.35+1.5*f*f+.5*pow(line,6.); return c*(.85+.4*hit(t,3.)); }
vec3 look5(vec2 p,float t){
  vec3 c=vec3(.006,.006,.03)+look0(p,t)*.10*ss(4.8,1.,t);
  for(int i=0;i<8;i++){
    float k=float(i), T=t-k*BEAT; if(T<0.||T>3.4) continue; bool grand=k<1.||k>5.;
    vec2 o=k<1.?vec2(0.,.06):k>6.?vec2(.30,.12):k>5.?vec2(-.30,.10):vec2((h1(k+1.)-.5)*1.0,.02+.26*h1(k+5.)); float size=grand?.62:.40, open=1.-exp(-T*2.3), fade=exp(-T*.85)*ss(3.4,2.4,T)*(grand?1.25:1.);
    vec3 h=i==0||i==6?vec3(1.,.55,.10):i==1||i==5?vec3(1.,.08,.42):i==2||i==7?vec3(.08,.55,1.):i==3?vec3(.55,.14,1.):vec3(.05,1.,.55), h2=i==0||i==6?vec3(1.,.22,.04):i==2||i==7?vec3(.45,.12,1.):vec3(1.,.55,.12); vec2 q=p-o+vec2(0.,.075*T*T); float r=length(q), a=atan(q.y,q.x)/6.2832+.5;
    if(r<size*1.3*open+.03) for(int j=0;j<6;j++){
      float m=float(j), n=15.+m*7., id=floor(a*n), z=hc(vec2(id,m+k*9.)); float ca=(id+.5+(z-.5)*.5)/n, da=(a-ca)*6.2832*r;
      float R=size*(.22+.155*m)*(.88+.24*hc(vec2(id+3.,m+k*5.)))*open, tail=.02+.30*size*exp(-T*1.7)*(.3+.16*m);
      float x=R-r, g=x>0.?exp(-x/tail):exp(-x*x*60000.); float w=.0016+.0012*exp(-T*3.);
      float tw=.55+.45*sin(T*19.+z*40.)*ss(.8,1.8,T); c+=mix(mix(h,h2,m/5.),vec3(1.,.88,.66),exp(-T*4.)*.6)*g*(w*w*1.5/(da*da+w*w)+.10*w/(abs(da)+w*2.))*fade*tw*2.6;
      c+=mix(h,vec3(1.),.45)*.000022/(da*da+x*x+.000016)*fade*tw;
    }
    c+=mix(h,vec3(1.),.15)*(.75*exp(-T*7.)*exp(-dot(p-o,p-o)*16.)+.07*exp(-T*2.)*exp(-dot(p-o,p-o)*3.));
  }
  for(int i=0;i<3;i++){ float k=float(i)+1.; vec2 q=p*(9.+5.*k)+vec2(sin(t+k)*.3,t*(1.2+.4*k)), g=floor(q), f=fract(q)-.5-.6*(vec2(hc(g),hc(g+7.))-.5); c+=vec3(1.,.70,.28)*.0016/(dot(f,f)+.0010)*step(.55,hc(g+3.))*pow(.5+.5*sin(t*9.+hc(g)*40.),4.)*ss(.6,2.6,t)*.55; }
  return c;
}
vec3 design(vec2 uv){
  vec2 p=stageP(uv); float t=mod(u_time,28.8), b=t/BAR, s=t-floor(b*.5)*2.*BAR, px=fwidth(p.y); int n=int(b*.5); vec3 c;
  p*=1.-.022*hit(t,6.);
  if(n==0) c=look0(p,t); else if(n==1) c=look1(p,t); else if(n==2) c=look2(p,t); else if(n==3) c=look3(p,t,px); else if(n==4) c=look4(p,t); else c=look5(p,s);
  c+=vec3(1.,.95,.9)*(n==0?1.8:.30)*exp(-s*(n==0?6.:9.));
  return film(c*1.25)*melt(uv,.055);
}`);

/* Act 8. Every piece flies home, and it was only ever a wall. */
act('showhome', 'Only a Wall', 6, SHOW_LIB + SHOW_SHARDS + `
vec3 design(vec2 uv){
  vec2 p=stageP(uv); float t=mod(u_time,14.4), b=t/BAR, N=6.5; vec3 c=vec3(0.); float lamp=1.-ss(2.6,4.6,b), last=1.-ss(5.35,5.62,b);
  vec2 o=mix(vec2(-.02,.10),vec2(0.,.02),ss(2.6,5.,b))+vec2(.10*sin(t*.5),.05*sin(t*.8))*(1.-ss(4.4,5.3,b)); vec2 q=p*N, base=floor(q); float best=-9.; vec3 face=vec3(0.); float cover=0.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){
    vec2 g=base+vec2(x,y), s=seed(g); float k=hc(g+5.3), T=max(0.,1.9-t*1.05+length(s/N)*.7+k*.35); T=T*T*.55; float sc=1./(1.+1.7*T);
    vec2 d=q-(s+vec2((k-.5)*.6,.5)*min(T,1.)); d=rot((k-.5)*4.*T)*d; float tip=cos(T*(1.5+k)); d.x/=max(abs(tip),.12); d/=sc; if(dot(d,d)>1.9) continue;
    vec3 v=shardAt(s+d); if(v.y!=g.x||v.z!=g.y||sc<=best) continue; best=sc; vec2 w=(s+d)/N; float heal=1.-ss(1.,2.1,b), line=ss(.05,.0,v.x)*heal;
    float e=.0035, a=plaster(w), ax=plaster(w+vec2(e,0)), ay=plaster(w+vec2(0,e));
    vec3 n=normalize(vec3((a-ax)/e*.010,(a-ay)/e*.010,1.)), l=vec3(o,mix(.10,.75,lamp))-vec3(w,0.); float d2=dot(l,l);
    vec3 wall=mix(vec3(1.,.66,.36),vec3(1.,.90,.76),lamp)*mix(.024*last,.62,lamp)*max(dot(n,l)/sqrt(d2),0.)/(.05+d2)*mix(1.,.62,lamp);
    face=wall*mix(1.,abs(tip)*.8+.2,sat(T))+vec3(1.,.70,.35)*line*1.8; cover=ss(1.6,.8,T);
  }
  c=mix(vec3(1.,.55,.20)*(1.1*exp(-t*1.3)*exp(-dot(p,p)*4.)+.8*ss(1.3,2.2,t)*(1.-ss(2.6,4.,t))),face,cover); float d=length(p-o), orb=ss(3.,4.4,b)*last; float wink=exp(-abs(b-5.42)*30.);
  c+=vec3(1.,.68,.38)*(orb+wink*1.5)*(.00016/(d*d+.00006)+.0035/(d+.03));
  c+=vec3(1.,.92,.8)*1.5*exp(-t*6.);
  return film(c*1.2)*melt(uv,.13);
}`);

/* The running order. Acts 1 and 2 are one design, so the light walks straight from one into the other. */
const SHOW = [
  { key: 'showwall', name: 'First light', bars: 8, from: 0, fade: 0 },
  { key: 'showwall', name: 'The wall moves', bars: 12, from: 8, fade: 0 },
  { key: 'showbreak', name: 'The wall breaks', bars: 8, from: 0, fade: 0.15 },
  { key: 'showhall', name: 'The room behind', bars: 10, from: 0, fade: 0 },
  { key: 'showflood', name: 'The flood', bars: 10, from: 0, fade: 0 },
  { key: 'showsky', name: 'The galaxy', bars: 10, from: 0, fade: 2.4 },
  { key: 'showpower', name: 'Full power', bars: 12, from: 0, fade: 0 },
  { key: 'showhome', name: 'Only a wall', bars: 6, from: 0, fade: 0 }
];
{ let b = 0; for (const a of SHOW) { a.at = b * 2.4; a.len = a.bars * 2.4; b += a.bars; } SHOW.total = b * 2.4; }
