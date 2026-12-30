
/* ============================ 4c. THE LIVING WALL: ACTS ============================
   The second show. The wall is never replaced here: every scene is the same bare plaster, and the plaster itself
   is what moves. Each act says how far the wall stands out at a point, H(), and LIVE_SKIN lights it like the real
   thing, with one lamp raking across it. Same clock as the first show: a beat is 0.6 s and a bar is 2.4 s.
   Each scene can run a little past its own length, because the next one fades in over it. */
const LIVE_SKIN = `
const float EYE=2.4;
float T, TOP=.45;                               // seconds into the act, and the highest the wall ever gets in it
bool STILL=false;                               // true where nothing near this pixel moves, so it can be lit as a flat wall
float H(vec2 p);                                // how far the wall stands out here, in picture heights
struct Skin{ vec2 q; float h; vec3 n; float ao; vec3 g; };
float smax(float a,float b,float k){ k=min(k,max(min(a,b),0.)*2.+1e-4); float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
float lub(float t){ float f=mod(t,1.2); return exp(-f*9.)*ss(0.,.05,f)+.6*exp(-max(f-.26,0.)*10.)*ss(.24,.30,f); }     // a heartbeat
float nq(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hc(i),hc(i+vec2(1,0)),f.x),mix(hc(i+vec2(0,1)),hc(i+vec2(1,1)),f.x),f.y); }
/* The same noise with its slope, so a bump costs one look and not three. */
vec3 nd3(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.),d=30.*f*f*(f*(f-2.)+1.); float a=hc(i),b=hc(i+vec2(1,0)),c=hc(i+vec2(0,1)),e=hc(i+vec2(1,1)); return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+e)*u.x*u.y,d*(vec2(b-a,c-a)+(a-b-c+e)*u.yx)); }
vec3 grain(vec2 p){ mat2 A=mat2(.8,.6,-.6,.8),B=mat2(.28,.96,-.96,.28),C=mat2(-.6,.8,-.8,-.6); vec3 a=nd3(A*p*8.),b=nd3(B*p*19.),c=nd3(C*p*47.); return vec3(a.x*.52+b.x*.30+c.x*.18,a.yz*A*4.16+b.yz*B*5.7+c.yz*C*8.46); }   // hand-laid plaster, and which way it leans
Skin touch(vec2 p){
  Skin s; float h=0.; vec2 q=p; if(STILL){ s.q=p; s.h=0.; s.g=grain(p); s.n=normalize(vec3(-s.g.yz*.0095,1.)); s.ao=1.; return s; }
  for(int i=0;i<3;i++){ h=mix(h,H(q),i==0?1.:.8); q=p*(1.-h/EYE); }
  s.q=q; s.h=H(q); s.g=grain(q); float e=.0032; vec2 g=vec2(s.h-H(q+vec2(e,0.)),s.h-H(q+vec2(0.,e)))/e-s.g.yz*.0095;
  s.n=normalize(vec3(g,1.)); vec2 w=vec2(.045,.036); s.ao=1.-.75*sat(((H(q+w)+H(q-w))*.5-s.h)*11.); return s;
}
float shadow(vec2 q,float h,vec3 l){ float a=1.; if(STILL||h>TOP) return 1.; float far=min(1.,(TOP-h)/(l.z-h)); for(int i=1;i<6;i++){ float s=float(i)/5.5; s*=s*.7+.3; s*=far; vec3 r=mix(vec3(q,h+.004),l,s); a=min(a,sat((r.z-H(r.xy))/(.012+.16*s)+.62)); } return a*a*(3.-2.*a); }
const vec3 LAMP=vec3(1.,.90,.77), SKY=vec3(.40,.60,1.);
vec3 lampAt(float t,float z){ return vec3(-.80+.05*sin(t*.21),.56+.03*sin(t*.33),z); }
/* Plain plaster under the lamp. al is its own colour, so scenes can tint it. */
vec3 lit(Skin s,vec3 al,vec3 l,float key){
  vec3 d=l-vec3(s.q,s.h); float r=dot(d,d), nl=max(dot(s.n,d)/sqrt(r),0.);
  vec3 c=LAMP*key*nl/(.30+r)*shadow(s.q,s.h,l); c+=SKY*.085*max(dot(s.n,normalize(vec3(.75,-.35,.55))),0.)*s.ao+vec3(.034,.034,.040)*s.ao;
  return c*al*(.89+.13*s.g.x);
}
`;
const LIVE = SHOW_LIB + LIVE_SKIN;

/* Act 1. A bare wall, long enough to be believed. Then it takes a breath. */
act('livebreath', 'It Breathes', 10, LIVE + `
float breath(float b){ return .5-.5*cos(6.2832*clamp(fract(b*.5)*1.08,0.,1.)); }
float amp(float b){ return ss(1.6,5.,b)*.55+.45*ss(5.,8.4,b); }
float H(vec2 p){
  float b=T/BAR, a=amp(b), in1=breath(b)*a; if(a<.001) return 0.; in1+=.35*ss(9.,9.9,b);
  vec2 q=p-vec2(.0,.02); float r=dot(q*vec2(1.35,1.55),q*vec2(1.35,1.55)), chest=exp(-r*2.6);
  float h=chest*(.035*a+.150*in1);
  float x=abs(q.x), v=(q.y-.10+1.15*x*x-.42*x)*8.2; float rib=pow(.5+.5*cos(v*3.1416),1.2)*ss(.035,.13,x)*ss(.60,.36,x)*ss(-.44,-.26,q.y+.25*x)*ss(.44,.28,q.y);
  h+=rib*.017*ss(4.2,6.6,b)*(1.05-.55*in1); h-=.010*exp(-x*x*420.)*ss(.40,.1,abs(q.y))*ss(4.2,6.6,b);
  float hb=ss(5.6,6.8,b); if(hb>0.){ vec2 c=vec2(.10,.06); float d=length(p-c), f=mod(T,1.2); h+=hb*(.030*lub(T)*exp(-d*d*26.)+.010*exp(-pow((d-f*.95)*13.,2.))*exp(-f*2.2)); }
  return h;
}
float veins(vec2 p){ vec2 d=p-vec2(.10,.06); float r=length(d), v=0., a=1.; d/=r+1e-4; r+=.05*(nq(p*7.)-.5); vec2 q=d*(1.5+r*1.9)+3.+.22*vec2(nq(p*5.),nq(p*5.+9.));     // branches run outward from the heart
  for(int i=0;i<3;i++){ float n=1.-abs(2.*nq(q)-1.); v+=a*pow(n,mix(9.,26.,sat(r*1.7))); q=q*1.9+vec2(3.7,8.1); a*=.66; } return v*ss(.02,.12,r); }
vec3 design(vec2 uv){
  vec2 p=stageP(uv); T=mod(u_time,25.8); float b=T/BAR; Skin s=touch(p);
  float on=ss(0.,1.1,b); vec3 c=lit(s,vec3(.95,.93,.90),lampAt(T,.70),.76*on);
  float hb=ss(6.4,8.,b); if(hb>0.){ float d=length(s.q-vec2(.10,.06)), f=mod(T,1.2), run=exp(-pow((d-f*1.05)*4.6,2.))*exp(-f*1.1)+.25; float v=veins(s.q); float grow=ss(0.,.25,(b-6.4)*.42-d);
    c*=1.-.25*hb*grow; v*=exp(-d*1.1)*1.5; c+=vec3(1.,.10,.035)*hb*grow*(v*run*.62+.10*run*exp(-d*3.)+.34*lub(T)*exp(-d*d*20.)); }
  return film(c*1.25)*melt(uv,.13)*on;
}`);

