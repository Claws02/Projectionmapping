/* ============================ 0. THE WALL AND ITS ROOMS ============================
   One bare plaster wall made of shards. A shard is either home, falling, gone, or flying back, worked out from the
   list of holes alone, so nothing has to be remembered between frames. Behind it, six deep rooms.
   The game hands over its state in u_g, rows of four numbers. What each row means is written once, in wallPack().
   Space: x right, y up, z into the wall. z = 0 is the wall, and its height is 1. */
const BRK_WALL = SHOW_LIB + `
uniform vec4 u_g[36]; uniform sampler2D u_ink;
const float VD=1.3, TH=.10, SN=13.;              // viewer to wall, thickness of the wall, shards per wall height
const vec2 CAST=vec2(.36,-.29);                  // which way a shadow falls, per unit in front of the wall
vec3 AMB, FOG; float FOGK;
vec2 E, HALF; float GT;                          // the eye, half the wall, the game's clock
vec3 nd3(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.),d=30.*f*f*(f*(f-2.)+1.); float a=hc(i),b=hc(i+vec2(1,0)),c=hc(i+vec2(0,1)),e=hc(i+vec2(1,1)); return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+e)*u.x*u.y,d*(vec2(b-a,c-a)+(a-b-c+e)*u.yx)); }
vec3 grain(vec2 p){ mat2 A=mat2(.8,.6,-.6,.8),B=mat2(.28,.96,-.96,.28),C=mat2(-.6,.8,-.8,-.6); vec3 a=nd3(A*p*8.),b=nd3(B*p*19.),c=nd3(C*p*47.); return vec3(a.x*.52+b.x*.30+c.x*.18,a.yz*A*4.16+b.yz*B*5.7+c.yz*C*8.46); }
float box2(vec2 p,vec2 b){ vec2 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,q.y),0.); }
float box3(vec3 p,vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
float every(float x,float s){ return x-s*floor(x/s+.5); }
float rod(vec3 p,vec3 a,vec3 b,float r){ vec3 u=p-a,v=b-a; return length(u-v*sat(dot(u,v)/dot(v,v)))-r; }
vec2 near(vec2 a,vec2 b){ return a.x<b.x?a:b; }
vec2 inkAt(vec2 q){ float k=max(1.,1.2/u_aspect); return vec2(q.x/(u_aspect*k)+.5,.5-q.y/k); }

/* ---- shards ---- */
struct Shard{ vec2 g, s, s2; float e; };         // which one, its middle, its neighbour's middle, distance to the crack
Shard shardAt(vec2 q){
  vec2 c=floor(q); float d1=9.,d2=9.; Shard r; r.g=c; r.s=c; r.s2=c;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=c+vec2(x,y), s=g+.5+.80*(vec2(hc(g),hc(g+31.7))-.5), v=q-s; float d=dot(v,v);
    if(d<d1){ d2=d1; r.s2=r.s; d1=d; r.g=g; r.s=s; } else if(d<d2){ d2=d; r.s2=s; } }
  r.e=dot(.5*(r.s+r.s2)-q,normalize(r.s2-r.s+1e-5)); return r;
}
vec2 rough(vec2 p){ return (p+.011*(vec2(noise(p*31.),noise(p*31.+7.))-.5)+.004*(vec2(noise(p*97.),noise(p*97.+5.))-.5))*SN; }
/* 0 = in place, 1 = gone. s is the middle of a shard, in wall units. */
float away(vec2 s){
  float e=0., k=hc(floor(s*211.));
  for(int i=0;i<8;i++){ vec4 a=u_g[8+i]; if(a.z<=0.) continue; vec4 b=u_g[16+i]; float d=length(s-a.xy)*(1.+.26*(k-.5)); if(d>a.z+.05) continue;
    float home=sat((a.z-d)/.024+1.), fall=d<b.x?1.:sat((a.w-(d-b.x)*.55-k*.06)*5.5); e=max(e,home*fall); }
  vec2 m=HALF-abs(s); if(u_g[33].z<.5&&HALF.y-abs(s.y)<HALF.y*.35) return 0.; return min(m.x,m.y)<.055+.05*k?0.:e;      // a frame of wall always stays, and so do the bands with the lettering
}
bool solid(vec2 p,out vec2 mid){ Shard c=shardAt(rough(p)); mid=c.s/SN; return away(mid)<.5; }

/* ---- treasure ---- */
vec3 tintOf(float k){ return k<1.5?vec3(1.,.66,.22):k<2.5?vec3(1.,.74,.30):k<3.5?vec3(1.,.56,.18):k<4.5?vec3(.35,.90,1.):k<5.5?vec3(1.,.50,.62):k<6.5?vec3(.35,1.,.50):vec3(1.,.10,.05); }
float thing(vec3 q,float k){
  if(k<1.5){ float r=length(q.xz), y=q.y;                          // a goblet
    float cup=max(abs(length(vec2(r,y-.045))-.040)-.005,y-.050); float stem=max(r-.008-.010*ss(.02,-.055,y),abs(y+.025)-.035); float foot=max(r-.032,abs(y+.060)-.005); return min(cup,min(stem,foot))*.8; }
  if(k<2.5){ vec2 a=vec2(length(q.xy-vec2(0.,.045))-.024,q.z); float d=length(a)-.0075; d=min(d,box3(q-vec3(0.,-.022,0.),vec3(.0065,.046,.006))); return min(d,box3(q-vec3(.017,-.050,0.),vec3(.015,.013,.005))); }   // a key
  if(k<3.5){ float a=atan(q.y,q.x), r=length(q.xy); float t=r-.050-.008*ss(-.3,.3,cos(a*9.)); return max(max(t,.022-r),abs(q.z)-.011)*.8; }     // a cog
  if(k<4.5){ q=abs(q); return max(max(dot(q,vec3(.72,.38,.58)),dot(q,vec3(.38,.38,.84)))-.036,q.y-.082); }     // a crystal
  if(k<5.5){ vec3 a=vec3(abs(q.x),q.y,q.z); float d=length(vec3(a.x*.94,a.y-.55*a.x-.004+.30*a.x*a.x,q.z*1.15))-.048; return d*.72; }           // a heart
  if(k<6.5){ float a=atan(q.x,q.y), r=length(q.xy); a=abs(mod(a+.6283,1.2566)-.6283); vec2 v=r*vec2(sin(a),cos(a)); float d=dot(v-vec2(0.,.070),normalize(vec2(1.,.50))); return max(d+abs(q.z)*.9,abs(q.z)-.026)*.75; }   // a star
  float r=length(q); vec3 a=abs(q)/max(r,1e-4); float m=max(max(dot(a,vec3(.577)),max(a.x,max(a.y,a.z))),max(max(a.x+a.y,a.y+a.z),a.x+a.z)*.7071); float d=r-.030-.048*pow(sat((m-.90)/.10),2.2); return d*.42;             // the snapper: a dark ball, all spikes
}
/* Front of a thing at c along a ray, or -99. Works in front of the wall too. */
float meet(vec3 ro,vec3 rd,vec3 c,float k,float spin,float size,out vec3 n){
  n=vec3(0.); vec3 o=ro-c; float b=dot(o,rd), h=b*b-dot(o,o)+.0110*size*size; if(h<0.) return -99.; h=sqrt(h); float t=-b-h, e=-b+h;
  mat2 R=rot(spin), Q=rot(.32); vec3 a=o,d=rd; a.xz=R*a.xz; d.xz=R*d.xz; a.yz=Q*a.yz; d.yz=Q*d.yz; a/=size;
  for(int i=0;i<34;i++){ float m=thing(a+d*(t/size),k)*size; if(m<.0009){ vec3 p=a+d*(t/size); vec2 u=vec2(1.,-1.); float g=.0016; n=normalize(u.xyy*thing(p+u.xyy*g,k)+u.yyx*thing(p+u.yyx*g,k)+u.yxy*thing(p+u.yxy*g,k)+u.xxx*thing(p+u.xxx*g,k)); n.yz=n.yz*Q; n.xz=n.xz*R; return t; } t+=m; if(t>e) break; }
  return -99.;
}
vec3 gild(vec3 n,vec3 rd,float k,float hot){
  if(k>6.5){ float f=pow(1.-sat(-dot(n,rd)),1.5); vec3 q=reflect(rd,n); return vec3(.030,.012,.016)+vec3(1.,.07,.03)*(f*f*1.1+.13*hot)+vec3(1.,.8,.7)*pow(sat(dot(q,normalize(vec3(-.6,.6,-.55)))),18.)*.8; }
  vec3 c=tintOf(k), r=reflect(rd,n); float sky=ss(-.2,.9,r.y)*.9+.25*ss(.2,.9,-r.x)+pow(sat(dot(r,normalize(vec3(-.6,.6,-.55)))),24.)*3.5, rim=pow(1.-sat(-dot(n,rd)),3.);
  return c*c*(.16+.95*sky)+c*rim*.9+c*hot*(.35+.5*sat(-dot(n,rd)));
}
`;
/* Every room says: map (distance, material), look (its own colour, and what glows), light (its own lamps), beyond (past the last wall).
   20_picture.js puts it together and adds the Thing. */