/* Act 2. Something long is in there. It never comes out. */
act('liveunder', 'Under The Skin', 10, LIVE + `
const int NODES=16; int lo=0, hi=-1;
vec2 path(float t){                              // in from the side, round the wall, closer each time
  float g=3.5-.86*t-.012*t*t, k=ss(3.,23.,t); vec2 r=mix(vec2(.50,.315),vec2(.185,.165),k); r*=1.+.055*sin(t*3.1);
  return mix(vec2(-1.05,-.02),vec2(cos(g),sin(g))*r,ss(-1.,2.6,t));
}
vec2 nd[NODES]; float rad[NODES];
void body(){ for(int i=0;i<NODES;i++){ float k=float(i)/float(NODES-1), s=T-k*3.1; nd[i]=path(s); nd[i]+=.0; rad[i]=mix(.054,.070,ss(0.,.4,k))*ss(1.03,.42,k)+.005; if(i==0) rad[i]=.046; if(i==1) rad[i]=.066; } }
/* Only the pieces near this pixel matter. */
void near(vec2 p){ for(int i=0;i<NODES-1;i++){ vec2 m=(nd[i]+nd[i+1])*.5-p; float R=length(nd[i]-nd[i+1])*.5+rad[i]*2.5+.17; if(dot(m,m)<R*R){ if(hi<0) lo=i; hi=i; } } }
/* Nearest piece of the body: x how far out, y along it, z across it. */
vec3 worm(vec2 p){
  vec3 o=vec3(0.,0.,9.); float h=0.;
  for(int i=lo;i<=hi;i++){ vec2 a=nd[i], ab=nd[i+1]-a, ap=p-a; float u=sat(dot(ap,ab)/(dot(ab,ab)+1e-5)), r=mix(rad[i],rad[i+1],u); vec2 d=ap-ab*u; float q=dot(d,d)/(r*r); if(q>6.) continue;
    float m=r*1.12*exp(-q*.95)*sat((6.-q)*.4); if(m>o.x) o=vec3(m,float(i)+u,sqrt(q)*sign(ab.x*ap.y-ab.y*ap.x)); h=smax(h,m,min(.022,m*.35)); }
  o.x=h; return o;
}
vec2 hd;
float head(vec2 p){ vec2 d=p-nd[0]; if(dot(d,d)>.05) return 0.; vec2 q=vec2(dot(d,hd),dot(d,vec2(-hd.y,hd.x))); float w=mix(.062,.030,ss(-.04,.10,q.x)), y=q.y/w, x=(q.x-.015)/.078; float h=.088*exp(-pow(x*x+y*y,1.35)*.9); vec2 e=(vec2(q.x-.022,abs(q.y)-.034))/.017; h+=.022*exp(-dot(e,e)); vec2 n=(vec2(q.x-.082,abs(q.y)-.011))/.007; h-=.006*exp(-dot(n,n)); return h; }
float H(vec2 p){ float h=smax(worm(p).x,head(p),.03); float w=length(p-nd[0]); return h*ss(.3,2.,T)+.0045*sin(w*46.-T*9.)*exp(-w*5.)*ss(.8,3.,T); }
vec3 design(vec2 uv){
  vec2 p=stageP(uv); T=mod(u_time,25.4); TOP=.13; body(); hd=normalize(nd[0]-nd[1]+1e-4); near(p); { vec2 d=p-nd[0]; if(hi<0){ STILL=dot(d,d)>.27; lo=0; } } float b=T/BAR; Skin s=touch(p); vec3 w=worm(s.q);
  float on=ss(.004,.035,w.x)*ss(1.6,.7,abs(w.z)); vec3 al=vec3(.95,.93,.90);
  if(on>0.){                                    // scales print through the plaster, and a row of spines
    vec2 g=vec2(w.y*5.2,w.z*4.2); g.x+=.5*mod(floor(g.y),2.); vec2 f=fract(g)-.5; float sc=length(vec2(f.x+.25,f.y)*vec2(.9,1.1)); vec2 dir=normalize(nd[int(min(w.y,14.))]-nd[int(min(w.y,14.))+1]+1e-4), side=vec2(-dir.y,dir.x);
    float tail=ss(14.,9.,w.y)*ss(.2,2.4,w.y); vec2 k=(dir*f.x*1.3+side*f.y*.9)*ss(.62,.30,sc); s.n=normalize(s.n+vec3(k*.85*on*tail,0.)); al*=1.-.22*on*tail*ss(.40,.58,sc);
    float ridge=exp(-w.z*w.z*16.)*(.5+.5*sin(w.y*13.)); s.n=normalize(s.n+vec3(-dir*cos(w.y*13.)*.8*exp(-w.z*w.z*14.)*on*tail,0.)); al*=1.+.10*ridge*on;
  }
  vec3 c=lit(s,al,lampAt(T,.70),.76);
  float glow=ss(6.6,9.2,b); c*=1.-.45*glow; c+=vec3(.10,.62,1.)*glow*on*(.10+.45*pow(.5+.5*sin(w.y*1.6-T*5.),3.))*exp(-w.z*w.z*1.6);
  return film(c*1.25)*melt(uv,.13);
}`);