const BRK_ROOM = `
vec3 leadOf(int i,out float on){ vec4 a=u_g[24+i], b=u_g[28+i]; on=a.w>.5?b.y:0.; return a.xyz; }
vec3 room(vec3 ro,vec3 rd,out float far){
  float t=.02, id=0.; vec2 h; for(int i=0;i<STEPS;i++){ h=map(ro+rd*t); if(h.x<.0012*t+.0006){ id=h.y; break; } t+=h.x; if(t>FARZ) break; }
  far=t; vec3 c=beyond(rd);
  if(id>0.){
    vec3 p=ro+rd*t; vec2 e=vec2(1.,-1.); float g=.0016+.0010*t; vec3 n=normalize(e.xyy*map(p+e.xyy*g).x+e.yyx*map(p+e.yyx*g).x+e.yxy*map(p+e.yxy*g).x+e.xxx*map(p+e.xxx*g).x+1e-7);
    vec3 em=vec3(0.), al=look(p,n,rd,id,t,em); float ao=sat(map(p+n*.07).x/.07)*.5+.5*sat(map(p+n*.30).x/.30);
    vec3 l=AMB*(.75+.45*n.y)*ao+light(p,n)*(.45+.55*ao);
    for(int i=0;i<4;i++){ float on; vec3 q=leadOf(i,on)-p; if(on<=0.) continue; float r=dot(q,q); l+=tintOf(u_g[24+i].w)*on*.055*max(dot(n,q)/sqrt(r),0.)/(.02+r); }
    vec4 w=u_g[4]; if(u_g[5].x>.5){ vec3 q=w.xyz-vec3(0.,0.,.05)-p; float r=dot(q,q); l+=vec3(.75,.90,1.)*.16*(.25+.75*max(dot(n,q)/sqrt(r),0.))/(.05+r); }
    c=mix(FOG,al*l+em,exp(-t*t*FOGK));
  }
  return c+glow(ro,rd,t);
}
float hammerAt(vec2 p,float soft){                                  // the head sits at 0,0 and the handle runs down to the right
  vec2 h=p; float d=box2(h,vec2(.058,.026))-.004; d=min(d,box2(h-vec2(.050,0.),vec2(.010,.033))); vec2 a=vec2(.0,-.01), b=vec2(.030,-.34), u=p-a, v=b-a; d=min(d,length(u-v*sat(dot(u,v)/dot(v,v)))-.0095); return ss(soft,-soft,d);
}
/* chips and dust from the last blow, some of them coming your way */
vec3 rubble(vec3 c,vec2 p,bool wall){
  vec4 b=u_g[32]; if(b.z<1.5&&b.w>0.){ float T=b.z;
    for(int i=0;i<14;i++){ float j=float(i), x=h1(j+b.x*31.), y=h1(j+17.+b.y*23.), z=h1(j+41.); float an=x*6.2832; vec3 P=vec3(b.xy+vec2(cos(an),sin(an)+.35)*(.10+.42*y)*T*b.w+vec2(0.,-.95*T*T),-(.15+1.1*z*z)*T*b.w); if(P.z<-.95) continue; float zoom=VD/(VD+P.z); vec2 m=E+(P.xy-E)*zoom; float size=(.006+.016*h1(j+5.))*zoom*b.w;
      vec2 sd=p-P.xy+P.z*CAST; c*=1.-.42*ss(size*1.7+.02*-P.z,size*.3,length(sd))*(wall?1.:0.)*ss(1.4,.9,T);
      vec2 d=rot(an+T*(9.*x-4.))*(p-m); if(dot(d,d)>size*size*9.) continue; float tip=.35+.65*abs(cos(T*(7.+9.*y)+j)); d.y/=tip; float f=-9.; for(int n=0;n<5;n++){ float w=float(n)*1.2566+.7*h1(j*3.+float(n)); f=max(f,dot(d,vec2(cos(w),sin(w)))-size*(.62+.38*h1(j+float(n)*7.))); } c=mix(c,vec3(.80,.76,.70)*(.30+.55*tip),ss(.0015,-.0015,f)*ss(1.45,1.1,T)); }
    float D=length(p-b.xy), puff=exp(-T*2.6)*ss(0.,.04,T)*exp(-D*D/(.010+.055*T))*b.w; puff*=.35+.9*fbm(p*9.+vec2(b.x*7.,-T*1.2)); c=mix(c,vec3(.72,.68,.62),sat(puff*.75)); }
  return c;
}
`;
const wallRoom = (n, name, code) => { D['brk' + n] = { name, room: code }; };

/* 1. A lamp-lit hall that runs far past the wall. */
wallRoom(0, 'The Long Hall', `
const int STEPS=54; const float FARZ=19.;
void begin(){ AMB=vec3(.030,.045,.085); FOG=vec3(.030,.075,.19); FOGK=.0060; }
vec2 map(vec3 p){
  float z=mod(p.z,3.)-1.5, x=abs(p.x), f=x-1.5;
  float d=length(vec2(f,z))-.17; d=min(d,max(max(abs(f),abs(z))-.26,min(abs(p.y+.86)-.10,abs(p.y-.62)-.08)));
  float zz=1.5-abs(z), open=p.y<.7?1.27-zz:1.27-length(vec2(zz,p.y-.7)); float arc=max(max(max(abs(f)-.17,open),.62-p.y),p.y-3.);
  float vy=p.y-1.35, roof=vy>0.?1.80-.09*ss(.2,.14,abs(z))-length(vec2(p.x,vy)):9.; roof=x>1.75?2.3-p.y+.2:roof;
  return vec2(min(min(d,min(arc,roof)),min(2.9-x,p.y+.94)),1.);
}
vec3 lampP(float k){ return vec3(.0,.62,k*3.); }
vec3 look(vec3 p,vec3 n,vec3 rd,float id,float t,inout vec3 em){
  float z=mod(p.z,3.)-1.5; vec3 al=vec3(.74,.70,.64)*(.70+.35*noise(p.xy*6.+p.z*3.));
  if(p.y<-.92){ float k=mod(floor(p.x*1.6)+floor(p.z*1.6),2.); al=mix(vec3(.10,.09,.10),vec3(.62,.58,.52),k); vec3 r=reflect(rd,n); for(int i=1;i<5;i++){ vec3 q=lampP(float(i))-p; float b=max(dot(q,r),0.); em+=vec3(1.,.60,.26)*.010/(dot(q-r*b,q-r*b)+.03); } }
  float w=ss(2.80,2.88,abs(p.x))*ss(1.3,1.24,abs(p.y-.4))*ss(.75,.71,abs(z)); w*=.12+.88*ss(.03,.05,abs(abs(z)-.36)); em+=mix(vec3(.05,.16,.55),vec3(.45,.62,1.),ss(-.9,1.6,p.y))*.75*w;
  return al;
}
vec3 light(vec3 p,vec3 n){ vec3 c=vec3(.05,.14,.38)*max(sign(p.x)*n.x,0.)*.6; float k=floor(p.z/3.+.5); for(int i=-1;i<2;i++){ if(k+float(i)<.5) continue; vec3 q=lampP(k+float(i))-p; float r=dot(q,q); c+=vec3(1.,.58,.27)*1.35*max(dot(n,q)/sqrt(r),0.)/(.25+r); } return c; }
vec3 beyond(vec3 rd){ return FOG; }
vec3 glow(vec3 ro,vec3 rd,float t){ vec3 c=vec3(0.); for(int i=1;i<6;i++){ vec3 l=lampP(float(i)); float b=dot(l-ro,rd); if(b<t+.1){ float d=length(ro+rd*b-l); c+=vec3(1.,.62,.28)*(ss(.050,.036,d)*1.4+.0016/(d*d+.0012)+.016/(d+.12))*exp(-b*.10); } } return c; }
`);