/* Act 3. Hands, then a face, pressing against the inside of the wall. */
act('livereach', 'It Reaches Out', 10, LIVE + `
float cap(vec2 p,vec2 a,vec2 b,float ra,float rb,float za,float zb){ vec2 d=b-a, q=p-a; float u=sat(dot(q,d)/dot(d,d)), r=mix(ra,rb,u); q-=d*u; float k=dot(q,q)/(r*r); return k>8.?0.:mix(za,zb,u)*(.50*exp(-k*k*1.1)+.50*exp(-k*.55)*sat((8.-k)*.3)); }
/* One open hand. out: how hard it presses. curl: fingers bend and drag. */
float hand(vec2 p,vec2 at,float turn,float size,float flip,float o,float curl){
  if(o<.01) return 0.; vec2 q=rot(turn)*(p-at)/size; q.x*=flip; float far=dot(q*vec2(1.,.8),q*vec2(1.,.8)); if(far>3.4) return 0.;
  float h=cap(q,vec2(0.,-.42),vec2(0.,.08),.33,.37,.20,.17); h=smax(h,cap(q,vec2(-.02,-1.5),vec2(0.,-.42),.26,.28,.02,.13),.08);
  for(int i=0;i<4;i++){ float k=float(i), a=(k-1.45)*.185*(1.-.25*curl)+.035*sin(T*2.3+k*1.7), len=(i==0?.80:i==1?.98:i==2?.92:.70)*(1.-.24*curl); vec2 b=vec2((k-1.5)*.200,.06), d=vec2(sin(a),cos(a)), e=b+d*len, r=q-b; vec2 w=q; w-=vec2(d.y,-d.x)*(k-1.5)*.05*dot(r,d)*dot(r,d);     // one bent finger, tip pressed hardest
    h=smax(h,cap(w,b,e,.135,.098,.13,.235),.09); vec2 z=w-e; h=smax(h,.245*exp(-dot(z,z)*38.),.10); }
  { vec2 b=vec2(-.16,-.24), e=vec2(-.70,.24-.08*curl), w=q; w.y+=.16*sat((b.x-q.x)*1.6)*sat((q.x-e.x)*2.); h=smax(h,cap(w,b,e,.17,.108,.15,.22),.09); vec2 z=w-e; h=smax(h,.225*exp(-dot(z,z)*34.),.10); }
  return h*size*o*1.30*sat((3.4-far)*.8);
}
float bump(vec2 q,vec2 c,vec2 r){ q=(q-c)/r; return exp(-dot(q,q)); }
float face(vec2 p,float o,float yaw,float open){
  if(o<.01) return 0.; vec2 q=(p-vec2(0.,.015))/.40; float far=dot(q,q); if(far>3.4) return 0.; float x=q.x-yaw*.32*exp(-dot(q,q)*.8), y=q.y, ax=abs(x);
  float e=1.-(q.x*q.x/.56+pow(y*(y>0.?.98:.90),2.)); float h=.30*exp(-pow(max(1.-e,0.),1.6)*1.15)+.17*pow(sat(e+.05),.55)*ss(-.05,.35,e);
  h+=.055*bump(vec2(ax,y),vec2(.24,.30),vec2(.20,.085)); h-=.115*bump(vec2(ax,y),vec2(.265,.125),vec2(.165,.115)); h+=.068*bump(vec2(ax,y),vec2(.265,.115),vec2(.105,.070));   // brow, socket, closed lid
  h+=.105*exp(-x*x/.0052)*ss(.34,.02,y)*ss(-.22,-.12,y)*(1.-.5*ss(-.05,.34,y)); h+=.085*bump(vec2(x,y),vec2(0.,-.135),vec2(.085,.070)); h+=.045*bump(vec2(ax,y),vec2(.095,-.165),vec2(.050,.045));   // nose
  h+=.035*bump(vec2(ax,y),vec2(.36,-.09),vec2(.15,.14)); h-=.030*bump(vec2(ax,y),vec2(.36,-.36),vec2(.12,.16));
  float my=y+.385, gap=.012+.085*open; h+=.060*bump(vec2(x,my),vec2(0.,gap+.032),vec2(.135,.036)); h+=.062*bump(vec2(x,my),vec2(0.,-gap-.042),vec2(.118,.046)); h-=(.045+.13*open)*bump(vec2(x,my),vec2(0.,0.),vec2(.135,.020+gap*.8));   // mouth
  h+=.050*bump(vec2(x,y),vec2(0.,-.66),vec2(.16,.10)); h-=.025*bump(vec2(x,y),vec2(0.,-.535),vec2(.14,.045));
  return h*.43*o*sat((3.4-far)*.7);
}
float push(float a,float b,float t){ return ss(a,a+.55,t)*(1.-ss(b-.5,b,t)); }
float H(vec2 p){
  float b=T/BAR, h=0.;
  for(int i=0;i<5;i++){ float k=float(i), at=.35+k*.5, t=T-at*BAR; if(t<0.||t>1.5) continue; vec2 c=vec2((h1(k+2.)-.5)*.95,(h1(k+6.)-.5)*.6); float o=ss(0.,.16,t)*(1.-ss(.5,1.3,t)); vec2 d=p-c; h=max(h,.115*o*(.45*exp(-dot(d,d)*900.)+.55*exp(-length(d)*13.))); }     // a finger, testing
  float a=push(6.4,14.2,T), a2=push(8.2,14.6,T); float slide=ss(10.2,13.6,T);
  h=smax(h,hand(p,vec2(-.27-.03*slide,.02-.13*slide),.16+.08*sin(T*.9),.300,1.,a*(1.-.45*ss(12.4,14.,T)),slide),.03);
  h=smax(h,hand(p,vec2(.29+.02*slide,-.02+.05*slide),-.20-.07*sin(T*.8+1.),.300,-1.,a2,.4*slide),.03);
  float f=ss(14.2,16.8,T)*(1.-ss(22.9,23.6,T)); float yaw=.95*sin((T-16.6)*1.05)*ss(16.4,17.4,T)*(1.-ss(20.6,21.6,T)), op=ss(20.8,21.7,T)*(1.-ss(22.8,23.4,T))+.12*(.5+.5*sin(T*2.6));
  h=smax(h,face(p,f,yaw,op),.02);
  float g=push(16.2,22.9,T); h=smax(h,hand(p,vec2(-.50,-.17),.30,.215,1.,g,.35+.2*sin(T*1.3)),.03); h=smax(h,hand(p,vec2(.50,-.17),-.30,.215,-1.,g,.35+.2*sin(T*1.1+2.)),.03);
  float w=T-23.3; if(w>0.) h+=.022*sin((length(p)-w*1.6)*40.)*exp(-pow((length(p)-w*1.6)*7.,2.));
  return h;
}
vec3 design(vec2 uv){ vec2 p=stageP(uv); T=mod(u_time,24.6); Skin s=touch(p); vec3 c=lit(s,vec3(.95,.93,.90)*(1.-.10*ss(.05,.2,s.h)),lampAt(T,.70),.76); return film(c*1.25)*melt(uv,.13); }`);