/* 2. Shelves without end, and somebody left the lamps on. */
wallRoom(1, 'The Endless Library', `
const int STEPS=50; const float FARZ=17.;
void begin(){ AMB=vec3(.060,.048,.040); FOG=vec3(.075,.042,.022); FOGK=.0070; }
float shelfD(vec3 p,out float id){
  float x=abs(p.x)-1.32, y=every(p.y+.02,.40), z=every(p.z-.55,1.10); id=2.;
  float back=.26-x, d=back; float board=box2(vec2(x-.16,y),vec2(.16,.014)), post=box2(vec2(x-.15,z),vec2(.17,.035)); if(board<d){ d=board; id=3.; } if(post<d){ d=post; id=3.; }
  float b=floor(p.z*17.), h=hc(vec2(b,floor((p.y+.02)/.40+.5)+sign(p.x)*7.)); float top=-.20+.24+.11*h; float yy=p.y+.02-.40*floor((p.y+.02)/.40+.5); yy=yy<0.?yy+.40:yy; float bk=max(.05+.05*h-x,yy-top-.02); if(h<.93&&bk<d){ d=bk; id=1.; }
  return d*.62;
}
vec2 map(vec3 p){
  float id; float d=shelfD(p,id); vec2 r=vec2(d,id);
  r=near(r,vec2(p.y+.90,4.)); r=near(r,vec2(2.6-p.y,3.));
  float g=mod(p.z-3.1,3.6)-1.8; if(p.z>2.7) r=near(r,vec2(min(box2(vec2(g,p.y+.05),vec2(.13,.020)),min(box2(vec2(g+.12,p.y-.19),vec2(.009,.009)),box2(vec2(g+.12,p.y-.08),vec2(.006,.006)))),3.));            // bridges between the shelves
  vec3 q=p-vec3(-1.13,-.25,1.95); q.xy=rot(.16)*q.xy; float l=min(box2(vec2(abs(q.z)-.13,q.x),vec2(.012,.016)),box2(vec2(q.x,every(q.y,.16)),vec2(.010))+max(0.,abs(q.z)-.13)); r=near(r,vec2(l,5.));      // a ladder
  return near(r,vec2(FARZ-1.-p.z,6.));
}
vec3 lampP(float k){ return vec3(0.,.52+.05*sin(k*4.),k*1.9+.4); }
vec3 look(vec3 p,vec3 n,vec3 rd,float id,float t,inout vec3 em){
  if(id<1.5){ float b=floor(p.z*17.), r=floor((p.y+.02)/.40+.5)+sign(p.x)*7.; float h=hc(vec2(b,r+3.)), k=hc(vec2(b,r+9.)); vec3 c=h<.3?vec3(.42,.07,.05):h<.55?vec3(.07,.20,.13):h<.75?vec3(.08,.12,.28):h<.9?vec3(.45,.30,.12):vec3(.60,.52,.40); float f=fract(p.z*17.); c*=.45+.75*ss(0.,.22,f)*ss(1.,.78,f); float y=fract((p.y+.02)/.40); c+=vec3(.75,.52,.20)*.55*step(.35,k)*ss(.012,.006,abs(abs(y-.36)-.09)); return c; }
  if(id<2.5) return vec3(.05,.03,.02);
  if(id<3.5) return vec3(.30,.16,.075)*(.65+.6*noise(vec2(p.z*3.+p.y*40.,p.x*30.)));
  if(id<4.5){ float w=ss(.62,.60,abs(p.x)); vec2 u=vec2(p.x*3.,p.z*1.5); vec3 rug=mix(vec3(.42,.05,.05),vec3(.55,.34,.10),ss(.05,.03,abs(abs(p.x)-.52))+ss(.10,.06,abs(abs(every(p.z,.9))+abs(p.x)-.30))*.7); return mix(vec3(.17,.085,.04)*(.7+.5*noise(vec2(p.x*30.,p.z*2.))),rug,w); }
  if(id<5.5) return vec3(.50,.32,.15);
  float r=length(p.xy-vec2(0.,.45)); em+=mix(vec3(.45,.60,1.),vec3(.95,.97,1.),ss(1.,.1,r))*2.2*ss(1.05,1.0,r)*(.15+.85*ss(.03,.05,abs(p.x)))*(.15+.85*ss(.03,.05,abs(p.y-.45))); return vec3(.10,.06,.04);
}
vec3 light(vec3 p,vec3 n){ vec3 c=vec3(.20,.28,.50)*max(-n.z*-1.,0.)*.0; float k=floor((p.z-.4)/1.9+.5); for(int i=-1;i<2;i++){ if(k+float(i)<.5) continue; vec3 q=lampP(k+float(i))-p; float r=dot(q,q); c+=vec3(1.,.66,.33)*1.10*max(dot(n,q)/sqrt(r),0.)/(.16+r); } return c; }
vec3 beyond(vec3 rd){ return FOG; }
vec3 glow(vec3 ro,vec3 rd,float t){ vec3 c=vec3(0.); for(int i=1;i<8;i++){ vec3 l=lampP(float(i)); float b=dot(l-ro,rd); if(b<t+.1){ float d=length(ro+rd*b-l); c+=vec3(1.,.72,.38)*(ss(.036,.026,d)*1.3+.0009/(d*d+.0010)+.010/(d+.10))*exp(-b*.12); } }
  for(int i=0;i<5;i++){ float k=float(i); vec3 q=vec3(.8*sin(k*2.4+GT*.10),.7*sin(k*1.7+GT*.07),1.+k*.5); float b=dot(q-ro,rd); if(b<t){ float d=length(ro+rd*b-q); c+=vec3(1.,.8,.5)*.0000030/(d*d+.000010); } } return c; }
`);