/* An eye set in the wall. e: place in the eye, 1 at its corner. o: how far open. g: where it looks. */
const LIVE_EYE = `
float lidUp(float x,float o){ return (.62*o-.06*(1.-o))*pow(max(1.-x*x,0.),.75)-.05; }
float lidLow(float x,float o){ return -(.40*o+.10*(1.-o))*pow(max(1.-x*x,0.),.85)-.05; }
/* The ball under the skin, its lids and the fold above them. */
float eyeH(vec2 e,float o){ float r=dot(e,e); if(r>4.) return 0.; float h=.34*exp(-r*1.05)*sat((4.-r)*.6); float x=abs(e.x)<1.?1.-e.x*e.x:0.; float u=e.y-lidUp(e.x,o), l=e.y-lidLow(e.x,o);
  h+=x*(.060*exp(-u*u*70.)*step(0.,u)+.045*exp(-l*l*90.)*step(l,0.)); float f=e.y-lidUp(e.x,1.)-.20; h-=.050*x*exp(-f*f*150.); float b=e.y-1.02+.20*e.x*e.x; h+=.055*exp(-b*b*22.)*exp(-e.x*e.x*.9); return h; }
vec3 eyeball(vec2 e,float o,vec2 g,float id,float wide,vec3 hueA,vec3 hueB){
  float z=sqrt(max(1.25-dot(e,e),0.)); vec3 n=normalize(vec3(e*.8,z)); float sh=.45+.55*max(dot(n,normalize(vec3(-.5,.55,.75))),0.);
  vec3 c=vec3(.80,.76,.70); float red=pow(1.-abs(2.*nq(e*vec2(5.,9.)+id*7.)-1.),9.)*ss(.45,.95,length(e)); c=mix(c,vec3(.75,.22,.16),red*.5+.22*ss(.6,1.,abs(e.x))); c*=sh*.55;
  vec2 d=(e-g)/vec2(1.-.25*abs(g.x),1.-.25*abs(g.y)); float r=length(d), a=atan(d.y,d.x), R=.385, k=r/R;
  float fib=nq(vec2(a*9.+id,k*2.2))*.6+nq(vec2(a*23.,k*3.+id))*.4; fib=pow(fib,1.4)*1.5;
  vec3 ir=mix(hueB,hueA,ss(.35,.95,k+.25*(fib-.5)))*(.35+1.15*fib); ir*=mix(1.,.18,ss(.80,1.,k)); ir*=.70+.75*ss(.3,-.35,dot(d,vec2(-.6,.8))/R);      // light pools on the far side of the iris
  float pu=mix(.24,.50,wide); ir*=ss(pu-.03,pu+.06,k); c=mix(c,ir,ss(1.03,.95,k));
  float u=lidUp(e.x,o)-e.y; c*=.25+.75*ss(0.,.26,u); c*=.6+.4*ss(0.,.10,e.y-lidLow(e.x,o));
  vec2 s1=e-g*.45-vec2(-.13,.17), s2=e-g*.45-vec2(.12,-.13); c+=vec3(1.,.96,.88)*(1.5*exp(-dot(s1,s1)*330.)+.20*exp(-dot(s2,s2)*150.))*ss(.02,.09,u); return c;
}
/* 1 inside the opening, with a soft edge about w wide. */
float gape(vec2 e,float o,float w){ if(abs(e.x)>=1.) return 0.; return ss(-w,w,lidUp(e.x,o)-e.y)*ss(-w,w,e.y-lidLow(e.x,o)); }
`;