/* 3. The works. Gears that truly mesh, and a furnace at the bottom. */
wallRoom(2, 'The Clockworks', `
const int STEPS=56; const float FARZ=11.;
void begin(){ AMB=vec3(.028,.055,.062); FOG=vec3(.014,.040,.046); FOGK=.010; }
float wheel(vec3 p,float r,float n,float a,float h){
  float l=length(p.xy), m=2.*r/n, far=box2(vec2(l,p.z),vec2(r+m,h)); if(far>.10) return far;
  float an=atan(p.y,p.x)-a, s=6.28318/n, k=an-s*floor(an/s+.5); vec2 q=l*vec2(cos(k),sin(k)); float tooth=max(q.x-r-m*.85,(abs(q.y)-m*.72+(q.x-r)*.38)*.93); float rim=max(min(l-r+m*1.1,tooth),r*.93-m*2.6-l);
  s=6.28318/5.; k=an-s*floor(an/s+.5); q=l*vec2(cos(k),sin(k)); float web=max(abs(q.y)-r*(.13-.05*l/r),l-r+m*2.); return min(max(rim,abs(p.z)-h),min(max(web,abs(p.z)-h*.45),max(l-r*.20,abs(p.z)-h*1.7)));
}
float A1,A2,A3,A4;
void turn(){ float c=GT*.55, k=floor(c)+ss(0.,.35,fract(c)); A1=.5236*k*.5; float dir=-.62; A2=dir+3.14159+(24.*(dir-A1)-3.14159)/14.; A3=.9+3.14159+(14.*(.9-A2)-3.14159)/20.; A4=-GT*.06; }
vec2 map(vec3 p){
  turn(); vec2 r=vec2(wheel(p-vec3(-.62,.34,1.55),.48,24.,A1,.06),1.);
  vec3 c2=vec3(-.62,.34,1.55)+vec3(.76*cos(-.62),.76*sin(-.62),0.); r=near(r,vec2(wheel(p-c2,.28,14.,A2,.05),2.));
  vec3 c3=c2+vec3(.68*cos(.9),.68*sin(.9),0.); r=near(r,vec2(wheel(p-c3,.40,20.,A3,.06),1.));
  r=near(r,vec2(wheel(p-vec3(.35,.10,3.9),1.75,56.,A4,.12),2.)); r=near(r,vec2(wheel(p-vec3(-1.5,-.7,2.9),.90,36.,-A4*1.6,.09),1.));
  float sw=.34*sin(GT*1.7275); vec3 q=p-vec3(.15,1.6,2.55); q.xy=rot(sw)*q.xy; float l=length(q.xy-vec2(0.,-2.0)); r=near(r,vec2(min(box2(vec2(l,q.z),vec2(.24,.028))-.01,box3(q+vec3(0.,.95,0.),vec3(.016,.95,.012))),4.));      // the pendulum
  r=near(r,vec2(min(length(p.xz-vec2(-.62,1.72))-.0+.0+max(0.,abs(p.y-.34)-.03),9.),3.));
  vec2 w=abs(p.xy)-vec2(2.1,1.45); float wall=-max(w.x,w.y); float rib=max(wall-.16,abs(every(p.z-.6,1.2))-.10); float pipe=length(vec2(abs(p.x)-1.80,p.y-.95))-.10-.03*step(abs(every(p.z,.7)),.06); r=near(r,vec2(min(min(wall,rib),pipe),3.));
  return near(r,vec2(FARZ-3.5-p.z,3.));
}
vec3 look(vec3 p,vec3 n,vec3 rd,float id,float t,inout vec3 em){
  vec3 r=reflect(rd,n); float sky=ss(.1,.9,r.y-.3*r.z), low=ss(.1,.9,-r.y); vec3 b=id<1.5?vec3(.62,.38,.14):id<2.5?vec3(.30,.36,.40):id<3.5?vec3(.13,.16,.17):vec3(.85,.62,.24); b*=.70+.45*noise(p.xy*14.+p.z*6.);
  if(id<2.5||id>3.5) em+=b*(vec3(.55,.80,.85)*sky*.75+vec3(1.,.40,.08)*low*.9)*exp(-.05*t*t);
  if(id>2.5&&id<3.5&&n.z<-.5&&p.z<7.){ float d=length(vec2(every(p.x,.6),every(p.y,.6))); em+=vec3(.2,1.,.85)*ss(.030,.018,d)*(.6+.6*sin(GT*2.+p.z*2.)); }
  return b;
}
vec3 light(vec3 p,vec3 n){ vec3 q=vec3(-.7,1.35,.7)-p; float r=dot(q,q); vec3 c=vec3(.60,.86,.92)*1.7*max(dot(n,q)/sqrt(r),0.)/(.35+r); q=vec3(.3,-1.6,2.9)-p; r=dot(q,q); c+=vec3(1.,.36,.06)*(2.4+.3*sin(GT*7.)*sin(GT*3.1))*max(dot(n,q)/sqrt(r),0.)/(.30+r); q=vec3(.4,.2,6.4)-p; r=dot(q,q); return c+vec3(.10,.75,.70)*1.6*max(dot(n,q)/sqrt(r),0.)/(.4+r); }
vec3 beyond(vec3 rd){ return FOG; }
vec3 glow(vec3 ro,vec3 rd,float t){ vec3 c=vec3(0.), l=vec3(.3,-1.6,2.9); float b=dot(l-ro,rd); if(b<t+.6){ float d=length(ro+rd*b-l); c+=vec3(1.,.36,.06)*.075/(d+.12)*ss(1.8,.2,d); } l=vec3(.4,.2,6.4); b=dot(l-ro,rd); { float d=length(ro+rd*min(b,t)-l); c+=vec3(.10,.70,.62)*.05/(d*d+.12); }
  for(int i=0;i<7;i++){ float k=float(i), u=fract(GT*(.16+.03*k)+k*.37); vec3 q=vec3(.3+1.1*sin(k*2.2+u*3.),-1.4+2.6*u,1.4+.35*k); b=dot(q-ro,rd); if(b<t){ float d=length(ro+rd*b-q); c+=vec3(1.,.5,.12)*.0000060*(1.-u)/(d*d+.000008); } } return c; }
`);

/* 4. A cave that glows by itself. */
wallRoom(3, 'The Crystal Deep', `
const int STEPS=46; const float FARZ=10.;
float carve(vec3 p){ float d=9.; for(int i=0;i<4;i++){ vec4 a=u_g[24+i]; if(a.w>.5) d=min(d,rod(p,a.xyz,vec3(E+(a.xy-E)*VD/(VD+a.z),0.),.105)); } return -d; }      // nothing grows in the way of a treasure
void begin(){ AMB=vec3(.040,.026,.085); FOG=vec3(.050,.022,.130); FOGK=.013; }
vec3 hueC(float h){ return h<.4?vec3(.25,.85,1.):h<.75?vec3(.72,.30,1.):vec3(1.,.36,.72); }
float spike(vec3 q,float r,float h){ float a=atan(q.z,q.x), s=1.0472; a-=s*floor(a/s+.5); float x=length(q.xz)*cos(a); return max(x-r,(x*.86+(q.y-h)*.50))*.9; }
vec2 bend(float z){ return vec2(.34*sin(z*.55)-.10,.14*sin(z*.8+1.))*ss(.2,3.,z); }
vec4 cry(vec3 p,out float hue){                          // two crowns of crystals per stretch of tunnel
  float cz=floor(p.z/1.05+.5), z=p.z-cz*1.05; vec2 v=p.xy-bend(p.z); float s=6.28318/6., a=atan(v.y,v.x)+cz*1.3, id=floor(a/s+.5); a-=id*s; float k=hc(vec2(cz+3.,mod(id+12.,6.)+1.)); hue=hc(vec2(cz+9.,mod(id+12.,6.)+4.));
  float R=1.28+.18*sin(cz*2.7); vec3 q=vec3(length(v)*sin(a)+.10*(k-.5),R+.06-length(v)*cos(a),z+.45*(hue-.5)); q.xy=rot((k-.5)*1.1)*q.xy; q.yz=rot((hue-.5)*.9)*q.yz; float on=cz<.5?0.:1.; return vec4(q,on*(.45+.75*k)); }
vec2 map(vec3 p){
  vec2 v=p.xy-bend(p.z); float cave=1.30-length(v*vec2(.86,1.12)); if(cave>.42) cave=(cave-.17)*.78; else cave=(cave+sin(p.x*3.1+p.z*1.3)*sin(p.y*3.7-p.z*.9)*.10+sin(p.z*2.3+p.y*5.)*sin(p.x*6.1)*.045+.022*sin(p.x*15.+p.y*4.)*sin(p.z*13.-p.y*6.))*.72; vec2 r=vec2(cave,1.);
  float hue; vec4 c=cry(p,hue); if(c.w>0.){ float d=spike(c.xyz,.075,c.w); if(d<.30) d=min(d,min(spike(vec3(rot(.45)*c.xy+vec2(.05,0.),c.z),.050,c.w*.62),spike(vec3(c.x,rot(-.5)*c.yz-vec2(0.,.05)),.045,c.w*.55))); else d-=.16; d*=.8; if(d<.02) d=max(d,carve(p)); r=near(r,vec2(d,2.)); }
  return near(r,vec2(p.y+.74+.006*sin(p.x*9.+GT*1.3)*sin(p.z*8.-GT),3.));
}
vec3 look(vec3 p,vec3 n,vec3 rd,float id,float t,inout vec3 em){
  if(id<1.5) return vec3(.36,.30,.46)*(.55+.7*noise(p.xy*9.+p.z*5.));
  if(id<2.5){ float h; vec4 c=cry(p,h); vec3 u=hueC(h); float f=pow(1.-sat(-dot(n,rd)),2.), up=sat(c.y/max(c.w,.1)); em+=u*(.16+.75*up*up+.55*f)*(.80+.25*sin(GT*1.1+h*20.))+vec3(1.)*pow(sat(dot(reflect(rd,n),normalize(vec3(-.5,.7,-.4)))),20.)*.8; return u*.5; }
  vec3 r=reflect(rd,normalize(n+vec3(.05*sin(p.x*14.+GT*1.4),0.,.05*sin(p.z*17.-GT)))); float d=.02,h=9.; for(int i=0;i<12;i++){ vec3 q=p+vec3(0.,.02,0.)+r*d; float u; vec4 c=cry(q,u); h=c.w>0.?spike(c.xyz,.075,c.w):.3; if(h<.02){ em+=hueC(u)*.42*exp(-d*.5); break; } d+=clamp(h,.07,.45); } em+=FOG*.35; return vec3(.02,.02,.05);
}
vec3 light(vec3 p,vec3 n){ float k=floor(p.z/1.05+.5); vec3 c=vec3(0.); for(int i=0;i<2;i++){ float z=(k+float(i)*sign(p.z-k*1.05+1e-4))*1.05; if(z<.5) continue; float h=hc(vec2(z,2.)); vec3 q=vec3(bend(z)+vec2(cos(h*20.),sin(h*20.))*.75,z)-p; float r=dot(q,q); c+=hueC(hc(vec2(z,5.)))*.75*max(dot(n,q)/sqrt(r),.12)/(.18+r); } return c; }
vec3 beyond(vec3 rd){ return FOG*1.6; }
vec3 glow(vec3 ro,vec3 rd,float t){ vec3 c=vec3(0.); for(int i=0;i<9;i++){ float k=float(i); vec3 q=vec3(.75*sin(k*2.4+GT*.21),-.1+.5*sin(k*1.7+GT*.17),.7+k*.42); float b=dot(q-ro,rd); if(b<t){ float d=length(ro+rd*b-q); c+=hueC(h1(k))*(.0000075/(d*d+.000010)+.0006/(d+.03))*(.5+.5*sin(GT*1.6+k*2.)); } } vec3 l=vec3(bend(8.),8.2); float d=length(ro+rd*min(dot(l-ro,rd),t)-l); return c+vec3(.45,.40,1.)*.10/(d*d+.25); }
`);