/* Act 4. One eye, then many. They follow the spark. Then they notice you. */
act('liveeyes', 'It Opens Its Eyes', 10, LIVE + LIVE_EYE + `
const int EYES=14;
vec3 eyeAt(int i){ return i==0?vec3(0.,.02,.205):i==1?vec3(-.26,-.31,.088):i==2?vec3(.44,.25,.105):i==3?vec3(-.45,.25,.098):i==4?vec3(.24,-.33,.092):i==5?vec3(-.52,-.10,.088):i==6?vec3(.52,-.13,.095):i==7?vec3(-.16,.36,.068):i==8?vec3(.18,.37,.066):i==9?vec3(-.33,.08,.056):i==10?vec3(.335,.055,.054):i==11?vec3(-.01,-.33,.058):i==12?vec3(.60,.07,.046):vec3(-.61,.09,.044); }
float wakeAt(int i){ return i==0?12.:i==1?1.2:3.6+.6*float(i); }
float opened(int i){
  float t=T-wakeAt(i); if(t<0.) return 0.; float k=float(i); float o=i==0?ss(0.,1.6,t)*(1.-.75*exp(-pow((t-2.1)*7.,2.))):ss(0.,.34,t)*(1.-.9*exp(-pow((t-.62)*11.,2.)));
  if(T<19.) { float f=fract(T*.23+h1(k*3.+1.)); o*=1.-exp(-pow((f-.5)*42.,2.)); }                     // each blinks when it likes
  o*=1.-exp(-pow((T-21.0)*8.,2.)); o*=1.-exp(-pow((T-21.6)*8.,2.)); return o*(1.-ss(23.1,23.55,T));     // then all together, twice
}
vec2 spark(float t){ vec2 a=vec2(.50*sin(t*.95+.6),.30*sin(t*1.45+2.)); return mix(vec2(-.30+.05*sin(t*3.),-.12+.05*cos(t*2.)),a,ss(2.4,4.2,t)); }
vec2 gaze(int i,vec3 e){ float k=float(i); vec2 f=spark(T-.07-.10*h1(k+5.))-e.xy; vec2 g=.36*f/(length(f)+.16); float you=ss(18.9,19.15,T+.25*h1(k)); return mix(g,vec2(.012*sin(T*9.+k),0.)-e.xy*.10,you); }
float op[EYES]; float up[EYES];
float H(vec2 p){ float h=0.; for(int i=0;i<EYES;i++){ if(up[i]<=0.) continue; vec3 e=eyeAt(i); vec2 d=(p-e.xy)/e.z; if(dot(d,d)>4.) continue; h=smax(h,eyeH(d,op[i])*e.z*up[i],.03); } return h; }
vec3 design(vec2 uv){
  vec2 p=stageP(uv); T=mod(u_time,24.8); TOP=.09; STILL=true; for(int i=0;i<EYES;i++){ float t=T-wakeAt(i)+1.1; up[i]=ss(0.,1.,t)*(1.-ss(23.4,24.,T)); vec3 e=eyeAt(i); vec2 d=p-e.xy; if(dot(d,d)>pow(e.z*2.1+.12,2.)) up[i]=0.; op[i]=0.; if(up[i]>0.){ op[i]=opened(i); STILL=false; } } Skin s=touch(p); float dim=1.-.45*ss(1.,4.,T)*(1.-ss(18.6,19.4,T)); vec3 c=lit(s,vec3(.95,.93,.90),lampAt(T,.62),.76*dim);
  vec2 f=spark(T); float live=ss(.3,1.2,T)*(1.-ss(18.2,18.8,T)); vec3 d=vec3(f,.10)-vec3(s.q,s.h); float r=dot(d,d); c+=vec3(1.,.62,.26)*live*.035*max(dot(s.n,d)/sqrt(r),0.)/(.012+r)*s.ao;
  for(int i=0;i<EYES;i++){ vec3 e=eyeAt(i); vec2 q=(s.q-e.xy)/e.z; if(abs(q.x)>1.||abs(q.y)>1.) continue; float o=op[i]; if(o<.02) continue; float m=gape(q,o,.012/e.z*.10+.012); if(m<=0.) continue;
    float k=float(i); int n=i%5; vec3 A=n==0?vec3(.95,.42,.05):n==1?vec3(.10,.50,.55):n==2?vec3(.25,.55,.14):n==3?vec3(.16,.32,.80):vec3(.50,.25,.75), B=n==0?vec3(1.,.75,.20):n==1?vec3(.45,.95,.80):n==2?vec3(.80,.85,.25):n==3?vec3(.55,.80,1.):vec3(.95,.60,.90);
    vec3 b=eyeball(q,o,gaze(i,e),k,ss(18.9,19.6,T),A,B); vec2 hl=q-gaze(i,e)*.45-(f-e.xy)*.25; b+=vec3(1.,.65,.3)*live*.9*exp(-dot(hl,hl)*900.); c=mix(c,b*(.72+.28*dim),m); }
  float g=length(p-f); c+=vec3(1.,.70,.36)*live*(.00010/(g*g+.00005)+.0022/(g+.03));
  return film(c*1.25)*melt(uv,.13);
}`);