/* 5. The wall was on the outside of a very tall building. */
wallRoom(4, 'Above the City', `
const int STEPS=70; const float FARZ=34.;
void begin(){ AMB=vec3(.030,.040,.085); FOG=vec3(.095,.060,.150); FOGK=.0024; }
float tall(vec2 c){ float h=hc(c+3.7), far=ss(3.,14.,c.y); return (abs(c.x+.5)<1.&&c.y<4.)?-1.9-h*.8:-1.7+(1.15+1.3*far)*h*h*1.6+(h>.86?1.0:0.); }
float slim(vec2 c){ return .34+.10*hc(c+8.1); }
vec2 map(vec3 p){
  vec2 g=p.xz-vec2(0.,1.1), c=floor(g), f=g-c-.5; float h=tall(c), w=slim(c); float d=box3(vec3(f.x,p.y-h+4.,f.y),vec3(w,4.,w)); d=min(d,box3(vec3(f.x,p.y-h-.10,f.y),vec3(w*.55,.10,w*.55))); d=min(d,box3(vec3(f.x-.08,p.y-h-.28,f.y),vec3(.008,.30,.008)));
  vec2 m=.5-abs(f); float gap=min(m.x,m.y)+.10; return near(vec2(min(d,gap),1.),vec2(p.y+3.1,2.));
}
vec3 look(vec3 p,vec3 n,vec3 rd,float id,float t,inout vec3 em){
  if(id>1.5){ vec2 g=p.xz-vec2(0.,1.1), f=abs(fract(g)-.5); float road=ss(.40,.44,max(f.x,f.y)); float run=f.x>f.y?g.y*3.+GT*(fract(g.x)<.5?1.3:-1.3):g.x*3.+GT*(fract(g.y)<.5?1.1:-1.1); float car=ss(.72,.95,sin(run*6.283)*.5+.5*hash(vec2(floor(run),1.))+.3); em+=road*(vec3(1.,.55,.20)*.55+mix(vec3(1.,.9,.7),vec3(1.,.12,.05),step(.5,fract(f.x>f.y?g.x:g.y)))*car*1.6); return vec3(.03); }
  vec2 c=floor(p.xz-vec2(0.,1.1)); float k=hc(c+1.3); vec2 u=abs(n.x)>.5?vec2(p.z,p.y):vec2(p.x,p.y); vec3 al=mix(vec3(.10,.12,.18),vec3(.20,.16,.18),k);
  if(abs(n.y)<.5){ vec2 w=u*vec2(11.,13.), i=floor(w), f=abs(fract(w)-.5); float aa=ss(9.,3.,t*.25), pane=ss(.36,.30,f.x)*ss(.33,.27,f.y); float on=step(.58-.20*k,hc(i+c*17.+floor(GT*.05+hc(i)*9.))); vec3 warm=mix(vec3(1.,.70,.34),vec3(.62,.85,1.),step(.72,hc(i*.37+c))); em+=warm*mix(.16,pane*on*.85,aa); if(k>.80){ float s=ss(.05,.0,abs(abs(u.x-floor(u.x)-.5)-.30)); em+=mix(vec3(1.,.10,.45),vec3(.05,.8,1.),step(.9,k))*s*.8; } }
  if(p.y>tall(c)+.52) em+=vec3(1.,.08,.04)*2.*ss(-.2,.6,sin(GT*2.2+k*20.));
  return al;
}
vec3 light(vec3 p,vec3 n){ return vec3(.55,.60,.95)*.55*max(dot(n,normalize(vec3(-.5,.55,-.35))),0.)+vec3(1.,.42,.16)*.55*ss(-1.6,-3.1,p.y); }
vec3 beyond(vec3 rd){ float y=rd.y; vec3 c=mix(vec3(.42,.17,.24),vec3(.060,.050,.17),ss(-.05,.22,y)); c=mix(c,vec3(.012,.016,.06),ss(.15,.55,y)); vec2 m=rd.xy/rd.z-vec2(-.30,.24); float d=length(m); c+=vec3(1.,.93,.80)*(ss(.074,.070,d)*(.72+.3*noise(m*34.))+.012/(d*d+.03)); vec2 q=rd.xy/rd.z*34., g=floor(q); float s=hc(g); c+=vec3(.8,.9,1.)*step(.93,s)*ss(.12,.0,length(fract(q)-.5))*ss(.05,.3,y)*(.5+.5*sin(GT*2.+s*90.)); return c; }
vec3 glow(vec3 ro,vec3 rd,float t){ vec3 c=vec3(0.); for(int i=0;i<6;i++){ float k=float(i), z=2.2+k*1.3, x=mod(k*1.9+GT*(.35+.08*k)*(mod(k,2.)<.5?1.:-1.),7.)-3.5; vec3 q=vec3(x,-.35+.40*sin(k*2.1)+.03*sin(GT+k),z); float b=dot(q-ro,rd); if(b<t){ float d=length(ro+rd*b-q); c+=(mod(k,2.)<.5?vec3(1.,.85,.6):vec3(1.,.20,.12))*(.000045/(d*d+.00004)+.0008/(d+.03)); } } return c; }
`);