/* Act 5. Roots run under the plaster, and it flowers. */
act('livebloom', 'It Blooms', 12, LIVE + `
const int STEMS=5;
vec4 stem(int i){ return i==0?vec4(-.44,.060,5.2,.3):i==1?vec4(.40,.055,5.8,2.):i==2?vec4(-.02,.050,6.3,4.):i==3?vec4(-.24,.060,4.7,1.2):vec4(.215,.065,5.1,5.); }
float tip(int i){ float k=float(i); return -.60+max(T-1.6-k*.55,0.)*(.105-.007*k)*1.05; }
float reach(int i){ return i==0?.27:i==1?.23:i==2?.36:i==3?.10:.04; }
float sway(float y){ return .012*ss(-.5,.4,y)*sin(T*1.3+y*3.)+.034*ss(-.5,.4,y)*(sin(T*1.05-y*1.6)+.45*sin(T*2.3-y*3.))*ss(15.,19.,T); }
float sx(int i,float y){ vec4 s=stem(i); return s.x+s.y*sin(y*s.z+s.w)+sway(y); }
float gr[STEMS];
float H(vec2 p){
  float h=0., sw=sway(p.y), low=ss(-.24,-.42,p.y); for(int i=0;i<STEMS;i++){ vec4 v=stem(i); if(abs(p.x-v.x)>(low>0.?.26:.13)) continue; float k=float(i), g=gr[i], x=v.x+v.y*sin(p.y*v.z+v.w)+sw, d=abs(p.x-x); if(p.y<g+.03) h=smax(h,.020*exp(-d*d*2600.)*ss(g+.03,g-.10,p.y)*ss(.2,1.4,T),.01);
    if(low>0.) for(int j=-1;j<2;j+=2){ float w=x+float(j)*(.02+.30*max(-p.y-.26,0.)+.02*sin(p.y*30.+k)), r=p.x-w; h=smax(h,.015*exp(-r*r*3400.)*low*ss(.3+.2*k,2.4+.2*k,T),.01); } }
  return h;
}
/* One leaf, hinged at 0 and pointing along x. a is how much of it covers here. */
vec4 leaf(vec2 q,float g,float k,float flush,vec2 L){
  if(g<.02) return vec4(0.); q/=g; if(q.x<0.||q.x>1.||abs(q.y)>.5) return vec4(0.); float w=.30*pow(sin(3.1416*pow(q.x,.72)),.9)*(1.+.06*sin(q.x*40.)); float e=w-abs(q.y); if(e<0.) return vec4(0.);
  float v=abs(q.y)/max(w,.01), rib=exp(-q.y*q.y*2600.), side=pow(.5+.5*cos((q.x-abs(q.y)*.9)*46.),6.)*(1.-v);
  vec3 c=mix(vec3(.055,.17,.05),vec3(.20,.34,.09),h1(k)); c=mix(c,vec3(.42,.46,.14),ss(.55,1.,q.x)*.30+.25*rib); c=mix(vec3(.86,.84,.79),c,flush);
  float vn=cos((q.x-abs(q.y)*.9)*46.)*(1.-v)*.22; vec3 n=normalize(vec3((q.x-.35)*.9+vn,sign(q.y)*(v*1.25-.62)-vn*sign(q.y)*.4,1.)); float l=max(dot(n,normalize(vec3(L,.95))),0.); float sheen=pow(max(dot(n,normalize(vec3(L,2.2))),0.),40.);
  return vec4((c*(.16+1.05*l*l)+vec3(.55,.60,.55)*sheen*.10*flush)*(1.-.18*side)*.80,ss(0.,.022,e));
}
vec4 flower(vec2 q,float R,float o,float k,float flush){
  float r=length(q)/R; if(r>1.1||o<.02) return vec4(0.); float a=atan(q.y,q.x)+k; vec4 z=vec4(0.); int m=int(mod(k,3.));
  vec3 A=m==0?vec3(.95,.07,.20):m==1?vec3(1.,.36,.05):vec3(.38,.16,.95), B=m==0?vec3(1.,.50,.52):m==1?vec3(1.,.78,.28):vec3(.66,.62,1.);
  for(int i=0;i<3;i++){ float j=float(i), n=6.+j, sz=(1.-.27*j)*ss(.12*j,.55+.2*j,o), an=a+j*.5; float u=fract(an*n/6.2832)-.5, edge=sz*(1.-.32*pow(abs(u)*2.,2.4)-.05*exp(-u*u*160.)); float e=edge-r; if(e<0.) continue;
    float t=r/max(sz,.01); vec3 c=mix(A,B,ss(.25,1.,t)*.8); c*=.55+.45*ss(0.,.55,t); c*=1.-.45*ss(.36,.5,abs(u))-.12*pow(.5+.5*cos(u*50.),3.); vec2 dir=q/(length(q)+1e-4); vec3 pn=normalize(vec3(dir*(t-.62)*1.1+vec2(-dir.y,dir.x)*u*1.5,1.)); float pl=max(dot(pn,normalize(vec3(-.72,.62,.95))),0.); c*=.25+1.25*pl*pl; c=mix(vec3(.84,.82,.77)*(.6+.4*t),c,flush);
    float al=ss(0.,.03,e); z.rgb=mix(z.rgb*(1.-.45*ss(.16,.0,-e+.0)),c,al); z.a=max(z.a,al); }
  float c0=ss(.21,.15,r)*ss(.5,.9,o); float dots=.45+.95*pow(nq(q/R*24.),1.5)+.25*ss(.2,0.,r); z.rgb=mix(z.rgb,mix(vec3(.8),vec3(1.,.68,.12),flush)*dots,c0); z.rgb*=.62; return z;
}
vec4 over(vec4 a,vec4 b){ return vec4(mix(a.rgb,b.rgb,b.a),a.a+b.a*(1.-a.a)); }
vec4 garden(vec2 p){
  vec4 c=vec4(0.); float flush=ss(5.,11.,T), gap=.088;
  for(int i=0;i<STEMS;i++){ float k=float(i), g=min(tip(i),reach(i)), x=sx(i,p.y); if(abs(p.x-x)>.26) continue;
    float w=.0065*ss(g+.004,g-.25,p.y)+.0022, d=abs(p.x-x)-w; if(p.y<g&&d<.004) c=over(c,vec4(mix(vec3(.75,.73,.68),vec3(.16,.30,.09),flush)*.55*(.6+.6*ss(-w,w,x-p.x)),ss(.003,0.,d)));
    float n=floor((p.y+.55)/gap); for(int j=-2;j<2;j++){ float m=n+float(j), y=-.55+m*gap; if(y>g||y<-.46) continue; float age=(g-y)*8.5; age=max(age,(T-1.6-k*.55)*.9-(y+.60)*8.); float sz=(.13+.05*h1(m+k*7.))*ss(0.,2.6,age); float sd=mod(m,2.)*2.-1.; if((p.x-x)*sd<-.05) continue; vec2 q=p-vec2(sx(i,y),y); if(dot(q,q)>sz*sz*1.25) continue; q.x*=sd; float an=.62+.25*sin(m*2.+k)+(.10+.10*ss(15.,19.,T))*sin(T*1.7+m+k)-.5*(1.-ss(0.,2.,age)); vec2 L=vec2(-.72*sd,.62); q=vec2(cos(an)*q.x+sin(an)*q.y,-sin(an)*q.x+cos(an)*q.y); L=vec2(cos(an)*L.x+sin(an)*L.y,-sin(an)*L.x+cos(an)*L.y); q.y+=.55*q.x*q.x*2.; c=over(c,leaf(q,sz,m+k*9.,flush*ss(.4,2.4,age),L)); } }
  for(int i=0;i<11;i++){ float k=float(i); vec2 at; float t0, R; if(i<STEMS){ at=vec2(sx(i,reach(i)),reach(i)); t0=8.2+k*.75; R=i==2?.150:.120+.012*mod(k,2.); } else { float y=-.40+.115*(k-5.), sd=mod(k,2.)*2.-1.; int st=int(mod(k*3.,5.)); y=min(y,reach(st)-.14); at=vec2(sx(st,y)+sd*.085,y+.045); t0=11.4+(k-5.)*.7; R=.070+.02*h1(k); }
    float o=ss(0.,2.6,T-t0); if(o<=0.) continue; vec2 q=p-at; if(dot(q,q)>R*R*1.3) continue; o*=1.+.04*sin(T*2.+k)+.07*lub(T)*ss(15.,18.,T); c=over(c,flower(q,R*(.55+.45*o),o,k+.3,ss(.3,2.2,T-t0))); }
  return c;
}
vec3 design(vec2 uv){
  vec2 p=stageP(uv); T=mod(u_time,31.4); TOP=.05; for(int i=0;i<STEMS;i++) gr[i]=min(tip(i)+.16,reach(i)); vec3 l=lampAt(T,.70), c=vec3(0.); vec4 g=garden(p);
  if(g.a<.995){ Skin s=touch(p); vec3 al=vec3(.95,.93,.90); float moss=ss(.10,-.45,p.y+.30*(nq(p*5.)-.5)-ss(6.,20.,T)*.34)*ss(4.,12.,T); al=mix(al,vec3(.34,.44,.20)*(.6+.8*nq(p*60.)),moss*.55*ss(.35,.7,nq(p*13.)+moss*.35));
  c=lit(s,al,l,.76); vec4 sh=garden(s.q+vec2(-.016,.014)); c*=1.-.62*sh.a*vec3(.85,.80,.65); } float key=.55+.75/(1.+2.2*dot(p-l.xy,p-l.xy)); c=mix(c,g.rgb*key,g.a);
  for(int i=0;i<2;i++){ float k=float(i)+1.; vec2 q=p*(4.5+3.*k)+vec2(sin(T*.4+k)*.5,-T*.22*k), h=floor(q), f=fract(q)-.5-.6*(vec2(hc(h),hc(h+7.))-.5); c+=vec3(1.,.86,.45)*.0011/(dot(f,f)+.0009)*step(.55,hc(h+3.))*pow(.5+.5*sin(T*1.6+hc(h)*40.),2.)*ss(14.,20.,T)*.7; }
  return film(c*1.25)*melt(uv,.13);
}`);

/* A butterfly seen from above. q: 1 is a wing's length. open: 1 flat, 0 shut. */
const LIVE_WING = `
vec4 wings(vec2 q,float open,float id,float white){
  float sd=sign(q.x), x=abs(q.x)/max(open,.10); vec2 w=vec2(x,q.y); if(x>1.05||abs(q.y)>.95) return vec4(0.);
  vec2 r0=w-vec2(.02,.03); float an=atan(r0.y,r0.x), r=length(r0);                         // outline as a distance from the root, by direction
  float f=(an>-.35&&an<1.55?1.04*pow(max(cos((an-.60)*1.22),0.),.95)*(1.+.05*sin(an*9.+1.)):0.)-r, h=(an<.30&&an>-1.65?.76*pow(max(cos((an+.78)*1.12),0.),.62)*(1.+.045*sin(an*21.)):0.)-r;
  float e=max(f,h); vec4 c=vec4(0.); int m=int(id*4.);
  if(e>0.){ float vein=pow(.5+.5*cos(an*19.),16.)*ss(.05,.3,r); float rim=ss(.20,.10,e)+.55*exp(-pow((f-h)*22.,2.))*step(0.,min(f,h)); rim=max(sat(rim),f>h?ss(.70,.86,r):0.);
    vec3 A=m==0?vec3(.03,.28,1.):m==1?vec3(1.,.34,.02):m==2?vec3(.95,.10,.42):vec3(.10,.75,.48), B=m==0?vec3(.35,.95,1.):m==1?vec3(1.,.78,.16):m==2?vec3(1.,.62,.72):vec3(.80,1.,.45);
    vec3 k=mix(B,A,ss(.05,.62,r))*(1.-.65*vein); k=mix(k,vec3(.02,.015,.02),rim); vec2 g=vec2(an*7.,0.); k+=vec3(.9)*rim*ss(.20,.08,length(vec2(fract(g.x)-.5,(e-.075)*8.)))*.9;
    k=mix(k,vec3(.86,.84,.80)*(1.-.22*vein-.18*rim),white); float light=(.50+.60*open)*(sd<0.?mix(1.12,1.,open):mix(.55,1.,open)); c=vec4(k*light*.60,ss(0.,.045,e)); }
  float body=1.-length((q-vec2(0.,.02))/vec2(.055,.40)); { float ay=q.y-.36, ax=abs(q.x)-.03-.16*sat(ay*3.); float ant=ss(.022,.008,abs(ax))*step(0.,ay)*ss(.36,.33,ay); if(ant>c.a) c=vec4(mix(vec3(.05,.035,.03),vec3(.6),white),ant); } if(body>0.) c=vec4(mix(vec3(.05,.035,.03),vec3(.6),white)*(.5+.5*body),max(c.a,ss(0.,.3,body))); return c;
}
`;

/* Act 6. The flowers were never flowers. */
act('livewings', 'It Takes Flight', 10, LIVE + LIVE_WING + `
float go(vec2 at){ return 7.6+length(at-vec2(0.,-.05))*5.2+1.3*hc(at*37.); }              // when each one leaves
float H(vec2 p){ float r=length(p-vec2(0.,-.05)), w=T-6.6; return w>0.?.016*sin((r-w*.34)*26.)*exp(-pow((r-w*.34)*5.,2.))*ss(8.,4.,w):0.; }
vec4 over(vec4 a,vec4 b){ return vec4(mix(a.rgb,b.rgb,b.a),a.a+b.a*(1.-a.a)); }
/* Resting on the wall, shoulder to shoulder, until each one's moment. */
vec4 resting(vec2 p){
  vec4 c=vec4(0.); float N=6.6; vec2 q=p*N; vec2 g=floor(q);
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 n=g+vec2(x,y); vec2 at=(n+.5+.42*(vec2(hc(n),hc(n+7.))-.5))/N; float k=hc(n+3.), t=T-go(at); if(t>.62) continue;
    float land=ss(0.,1.,(T-k*3.2)*1.4); float lift=max(t,0.); float sz=(.098+.025*k)*(1.+lift*2.2)*land; vec2 d=p-at-vec2((k-.5)*.35,.22)*lift*lift*2.; d=rot((k-.5)*2.6)*d/max(sz,.01); if(dot(d,d)>2.) continue;
    float rip=exp(-pow((T-5.2-length(at)*1.6)*2.2,2.)); float beat=t>-1.1?.55+.45*cos((T+k*3.)*17.):.84+.16*cos(T*1.4+k*30.)-.62*rip-.30*pow(.5+.5*sin(T*.9+k*50.),12.);
    vec4 w=wings(d,sat(beat),hc(n+11.),0.); w.a*=1.-ss(.30,.60,t); c=over(c,w); }
  return c;
}
/* The flock in the air: three depths, turning together. */
vec4 flock(vec2 p,float dpt,float amt,float white){
  float turn=T*.16*(1.+dpt*.3); vec2 q=rot(turn)*(p-vec2(0.,-.02)); q=q*(3.1+1.7*dpt)+vec2(T*(.55-.1*dpt),.4*sin(T*.5+dpt*2.))+dpt*9.; vec2 g=floor(q); vec4 c=vec4(0.);
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 n=g+vec2(x,y); float k=hc(n+dpt*3.); if(k>amt) continue; float j=hc(n+5.); vec2 d=q-n-.5-.5*vec2(sin(T*1.1+j*30.),cos(T*1.4+j*50.))*.7; float an=-turn+(j-.5)*1.6+.5*sin(T*1.2+j*9.); d=rot(-1.3+an+turn)*d/(.42+.18*hc(n+8.)); if(dot(d,d)>1.9) continue;
    float beat=.52+.48*cos(T*(13.+5.*j)+j*40.); c=over(c,wings(d,beat,hc(n+11.),white)); }
  return c;
}
vec3 design(vec2 uv){
  vec2 p=stageP(uv); T=mod(u_time,24.8); TOP=.03; Skin s=touch(p); vec3 l=lampAt(T,.70); vec3 c=lit(s,vec3(.95,.93,.90),l,.76); float key=.55+.75/(1.+2.2*dot(p-l.xy,p-l.xy));
  if(T<13.5){ vec4 sh=resting(s.q+vec2(-.012,.011)*(1.+3.*ss(7.6,9.,T))); c*=1.-.55*sh.a; }
  float air=ss(8.2,11.8,T)*(1.-ss(18.8,22.6,T))*.62, white=ss(17.6,20.6,T);
  if(air>0.) for(int i=0;i<2;i++){ float d=float(i); vec4 sh=flock(s.q+vec2(-.05,.045)*(1.7-d*.8),d,air,0.); c*=1.-.42*sh.a; }
  if(T<13.5){ vec4 r=resting(p); c=mix(c,r.rgb*key,r.a); }
  if(air>0.) for(int i=2;i>=0;i--){ vec4 f=flock(p,float(i),air,white); c=mix(c,f.rgb*key*(1.15-.14*float(i)),f.a); }
  return film(c*1.25)*melt(uv,.13);
}`);