/* 6. There was nothing behind it at all. */
wallRoom(5, 'Nothing But Sky', `
const int STEPS=36; const float FARZ=9.;
void begin(){ AMB=vec3(.020,.024,.045); FOG=vec3(0.); FOGK=.0; }
vec3 rockC(int i,out float r){ float k=float(i); r=.16+.17*h1(k+2.); return vec3((i<3?-1.:1.)*(.62+.42*h1(k+5.))+.05*sin(GT*.2+k),.95*(h1(k+9.)-.5)+.05*sin(GT*.17+k*2.),1.5+.75*k*.8); }
vec2 map(vec3 p){ float d=9.; for(int i=0;i<6;i++){ float r; vec3 q=p-rockC(i,r); float l=length(q); if(l-r>.25){ d=min(d,l-r-.10); continue; } q.xz=rot(GT*.09+float(i))*q.xz; q.xy=rot(GT*.06+float(i)*2.)*q.xy; float b=l-r+r*(.20*sin(q.x*11./(.6+r))*sin(q.y*9.+1.)*sin(q.z*10.)+.09*sin(q.x*29.)*sin(q.y*31.)*sin(q.z*27.)); d=min(d,b*.72); } return vec2(d,1.); }
vec3 look(vec3 p,vec3 n,vec3 rd,float id,float t,inout vec3 em){ return vec3(.42,.38,.36)*(.55+.7*noise(p.xy*21.+p.z*15.)); }
const vec3 SUN=vec3(-.62,.42,-.66);
vec3 light(vec3 p,vec3 n){ return vec3(1.,.90,.74)*1.7*max(dot(n,normalize(SUN)),0.)+vec3(.95,.45,.20)*.16*max(dot(n,normalize(vec3(.3,-.1,1.))),0.); }
float starry(vec2 q,float d){ vec2 g=floor(q), f=fract(q)-.5-.5*(vec2(hc(g),hc(g+7.))-.5); float s=hc(g+3.), r=dot(f,f), m=.10+.90*pow(hc(g+13.),7.); return step(1.-d,s)*m*(ss(.0050,.0008,r)+.0012/(r+.0025)*ss(.055,.0,r)); }
vec3 beyond(vec3 rd){
  vec2 p=rd.xy/rd.z; vec3 c=vec3(0.); float a=fbm(p*1.6+vec2(3.,GT*.004)), b=fbm(p*3.1+a*2.+9.); float lane=exp(-pow((p.y-.55*p.x+.10)*2.3,2.)); c+=(vec3(.30,.09,.42)*a*a*1.3+vec3(.04,.16,.42)*b*b)*(.25+1.1*lane)*.30; c+=vec3(1.,.55,.38)*pow(b,4.)*lane*.8;
  c+=vec3(.85,.92,1.)*starry(p*13.,.40)+vec3(1.,.9,.8)*starry(p*27.+5.,.45)*.6;
  /* the planet, its night side, and the rings with the shadow it throws across them */
  vec2 o=vec2(.33,.15); float R=.27; vec2 q=p-o; float r=length(q); vec3 s=normalize(vec3(-.62,.42,.42)); vec3 ax=normalize(vec3(.30,.93,.0)); vec2 u=rot(.31)*q; float ring=length(vec2(u.x,u.y/.20));
  float band=ss(.35,.365,ring)*ss(.66,.63,ring)*(.35+.65*noise(vec2(ring*46.,1.)))*(1.-.85*ss(.012,.004,abs(ring-.50))); vec3 rc=mix(vec3(.95,.78,.56),vec3(.60,.52,.60),ss(.38,.62,ring))*band; float dark=ss(.0,.10,dot(q,s.xy)+.10)+ss(R*.92,R*1.06,abs(dot(q,vec2(-s.y,s.x))/length(s.xy))); rc*=(.12+.88*sat(dark))*.6;
  vec3 g=c; if(r<R){ vec3 n=vec3(q/R,sqrt(max(0.,1.-r*r/(R*R)))); float l=dot(n,s), y=dot(n,ax); float t=noise(vec2(y*9.+.35*fbm(vec2(atan(n.x,n.z)*2.+GT*.02,y*7.)),2.)); vec3 b2=mix(vec3(.90,.52,.26),vec3(.98,.84,.62),t); b2=mix(b2,vec3(.62,.24,.14),ss(.60,.75,noise(vec2(y*23.,5.)))*.6); g=b2*(.012+.62*ss(-.10,.95,l)); g+=vec3(1.,.6,.35)*pow(1.-n.z,3.)*ss(-.2,.6,l)*.8; g=mix(c,g,ss(R,R-.003,r)); }
  else g+=vec3(1.,.55,.30)*exp(-(r-R)*34.)*ss(-.4,.8,dot(normalize(q),normalize(s.xy)))*.5;
  float front=step(u.y,0.); g=mix(g,rc,band*.86*((r<R)?front:1.)); return g; }
vec3 glow(vec3 ro,vec3 rd,float t){ float k=floor(GT/7.), u=fract(GT/7.)*7.; if(u>.9) return vec3(0.); vec2 p=rd.xy/rd.z, a=vec2(h1(k)*1.2-.9,.5-.3*h1(k+3.)), d=normalize(vec2(.8,-.35)); vec2 q=p-a-d*u*1.3; float x=dot(q,-d), y=abs(dot(q,vec2(-d.y,d.x))); return t<FARZ?vec3(0.):vec3(.8,.92,1.)*ss(.0,.01,x)*exp(-x*9.)*ss(.004,.0,y)*ss(.9,.5,u); }
`);