/* Act 7. One last look, and it goes back to being a wall. */
act('livesleep', 'It Sleeps', 7, LIVE + LIVE_EYE + LIVE_WING + `
float OP;
float lids(){ float o=ss(1.6,3.4,T)*.86; o*=1.-exp(-pow((T-5.3)*7.,2.)); o*=1.-.96*ss(7.7,7.95,T)*(1.-ss(8.35,8.7,T)); return o*(1.-.45*ss(9.2,10.4,T))*(1.-ss(11.2,12.8,T)); }     // opens, blinks, winks, closes
float H(vec2 p){ float br=.5-.5*cos(6.2832*T/4.8), h=exp(-dot(p*vec2(1.3,1.5),p*vec2(1.3,1.5))*2.4)*.050*br*(1.-ss(13.,15.8,T)); float u=ss(.4,2.,T)*(1.-ss(12.6,14.6,T)); if(u>0.) h+=eyeH((p-vec2(0.,.0))/.23,OP)*.23*u; return h; }
vec2 friend(){ float t=T-8.0; vec2 a=mix(vec2(.75,.42),vec2(.315,.13),ss(2.6,4.6,T))+vec2(.02*sin(T*5.),.03*sin(T*3.7))*(1.-ss(4.,4.6,T)); return t<0.?a:a+vec2(.05*sin(t*6.)+.10*t*t,.18*t+.05*t*t); }
vec3 design(vec2 uv){
  vec2 p=stageP(uv); T=mod(u_time,16.8); TOP=.16; OP=lids(); Skin s=touch(p); float lamp=1.-ss(13.0,15.9,T); vec3 l=lampAt(T,.70); vec3 c=lit(s,vec3(.95,.93,.90),l,.76)*lamp;
  vec2 f=friend(), q=s.q/.23; if(OP>.02&&abs(q.x)<1.&&abs(q.y)<1.){ vec2 look=f/(length(f)+.2)*.40; look=mix(look,vec2(.01*sin(T*7.),-.02),ss(6.3,6.6,T)*(1.-ss(8.0,8.2,T))+ss(9.6,10.,T)); vec3 b=eyeball(q,OP,look,0.,ss(6.4,7.,T)*.9,vec3(.95,.42,.05),vec3(1.,.75,.20)); c=mix(c,b*lamp,gape(q,OP,.014)); }
  float beat=T<4.6||T>8.?.52+.48*cos(T*24.):.60+.38*cos(T*2.6); vec2 d=rot(-.5+.25*sin(T*.8))*(p-f)/.085, d2=rot(-.5+.25*sin(T*.8))*(p-f+vec2(-.012,.012)*(T<4.6||T>8.?3.:1.))/.085; vec4 sh=wings(d2,beat,.1,0.); c*=1.-.5*sh.a; vec4 w=wings(d,beat,.1,0.); c=mix(c,w.rgb*1.05*lamp,w.a);
  return film(c*1.25)*melt(uv,.13);
}`);

const LIVING = [
  { key: 'livebreath', name: 'It breathes', bars: 10, from: 0, fade: 0 },
  { key: 'liveunder', name: 'Something moves', bars: 10, from: 0, fade: 1.6 },
  { key: 'livereach', name: 'It reaches out', bars: 10, from: 0, fade: 1.2 },
  { key: 'liveeyes', name: 'It opens its eyes', bars: 10, from: 0, fade: 0.4 },
  { key: 'livebloom', name: 'It blooms', bars: 12, from: 0, fade: 0.6 },
  { key: 'livewings', name: 'It takes flight', bars: 10, from: 0, fade: 2.4 },
  { key: 'livesleep', name: 'It sleeps', bars: 7, from: 0, fade: 0.6 }
];
/* Every show there is. A show that is playing names its own by number, and none means the first. */
const SHOWS = [
  { name: 'The wall breaks open', acts: SHOW },
  { name: 'The wall comes alive', acts: LIVING }
];
const showSet = h => (SHOWS[(h && h.set) || 0] || SHOWS[0]).acts;
{ let b = 0; for (const a of LIVING) { a.at = b * 2.4; a.len = a.bars * 2.4; b += a.bars; } LIVING.total = b * 2.4; }
