'use strict';
// Santa Claims: a Fender Bender City Christmas. Your Insurance Pro, 2026.
const $=i=>document.getElementById(i), R=Math.PI/180, clamp=(v,a,b)=>v<a?a:v>b?b:v, mix=(a,b,t)=>a+(b-a)*t, ease=(r,dt)=>1-Math.exp(-r*dt);
const Q=new URLSearchParams(location.search), CALM=matchMedia('(prefers-reduced-motion:reduce)').matches;
let seed=Q.has('seed')?+Q.get('seed'):(Math.random()*1e9)|0;
const rand=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const rnd=(a,b)=>a+rand()*(b-a), pick=a=>a[rand()*a.length|0], fr=(a,b)=>a+Math.random()*(b-a);
const TOUCH=Q.has('touch')||matchMedia('(hover:none)').matches||navigator.maxTouchPoints>1&&innerWidth<1100;if(TOUCH)$('g').classList.add('touch');

// ---------------------------------------------------------------- maths (column major)
const I=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
const T=(x,y,z)=>{const m=I();m[12]=x;m[13]=y;m[14]=z;return m}, S=(x,y=x,z=x)=>{const m=I();m[0]=x;m[5]=y;m[10]=z;return m};
const RY=a=>{const m=I(),c=Math.cos(a),s=Math.sin(a);m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m};
const RX=a=>{const m=I(),c=Math.cos(a),s=Math.sin(a);m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m};
const RZ=a=>{const m=I(),c=Math.cos(a),s=Math.sin(a);m[0]=c;m[1]=s;m[4]=-s;m[5]=c;return m};
const chain=(...a)=>a.reduce(mul), at=(m,x,y,z)=>[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];
let SHF=0;const persp=(f,as,n,r)=>{const t=1/Math.tan(f/2),m=new Float32Array(16);m[0]=t/as;m[5]=t;m[8]=-SHF;m[10]=(r+n)/(n-r);m[11]=-1;m[14]=2*r*n/(n-r);return m};
const ortho=(s,n,f)=>{const m=I();m[0]=1/s;m[5]=1/s;m[10]=-2/(f-n);m[14]=-(f+n)/(f-n);return m};
const nrm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)}, cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function look(e,t){const z=nrm([e[0]-t[0],e[1]-t[1],e[2]-t[2]]),x=nrm(cross([0,1,0],z)),y=cross(z,x),m=I();for(let i=0;i<3;i++){m[i*4]=x[i];m[i*4+1]=y[i];m[i*4+2]=z[i]}m[12]=-dot(x,e);m[13]=-dot(y,e);m[14]=-dot(z,e);return m}
const lin=h=>[0,2,4].map(i=>(parseInt(h.substr(i,2),16)/255)**2.2);
// a limb from point a to point b, for a mesh that is 1 long along -Z
function strut(a,b){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d);return chain(T(...a),RY(Math.atan2(-d[0],-d[2])),RX(Math.asin(clamp(d[1]/l,-1,1))),S(1,1,l))}

// ---------------------------------------------------------------- graphics card
const cv=$('c'), gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
if(!gl){$('go').textContent='This browser cannot show 3D. Try Chrome or Safari.';throw new Error('no webgl2')}
const FL=!!gl.getExtension('EXT_color_buffer_float'), HF=FL||!!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
const probe=f=>{if(!f)return 0;while(gl.getError());const fb=gl.createFramebuffer(),rb=gl.createRenderbuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,Math.min(4,gl.getParameter(gl.MAX_SAMPLES)),f,16,16);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,rb);const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)==gl.FRAMEBUFFER_COMPLETE&&!gl.getError();gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);gl.deleteRenderbuffer(rb);return ok};
const FMT=[FL&&gl.R11F_G11F_B10F,HF&&gl.RGBA16F].find(probe)||gl.RGBA8, ENC=FMT==gl.RGBA8?'#define ENC\n':'';
function prog(v,f){const mk=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,'#version 300 es\n'+ENC+'precision highp float;precision highp sampler2D;precision highp sampler2DShadow;\n'+s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o)+s.slice(0,300));return o};
 const p=gl.createProgram();gl.attachShader(p,mk(gl.VERTEX_SHADER,v));gl.attachShader(p,mk(gl.FRAGMENT_SHADER,f));['aP','aN','aU','aM'].forEach((n,i)=>gl.bindAttribLocation(p,i,n));gl.bindAttribLocation(p,7,'aT');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
 const u={};for(let i=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)-1;i>=0;i--){const n=gl.getActiveUniform(p,i).name;u[n.replace('[0]','')]=gl.getUniformLocation(p,n)}return{p,u}}
const COM=`uniform vec3 E;uniform vec2 K;uniform float t0;uniform vec3 A0,A1;
vec3 bend(vec3 w){float z=max(E.z-w.z,0.);z*=z;return w+vec3(K.x*z,-K.y*z,0.);}
vec3 put(vec3 c){
#ifdef ENC
return sqrt(max(c,0.)*.4);
#else
return c;
#endif
}
const vec3 HZ=vec3(.115,.105,.33);
vec3 fog(vec3 c,float d,float y){float f=smoothstep(95.,330.,d);f*=1.-.35*smoothstep(8.,60.,y);return mix(c,HZ+A0*.05,f*.93);}`;
const NL=8;
const MAIN=()=>prog(COM+`in vec3 aP;in vec3 aN;in vec2 aU;in mat4 aM;in vec3 aT;uniform mat4 V,L;out vec3 n,t,w;out vec2 u;out vec4 s;out float d;
void main(){vec4 q=aM*vec4(aP,1.);w=q.xyz;n=mat3(aM)*aN;u=aU;t=aT;s=L*vec4(w+normalize(n)*.16,1.);d=distance(w,E);gl_Position=V*vec4(bend(w),1.);}`,
COM+`in vec3 n,t,w;in vec2 u;in vec4 s;in float d;uniform sampler2D X;uniform sampler2DShadow Z;uniform vec3 N;uniform vec4 P[${NL}];uniform vec3 C[${NL}];out vec4 o;
float hs(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec4 x=texture(X,u);vec3 b=mix(t*mix(vec3(1.),x.rgb,.5),x.rgb,x.a)*.95;vec3 m=normalize(n);if(!gl_FrontFacing&&dot(m,E-w)<0.)m=-m;
 if(u.y>=.875){float tw=1.;if(u.x<.5){float h=hs(floor(w*1.3));tw=.78+.42*sin(t0*(2.+3.*h)+h*40.);o=vec4(put(fog(b*b*1.2+b*(1.5*tw),d*.8,w.y)),1.);}else o=vec4(put(fog(b*1.45,d*.85,w.y)),1.);return;}
 float wh=smoothstep(.55,.80,min(b.r,min(b.g,b.b)));b*=1.-.68*wh*mix(.45,1.,smoothstep(5.,1.2,w.y));
 float k=max(dot(m,N),0.),h=0.;vec3 q=s.xyz*.5+.5;q.z-=.0012;
 if(q.x>.01&&q.x<.99&&q.y>.01&&q.y<.99&&q.z<1.){for(int i=0;i<4;i++)h+=texture(Z,q+vec3(vec2(i&1,i>>1)*.0009-.00045,0.));h*=.25;h=mix(h,1.,smoothstep(.4,.49,max(abs(q.x-.5),abs(q.y-.5))));}else h=1.;
 vec3 v=normalize(E-w);float up=m.y*.5+.5;
 vec3 c=mix(vec3(.150,.165,.40),vec3(.21,.28,.62),up)+A0*.10*up+A1*.05*(1.-up);
 c+=vec3(.56,.61,.86)*k*h;
 for(int i=0;i<${NL};i++){vec3 l=P[i].xyz-w;float r=P[i].w,a=max(0.,1.-dot(l,l)/(r*r));c+=C[i]*(a*a*(.3+.7*max(dot(m,normalize(l)),0.)))*(1.+.8*wh);}
 float rim=pow(1.-max(dot(m,v),0.),3.);c+=(vec3(.24,.30,.62)+A0*.12)*rim*(.35+.65*up);
 vec3 r=b*c;
 float sn=wh*smoothstep(.55,.9,m.y)*(1.-smoothstep(25.,95.,d));
 if(sn>0.){float g=hs(floor(w*5.)+floor(v*9.));r+=vec3(.8,.9,1.2)*sn*step(.988,g)*1.6;}
 o=vec4(put(fog(r,d,w.y)),1.);}`);
let main=MAIN();
const shad=prog(`in vec3 aP;in mat4 aM;uniform mat4 V;void main(){gl_Position=V*aM*vec4(aP,1.);}`,`void main(){}`);
const signP=prog(COM+`in vec3 aP;in mat4 aM;in vec4 aR;uniform mat4 V;out vec2 u;out float d;out vec3 w;void main(){w=(aM*vec4(aP.xy,0.,1.)).xyz;u=mix(aR.xy,aR.zw,vec2(aP.x+.5,.5-aP.y));d=distance(w,E);gl_Position=V*vec4(bend(w),1.);}`.replace('in vec4 aR','in vec4 aT').replace(/aR/g,'aT'),COM+`in vec2 u;in float d;in vec3 w;uniform sampler2D X;uniform vec3 LV;out vec4 o;void main(){vec4 x=texture(X,u);if(x.a<.03)discard;vec3 c=pow(x.rgb,vec3(2.2));
if(u.y<LV.x){vec2 g=u*LV.yz/4.5,f=fwidth(g);float k=clamp(1.35-2.2*max(f.x,f.y),0.,1.);vec2 q=abs(fract(g)-.5);float r=fract(u.y/(304./LV.z));
 c*=mix(1.04,.40+.92*smoothstep(.5,.3,max(q.x,q.y)),k);float on=clamp((205.-d)/38.,0.,1.);c=mix(vec3(.012,.02,.06),c,smoothstep(r-.02,r+.02,on*1.08))+vec3(.5,.8,1.3)*smoothstep(.05,.0,abs(r-on*1.08))*step(.001,on)*step(on,.999);
 c*=1.+.10*smoothstep(.12,.0,abs(fract(r-t0*.35)-.5));o=vec4(put(fog(c,d*.55,w.y)),1.);return;}
o=vec4(put(fog(c*1.12,d*.7,w.y))*x.a,x.a);}`);
const spr=prog(COM+`layout(location=0)in vec2 aQ;layout(location=1)in vec4 aA;layout(location=2)in vec4 aB;layout(location=3)in float aK;uniform mat4 V;uniform vec3 X,Y;out vec2 q;out vec4 c;out float k;
void main(){vec3 w=bend(aA.xyz);q=aQ;c=aB;k=aK;float f=1.-smoothstep(150.,330.,distance(w,E))*.8;c*=f;float r=aK>=1.?aK*3.7:0.;vec2 z=mat2(cos(r),sin(r),-sin(r),cos(r))*aQ;gl_Position=V*vec4(w+(X*z.x+Y*z.y)*aA.w,1.);}`,
COM+`in vec2 q;in vec4 c;in float k;out vec4 o;void main(){float r=length(q),a;if(k<1.){a=max(0.,1.-r);a=a*a*(1.+2.*a*a);}else if(k<2.){a=smoothstep(1.,.55,r);}else if(k<3.){float m=max(0.,1.-abs(q.x*q.y)*22.)*max(0.,1.-r);a=m*m*2.2+pow(max(0.,1.-r*2.4),2.);}else{a=step(abs(q.x),.85)*step(abs(q.y),.5);}o=vec4(put(c.rgb)*a,c.a*a);}`);
const flake=prog(COM+`layout(location=0)in vec2 aQ;layout(location=1)in vec4 aS;uniform mat4 V;uniform vec3 X,Y,O,W;out vec2 q;out float a;
void main(){vec3 B=vec3(90.,46.,120.),p=aS.xyz*B+O*vec3(1.)*(.7+.6*aS.w);p.x+=sin(t0*.9+aS.w*40.)*1.6;vec3 c=E+vec3(0.,4.,-52.);p=mod(p-c+B*.5,B)-B*.5+c;vec3 s=p+W*.018;float d=distance(p,E);
 vec4 g=V*vec4(bend(p),1.),h=V*vec4(bend(s),1.);vec2 dr=h.xy/max(h.w,.1)-g.xy/max(g.w,.1);float l=length(dr);vec2 e=l>1e-4?dr/l:vec2(0.,1.);float z=(.055+.09*aS.w);
 vec3 w=mix(p,s,aQ.y*.5+.5)+ (X*(aQ.x*e.y)-Y*(aQ.x*e.x)+(X*e.x+Y*e.y)*aQ.y)*z;q=aQ;a=smoothstep(2.,9.,d)*(1.-smoothstep(70.,112.,d))*(.5+.5*aS.w);gl_Position=V*vec4(bend(w),1.);}`,
COM+`in vec2 q;in float a;out vec4 o;void main(){float r=max(0.,1.-dot(q,q));o=vec4(put(vec3(.72,.80,1.))*r*a,r*a*.7);}`);
const sky=prog(`in vec3 aP;out vec2 q;void main(){q=aP.xy;gl_Position=vec4(aP.xy,.99999,1.);}`,COM+`in vec2 q;uniform mat3 J;uniform vec2 F;uniform float cx,bk,sf;out vec4 o;
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 r=normalize(J*vec3((q-vec2(sf,0.))*F,-1.));float y=r.y+.135,az=(bk==0.?atan(r.x,-r.z):atan(-r.x,r.z)+bk)+cx;
 vec3 c=mix(HZ+A0*.05,vec3(.030,.045,.20),smoothstep(0.,.34,y));c=mix(c,vec3(.010,.016,.085),smoothstep(.3,.95,y));c+=vec3(.42,.17,.30)*exp(-abs(y)*9.)*.42;
 vec2 g=vec2(az*62.,r.y*78.),f=floor(g);float s=h1(f);if(s>.955){vec2 e=fract(g)-.5-(vec2(h1(f+3.),h1(f+7.))-.5)*.6;float tw=.6+.4*sin(t0*(1.+4.*h1(f+1.))+s*90.);c+=vec3(.9,.95,1.2)*smoothstep(.13,.0,length(e))*tw*smoothstep(.05,.3,y)*1.5*(s-.95)*20.;}
 vec2 p=vec2(az*1.9,0.);float a=0.,a2=0.;
 for(int i=0;i<3;i++){float n=float(i),x=p.x*(1.+.45*n)+n*5.3+t0*.018*(1.+n*.6),cu=.30+.13*n+.085*sin(x*1.7+t0*.07+n)+.06*ns(vec2(x*3.1,t0*.1));float ray=.45+.55*ns(vec2(x*17.+t0*.25,n*9.)),k=(y-cu);float v=k>0.?exp(-k*(5.2+n)):exp(k*46.);float m=smoothstep(.22,.75,ns(vec2(x*1.15+t0*.03,n*4.)));a+=v*ray*m*(.95-.2*n);a2+=v*v*ray*m;}
 c+=A0*a*.85+A1*max(a-a2,0.)*1.15;
 vec2 mo=vec2(atan(r.x,-r.z)+.40,r.y-.335);float md=length(mo*vec2(1.,1.06));c=mix(c,vec3(1.35,1.32,1.18)*(.86+.14*ns(mo*46.)),smoothstep(.0545,.0515,md));c+=vec3(.55,.60,.95)*exp(-md*9.)*.42;
 float h=.028+.055*ns(vec2(az*3.2,1.))+.022*ns(vec2(az*11.,4.));float tr=.012*abs(fract(az*42.)-.5)*2.*ns(vec2(floor(az*42.),2.));
 c=mix(c,vec3(.115,.125,.40)+A0*.05,smoothstep(.004,-.004,y-h));
 float h2=-.004+.04*ns(vec2(az*4.4+9.,1.))+tr*2.2;c=mix(c,vec3(.075,.095,.30)+A0*.03,smoothstep(.003,-.003,y-h2));
 c+=(h1(q*917.+fract(t0))-.5)*.006;o=vec4(put(max(c,0.)),1.);}`);
const VQ=`in vec3 aP;out vec2 u;void main(){u=aP.xy*.5+.5;gl_Position=vec4(aP.xy,0.,1.);}`, GET=`
#ifdef ENC
#define G(c) ((c)*(c)*2.5)
#define U(c) sqrt((c)*.4)
#else
#define G(c) (c)
#define U(c) (c)
#endif
`;
const bright=prog(VQ,GET+`in vec2 u;uniform sampler2D X;uniform vec2 D;uniform float th;out vec4 o;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec3 s=G(texture(X,u+(vec2(i&1,i>>1)*2.-1.)*D).rgb);c+=min(s,vec3(6.));}c*=.25;float l=max(c.r,max(c.g,c.b));c*=th>0.?smoothstep(th,th+.8,l):1.;o=vec4(U(c),1.);}`);
const tent=prog(VQ,GET+`in vec2 u;uniform sampler2D X,Y;uniform vec2 D;uniform float am;out vec4 o;void main(){vec3 c=G(texture(X,u).rgb)*4.;c+=G(texture(X,u+vec2(D.x,0.)).rgb)*2.;c+=G(texture(X,u-vec2(D.x,0.)).rgb)*2.;c+=G(texture(X,u+vec2(0.,D.y)).rgb)*2.;c+=G(texture(X,u-vec2(0.,D.y)).rgb)*2.;c+=G(texture(X,u+D).rgb)+G(texture(X,u-D).rgb)+G(texture(X,u+vec2(D.x,-D.y)).rgb)+G(texture(X,u+vec2(-D.x,D.y)).rgb);o=vec4(U(c/16.*am+G(texture(Y,u).rgb)),1.);}`);
const comp=prog(VQ,GET+`in vec2 u;uniform sampler2D X,Y;uniform vec2 M;uniform float bl,vg,sat;out vec4 o;
vec3 ac(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec3 c=G(texture(X,u*M).rgb);if(bl>0.)c+=G(texture(Y,u).rgb)*bl;c=ac(c*1.22);c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat);vec2 q=u-.5;c*=1.-vg*dot(q,q)*1.1;o=vec4(c,1.);}`);

// ---------------------------------------------------------------- models
const ib=gl.createBuffer(), MESH={}, kit={};
function vao(p,n,u,ix){const v=gl.createVertexArray();gl.bindVertexArray(v);[[p,3],[n,3],[u,2]].forEach(([a,k],i)=>{gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,k,gl.FLOAT,false,0,0)});
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);inst();gl.bindVertexArray(null);return v}
function inst(){gl.bindBuffer(gl.ARRAY_BUFFER,ib);for(let i=0;i<4;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,80,i*16);gl.vertexAttribDivisor(3+i,1)}gl.enableVertexAttribArray(7);gl.vertexAttribPointer(7,4,gl.FLOAT,false,80,64);gl.vertexAttribDivisor(7,1)}
function loadKit(buf,man){const dv=new DataView(buf),jl=dv.getUint32(12,true),G=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,jl))),bin=20+jl+8;
 const acc=i=>{const a=G.accessors[i],v=G.bufferViews[a.bufferView],n=a.count*{SCALAR:1,VEC2:2,VEC3:3}[a.type],o=bin+(v.byteOffset||0)+(a.byteOffset||0),C={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];return new C(buf.slice(o,o+n*C.BYTES_PER_ELEMENT))};
 for(const nd of G.nodes){if(nd.mesh==null)continue;const pr=G.meshes[nd.mesh].primitives[0],P=acc(pr.attributes.POSITION),ix=acc(pr.indices),s=man[nd.name]||{};let lo=[9e9,9e9,9e9],hi=[-9e9,-9e9,-9e9];for(let i=0;i<P.length;i++){const k=i%3;if(P[i]<lo[k])lo[k]=P[i];if(P[i]>hi[k])hi[k]=P[i]}
  MESH[nd.name]={vao:vao(P,acc(pr.attributes.NORMAL),acc(pr.attributes.TEXCOORD_0),ix),n:ix.length,t:ix instanceof Uint32Array?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,lo,hi,size:[hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]],tint:lin(s.tint||'FFFFFF'),a:s.anchors||{},d:[]}}}
const A=(n,k,def)=>{const m=MESH[n],a=m&&m.a[k];return a?a[0]:def};
function tex(src,srgb,lin){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,srgb?gl.SRGB8_ALPHA8:gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,src);if(lin!==0)gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,lin===0?gl.LINEAR:gl.LINEAR_MIPMAP_LINEAR);const e=gl.getExtension('EXT_texture_filter_anisotropic');e&&gl.texParameterf(gl.TEXTURE_2D,e.TEXTURE_MAX_ANISOTROPY_EXT,8);return t}
let palT, signT;
const quadV=(()=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,-.5,0,.5,.5,0,-.5,.5,0]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);inst();gl.bindVertexArray(null);return v})();
const fullV=(()=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.bindVertexArray(null);return v})();
const qb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,qb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW);
const MAXS=1800, sprA=new Float32Array(MAXS*9); let sprN=0; const sprB=gl.createBuffer(), sprV=gl.createVertexArray();
gl.bindVertexArray(sprV);gl.bindBuffer(gl.ARRAY_BUFFER,qb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,sprB);gl.bufferData(gl.ARRAY_BUFFER,sprA.byteLength,gl.DYNAMIC_DRAW);[[1,4,0],[2,4,16],[3,1,32]].forEach(([l,n,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,36,o);gl.vertexAttribDivisor(l,1)});
const NF=TOUCH?700:1300, flV=gl.createVertexArray();gl.bindVertexArray(flV);gl.bindBuffer(gl.ARRAY_BUFFER,qb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from({length:NF*4},Math.random),gl.STATIC_DRAW);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,0,0);gl.vertexAttribDivisor(1,1);gl.bindVertexArray(null);
// soft light, smoke, sparkle: position, size, colour, how solid (0 = pure light), kind 0 glow 1 puff 2 star 3 paper
function sp(x,y,z,s,r,g,b,a=0,k=0){if(sprN>=MAXS)return;const o=sprN++*9;sprA[o]=x;sprA[o+1]=y;sprA[o+2]=z;sprA[o+3]=s;sprA[o+4]=r;sprA[o+5]=g;sprA[o+6]=b;sprA[o+7]=a;sprA[o+8]=k}

// ---------------------------------------------------------------- screen buffers
const SM=TOUCH?1536:2048, shT=gl.createTexture(), shF=gl.createFramebuffer();
gl.bindTexture(gl.TEXTURE_2D,shT);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SM,SM);for(const[k,v]of[['COMPARE_MODE',gl.COMPARE_REF_TO_TEXTURE],['COMPARE_FUNC',gl.LEQUAL],['MIN_FILTER',gl.LINEAR],['MAG_FILTER',gl.LINEAR],['WRAP_S',gl.CLAMP_TO_EDGE],['WRAP_T',gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,gl['TEXTURE_'+k],v);
gl.bindFramebuffer(gl.FRAMEBUFFER,shF);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shT,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
let W=0,H=0,dpr=1,maxD=TOUCH?1.75:1.6,ms=4,msF,res,down=[],up=[],fixed=null;
function target(w,h){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,FMT,w,h);for(const[k,v]of[['MIN_FILTER',gl.LINEAR],['MAG_FILTER',gl.LINEAR],['WRAP_S',gl.CLAMP_TO_EDGE],['WRAP_T',gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,gl['TEXTURE_'+k],v);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,f,w,h}}
const kill=o=>{if(!o)return;gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f)};
function resize(){const cw=fixed?fixed[0]:cv.clientWidth||innerWidth,ch=fixed?fixed[1]:cv.clientHeight||innerHeight;dpr=fixed?1:Math.min(devicePixelRatio||1,maxD);if(TOUCH&&!fixed)dpr=Math.min(dpr,Math.sqrt(2.6e6/(cw*ch)));const w=Math.max(2,Math.round(cw*dpr)),h=Math.max(2,Math.round(ch*dpr));if(w==W&&h==H&&msF)return;W=w;H=h;cv.width=W;cv.height=H;
 if(msF){gl.deleteRenderbuffer(msF.c);gl.deleteRenderbuffer(msF.d);gl.deleteFramebuffer(msF.f)}kill(res);down.forEach(kill);up.forEach(kill);
 const n=Math.min(ms,gl.getParameter(gl.MAX_SAMPLES)),f=gl.createFramebuffer(),c=gl.createRenderbuffer(),d=gl.createRenderbuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);
 gl.bindRenderbuffer(gl.RENDERBUFFER,c);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,FMT,W,H);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,c);
 gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.DEPTH_COMPONENT24,W,H);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);msF={f,c,d};
 res=target(W,H);down=[];up=[];for(let i=0;i<5;i++)down.push(target(Math.max(2,W>>(i+1)),Math.max(2,H>>(i+1))));for(let i=0;i<4;i++)up.push(target(down[i].w,down[i].h))}

// ---------------------------------------------------------------- signs and ads (drawn once into one picture)
if(!CanvasRenderingContext2D.prototype.roundRect)CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h,r){r=Math.min(Array.isArray(r)?r[0]:r||0,w/2,h/2);this.moveTo(x+r,y);this.arcTo(x+w,y,x+w,y+h,r);this.arcTo(x+w,y+h,x,y+h,r);this.arcTo(x,y+h,x,y,r);this.arcTo(x,y,x+w,y,r);this.closePath()};
const ADS={}, AT=2048;let SHEET,SPON=[],LEDV=0,SH=2048;const spot=(k,w)=>SPON.find(o=>o.spot==k&&(w==null||String(o.where).toLowerCase()==String(w).toLowerCase()));
const roadSign=o=>{const r=o.im?o.im.width/o.im.height:2.8,n=r>3?'Sign_Long':r<1.8?'Sign_Tall':'Sign_Town';return MESH[n]?n:'Sign_Town'};
function buildSigns(img){// tall enough for every sponsor; squeezed if the phone cannot hold it
 const AH=SH=Math.ceil((Math.ceil((23+SPON.length)/3)*306+1300)/512)*512,TH=Math.min(AH,gl.getParameter(gl.MAX_TEXTURE_SIZE)),shopName=(k,t)=>{const o=spot('shop',k);return o?o.name.toUpperCase():t};const a=document.createElement('canvas');a.width=AT;a.height=TH;const x=a.getContext('2d');if(REC)window.SHEETCV=a;x.scale(1,TH/AH);let cx=0,cy=0,rh=0;x.textBaseline='middle';
 const F=(s,w=700)=>`${w} ${s}px Mont,"Avenir Next",Arial,sans-serif`, rr=(X,Y,w,h,r)=>{x.beginPath();x.roundRect(X,Y,w,h,r)};
 const slot=(k,w,h,f)=>{if(cx+w>AT){cx=0;cy+=rh+4;rh=0}x.save();x.translate(cx,cy);x.beginPath();x.rect(0,0,w,h);x.clip();f(w,h);x.restore();ADS[k]=[(cx+1)/AT,(cy+1)/AH,(cx+w-1)/AT,(cy+h-1)/AH];cx+=w+4;rh=Math.max(rh,h)};
 const fit=(t,X,Y,s,mw,al='left',c='#fff')=>{x.textAlign=al;x.fillStyle=c;x.font=F(s);const m=x.measureText(t).width;if(m>mw){s*=mw/m;x.font=F(s)}x.fillText(t,X,Y);return s};
 const pro=(im,w,h,k=1.0,X)=>{if(!im)return;const s=h*k/im.height;x.drawImage(im,X==null?w-im.width*s-14:X,h-im.height*s*.62,im.width*s,im.height*s)};
 const SPAD={width:0,height:1},board=(k,bg,lines,im,opt={})=>slot(k,676,302,(w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,bg[0]);g.addColorStop(1,bg[1]);x.fillStyle=g;x.fillRect(0,0,w,h);
  if(im&&im!==SPAD)pro(im,w,h,1.42);const mw=im?w-250:w-60;let y=opt.y||62;for(const[t,s,c,g2]of lines){fit(t,30,y,s,mw,'left',c||'#fff');y+=s*(g2||1.12)}
  x.fillStyle=opt.bar||'#ffcf4a';x.fillRect(0,h-62,w,62);if(im){x.save();x.beginPath();x.rect(0,h-62,w,62);x.clip();x.restore()}fit(opt.foot||'YourInsPro.com   (904) 567-3776',30,h-30,34,w-60,'left',opt.fc||'#10274a')});
 const N=['#16366a','#0b1f42'],TL=['#1b8f86','#0f5f5c'],RD=['#d22b39','#8d1221'],PU=['#5b35a8','#2f1a6b'];
 // our two logos, and clean jokes until the billboards are sold (Jose, 12/23)
 const logo=(k,c1,c2,f)=>slot(k,676,302,(w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,c1);g.addColorStop(1,c2);x.fillStyle=g;x.fillRect(0,0,w,h);f(w,h)});
 logo('b5',N[0],N[1],(w,h)=>{const e=img.em;if(e)x.drawImage(e,30,46,210,210*e.height/e.width);fit('YOUR',264,86,84,384);fit('INSURANCE',264,160,84,384,'left','#ffcf4a');fit('PRO',264,234,84,384)});
 logo('b3','#0c3a44','#06232b',(w,h)=>{const e=img.fp;if(e)x.drawImage(e,22,30,242,242);fit('FLORIDA',278,112,92,372);fit('POP-UP',278,204,92,372,'left','#ff9d3c')});
 const PIC='milk neck fine okay claim saw honk mom sale steve beans fly man palm gator cookie'.split(' '),
 meme=(k,bg,lines,pic,o={})=>slot(k,676,302,(w,h)=>{const e=pic&&img.memes,W=e?w-270:w;x.fillStyle=bg;x.fillRect(0,0,w,h);if(o.edge){x.strokeStyle=o.edge;x.lineWidth=8;rr(12,12,w-24,h-24,22);x.stroke()}
  if(e){const i=PIC.indexOf(pic);x.save();x.beginPath();x.moveTo(W+26,0);x.lineTo(w,0);x.lineTo(w,h);x.lineTo(W-6,h);x.closePath();x.clip();x.drawImage(e,i%4*270,(i>>2)*302,270,302,w-282,0,282,302);if(o.over)o.over(w,h);x.restore();x.strokeStyle=o.line||'#fff';x.lineWidth=7;x.beginPath();x.moveTo(W+26,-4);x.lineTo(W-6,h+4);x.stroke()}
  const mw=W-(e?34:70);let H=0;x.textBaseline='middle';const L=lines.map(([t,s,c,g])=>{x.font=F(s);const q=x.measureText(t).width,z=q>mw?s*mw/q:s,l=z*(g||1.1);H+=l;return[t,z,c,l]});let y=(h-H)/2;for(const[t,z,c,l]of L){fit(t,e?26:w/2,y+l/2+2,z,mw,e?'left':'center',c||'#fff');y+=l}});
 const GO='#ffcf4a',K='#17130a';
 meme('m0','#17397a',[['That elf',78],['needs',78],['some milk.',78,GO]],'milk',{over:(w,h)=>{x.fillStyle='#ffffffee';x.beginPath();x.moveTo(w-92,h-128);x.lineTo(w-26,h-128);x.lineTo(w-34,h-20);x.lineTo(w-84,h-20);x.closePath();x.fill();x.fillStyle='#bfe3ff';x.fillRect(w-91,h-128,64,18);x.strokeStyle='#8fb9dd';x.lineWidth=4;x.stroke()}});
 meme('m1','#f7f4ea',[['Nobody:',50,K,1.25],['Elves:',50,K,1.2],['OW, MY',84,'#c01826',1.02],['NECK!',84,'#c01826']],'neck',{line:'#c01826'});
 meme('m2','#5b2a9e',[['Plot twist:',58,GO,1.3],['the elf',76],['was fine.',76]],'fine');
 meme('m3','#a3580a',[["World's",78],['okayest',84,'#fff0b8'],['elf.',78]],'okay');
 meme('m4','#0d3b52',[['How it started:',42,'#8fe3ff',1.2],['sleigh ride',62,'#fff',1.3],["How it's going:",42,'#8fe3ff',1.2],['insurance claim',62,GO]],'claim');
 meme('m5','#b01c2b',[['Santa',100],['saw that.',100,'#ffe39a']],'saw');
 slot('m6',676,302,(w,h)=>{x.fillStyle='#fff';x.fillRect(0,0,w,h);x.fillStyle='#0b7a45';x.fillRect(0,0,w,70);fit('NORTH POLE SAFETY',w/2,38,48,w-50,'center');x.fillStyle='#111';rr(34,96,180,180,18);x.fill();fit('0',124,192,170,150,'center','#ffd23c');fit('days since our',240,142,62,410,'left',K);fit('last elf incident',240,220,62,410,'left',K)});
 meme('m7','#111',[['HURT',118,'#ffd400',1],['in a snowball fight?',44,'#fff',1.35],['Call your mom.',60,'#ffd400']],'mom',{line:'#ffd400'});
 meme('m8','#0a4fa8',[['RESTROOMS',84],['62 MILES',84],['Hold it, Santa.',52,'#ffe39a',1.2]],null,{edge:'#fff'});
 meme('m9','#1c6b3a',[['FOR SALE',80,'#ffe39a',1.15],['Sled. Slightly',52],['dented.',52],["Don't ask.",62,'#ffe39a',1.2]],'sale');
 meme('m10','#fff6dc',[['LOST',112,'#c01826',1],['One reindeer.',54,K],['Answers to Steve.',54,K]],'steve',{line:'#c01826'});
 meme('m11','#ff9a1f',[['KEEP BACK',76,K],['200 FEET',76,K],['Reindeer had beans.',46,K,1.4]],'beans',{line:K});
 meme('m12','#b01c2b',[['Honk if you',64],['believe in',64],['Santa.',96,'#ffe39a']],'honk');
 meme('m13','#fff',[['BREAKING NEWS',50,'#c01826',1.35],['Florida Man',62,K],['sees snow. Buys',50,K],['all the bread.',50,K]],'man',{line:'#c01826'});
 meme('m14','#0b6b53',[['Welcome to',56],['FLORIDA',92,GO],['Please ignore',50],['the snow.',50]],'palm');
 meme('m15','#ffd23c',[['GATOR',96,K,1],['CROSSING',78,K],["He's cold too.",52,K,1.35]],'gator',{line:K});
 meme('m16','#1f56b0',[["Reindeer",74],["don't text",74,GO],['and fly.',74]],'fly');
 meme('m17','#7a3e12',[['Slow down.',70,'#ffe39a',1.25],['The cookies',62],['will wait.',62]],'cookie');
 const safe={foot:"Santa's driving tip",bar:'#8fe3ff'};
 board('d0',PU,[['Too close!',76,'#ffe39a',1.15],['Stay 4 seconds behind',46],['the car ahead.',46]],null,safe);
 board('d1',N,[['Let it ring.',76,'#ffe39a',1.15],['No text is worth',46],['a crash.',46]],null,safe);
 board('d2',RD,[['12 points in 12 months',50,'#fff',1.2],['= 30 days, no license',54,'#ffe39a',1.2],['Florida law',34]],null,safe);
 SPON.forEach((o,i)=>{const road=(o.spot||'sign')=='sign',bg=[o.color||'#16366a',o.color2||o.color||'#0b1f42'];
  if(road){// Street Sign: only the logo (or only the name), as big as the road sign allows
   const M=MESH[o.mesh=roadSign(o)],z=M.a.Sign[1],VW=302*z[0]/z[1];slot('s'+i,676,302,(w,h)=>{x.scale(w/VW,1);const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,bg[0]);g.addColorStop(1,bg[1]);x.fillStyle=g;x.fillRect(0,0,VW,h);
    if(o.im){const k=Math.min((VW-30)/o.im.width,(h-22)/o.im.height),a=o.im.width*k,b=o.im.height*k;x.drawImage(o.im,(VW-a)/2,(h-b)/2,a,b);return}
    const W=o.name.split(' ');x.font=F(130);let L=[o.name];if(W.length>1&&x.measureText(o.name).width>VW*1.25){let best=9e9;for(let k=1;k<W.length;k++){const a=W.slice(0,k).join(' '),b=W.slice(k).join(' '),m=Math.max(x.measureText(a).width,x.measureText(b).width);if(m<best){best=m;L=[a,b]}}}
    L.forEach((t,n)=>fit(t,VW/2,L.length>1?92+n*124:h/2+4,L.length>1?112:150,VW-70,'center'))});return}
  // a long name goes on two lines, the same way the order page shows it
  const wide=o.wide&&o.im,mw=o.im&&!wide?426:616,W=o.name.split(' ');x.font=F(66);const two=!wide&&W.length>1&&66*mw/x.measureText(o.name).width<44;let nm=[[o.name,66,'#fff',1.25]];if(two){let best=null;for(let k=1;k<W.length;k++){const a=W.slice(0,k).join(' '),b=W.slice(k).join(' '),m=Math.max(x.measureText(a).width,x.measureText(b).width);if(!best||m<best[0])best=[m,a,b]}nm=[[best[1],46,'#fff',48/46],[best[2],46,'#fff',56/46]]}if(wide)nm=[];
  board('s'+i,bg,[...nm,...(o.line||'').split('|').map(t=>[t,two?36:42,'#fff'])],o.im&&!wide?SPAD:null,{foot:o.foot||'',bar:o.bar||'#fff',y:wide?164:two?44:62});if(o.im){const[u,v]=ADS['s'+i],k=wide?Math.min(620/o.im.width,122/o.im.height):Math.min(210/o.im.width,200/o.im.height),w=o.im.width*k,h=o.im.height*k;x.drawImage(o.im,wide?u*AT+28:u*AT+676-w-18,wide?v*AH+18:v*AH+20+(200-h)/2,w,h)}});
 LEDV=(cy+rh+2)/AH;cx=0;cy+=rh+6;rh=0;
 const town=(k,a1,b1,by)=>slot(k,420,200,(w,h)=>{x.fillStyle='#0f6b43';x.fillRect(0,0,w,h);x.strokeStyle='#fff';x.lineWidth=7;rr(10,10,w-20,h-20,18);x.stroke();if(by){fit(a1,w/2,54,48,w-60,'center');fit('Thanks to',w/2,97,25,w-60,'center','#d9ffe9');fit(by,w/2,142,46,w-56,'center','#ffe39a');return}fit(a1,w/2,80,58,w-60,'center');fit(b1,w/2,142,31,w-60,'center','#d9ffe9')});
 for(const z of ZONES){const o=spot('town',z.n);town('t'+z.k,z.n,z.s,o&&o.name)}
 const shop=(k,t,bg,c,s=66,w=640,h=130)=>slot(k,w,h,()=>{if(bg){x.fillStyle=bg;x.fillRect(0,0,w,h)}fit(t,w/2,h/2+3,s,w-34,'center',c||'#fff')});
 shop('office','YOUR INSURANCE PRO','', '#ffffff',62);shop('cocoa',shopName('cocoa','COCOA & DONUTS'),'','#fff3d8');shop('toys',shopName('toys','TOY SHOP'),'','#ffffff');shop('books',shopName('books','BOOKS'),'','#ffffff');shop('tent','FLORIDA POP-UP','','#ffffff');shop('bikes',shopName('bikes','SNOWMOBILE REPAIR'),'','#ffffff',56);
 slot('chapel',420,170,(w,h)=>{fit('MERRY CHRISTMAS',w/2,60,50,w-30,'center','#fff6d8');fit('Luke 2:11',w/2,120,44,w-30,'center','#fff6d8')});
 slot('tcs',540,180,(w,h)=>{fit('OAKLEAF',w/2,58,82,w-40,'center','#fff3d8');fit('TOWN CENTER',w/2,132,58,w-40,'center','#ffffff')});shop('tcp','TOWN CENTER','','#ffffff',72,560,124);shop('school','SNOW DAY!','','#ffffff',84,700,96);slot('pool',294,140,(w,h)=>{x.fillStyle='#1573b8';x.fillRect(0,0,w,h);fit('POOL',w/2,44,54,w-30,'center','#fff');fit('FROZEN',w/2,100,54,w-30,'center','#bfe9ff')});
 slot('hop',300,120,(w,h)=>{x.fillStyle='#e3303b';rr(0,0,w,h,20);x.fill();fit('HOP!',w/2,h/2+4,84,w-20,'center')});
 slot('plate',360,168,(w,h)=>{x.fillStyle='#fffaf0';rr(4,4,w-8,h-8,22);x.fill();x.strokeStyle='#10274a';x.lineWidth=8;rr(10,10,w-20,h-20,18);x.stroke();fit('HO HO HO',w/2,66,72,w-46,'center','#d22b39');fit('YourInsPro.com',w/2,128,36,w-50,'center','#10274a')});
 SHEET=[cy+rh,AH,TH];if(cy+rh>AH)console.warn('sign sheet is full');
 signT=tex(a)}
const ZONES=[{k:0,n:'OAKLEAF',s:'Now with real snow',a:[.10,1.05,.72],b:[.55,.18,.95]},{k:1,n:'ORANGE PARK',s:'Mostly white today',a:[.16,.75,1.15],b:[.75,.25,.85]},{k:2,n:'MIDDLEBURG',s:'Moose crossing (new)',a:[.20,1.10,.42],b:[.10,.55,1.05]},{k:3,n:'FLEMING ISLAND',s:'Bridge may be icy. It is.',a:[.95,.32,.80],b:[.25,.40,1.10]},{k:4,n:'GREEN COVE',s:'Springs: frozen',a:[.12,1.05,.95],b:[.35,.95,.35]},{k:5,n:'JAX BEACH',s:"Surf's up. It is solid.",a:[1.0,.55,.35],b:[.75,.20,.90]}];

// ---------------------------------------------------------------- sound
const Snd={on:true,x:null,buf:{},raw:{},cut:{},text:{},last:{},busy:0,
 // file names and cue names both use _ : fx.hop plays fx_hop or fx_hop_1, fx_hop_2 ...
 key:n=>n.replace(/\.mp3$/,'').replace(/^.*\//,'').replace(/[.-]/g,'_'),
 async load(){let L;try{L=await(await fetch('snd/list.json')).json()}catch(e){return}for(const k in L.text||{})this.text[this.key(k)]=L.text[k];for(const k in L.loops||{})this.cut[this.key(k)]=L.loops[k];const F=L.files||Object.keys(L.seconds||{});await Promise.all(F.filter(f=>!/teaser|snowmobile/.test(f)).map(async f=>{try{const q=await fetch('snd/'+f);if(q.ok)this.raw[this.key(f)]=await q.arrayBuffer()}catch(e){}}));if(this.x)this.decode()},
 start(){try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}if(this.x){this.x.resume();return}const C=window.AudioContext||window.webkitAudioContext;if(!C)return;this.x=new C();try{const p=this.x.resume();p&&p.catch&&p.catch(()=>{})}catch(e){}this.main=this.x.createGain();this.main.gain.value=this.on?1:0;const c=this.x.createDynamicsCompressor();this.main.connect(c);c.connect(this.x.destination);this.mus=this.x.createGain();this.mus.gain.value=.34;this.mus.connect(this.main);this.decode()},
 wake(){if(this.x&&this.x.state!='running'&&!document.hidden)try{this.x.resume()}catch(e){}},
 async decode(){const first=/^(music|fx_bells_loop|santa_start)/;for(const k of Object.keys(this.raw).sort((a,b)=>first.test(b)-first.test(a))){const r=this.raw[k];delete this.raw[k];try{this.buf[k]=await new Promise((ok,no)=>{const p=this.x.decodeAudioData(r,ok,no);if(p&&p.then)p.then(ok,no)})}catch(e){}if(k=='music'||k=='fx_bells_loop')this.loops()}},
 play(k,v=1,o={}){const b=this.buf[k];if(!b||!this.x)return null;const s=this.x.createBufferSource(),g=this.x.createGain();s.buffer=b;s.loop=!!o.loop;if(o.loop&&this.cut[k]){s.loopStart=this.cut[k].start;s.loopEnd=this.cut[k].end}s.playbackRate.value=o.rate||1;g.gain.value=v;let d=g;if(o.pan&&this.x.createStereoPanner){d=this.x.createStereoPanner();d.pan.value=clamp(o.pan,-1,1);g.connect(d)}s.connect(g);d.connect(o.bus||this.main);s.start(this.x.currentTime+(o.wait||0),o.loop&&this.cut[k]?this.cut[k].start:0);return{s,g}},
 ring(){if(!this.x||!this.on)return;const t=this.x.currentTime,g=this.x.createGain();g.gain.value=0;g.connect(this.main);for(let i=0;i<2;i++){const a=t+i*.62;g.gain.setValueAtTime(0,a);g.gain.linearRampToValueAtTime(.09,a+.02);g.gain.setValueAtTime(.09,a+.38);g.gain.linearRampToValueAtTime(0,a+.42)}for(const f of[880,1108]){const o=this.x.createOscillator(),l=this.x.createOscillator(),m=this.x.createGain();o.frequency.value=f;l.frequency.value=22;m.gain.value=26;l.connect(m);m.connect(o.frequency);o.type='triangle';o.connect(g);o.start(t);l.start(t);o.stop(t+1.2);l.stop(t+1.2)}},
 find(p){p=this.key(p);return Object.keys(this.buf).filter(k=>k==p||k.startsWith(p)&&/^[-._]?\d/.test(k.slice(p.length)))},
 fx(p,v=1,o){const l=this.find(p);return l.length?this.play(l[Math.random()*l.length|0],v,o):null},
 loops(){if(!playing||!this.x)return;if(this.buf.music&&!this.m)this.m=this.play('music',1,{loop:true,bus:this.mus});if(this.buf.fx_bells_loop&&!this.b)this.b=this.play('fx_bells_loop',.2,{loop:true})},
 stop(){for(const k of['m','b'])if(this[k]){try{this[k].g.gain.linearRampToValueAtTime(0,this.x.currentTime+.5);this[k].s.stop(this.x.currentTime+.6)}catch(e){}this[k]=null}},
 duck(sec){if(!this.x)return;const g=this.mus.gain,t=this.x.currentTime;g.cancelScheduledValues(t);g.setTargetAtTime(.13,t,.06);g.setTargetAtTime(.34,t+sec,.35)}};
// funny lines: what the bubble says when a voice clip is not there
const LINES={'santa.start':["Ho ho ho! Buckle up, boys!"],'santa.crash':["Ho ho... OH NO!","That was a mailbox!","Not the paint job!"],'santa.photo':["Smile! Naughty list!","Got you on camera!"],'santa.forgive':["Accident forgiven!"],'santa.earn':["Forgiveness earned! Ho ho ho!"],'santa.clean':["Now that is clean driving!"],'santa.hop':["Up we go!"],'santa.over':["I'm going to need an agent."],'santa.best':["Best run ever!"],
 'elf.flop':["OH MY JINGLE BELLS!","My candy-cane spine!","I can't feel my curly toes!","I slipped on a snowflake!","My funny bone! Not funny!"],'elf.busted':["I'm fine! I'm fine!","It's a miracle!","Delete that!"],'bear.idle':["Sir, this is a cocoa stand.","Officially, I'm hibernating.","Write yourself a ticket."],'rider.crash':["I'm okay!"]};
let lastLine={};
function line(g,v=1,o={}){const have=Snd.find(g);let k=null,t;if(have.length){const c=have.filter(k=>k!=lastLine[g]);k=(c.length?c:have)[Math.random()*(c.length||have.length)|0];lastLine[g]=k;t=Snd.text[k]}
 if(!t){const l=(LINES[g]||['']).filter(x=>x!=lastLine[g+'t']);t=l[Math.random()*l.length|0]||'';lastLine[g+'t']=t}
 if(k&&(!o.soft||Snd.x&&Snd.x.currentTime>Snd.busy)){const b=Snd.play(k,v,o);if(b){const d=b.s.buffer.duration;if(!o.soft||v>.6){Snd.busy=Snd.x.currentTime+d;Snd.duck(d)}}}return t}

// ---------------------------------------------------------------- the street
const SKIN=['ffcfa6','ffcfa6','e8a878','b9774c','8a5636'].map(lin), CLOTH=['2fa84f','2fa84f','d8303c','2f8fd0','8a55cc','e8962c'].map(lin);
const LANE=9, PARK=['#7a5bd6','#2fa7c9','#e86a8f','#e8a02c','#35a56a','#d6524a'].map(h=>lin(h.slice(1)));
let items=[],signs=[],lights=[],cur={},zoneAt=0,ents=[],chunk=0;
function place(n,x,z,yaw=0,s=1,o={}){const M=MESH[n];if(!M)return null;const m=chain(T(x,o.y||0,z),RY(yaw),S(s)),f=new Float32Array(20);f.set(m);f.set(o.t||M.tint,16);const it={M,f,z,n,sg:o.sign};items.push(it);
 for(const k in M.a){const[p,sz,yw]=M.a[k];if(k.startsWith('Sign')&&o.sign&&ADS[o.sign]){const g=new Float32Array(20);g.set(chain(m,T(...p),RY((yw||0)*R+Math.PI),T(0,0,.09),S(sz[0],sz[1],1)));g.set(ADS[o.sign],16);signs.push({f:g,z});if(REC&&n=='Billboard'){const b=new Float32Array(20);b.set(chain(m,T(p[0],p[1],-.55),RY((yw||0)*R),T(0,0,.09),S(sz[0],sz[1],1)));b.set(ADS[o.sign],16);signs.push({f:b,z})}}
  else if(k.startsWith('Light')){const w=at(m,...p),l=/Lamp/.test(n);lights.push({p:w,r:l?25:30,c:l?[1.75,1.05,.46]:[1.5,.84,.36],z,h:l?3.4:0})}}return it}
const STORES=[['Office','office'],['Shop_Cocoa','cocoa'],['Shop_Toys','toys'],['Shop_Books','books'],['Cabin_A'],['Cabin_B'],['Chapel','chapel'],['Tent','tent']];
let adN=0,storeN=0;
// Oakleaf, the first town: what stands where (feet from the town line). Modeled after the real places.
const OAK={r:[[34,'TC_Sign','tcs'],[74,'TC_Plaza','tcp'],[190,'GolfCart'],[250,'School','school'],[420,'SchoolBus'],[560,'Chapel','chapel'],[720,'TC_Plaza','tcp']],l:[[20,'TC_Plaza','tcp'],[170,'PoolSlide','pool'],[330,'GolfCart'],[470,'TC_Plaza','tcp'],[640,'School','school'],[800,'SchoolBus']]};
function build(z0){const z=z0-15,i=chunk++,zi=Math.floor(i/40),Z=ZONES[zi%ZONES.length];
 place('Road',0,z);place('Ground',-0,z);
 for(const s of[-1,1]){place('SnowBank',s*(CFG.bank),z,s>0?0:Math.PI);
  const arch=i%8==4;if(arch||(i+(s>0?1:0))%2==0)place('CandyLamp',s*18,z,s>0?Math.PI/2:-Math.PI/2,arch?1.95:1);
  if(i%5==0)place('Hill',s*rnd(128,165),z,s*Math.PI/2+rnd(-.12,.12),rnd(.85,1.15),{y:-2});
  for(let k=0;k<2;k++)place(rand()<.28?'Pine_Lit':'Pine_Snow',s*rnd(62,100),z+rnd(-15,15),rnd(0,6),rnd(1,1.7))}
 if(i%8==4)place('Garland',0,z,0,1,{y:12*1.95});
 for(const s of[-1,1]){const c=s<0?'l':'r';while(cur[c]>z0-30){let n,o={},w;const q=rand(),bz=cur[c];
   if(s>0&&bz<0){const h=Math.floor(-bz/600),into=-bz-h*600;if(cur.ts!=h&&into>=(h%2?0:h?6:110)){cur.ts=h;place('Sign_Town',24.6,bz-9,face('Sign_Town')-.3,1.3,{sign:'t'+ZONES[(h>>1)%ZONES.length].k});cur.r-=25;continue}}
   {const zn=Math.floor(-bz/1200);if(cur['z'+c]!=zn){cur['z'+c]=zn;cur['o'+c]=0}const L=zn%ZONES.length==0?OAK[c][cur['o'+c]]:null;if(L&&-bz-zn*1200>=L[0]){cur['o'+c]++;const M=MESH[L[1]];if(M){const big=M.size[0]>20,sg=/TC_Sign|GolfCart|SchoolBus/.test(L[1]),W_=M.size[0]+(big?6:9);place(L[1],s*(CFG.front+(sg?4:M.size[2]/2)),bz-W_/2,sg?(M.a.Sign?face(L[1]):Math.PI)-s*.5:s*(Math.PI/2+.42),1,L[2]?{sign:L[2]}:{});cur[c]-=W_;continue}}}
   if(bz<cur.ad&&rand()<.8){cur.ad=bz-rnd(135,190);const ad=AD.length?AD[adN++%AD.length]:'b5',sp=ad[0]=='s'&&SPON[ad.slice(1)],sm=sp&&(sp.spot||'sign')=='sign';/* Street Sign = a road sign on two posts; Shop, Town and Main sponsors get the big billboard */if(sm){const n=sp.mesh||'Sign_Town';place(n,s*(n=='Sign_Tall'?20.8:n=='Sign_Long'?22.6:21.9),bz-17,face(n)-s*.3,.67,{sign:ad})}else place('Billboard',s*CFG.ad,bz-9,face('Billboard')-s*.42,1,{sign:ad});cur[c]-=24;continue}
   if(q<.60){const st=i<2&&s>0?STORES[0]:STORES[(storeN++*3+(zi))%STORES.length];n=st[0];o.sign=st[1];const M=MESH[n];if(!M){cur[c]-=10;continue}w=M.size[0]+5;
     place(n,s*(CFG.front+M.size[2]/2),bz-w/2,s*(Math.PI/2+.42),1,o);
     if(rand()<.5)place('Pine_Lit',s*(CFG.front+1),bz-w+1,rnd(0,6),rnd(.7,.95))}
   else{w=rnd(17,25);const props=PROPS.filter(p=>MESH[p]);let was;for(let k=0;k<3;k++){let p=props[rand()*props.length|0];if(p==was)p=props[(props.indexOf(p)+2)%props.length];was=p;if(p)place(p,s*(CFG.front+rnd(0,16)),bz-w*(k+.5)/3,Math.PI+rnd(-.7,.7)-s*.4,/Pine|Palm/.test(p)?rnd(.85,1.25):rnd(.95,1.2))}
     if(rand()<.6)place('Pine_Snow',s*(CFG.front+rnd(17,30)),bz-w/2,rnd(0,6),rnd(1,1.5))}
   cur[c]-=w}}}
const face=n=>MESH[n]&&MESH[n].a.Sign&&Math.abs(MESH[n].a.Sign[2])>90?0:Math.PI;
const AD=[], JOKES=[...Array(18).keys()].map(i=>'m'+i), TIPS=['d0','d1','d2'];
// a new shuffled deck every drive: tips, ours and every sponsor get fair turns
function deal(){const mix=a=>{a=a.slice();for(let i=a.length;i>1;){const k=rand()*i--|0;[a[i],a[k]]=[a[k],a[i]]}return a};const S_=mix(SPON.map((o,i)=>'s'+i)),B=mix(JOKES),D=mix(TIPS),m=S_.length,per=m>16?1/3:m>8?.5:m>3?1:2;AD.length=0;let own=0,b=0,acc=0;
 // every sponsor shows the same number of times; between them: jokes, our logo and the driving tips
 const next=()=>AD.push(own%5==1?D[(own/5|0)%3]:own%10==3?'b5':own%20==8?'b3':B[b++%B.length])&&own++;if(!m)for(let i=0;i<24;i++)next();else for(let c=0,n=Math.max(1,Math.ceil(24/per/m));c<n;c++)for(const k of S_){AD.push(k);for(acc+=per;acc>.99;acc--)next()}adN=0;
 // Oakleaf is always first; the other towns come in a new order every drive so every town sign gets its turn
 if(!REC){const t=mix(ZONES.slice(1));for(let i=0;i<t.length;i++)ZONES[i+1]=t[i]}}
const PROPS=['Palm_Lit','Palm_Lit','Snowman','Flamingo','Pine_Lit','Pine_Snow','Gator','Mailbox','Gift_A','Gift_B'];
const CFG={bank:15.6,lamp:17.4,front:21,ad:29,gar:0};

// ---------------------------------------------------------------- run state
let playing=false,demo=true,overT=0,cam={a:2.55,h:.2,d:22},P,run,time=0,slow=1,slowT=0,shake=0,flash=0,sweep=1;
const PARTS=[];
const dist=()=>P.d-run.base;
function reset(keep){if(!keep)items=[];ents=[];if(!keep){signs=[];lights=[];chunk=0;adN=0;storeN=0;PARTS.length=0;cur={l:150,r:142,ad:-60};zEnd=180;deal()}
 P={x:keep?P.x:0,lane:1,vx:0,y:0,hop:-1,cool:0,d:keep?P.d:0,v:demo?34:keep?P.v:30,inv:0,roll:0,yaw:0,pit:0,sorry:0,cheer:0,off:-9,offL:-1};
 run={base:P.d,next:P.d+(demo?110:150),score:0,rate:50,dents:0,photos:0,shield:0,streak:0,clean:0,call:rnd(17,24),calls:0,bill:{dent:0,pic:0,clean:0,phone:0,away:0},pics:[],kinds:0,cocoa:520,helped:0,zone:-1,last:'',near:0,hopAt:900,onAt:1500,bearT:0,cleanN:0};
 street();hud(true)}
let zEnd=180;const street=()=>{while(zEnd>pz()-345){build(zEnd);zEnd-=30}};
const pz=()=>-P.d, lx=l=>(l-1)*LANE;
const blocked=(l,z,r)=>ents.some(e=>e.solid&&e.lane==l&&Math.abs(e.z-z)<r);
function spawn(){while(run.next<P.d+285){const z=-run.next,d=run.next-run.base,q=rand(),h=clamp(d/5000,0,1);let gap=rnd(62,88)-h*18;
  if(d<240){sled(pick([0,2]),z)}
  else if(d<330||q<.30){wreck(z);gap+=26}
  else if(d>run.hopAt&&q<.40){for(let l=0;l<3;l++)ents.push({k:'bar',solid:1,lane:l,x:lx(l),z,w:4.4,hh:3.2});run.hopAt=d+rnd(700,1100);place('Sign_Town',CFG.lamp+2,z+40,face('Sign_Town')-.2,.8,{sign:'hop'});gap+=20}
  else if(d>run.onAt&&q<.55){ents.push({k:'sled',on:1,solid:1,lane:0,x:lx(0),z:z-60,v:-34,t:pick(PARK),w:4,hh:4.2,ph:rand()*9});if(rand()<.6)sled(pick([1,2]),z)}
  else if(q<.72){sled(rand()*3|0,z);if(rand()<.35+h*.4)sled(rand()*3|0,z-9)}
  else if(q<.84){flopper(z);if(rand()<.5)sled(rand()*3|0,z-26)}
  else sled(rand()*3|0,z);
  if(rand()<.62){const g=rand()<.38,l=rand()*3|0,z1=z-gap*.5;if(!blocked(l,z1,15)){if(g)ents.push({k:'gift',lane:l,x:lx(l),z:z1,m:rand()<.5?'Gift_A':'Gift_B'});else for(let i=0;i<4;i++)ents.push({k:rand()<.12?'star':'cookie',lane:l,x:lx(l),z:z1-i*7})}}
  if(run.dents&&d>run.cocoa){run.cocoa=d+900;const l=rand()*3|0;if(!blocked(l,z-gap*.5,14))ents.push({k:'cocoa',lane:l,x:lx(l),z:z-gap*.5})}
  run.next+=gap}}
function sled(l,z){if(blocked(l,z,16))return;ents.push({k:'sled',solid:1,lane:l,x:lx(l),z,v:rnd(13,22),t:pick(PARK),w:4,hh:4.2,ph:rand()*9})}
function wreck(z){const D=dist(),l=rand()*3|0,s=l==0?-1:l==2?1:pick([-1,1]);ents.push({k:'wreck',solid:1,lane:l,x:lx(l),z,w:4.3,hh:4.4,t:pick(PARK),t2:pick(PARK),a:rnd(-.5,.5),len:6});
 const n=1+(rand()<.45)+(D>1800&&rand()<.35);for(let i=0;i<n;i++)elf(z,l,i,s);
 ents.push({k:'rider',real:1,x:lx(l)+(s>0?-1:1)*(l==1?6.2:0)+(l!=1?-s*0:0),z:z-7,t:pick(PARK),ph:rand()*9});
 if(rand()<.75){const c=-s;ents.push({k:'cop',x:c*(CFG.lamp+3.6),z:z+9,s:c,ph:rand()*9})}}
function elf(z,l,i,s){const side=i==1?-s:s,road=i==0;ents.push({k:'elf',fake:1,st:'wait',t:0,x:side*(CFG.lamp+9),z:z+rnd(4,12),tx:road?lx(l)+rnd(-1.2,1.2):side*(14.2)+rnd(-.6,.6),tz:z+(road?11:rnd(3,8)),lane:l,sk:pick(SKIN),cl:pick(CLOTH),ph:rand()*9,brace:rand()<.6,cast:rand()<.5,run:rnd(150,172)-i*8,yaw:0,face:rnd(-.5,.5)})}
function flopper(z){const s=pick([-1,1]);ents.push({k:'elf',fake:1,solo:1,st:'wait',t:0,x:s*(CFG.lamp+9),z:z+4,tx:s*13.6,tz:z,lane:-1,sk:pick(SKIN),cl:pick(CLOTH),ph:rand()*9,brace:0,cast:0,run:165,yaw:0,face:rnd(-.5,.5)})}

// ---------------------------------------------------------------- bubbles, brackets and messages
const pins=$('pins'), bubs=[], brs=[];
function bub(text,cls,pos,life=1.8){if(!text||demo&&!REC)return;let b=bubs.find(b=>!b.on);if(!b){if(bubs.length>9)b=bubs.reduce((a,c)=>c.t<a.t?c:a);else{b={e:document.createElement('div')};pins.appendChild(b.e);bubs.push(b)}}
 for(const o of bubs)if(o.on&&o.own&&o.own==pos.own)o.on=0,o.e.hidden=true;b.on=1;b.t=life;b.p=pos;b.own=pos.own;b.e.className='bub '+(cls||'');b.e.textContent=text;b.e.hidden=false;b.w=b.e.offsetWidth;b.h=b.e.offsetHeight;b.s=0;return b}
function pins_(dt){const cw=cv.clientWidth||W,ch=cv.clientHeight||H,TK=msgT>0&&!REC?[[0,84,Math.min(322,cw*.8),92]]:[];for(const b of bubs){if(!b.on)continue;b.t-=dt;b.s=Math.min(1,b.s+dt*7);const q=proj(b.p.f());if(b.t<=0||!q||!b.p.low&&(q[0]<-.03||q[0]>1.03||q[1]>.97)){b.on=0;b.e.hidden=true;continue}const k=.6+.4*b.s+.12*Math.sin(b.s*3.14),bx=clamp(q[0]*cw-b.w/2,6,cw-b.w-6)|0;let by=(b.p.low?Math.min(q[1]*ch+12,ch-b.h-(TOUCH?100:14)):clamp(q[1]*ch-b.h-9,ch<480?76:64,ch-b.h-20))|0;if(!b.p.low)for(let i=0;i<4;i++){const o=TK.find(o=>bx<o[0]+o[2]&&bx+b.w>o[0]&&by<o[1]+o[3]&&by+b.h>o[1]);if(!o)break;by=o[1]-b.h-5}const hid=by<44||ch<480&&!b.p.low&&(time-bigQ<1.15||TK.some(o=>o[4]));if(!hid)TK.push([bx,by,b.w,b.h,!b.p.low]);b.e.style.transform=`translate(${bx}px,${by}px) scale(${k.toFixed(2)})`;b.e.style.opacity=hid?0:Math.min(1,b.t*5)}
 let n=0;if(playing&&!demo&&!overT)for(const e of ents){if(!e.fake||!(e.st=='flop'||e.st=='lie'))continue;const q=proj([e.x,2,e.z]);if(!q||e.z>pz()-1)continue;let b=brs[n];if(!b){b=brs[n]=document.createElement('div');b.className='br';b.innerHTML='<i></i><i></i><i></i><i></i>';pins.appendChild(b)}const s=clamp(9*ch/q[2],46,150)|0;b.hidden=false;b.style.width=b.style.height=s+'px';b.style.transform=`translate(${q[0]*cw-s/2|0}px,${q[1]*ch-s/2|0}px)`;n++}for(;n<brs.length;n++)brs[n].hidden=true}
let bigQ=-9;function big(t){if(demo&&!REC)return;bigQ=time;const b=$('big');b.textContent=t;b.classList.remove('on');void b.offsetWidth;b.classList.add('on')}
let msgT=0;function msg(t,sec=2.8){if(demo&&!REC)return;$('msg').querySelector('span').textContent=t;$('msg').classList.add('on');msgT=sec}
const rateBump=(n,k)=>{const b=run.rate;run.rate=Math.max(26,run.rate+n);run.bill[k]+=run.rate-b;const e=$('rate');e.classList.remove('up','dn');if(run.rate!=b){e.classList.add(n>0?'up':'dn');clearTimeout(rateBump.t);rateBump.t=setTimeout(()=>e.classList.remove('up','dn'),650)}hud()};
let hk='';function hud(f){const k=[run.score|0,run.rate,run.dents,run.photos%3,run.shield].join();if(k==hk&&!f)return;hk=k;$('score').textContent=(run.score|0).toLocaleString('en-US');$('rv').textContent='$'+run.rate;[...$('dents').children].forEach((s,i)=>s.classList.toggle('off',i<run.dents));[...$('shots').children].forEach((s,i)=>s.classList.toggle('on',i<run.photos%3));$('sh').hidden=!run.shield;$('sh').lastElementChild.textContent=run.shield}
const santaPos={own:'santa',low:1,f:()=>[P.x,P.y,pz()+5.5]}, over_=(e,y)=>({own:e,f:()=>[e.x,y+(e.y||0),e.z]});
const santa=(g,o)=>{if(demo&&!REC)return;bub(line(g,1,o),'santa',santaPos,1.9)};

// ---------------------------------------------------------------- what the player can do
function steer(d){if(!playing||overT)return;const l=clamp(P.lane+d,0,2);if(l==P.lane){P.roll+=d*.1;return}P.lane=l;Snd.fx('fx.tap',.22)}
function hop(){if(!playing||overT||P.hop>=0||P.cool>0)return;P.hop=0;P.cool=2.6;Snd.fx('fx.hop',.6)||Snd.fx('hop',.6);if(rand()<.3)santa('santa.hop',{soft:1});for(let i=0;i<26;i++)puff(P.x+fr(-3,3),.4,pz()+fr(-6,4),fr(-7,7),fr(2,8),fr(4,16),fr(.5,1.3),[.7,.8,1],.9,.5,1)}
let shotT=-9;function photo(sx,sy){if(!playing||overT)return;if(time-shotT<.42)return true;shotT=time;const cw=cv.clientWidth,ch=cv.clientHeight;let best=null,bs=9e9;const c=[];
 for(const e of ents){if(!(e.fake||e.real)||e.z>pz()+2||e.z<pz()-175||e.got)continue;const q=proj([e.x,2,e.z]);if(!q)continue;const px=q[0]*cw,py=q[1]*ch,s=clamp(9*ch/q[2],46,150)*.75+14;c.push(e);let k;if(sx!=null){k=Math.hypot(px-sx,py-sy);if(k>s)continue}else{if(e.real||e.st=='wait'||e.st=='run'&&e.z<pz()-100)continue;k=(e.st=='run'||e.st=='look'?500:0)+(pz()-e.z)}if(e.fake&&(e.st=='flop'||e.st=='lie'||e.st=='flee'))k-=60;if(k<bs){bs=k;best=e}}
 if(sx!=null&&!best)return false;
 flash=CALM?.25:.8;Snd.fx('fx.shutter',.8)||Snd.fx('shutter',.8);
 if(!best){big('Nobody is faking. Yet.');return true}
 if(best.real){best.got=1;run.helped++;run.score+=60;bub('Real crash. Real claim.','',over_(best,6),1.8);msg("That one's real. We take care of those.");Snd.fx('fx.forgive',.6);hud();return true}
 if(best.st=='run'||best.st=='look'||best.st=='wait'){bub('Too soon! Wait for the flop.','',over_(best,8),1.2);return true}
 best.got=1;best.st='caught';best.t=0;run.photos++;run.kinds++;run.streak++;run.clean=0;const pts=150*Math.min(5,run.streak);run.score+=pts;shot=best;slow=.38;slowT=.5;
 bub(line('elf.busted',.9),'',over_(best,7),1.7);rateBump(-4,'pic');
 if(run.photos%3==0){run.shield=Math.min(3,run.shield+1);setTimeout(()=>{big('Accident Forgiveness!');santa('santa.earn');Snd.fx('fx.forgive',.7)},1300);msg('Three fakers on camera. You earned Accident Forgiveness.',3.4)}
 else{if(run.photos==1)msg("Nice shot! After a real crash, take photos once everyone is safe.");else if(Math.random()<.45)setTimeout(()=>santa('santa.photo',{soft:1}),700)}
 pop('+'+pts,best);hud();return true}
let shot=null;
function pop(t,e){bub(t,'bad',{own:'p'+Math.random(),f:()=>[e.x,10,e.z]},1)}
function crash(e){if(P.inv>0)return;P.inv=1.9;P.sorry=1.2;shake=CALM?.25:1;run.streak=0;run.clean=0;slow=.45;slowT=.35;Snd.fx('fx.crash',.9)||Snd.fx('crash',.9);
 for(let i=0;i<(REC&&window.SANTA_CAM?14:46);i++)puff(P.x+fr(-4,4),fr(.5,3),pz()-7+fr(-3,3),fr(-20,20),fr(5,24),fr(-34,6),fr(.7,2.2),[.86,.92,1.1],1,fr(.5,1),1);
 for(let i=0;i<22;i++)puff(P.x+fr(-2,2),3,pz()-6,fr(-18,18),fr(10,28),fr(-40,-5),fr(.35,.6),pick([[1.6,.25,.3],[.3,1.4,.6],[1.6,1.2,.3],[.4,.8,1.8]]),1,1.3,3);
 if(e.k=='sled'){e.solid=0;e.fly=0;e.vx=(e.x>=P.x?1:-1)*fr(12,20);bub(line('rider.crash',.7,{wait:.5}),'',over_(e,8),1.5)}else if(e.k=='bar'){for(const b of ents)if(b.k=='bar'&&Math.abs(b.z-e.z)<3){b.solid=0;b.fly=0;b.vx=fr(-12,12)}}else if(e.k=='wreck'){e.solid=0}
 P.v=Math.max(26,P.v*.55);
 if(run.shield>0){run.shield--;big('Forgiven!');santa('santa.forgive');msg('Accident Forgiveness used. Your rate stays put.');Snd.fx('fx.forgive',.8);P.sorry=0;hud();return}
 run.dents++;rateBump(run.dents==1?35:run.dents==2?55:90,'dent');Snd.fx('fx.dent',.6);
 if(run.dents>=3)return finish();
 santa('santa.crash');msg(run.dents==1?"One dent, and the rate went up. Stay four seconds behind the sled ahead.":'Two dents. One more and a claim gets filed.')}
const CALLS=[['Mrs. Claus'],['The North Pole'],['Head Elf'],['Toy Shop, line 2'],['Definitely Not an Elf'],['Your Cookie Order'],['Gramps']];
let callOn=0;
function ring(){callOn=4.6;$('call').querySelector('b').textContent=CALLS[run.calls++%CALLS.length][0];$('call').classList.add('on');Snd.ring()}
function hang(a){if(!callOn)return;callOn=0;$('call').classList.remove('on');if(a){$('frost').style.opacity=.94;setTimeout(()=>$('frost').style.opacity=0,1500);rateBump(12,'phone');msg('Phone down! Texting and sleighing costs you.');Snd.fx('fx.dent',.4)}else{rateBump(-3,'phone');run.score+=100;hud();if(run.calls<3)msg('Let it ring. Smart driver.')}}
function finish(){overT=.001;{const cz=pz()-P.v/1.5-1;for(const e of ents)if(e.solid&&e.z<pz()&&e.z>cz-34&&Math.abs(e.x-P.x)<7){e.solid=0;if(e.k!='wreck')e.dead=1}ents.push({k:'cop',tk:1,say:1,x:P.x-9.5,z:cz-1,s:-1,ph:2})}slow=.4;slowT=.9;Snd.stop();hang.off=callOn=0;$('call').classList.remove('on');setTimeout(()=>{santa('santa.over');Snd.fx('music.sting',.6)},500);setTimeout(()=>{if(overT)bub('License and sleigh registration, please.','',{own:'tk',f:()=>{const e=ents.find(e=>e.tk);return e?[e.x,10.5,e.z]:[P.x,10,pz()]}},2.6)},1500);setTimeout(card,REC?1e9:3400)}
const REC=Q.has('rec');
let best=0;try{best=+localStorage.getItem('santa-best')||0}catch(e){}
// up to three main sponsors: they take turns at the top of the start screen, and all of them show on the finish screen
function sponsors(){const M=SPON.filter(o=>o.spot=='main'),m=M[Math.random()*M.length|0],el=$('spon');if(m){const q=document.createElement('span');q.className='with';q.textContent='with '+m.name;document.querySelector('.by').append(q)}
 const row=el.querySelector('.logos');for(const o of SPON.slice(0,5)){if(!o.im)continue;const i=new Image();i.src=o.im.src;i.alt='';if(o.wide)i.className='w';row.append(i)}
 el.querySelector('b').textContent=SPON.length?'Meet our sponsors':"Put your business on Santa's street";el.querySelector('small').textContent=m?'Tonight\u2019s snow brought to you by '+(M.length>1?M.slice(0,-1).map(o=>o.name).join(', ')+' and '+M[M.length-1].name:m.name):SPON.length?'Local businesses that keep this game free':'Local shops can sponsor the signs in this game';el.addEventListener('click',()=>count('sponsors'))}
function card(){playing=false;$('g').classList.remove('play');$('g').classList.add('end');const s=run.score|0,nb=s>best;if(nb){best=s;try{localStorage.setItem('santa-best',s)}catch(e){}}
 $('oh').textContent=nb&&s>0?'New best! Also, claim filed.':'Claim filed!';if(nb)setTimeout(()=>line('santa.best'),700);
 const mi=Math.max(1,Math.round(dist()/52.8)/10);$('ow').textContent=run.photos?`Santa made it ${mi} ${mi==1?'mile':'miles'} and caught ${run.photos} ${run.photos==1?'elf':'elves'} faking it.`:`Santa made it ${mi} ${mi==1?'mile':'miles'}. The elves all got away with it.`;
 $('os').textContent=s.toLocaleString('en-US');$('ob').textContent='Best: '+best.toLocaleString('en-US');$('or').textContent='$'+run.rate+'/mo';
 const b=run.bill,L=[];const li=(t,v)=>{if(v)L.push(`<li>${t}<b class="${v>0?'u':'d'}">${v>0?'+':'\u2212'}$${Math.abs(v)}</b></li>`)};li(run.dents+' dents',b.dent);li('Fakers caught on camera',b.pic);li('Fakers who got away',b.away);li('Clean driving',b.clean);li(b.phone>0?'Answering the phone':'Letting the phone ring',b.phone);$('ol').innerHTML=L.join('');
 lessons();$('op').hidden=!run.pics.length;$('op').innerHTML='';run.pics.slice(-3).forEach(p=>{const f=document.createElement('figure'),i=new Image();i.src=p.src;i.alt='An elf caught faking';f.append(i,p.t);$('op').append(f)});
 $('over').hidden=false;$('over').scrollTop=0;$('oh').tabIndex=-1;$('oh').style.outline='none';$('oh').focus({preventScroll:true});board(s);count('finish');track('santa_over',{score:s,photos:run.photos,rate:run.rate,miles:mi,seconds:Math.round((performance.now()-t0)/1000),from:FROM||'none'})}
// what tonight taught: one for the road, one about insurance (facts and sources: learn.html)
const ROAD=[['crash','Leave room.','Stay at least four seconds behind the car ahead, and farther back on wet roads.'],['phone','Let it ring.','In Florida, police can stop you just for texting and driving.'],
 ['','Points add up.','In Florida, 12 points in 12 months means 30 days without a license.'],['','Teens, watch out.','Under 18, six points in 12 months gets your license restricted for a year.'],['','Ice on the road?','Slow down, and be gentle with the gas and the brakes.']],
 MONEY=[['crash','Crashes cost twice.','You pay for the crash, and an at-fault crash can raise your rate for years.'],['pic','Take photos.','Once everyone is safe, photos help show what really happened.'],['fake','Faking it is a crime.','Staging a crash for insurance money is a felony in Florida.'],
 ['forgive','Accident forgiveness','can keep a first at-fault crash from raising your rate. Ask if you have it.'],['','What is a deductible?','The part you pay first when you make a claim. A higher one usually lowers your bill.'],['','Liability or collision?','Liability pays for the other person. Collision helps fix your own car.']];
let learnt=0;try{learnt=+localStorage.getItem('santa-learn')||0}catch(e){}
function lessons(){const hit={crash:run.dents>0,phone:run.calls>0,pic:run.photos>0,fake:run.photos>0||run.told,forgive:run.photos>2},n=learnt++;try{localStorage.setItem('santa-learn',learnt)}catch(e){}
 $('le').innerHTML='';for(const[A,ic]of[[ROAD,'i-steer'],[MONEY,'i-shield']]){const own=A.filter(l=>hit[l[0]]),any=A.filter(l=>!l[0]),L=n%2&&any.length?any[(n>>1)%any.length]:own.length?own[(n>>1)%own.length]:any[n%any.length];
  const li=document.createElement('li'),b=document.createElement('b'),d=document.createElement('div');li.innerHTML=`<svg aria-hidden="true"><use href="#${ic}"/></svg>`;b.textContent=L[1]+' ';d.append(b,L[2]);li.append(d);$('le').append(li)}}
const FROM=((Q.get('from')||'').toLowerCase().match(/^(facebook|story|personal|instagram|linkedin|text|email|friend|qr|site|tiktok|tv)$/)||[])[0], CNT={}, t0=performance.now();
function count(n){CNT[n]=(CNT[n]||0)+1;if(REC||CNT[n]>25||!(/(^|\.)yourinspro\.com$/.test(location.hostname)||Q.has('count')))return;const f=document.createElement('iframe');f.src='count/'+n+'.html';f.title='';f.tabIndex=-1;f.setAttribute('aria-hidden','true');f.style.cssText='position:absolute;width:1px;height:1px;opacity:0;border:0;pointer-events:none;left:0;top:0';document.body.append(f);setTimeout(()=>f.remove(),9000)}
if(FROM)addEventListener('load',()=>setTimeout(()=>count('from-'+FROM),900));
$('qt').addEventListener('click',()=>count('quote'));document.querySelector('.fine a').addEventListener('click',()=>count('call'));
const track=(n,p)=>{try{window.yipTrack&&window.yipTrack(n,p)}catch(e){}};
function go(){try{Snd.start()}catch(e){}$('start').hidden=true;$('over').hidden=true;demo=false;const first=!$('g').dataset.on;$('g').dataset.on=1;reset(first);if(!first)cam.a=0;else sweep=0;overT=0;playing=true;$('g').classList.add('play');$('g').classList.remove('end');Snd.loops();setTimeout(()=>santa('santa.start'),350);msg(TOUCH?'Swipe to steer. Swipe up to hop. Tap the fakers.':'Arrows to steer and hop. Click the fakers or press Space.',4.2);count(first?'start':'again');track('santa_start',{from:FROM||'none'})}

// ---------------------------------------------------------------- little bits flying about
function puff(x,y,z,vx,vy,vz,s,c,a=1,life=.8,k=1){if(PARTS.length<520)PARTS.push({x,y,z,vx,vy,vz,s,c,a,life,t:life,k,g:k==3?24:k==1?16:0})}
function parts(dt){for(let i=PARTS.length-1;i>=0;i--){const p=PARTS[i];p.t-=dt;if(p.t<=0){PARTS[i]=PARTS[PARTS.length-1];PARTS.pop();continue}p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=p.g*dt;if(p.y<.1&&p.g){p.y=.1;p.vy*=-.25;p.vx*=.6;p.vz*=.6}const f=p.t/p.life,a=p.a*Math.min(1,f*2.2);sp(p.x,p.y,p.z,p.s*(p.k==1?1.5-f*.6:1),p.c[0]*a,p.c[1]*a,p.c[2]*a,p.k==1||p.k==3?a:0,p.k==3?3+((i*.37)%1):p.k)}}

// ---------------------------------------------------------------- every frame: rules
const HIT=(e,dz0,dz1,w)=>Math.abs(e.x-P.x)<w&&e.z>pz()-dz0&&e.z<pz()+dz1;
function update(dt){time+=dt;const D=dist(),top=overT?0:demo?37:46+50*(1-Math.exp(-D/5200));P.v+=(top-P.v)*ease(overT?1.5:.75,dt);P.d+=P.v*dt;const z=pz();
 const ox=P.x;P.x+=(lx(P.lane)-P.x)*ease(9.5,dt);P.vx=(P.x-ox)/Math.max(dt,1e-4);P.roll+=(clamp(-P.vx*.0085,-.36,.36)-P.roll)*ease(12,dt);P.yaw+=(clamp(-P.vx*.0068,-.32,.32)-P.yaw)*ease(12,dt);
 if(P.hop>=0){P.hop+=dt/.98;if(P.hop>=1){P.hop=-1;P.y=0;P.pit=0;shake=Math.max(shake,CALM?0:.22);Snd.fx('fx.land',.5);for(let i=0;i<24;i++)puff(P.x+fr(-4,4),.3,z+fr(-8,4),fr(-14,14),fr(3,9),fr(-6,10),fr(.6,1.4),[.8,.88,1.05],.95,.6,1)}else{P.y=4*8.6*P.hop*(1-P.hop);P.pit=(.5-P.hop)*.62}}
 if(P.cool>0)P.cool-=dt;if(P.inv>0)P.inv-=dt;if(P.sorry>0)P.sorry-=dt;
 street();const back=z+(demo||sweep<1||overT?180:46);if(items.length&&items[0].z>back){items=items.filter(i=>i.z<=back);signs=signs.filter(i=>i.z<=back);lights=lights.filter(i=>i.z<=back)}
 spawn();
 if(!demo&&!overT){run.secs=(run.secs||0)+dt;run.score+=P.v*dt*.42;run.clean+=dt;if(run.clean>9){run.clean=0;run.cleanN++;rateBump(-1,'clean');if(run.cleanN%4==2){santa('santa.clean',{soft:1})}}
  run.call-=dt;if(run.call<0&&!callOn){run.call=rnd(24,36);ring()}if(callOn){callOn-=dt;if(callOn<=0){callOn=.01;hang(false)}}
  const zn=Math.floor((P.d+40)/1200)%ZONES.length;if(zn!=run.zone){if(run.zone>=0)big(ZONES[zn].n);run.zone=zn}hud()}
 if(msgT>0){msgT-=dt;if(msgT<=0)$('msg').classList.remove('on')}
 for(const e of ents){e.ph+=dt;
  if(e.fly!=null){e.fly+=dt;e.x+=e.vx*dt;e.z-=P.v*.7*dt;e.y=Math.max(0,30*e.fly-34*e.fly*e.fly);continue}
  if(e.k=='sled'){if(e.on)e.z+=34*dt;else{const st=ents.find(o=>o!=e&&o.solid&&o.lane==e.lane&&o.z<e.z-1&&o.z>e.z-26&&(o.k!='sled'||o.v<e.v));if(st){if(st.k!='sled'){const to=[e.lane-1,e.lane+1].filter(l=>l>=0&&l<3&&!blocked(l,e.z-8,17)&&!(l==P.lane&&z-e.z<34));if(to.length&&!e.mv){e.lane=to[0];e.mv=1}else{e.v*=1-ease(4,dt);if(e.v<2&&z-e.z>150)e.dead=1}}else e.v=Math.max(3,st.v)}e.z-=e.v*dt}const tx=lx(e.lane);e.dx=(tx-e.x)*ease(4,dt);e.x+=e.dx;
   if(!e.pass&&e.z>z+4){e.pass=1;if(!demo&&!overT&&!e.bump&&P.offL==e.lane&&time-P.off<.85&&Math.abs(e.x-P.x)<12){run.score+=75;big('Close one!');Snd.fx('fx.honk',.35)}}
   if(e.z>z-60&&Math.random()<dt*22)puff(e.x+fr(-1,1),.4,e.z+3,fr(-3,3),fr(2,6),fr(2,9),fr(.4,.9),[.75,.84,1.05],.8,.5,1)}
  else if(e.k=='elf'){const near=z-e.z,sec=near/Math.max(20,P.v);
   if(e.st=='wait'){if(near<clamp(P.v*4.1,140,250)&&sec<4.4-(e.ph%.5)){e.st='run';e.t=0}}
   else if(e.st=='run'||e.st=='flee'){const dx=e.tx-e.x,dz=e.tz-e.z,l=Math.hypot(dx,dz),v=(e.st=='flee'?44:31)*dt;e.yaw=Math.atan2(-dx,-dz);if(l<=v){e.x=e.tx;e.z=e.tz;e.t=0;if(e.st=='run')e.st='look';else e.st='caught',e.got=e.got||2}else{e.x+=dx/l*v;e.z+=dz/l*v}}
   else{e.t+=dt;if(e.st=='look'&&e.t>.42){e.st='flop';e.t=0;if(near<230)bub(line('elf.flop',clamp(1.2-near/190,.25,.9),{pan:e.x/16,soft:1}),'',over_(e,7.5),2.3);for(let i=0;i<10;i++)puff(e.x+fr(-1.5,1.5),.3,e.z,fr(-6,6),fr(2,6),fr(-6,6),fr(.4,.9),[.8,.88,1.05],.9,.5,1)}else if(e.st=='flop'&&e.t>.5)e.st='lie'}
   if((e.st=='flop'||e.st=='lie'||e.st=='look')&&!e.got&&near<21&&near>0&&Math.abs(e.x-lx(P.lane))<5.5&&P.y<2){e.st='flee';e.tx=e.x<lx(P.lane)?lx(P.lane)-9.5:lx(P.lane)+9.5;if(Math.abs(e.tx)>15)e.tx=e.x<0?-15:15;if(e.lane==1)e.tx=e.x<P.x?-14.5:14.5;e.tz=e.z-6;bub('Yipe!','',over_(e,7),.8)}
   if(e.fake&&!e.got&&!e.gone&&e.z>z+7&&e.st!='wait'){e.gone=1;if(!demo&&!overT){run.streak=0;rateBump(2,'away');if(!run.told){run.told=1;msg("One got away! Staging a crash is a felony in Florida.",3.4)}}}}
  else if(e.k=='cop'){if(!e.say&&z-e.z<85&&z-e.z>20&&!demo&&time-run.bearT>9){e.say=1;run.bearT=time;bub(line('bear.idle',.8,{soft:1,pan:e.s*.6}),'',{own:e,f:()=>[e.x,10,e.z]},2.4)}}
  if(!overT){
   if(e.solid&&P.y<3.3&&HIT(e,e.k=='wreck'?15:13.5,3.5,e.w+1.0)&&(e.k!='bar'||Math.abs(e.x-P.x)<5.2)&&P.inv<=0){if(demo){e.solid=0;P.lane=P.lane==1?0:1}else{e.bump=1;crash(e)}}
   else if(!e.got&&!e.solid&&(e.k=='cookie'||e.k=='gift'||e.k=='cocoa'||e.k=='star')&&P.y<7&&HIT(e,9,3,4.9)){e.got=1;e.dead=1;const c=e.k=='gift'?[1.6,.5,.4]:e.k=='star'?[1.8,1.4,.3]:[1.5,1.0,.4];for(let i=0;i<9;i++)puff(e.x,3,e.z,fr(-9,9),fr(2,13),fr(-22,-4),fr(.5,1.1),c,0,.5,2);
    if(!demo){run.score+={cookie:10,star:50,gift:40,cocoa:25}[e.k];Snd.fx(e.k=='gift'?'fx.gift':e.k=='cookie'?'fx.cookie':'fx.star',.45)||Snd.fx('fx.pickup',.45);if(e.k=='cocoa'&&run.dents){run.dents--;big('Dent buffed out!');msg('Cocoa break. Good as new.')}hud()}}}}
 ents=ents.filter(e=>!e.dead&&e.z<z+(demo||sweep<1?120:e.fly!=null?60:30)&&!(e.fly>2.5));
 if(overT)overT+=dt;auto(dt)}
// the computer driver: title screen, teaser recording and testing
let AI={t:0,on:false};
function auto(dt){if(!(demo||AI.on)||overT)return;AI.t-=dt;if(AI.t>0)return;AI.t=.09;const z=pz(),s=P.v;const free=l=>{let f=260;for(const e of ents)if(e.solid&&(e.lane==l||Math.abs(e.x-lx(l))<5)&&e.z<z+5){const rel=e.k=='sled'?(e.on?s+34:Math.max(6,s-(e.v||0))):s,g=(z-13-e.z)/rel*s;if(g<f)f=Math.max(0,g)}return f},F=[0,1,2].map(free);
 const val=l=>Math.min(F[l],s*2.2)+ents.reduce((a,e)=>a+((e.k=='gift'||e.k=='cookie'||e.k=='star'||e.k=='cocoa')&&e.lane==l&&e.z<z-12&&e.z>z-90?6:0),0)-(l==P.lane?0:4);
 let b=P.lane;for(const l of[P.lane-1,P.lane+1])if(l>=0&&l<3&&F[l]>16&&val(l)>val(b)+2)b=l;
 if(F[P.lane]<s*.55&&F[b]<s*.7&&P.hop<0&&P.cool<=0){demo?(P.hop=0,P.cool=2.6):hop()}else if(b!=P.lane){P.off=time;P.offL=P.lane;P.lane=b}
 if(AI.on&&AI.snap!==0){const e=ents.find(e=>e.fake&&!e.got&&(e.st=='flop'||e.st=='lie')&&z-e.z<(AI.snap||62)&&z-e.z>14&&time-(AI.l||0)>.5);if(e){AI.l=time;photo()}}}

// ---------------------------------------------------------------- every frame: who stands where
const BUFS=[];
function D(n,m,t){const M=MESH[n];if(!M)return;add(M);const o=M.c++*20;M.b.set(m,o);const k=t||M.tint;M.b[o+16]=k[0];M.b[o+17]=k[1];M.b[o+18]=k[2];M.b[o+19]=0}
function add(M){if(!M.b){M.b=new Float32Array(20*16);M.c=0}else if((M.c+1)*20>M.b.length){const b=new Float32Array(M.b.length*2);b.set(M.b);M.b=b}}
const mir=(m,s)=>s<0?mul(m,S(-1,1,1)):m;
function drawSleigh(){const z=pz(),g=P.d*.115,vis=!(P.inv>0&&!overT&&Math.sin(time*42)>.55&&run.dents<3&&0);if(!vis)return;const run_=clamp(P.v/46,0,1.3),bob=P.hop<0?Math.abs(Math.sin(g*2))*.16*run_:0,wob=P.sorry>0?Math.sin(time*26)*.12*P.sorry:0,tip=overT?clamp(overT*1.4,0,1)*.12:0,TY=overT?-clamp(overT*.7,0,1)*.34:0,TS=Math.sin(-TY),TC=Math.cos(TY);
 const b=chain(T(P.x,P.y+bob,z),RY(P.yaw+wob*.6+TY),RX(P.pit*.8),RZ(P.roll+wob+tip));P.m=b;D('Sleigh',b);{const a=MESH.Sleigh.a.Back;if(a){const g=new Float32Array(20);g.set(chain(b,T(...a[0]),RY(a[2]*R+Math.PI),T(0,0,.07),S(a[1][0],a[1][1],1)));g.set(ADS.plate,16);plate={f:g,z:pz()}}}
 const seat=A('Santa_Body','Neck',[0,3,0]),st=A('Sleigh','Seat',[0,3,1]),sb=chain(b,T(...st),RX(Math.sin(g*2)*.03),RZ(-P.roll*.45));D('Santa_Body',sb);
 const talk=bubs.some(q=>q.on&&q.own=='santa'),hd=chain(sb,T(...seat),RY(clamp(-P.vx*.012,-.5,.5)+(P.sorry>0?Math.sin(time*18)*.35:0)),RX((talk?Math.sin(time*15)*.09-.1:0)-P.pit*.5));D('Santa_Head',hd);
 const sh=A('Santa_Body','Arm',[1.6,2.4,0]),hands=[];for(const s of[-1,1]){let rx=72+Math.sin(g*2+s)*5,rz=-s*10;if(s>0&&(P.hop>=0||P.cheer>0)){rx=168+Math.sin(time*14)*12;rz=18}if(P.sorry>0){rx=175;rz=s*22+Math.sin(time*22)*14}const am=chain(sb,T(s*sh[0],sh[1],sh[2]),RZ(rz*R),RX(rx*R));D('Santa_Arm',mir(am,s));hands.push(at(am,0,-CFG.arm,0))}
 for(const s of[-1,1]){const lag=clamp(P.vx*.05,-2.6,2.6),ph=g*2+(s>0?.9:0),lift=P.hop<0?Math.abs(Math.sin(ph))*.55*run_:.4,db=chain(T(P.x+s*CFG.deerX*TC+lag+TS*CFG.deerZ,P.y*1.04+lift+(P.hop>=0?P.pit*7:0),z-CFG.deerZ*TC+s*CFG.deerX*TS),RY(P.yaw*1.5+TY+(overT?clamp(overT*.8,0,1)*.16*-s:0)),RX(P.pit*.9+(P.hop<0?Math.sin(ph*1)*.07*run_:0)),RZ(P.roll*.5));D('Deer_Body',db);
  const no=A('Deer_Body','Nose',[0,5,-4]);if(s<0||!MESH.Deer_Nose){}if(s<0){const nm=chain(db,T(...no));D('Deer_Nose',nm);const w=at(nm,0,0,-.3);sp(...w,2.3+.35*Math.sin(time*7),1.7,.12,.10);P.nose=w}
  for(const[k,o]of[['LegF',0],['LegB',2.3]]){const l=A('Deer_Body',k,[.8,2.4,k=='LegF'?-1.4:1.6]);for(const q of[-1,1]){const a=P.hop>=0?(k=='LegF'?1.0:-1.0)+Math.sin(time*9+q)*.12:Math.sin(ph+o+q*.55)*.95*run_;D('Deer_Leg',chain(db,T(q*l[0],l[1],l[2]),RX(a)))}}
  const dr=at(db,...A('Deer_Body','Rein',[0,4,0])),fr_=at(b,...A('Sleigh',s<0?'ReinL':'ReinR',[s*1.6,2.6,-4]));D('Rein',strut(fr_,dr));D('Rein',strut(hands[s<0?0:1],fr_))}
 // snow spray and sparkle behind the runners
 if(P.hop<0&&!overT&&P.v>10)for(let i=0;i<2;i++)if(Math.random()<.75)puff(P.x+(Math.random()<.5?-1:1)*2.3-P.vx*.02,.25,z+4.5,fr(-3,3)-P.vx*.12,fr(1,5),fr(2,12),fr(.35,.95),[.72,.82,1.05],.75,fr(.3,.6),1);
 if(P.hop>=0||Math.random()<.42)for(let i=0;i<(P.hop>=0?3:1);i++)puff(P.x+fr(-2.6,2.6),P.y+fr(.4,3.4),z+5,fr(-2,2),fr(-1,3),fr(2,10),fr(.5,1.15),pick2([[1.7,1.25,.4],[.5,1.5,1.2],[1.6,.6,.9],[1.3,1.35,1.7]]),0,fr(.5,1.1),2);
 if(P.inv>0&&!overT){const a=.10+.05*Math.sin(time*16);sp(P.x,P.y+4,z-3,12,.25*a*4,.9*a*2,1.0*a*2)}}
const pick2=a=>a[Math.random()*a.length|0];
function drawElf(e){const S0=CFG.elfS,ph=e.ph;let up=0,rx=0,rz=0,aL=[0,0],aR=[0,0],lL=0,lR=0,hy=0,hx=0,yaw=e.yaw,lift=0;
 if(e.st=='wait'){yaw=e.x>0?Math.PI/2:-Math.PI/2;hx=.1;hy=Math.sin(ph*2)*.6}
 else if(e.st=='run'||e.st=='flee'){const c=ph*26;lL=Math.sin(c)*1.15;lR=-lL;up=Math.abs(Math.cos(c))*.6;aL=[2.6+Math.sin(c)*.5,-.35];aR=[2.6-Math.sin(c)*.5,.35];rx=-.16}
 else if(e.st=='look'){yaw=Math.PI;hy=Math.sin(e.t*15)*1.1;aL=[.3,-.3];aR=[.3,.3]}
 else{const c=e.st=='caught',f=c?1-clamp(e.t*4,0,1):e.st=='flop'?clamp(e.t*2.6,0,1):1,q=f*f*(3-2*f);yaw=Math.PI+(e.x>0?-1.25:1.25)*q+e.face*q;rx=q*1.42;up=e.st=='flop'?Math.sin(f*3.14)*3.4:0;lift=q;e.yw=yaw;
  if(c){const j=Math.max(0,1-e.t*.6);aL=[2.7,-.5+Math.sin(ph*16)*.2];aR=[2.7,.5-Math.sin(ph*16)*.2];hy=Math.sin(ph*12)*.35;up=Math.abs(Math.sin(ph*9))*1.1*j*(1-q)}
  else{const k=Math.sin(ph*7);aL=[2.5+k*.35,-.7];aR=[.5+Math.sin(ph*5)*.5,.95];lL=-.55+k*.28;lR=.12-k*.2;hy=k*.38;hx=-.12}}
 const hip=CFG.hip,b=chain(T(e.x,up,e.z),RY(yaw),S(S0),T(0,mix(hip,.95,lift),0),RX(rx),RZ(rz),T(0,0,0)),nk=A('E_Torso','Neck',[0,1.9,0]),ar=A('E_Torso','Arm',[.75,1.6,0]),lg=A('E_Torso','Leg',[.35,.1,0]);
 D('E_Torso',b,e.cl);const hm=chain(b,T(...nk),RY(hy),RX(hx));D('E_Head',hm,e.sk);D('E_Hat',chain(hm,T(...A('E_Head','Hat',[0,0,0]))),e.cl);if(e.brace&&e.st!='run'&&e.st!='wait'&&!(e.st=='caught'))D('E_Brace',chain(b,T(...nk)));
 for(const s of[-1,1]){const a=s<0?aL:aR,am=chain(b,T(s*ar[0],ar[1],ar[2]),RZ(a[1]),RX(a[0]));D('E_Arm',mir(am,s),e.cl);if(s>0&&e.cast&&(e.st=='lie'||e.st=='flop'))D('E_Cast',am);D('E_Leg',mir(chain(b,T(s*lg[0],lg[1],lg[2]),RX(s<0?lL:lR)),s))}
 if(e.st=='lie'){for(let i=0;i<2;i++){const a=ph*3+i*3.1;}}}
function drawEnts(){const z=pz();for(const e of ents){const y=e.y||0;
  if(e.k=='sled'){let m=chain(T(e.x,y+Math.abs(Math.sin(e.ph*11))*.12,e.z),RY(e.on?Math.PI:clamp(-(e.dx||0)*5,-.4,.4)),RZ(e.fly!=null?e.fly*7:Math.sin(e.ph*3)*.03));if(e.fly!=null)m=mul(m,RX(e.fly*5));D('Snowmobile',m,e.t);const s=A('Snowmobile','Seat',[0,2.4,.6]);if(e.fly==null)D('Rider',chain(m,T(...s),RY(Math.sin(e.ph*2)*.08)),e.t);else D('Rider',chain(T(e.x+e.vx*e.fly*.6,y*1.35+1,e.z+4),RZ(-e.fly*8),RX(e.fly*6)),e.t);
   if(e.on){const w=at(m,...A('Snowmobile','Light',[0,2.6,-4]));sp(...w,5.5,1.5,1.35,.95);sp(w[0],.4,w[2]+9,9,.30,.27,.18);lit(w,34,[1.5,1.35,.95])}else sp(e.x,2.2,e.z+3.8,1.5,1.4,.10,.06)}
  else if(e.k=='wreck'){D('Snowmobile',chain(T(e.x-1.3,1.7,e.z-3),RY(.7+e.a),RZ(1.45)),e.t);D('Snowmobile',chain(T(e.x+1.6,.2,e.z+3.4),RY(-.9+e.a),RX(-.12)),e.t2);for(let i=0;i<3;i++)D('Barrier',chain(T(e.x-3+i*3,0,e.z+16+Math.abs(i-1)*-1.2),S(.42)));
   if(e.z>z-190&&Math.random()<DT*(overT?5:19))puff(e.x-1.3+fr(-.6,.6),3.4,e.z-3,fr(-1.5,1.5),fr(4,8),fr(-1,1),fr(.9,1.9),[.20,.22,.33],.34,fr(.8,1.5),1.01);const bl=.55+.45*Math.sin(time*9);if(!(REC&&window.SANTA_CAM)){sp(e.x,2.6,e.z+15.5,7,1.4*bl,.55*bl,.06);lit([e.x,4,e.z+12],24,[1.5*bl,.6*bl,.1])}}
  else if(e.k=='elf')drawElf(e);
  else if(e.k=='rider'){D(MESH.Rider_Dizzy?'Rider_Dizzy':'Rider',chain(T(e.x,0,e.z),RY(Math.PI+Math.sin(e.ph)*.3),RZ(Math.sin(e.ph*3)*.07)),e.t);for(let i=0;i<4;i++){const a=e.ph*4+i*1.571;sp(e.x+Math.cos(a)*1.9,CFG.dizzy+Math.sin(a*2)*.2,e.z+Math.sin(a)*1.9,1.0,1.8,1.4,.3,0,2)}}
  else if(e.k=='bar'){let m=T(e.x,y,e.z);if(e.fly!=null)m=chain(m,RX(-e.fly*8),RZ(e.fly*4));D('Barrier',m)}
  else if(e.k=='cop')drawCop(e);
  else{const M={cookie:'Cookie',star:'Star',cocoa:'Cocoa',gift:e.m}[e.k],bo=Math.sin(e.ph*4+e.z)*.35;D(M,chain(T(e.x,CFG.pick+bo,e.z),RY(e.ph*2.6),S(CFG.ps[e.k]||1)));sp(e.x,CFG.pick+bo+.6,e.z,e.k=='cookie'?3.4:5.4,...(e.k=='gift'?[.65,.14,.12]:e.k=='cocoa'?[.2,.6,.55]:[.55,.36,.08]))}}}
function drawCop(e){const f=e.s>0?-1:1,b=chain(T(e.x,0,e.z),RY(Math.PI-f*-.55)),nk=A('Bear_Body','Neck',[0,4.4,0]),ar=A('Bear_Body','Arm',[1.6,3.8,0]);D('Bear_Body',b);const nod=Math.sin(e.ph*1.4)*.08;D('Bear_Head',chain(b,T(...nk),RY(Math.sin(e.ph*.8)*.4),RX(.06+nod)));const mu=Math.max(0,Math.sin(e.ph*.9))*.7;
 for(const s of[-1,1]){const am=chain(b,T(s*ar[0],ar[1],ar[2]),RZ(s*.18),RX(s>0?1.0+mu:1.05));D('Bear_Arm',mir(am,s));const h=chain(am,T(0,-CFG.bearArm,-.35),RX(s>0?-1.0-mu:-1.05));D(s>0?'Cocoa':'Donut',chain(h,S(s>0?.62:.7)))}
 const pm=chain(T(e.x+e.s*1.2,0,e.z-8),RY(Math.PI-f*-1.0));D('PatrolSled',pm);const L=at(pm,...A('PatrolSled','Light',[0,4.6,0])),k=Math.sin(time*11)>0,q=overT?2.6:4.4;sp(L[0]-1,L[1],L[2],q,...(k?[1.7,.10,.16]:[.05,.08,.4]));sp(L[0]+1,L[1],L[2],q,...(k?[.3,.04,.06]:[.12,.3,2.0]));lit(L,32,k?[1.5,.12,.2]:[.12,.35,1.8])}
let dl=[],plate=null;const lit=(p,r,c)=>{if(dl.length<24)dl.push({p,r,c})};

// ---------------------------------------------------------------- every frame: the picture
let V,E_=[0,20,30],KB=[0,.00036],AU=[[.1,1,.7],[.5,.2,.9]],Vx=[1,0,0],Vy=[0,1,0];
function proj(p){const z=Math.max(E_[2]-p[2],0),x=p[0]+KB[0]*z*z,y=p[1]-KB[1]*z*z,w=V[3]*x+V[7]*y+V[11]*p[2]+V[15];if(w<1)return null;return[(V[0]*x+V[4]*y+V[8]*p[2]+V[12])/w*.5+.5,.5-(V[1]*x+V[5]*y+V[9]*p[2]+V[13])/w*.5,w]}
const SUN=nrm([-.46,.80,.42]), NOSH=new Set(['Road','Ground','Hill','Garland']);
function gather(){for(const n in MESH)MESH[n].c=0;sprN=0;dl=[];const z=pz();
 const cut=overT>.3?f=>f[12]>9&&f[12]<62&&Math.abs(f[14]-z+4)<58:null;signs.forEach(s=>s.off=cut&&cut(s.f));for(const i of items){if(cut&&!NOSH.has(i.n)&&i.n!='SnowBank'&&cut(i.f))continue;const M=i.M;add(M);M.b.set(i.f,M.c++*20)}drawSleigh();drawEnts();parts(DT);
 for(const l of lights)if(l.z<z+20&&l.z>z-230&&!(cut&&l.p[0]>9&&Math.abs(l.p[2]-z+4)<58)){const p=l.p;if(l.h)sp(p[0],p[1],p[2],l.h*1.35,.46,.30,.12);}
 const near=lights.filter(l=>l.z<z+34&&l.z>z-120).sort((a,b)=>Math.abs(a.z-z+22)-Math.abs(b.z-z+22)).slice(0,NL-3);dl.sort((a,b)=>Math.abs(a.p[2]-z+20)-Math.abs(b.p[2]-z+20));const all=[{p:[P.x,P.y+5.5,z-7],r:27,c:[1.15,.72,.36]},...dl.slice(0,2),...near].slice(0,NL);if(flash>.05&&shot0)all[1]={p:[shot0.x,7,shot0.z+5],r:40,c:[1.8*flash,1.8*flash,2*flash]};
 LP.fill(0);LC.fill(0);all.forEach((l,i)=>{LP.set(l.p,i*4);LP[i*4+3]=l.r;LC.set(l.c,i*3)})}
let shot0=null;const LP=new Float32Array(NL*4),LC=new Float32Array(NL*3);
function meshes(skip){for(const n in MESH){const M=MESH[n];if(!M.c||skip&&NOSH.has(n))continue;gl.bindVertexArray(M.vao);gl.bindBuffer(gl.ARRAY_BUFFER,ib);gl.bufferData(gl.ARRAY_BUFFER,M.b.subarray(0,M.c*20),gl.STREAM_DRAW);gl.drawElementsInstanced(gl.TRIANGLES,M.n,M.t,0,M.c)}}
function common(u){gl.uniform3fv(u.E,E_);gl.uniform2fv(u.K,KB);gl.uniform1f(u.t0,time%1000);gl.uniform3fv(u.A0,AU[0]);gl.uniform3fv(u.A1,AU[1])}
let LV;
function shadows(){const c=[P.x*.5,0,pz()-(cam.a>1?-2:36)],r=cam.a>1?52:64,tx=2*r/SM,U=nrm(cross([0,1,0],SUN)),W2=cross(SUN,U);let a=dot(c,U),b=dot(c,W2);a=Math.round(a/tx)*tx;b=Math.round(b/tx)*tx;const k=dot(c,SUN),q=[0,1,2].map(i=>U[i]*a+W2[i]*b+SUN[i]*k),e=q.map((v,i)=>v+SUN[i]*110);LV=mul(ortho(r,10,230),look(e,q));
 gl.bindFramebuffer(gl.FRAMEBUFFER,shF);gl.viewport(0,0,SM,SM);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,3);gl.useProgram(shad.p);gl.uniformMatrix4fv(shad.u.V,false,LV);meshes(true);gl.disable(gl.POLYGON_OFFSET_FILL)}
function scene(eye,tgt,fov,w,h,roll=0){const vm=roll?mul(RZ(roll),look(eye,tgt)):look(eye,tgt),as=w/h;E_=eye;V=mul(persp(fov*R,as,.5,900),vm);Vx=[vm[0],vm[4],vm[8]];Vy=[vm[1],vm[5],vm[9]];
 gl.bindFramebuffer(gl.FRAMEBUFFER,msF.f);gl.viewport(0,0,w,h);gl.clearColor(.03,.04,.14,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
 gl.useProgram(main.p);let u=main.u;common(u);gl.uniformMatrix4fv(u.V,false,V);gl.uniformMatrix4fv(u.L,false,LV);gl.uniform3fv(u.N,SUN);gl.uniform4fv(u.P,LP);gl.uniform3fv(u.C,LC);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,palT);gl.uniform1i(u.X,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,shT);gl.uniform1i(u.Z,1);meshes(false);
 gl.depthFunc(gl.LEQUAL);gl.useProgram(sky.p);u=sky.u;common(u);const f=Math.tan(fov*R/2);gl.uniform2f(u.F,f*as,f);gl.uniformMatrix3fv(u.J,false,[vm[0],vm[4],vm[8],vm[1],vm[5],vm[9],vm[2],vm[6],vm[10]]);gl.uniform1f(u.cx,CX);gl.uniform1f(u.sf,SHF);gl.uniform1f(u.bk,vm[10]<0?Math.PI*(eye[0]>P.x?-1:1):0);gl.bindVertexArray(fullV);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.activeTexture(gl.TEXTURE0);
 if(signs.length){gl.useProgram(signP.p);u=signP.u;common(u);gl.uniformMatrix4fv(u.V,false,V);gl.bindTexture(gl.TEXTURE_2D,signT);gl.uniform1i(u.X,0);gl.uniform3f(u.LV,LEDV,AT,SH);const a=new Float32Array((signs.length+1)*20);let sn=0;for(const s of signs)if(!s.off)a.set(s.f,sn++*20);if(plate)a.set(plate.f,sn++*20);gl.bindVertexArray(quadV);gl.bindBuffer(gl.ARRAY_BUFFER,ib);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STREAM_DRAW);gl.drawArraysInstanced(gl.TRIANGLES,0,6,sn)}
 gl.useProgram(spr.p);u=spr.u;common(u);gl.uniformMatrix4fv(u.V,false,V);gl.uniform3fv(u.X,Vx);gl.uniform3fv(u.Y,Vy);gl.bindVertexArray(sprV);gl.bindBuffer(gl.ARRAY_BUFFER,sprB);gl.bufferSubData(gl.ARRAY_BUFFER,0,sprA,0,sprN*9);gl.drawArraysInstanced(gl.TRIANGLES,0,6,sprN);
 if(!window.NOSNOW){gl.useProgram(flake.p);u=flake.u;common(u);gl.uniformMatrix4fv(u.V,false,V);gl.uniform3fv(u.X,Vx);gl.uniform3fv(u.Y,Vy);gl.uniform3f(u.O,time*2.4,-time*6.5,time*1.2);gl.uniform3f(u.W,2.4,-6.5,P.v*.9+1.2);gl.bindVertexArray(flV);gl.drawArraysInstanced(gl.TRIANGLES,0,6,NF);}
 gl.depthMask(true);gl.disable(gl.BLEND);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,msF.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,res.f);gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.disable(gl.DEPTH_TEST)}
let CX=0,bloom=true,DT=.016;
function pass(p,o,f){gl.bindFramebuffer(gl.FRAMEBUFFER,o?o.f:null);gl.viewport(0,0,o?o.w:W,o?o.h:H);gl.useProgram(p.p);f(p.u);gl.bindVertexArray(fullV);gl.drawArrays(gl.TRIANGLES,0,3)}
const tx=(u,i,t)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(u,i)};
function finishPic(w,h,b){if(b){let s=res;for(let i=0;i<5;i++){const o=down[i];pass(bright,o,u=>{tx(u.X,0,s.t);gl.uniform2f(u.D,.5/s.w,.5/s.h);gl.uniform1f(u.th,i?0:1.12)});s=o}
  for(let i=3;i>=0;i--){const a=i==3?down[4]:up[i+1];pass(tent,up[i],u=>{tx(u.X,0,a.t);tx(u.Y,1,down[i].t);gl.uniform2f(u.D,1/a.w,1/a.h);gl.uniform1f(u.am,.85)})}}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.useProgram(comp.p);const u=comp.u;tx(u.X,0,res.t);tx(u.Y,1,up[0].t);gl.uniform2f(u.M,w/W,h/H);gl.uniform1f(u.bl,b?.26:0);gl.uniform1f(u.vg,b?.62:.2);gl.uniform1f(u.sat,1.13);gl.bindVertexArray(fullV);gl.drawArrays(gl.TRIANGLES,0,3)}
function camera(){if(REC&&window.SANTA_CAM){SHF=0;const c=window.SANTA_CAM(P,pz(),time);if(c)return c}const ot0=clamp(overT/2.7,0,1);const as=W/H,po=clamp((1.2-as)/.65,0,1),s=1-sweep*sweep*(3-2*sweep),a=demo?cam.a+Math.sin(time*.13)*.16:overT?0:cam.a*s,h=clamp(a/2.4,0,1),v=clamp((P.v-46)/50,0,1);
 let d=mix(25,33,po)+(overT?mix(0,5,ot0):0),y=mix(13.2,19.4,po),fov=mix(57,63,po)+v*7+(P.hop>=0?Math.sin(P.hop*3.14)*4:0);const ot=clamp(overT/2.7,0,1),oa=overT?2.05*ot*ot*(3-2*ot):0;
 const hd=mix(23,34,po),A_=a+oa,ed=mix(d,hd,h),ey=mix(y,mix(6.4,8.8,po),h)+P.y*.42*(1-h)-(overT?clamp(overT*2.4,0,5):0);const cx=P.x*mix(mix(.7,.8,po),1,h);
 const eye=[cx+Math.sin(A_)*ed,ey,pz()+Math.cos(A_)*ed-(h>0?h*4:0)],k=Math.cos(clamp(A_,0,1.57)),tgt=[P.x*mix(mix(.52,.66,po),1,h),mix(mix(3.6,2.4,po),mix(5.0,3.4,po),h)+P.y*.3,pz()-mix(2+k*24,5,h)];
 if(overT){tgt[1]=mix(tgt[1],4.2,ot);tgt[2]=mix(tgt[2],pz()-2,ot);tgt[0]=mix(tgt[0],P.x-2*ot,ot)}if(demo&&!REC)eye[0]=clamp(eye[0],-CFG.lamp+5,CFG.lamp-5);const j=shake*shake*1.5;for(let i=0;i<3;i++)eye[i]+=(Math.random()-.5)*j;SHF=(overT?-.44*ot:.40*h)*(1-po);return[eye,tgt,fov,-P.roll*.10*(1-h)]}
function draw(dt){DT=dt;resize();const zi=Math.floor((P.d+120)/1200)%ZONES.length;for(let i=0;i<3;i++){AU[0][i]+=(ZONES[zi].a[i]-AU[0][i])*ease(.8,dt);AU[1][i]+=(ZONES[zi].b[i]-AU[1][i])*ease(.8,dt)}
 KB[0]=(Math.sin(P.d*.0021)*.62+Math.sin(P.d*.00083+1)*.38)*.00052*(1-clamp(cam.a*(1-sweep),0,1));CX+=KB[0]*P.v*dt*-3.2;gather();shadows();
 if(shot){const e=shot,n=Math.min(REC?900:360,W,H),sd=e.x>0?-1:1;shot=null;shot0=e;const kb=KB;KB=[0,0];SHF=0;const sN=sprN;sprN=0;{const yw=e.yw||0,hx=e.x+Math.sin(yw)*1.0*CFG.elfS,hz=e.z+Math.cos(yw)*CFG.elfS;scene([hx+sd*2.4,8.6,hz+10.4],[hx,1.0,hz],40,n,n)};finishPic(n,n,false);KB=kb;sprN=sN;const c=document.createElement('canvas');c.width=c.height=n;c.getContext('2d').drawImage(cv,0,H-n,n,n,0,0,n,n);const t=pick2(TAGS);let src='';try{src=c.toDataURL('image/jpeg',.86)}catch(x){}run.pics.push({src,t});if(run.pics.length>3)run.pics.shift();const f=document.createElement('div');f.className='pol';f.append(c,t);$('g').append(f);f.onanimationend=()=>f.remove()}
 SHF=0;const[eye,tgt,fov,roll]=camera();scene(eye,tgt,fov,W,H,roll);finishPic(W,H,bloom)}
const TAGS=['Case closed.','Exhibit A','"Injured"','Oscar nominee','Ten out of ten flop','Fell on a snowflake'];

// ---------------------------------------------------------------- scoreboard
// Everybody can put initials on their own phone. The public board asks grown-ups for an email and a yes, and never asks a kid for one.
const RELAY='https://script.google.com/macros/s/AKfycbxCpUDzPkdKaIeAf5Okj4U8yKJyXrIR-lRmSxcnC2dqN7EwnZK73HIqOMecU-o4ynNe9A/exec';
const BADSET=new Set('ASS AZZ ARS ANL ANU ASL BJS BCH CLT CNT COC COK COQ COX CUM CUN CUL CLO CHN CHK DIC DIK DIX DCK DYK DMN DAM DTF DIE DED FAG FAP FAQ FGT FKU FUK FUC FUQ FUX FUU FCK FCU FKN FKK FKR FOK FKO FKD FXU GAY GAE GEY GOK GUK HOE HOR HRN HIV HTR HEL HLL JAP JEW JIZ JIS JZZ JCK KKK KYS KMS KUM KUN KNT KIL KLL KIK LES LSD LMF MLF MFR MFK MTF NAZ NIG NGR NGA NGG NGZ NGU NIP NUT NDE OMF PED PEN PIS PNS PNZ POO PRN PSY PUS PUT PTA PTO PND PAK PMS RAP RPE RPT SEX SXY SHT SHI SHZ SLT SLU SOB SPC SPK SPI STD STF SUC SUK SUX SKK TIT TTS TWT TNA TRD VAG VGN VRG WAP WTF WOP WHR XXX XTC ZOG ISI KLN KKW FU FK KK FUG'.split(' ')),BAD={test:v=>{v=v.toUpperCase();const r=[...v].reverse().join('');return BADSET.has(v)||/^(FU|F.K|FC|S.?HT|D.CK|KKK|C.NT|N.GG?)/.test(v)||/^(KKK|SSA|KUF|XES|GAF|GIN|MUC)$/.test(v)||r=='KUF'}};
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
// Santa names: picked from these lists, never typed
const NA=['Jolly','Frosty','Speedy','Snowy','Merry','Sleepy','Brave','Sparkly','Lucky','Giant','Sneaky','Sunny','Toasty','Dizzy'],NB=['Gator','Flamingo','Reindeer','Snowman','Polar Bear','Penguin','Elf','Gingerbread','Manatee','Moose','Cookie','Snowflake','Dolphin','Pelican'];
const nick=n=>Array.isArray(n)&&NA[n[0]]&&NB[n[1]]?`the ${NA[n[0]]} ${NB[n[1]]}`:'';
for(const[id,L]of[['n1',NA],['n2',NB]])L.forEach((t,i)=>{const o=document.createElement('option');o.value=i;o.textContent=t;$(id).append(o)});
const shuf=()=>{let a,b;do{a=Math.random()*NA.length|0;b=Math.random()*NB.length|0}while(a==$('n1').value&&b==$('n2').value);$('n1').value=a;$('n2').value=b};$('ns').addEventListener('click',shuf);
let TOP=null,mine=null;const topReady=fetch('scores.json',{cache:'no-cache'}).then(r=>r.json()).then(j=>TOP=(j.top||[]).filter(o=>/^[A-Z]{1,3}$/.test(o.i)&&o.s>0&&!BAD.test(o.i))).catch(()=>TOP=[]);
function rows(){const sent=store.get('santa-sent',[]),a=(TOP||[]).map(o=>({...o}));for(const o of sent)if(!a.some(b=>b.i==o.i&&b.s==o.s))a.push({...o,me:1});else a.find(b=>b.i==o.i&&b.s==o.s).me=1;return a.sort((x,y)=>y.s-x.s).slice(0,10)}
function drawBoard(){const a=rows(),l=$('bl');l.innerHTML='';$('bs').textContent=a.length?`Top score: ${a[0].i} ${a[0].s.toLocaleString('en-US')}`:'Nobody is on it yet. Be the first.';
 for(const o of a){const li=document.createElement('li'),b=document.createElement('b'),n=document.createElement('span');b.textContent=o.i;{const q=nick(o.n);if(q){const m=document.createElement('small');m.textContent=' '+q;b.append(m)}}n.textContent=o.s.toLocaleString('en-US');if(o.me)li.className='me';li.append(b,n);l.append(li)}
 const loc=store.get('santa-local',[]);$('bp').hidden=!loc.length;$('bp').textContent=loc.length?'On this phone: '+loc.slice(0,3).map(o=>[o.i,nick(o.n),o.s.toLocaleString('en-US')].filter(Boolean).join(' ')).join(', '):''}
async function board(score){mine={s:score,photos:run.photos,secs:Math.round(run.secs||0),rate:run.rate};$('bf').hidden=$('be').hidden=true;$('bt').textContent='';await topReady;drawBoard();const a=rows(),loc=store.get('santa-local',[]);
 const pub=score>=500&&!store.get('santa-sent',[]).some(o=>o.s>=score)&&(a.length<10||score>a[9].s),own=score>=500&&(loc.length<3||score>loc[2].s);mine.pub=pub;if(!pub&&!own)return;$('bf').hidden=false;$('bh').textContent=pub?"You made Santa's top 10!":'Top 3 on this phone!';$('bi').value=store.get('santa-init','');{const k=store.get('santa-nick',null);if(nick(k)){$('n1').value=k[0];$('n2').value=k[1]}else shuf()}$('bn').textContent=pub?'Put me on the board':'Save my score'}
$('bf').addEventListener('submit',e=>{e.preventDefault();const v=$('bi').value.toUpperCase().replace(/[^A-Z]/g,'').slice(0,3);if(!v){$('bt').textContent='Type one to three letters first.';$('bi').focus();return}if(BAD.test(v)){$('bt').textContent='Santa heard that. Try different letters.';$('bi').select();return}
 store.set('santa-init',v);mine.i=v;mine.n=[+$('n1').value,+$('n2').value];store.set('santa-nick',mine.n);const loc=store.get('santa-local',[]).filter(o=>!(o.i==v&&o.s==mine.s));loc.push({i:v,s:mine.s,n:mine.n});loc.sort((a,b)=>b.s-a.s);store.set('santa-local',loc.slice(0,3));$('bf').hidden=true;count('initials');drawBoard();
 if(!mine.pub||store.get('santa-young',0)){$('bt').textContent='Saved on this phone.';return}$('bt').textContent='Saved on this phone. The public board is next.';$('be').hidden=false;$('by1').hidden=false;$('by2').hidden=true;$('yr').value='';$('yr').focus({preventScroll:true})});
$('yr').addEventListener('change',()=>{const y=+$('yr').value;if(!y)return;if(new Date().getFullYear()-y<18){store.set('santa-young',1);$('be').hidden=true;$('bt').textContent='Your score is saved on this phone. The public board is for grown-ups.';return}$('by1').hidden=true;$('by2').hidden=false;$('bt').textContent='';$('em').focus({preventScroll:true})});
const bm=(t,el)=>{const p=$('bm');p.textContent=t||'';p.hidden=!t;if(el){el.focus({preventScroll:true});p.scrollIntoView({block:'center',behavior:'smooth'})}};
$('ok').addEventListener('change',()=>{$('ok').parentNode.classList.remove('no');bm('')});$('em').addEventListener('input',()=>bm(''));$('bg').addEventListener('mousedown',e=>e.preventDefault());/* keeps the phone keyboard from moving the button away under the finger */
$('be').addEventListener('submit',async e=>{e.preventDefault();if($('bg').disabled)return;const em=$('em').value.trim(),t=$('bt'),ck=$('ok').parentNode;if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)){bm('Please check your email address.',$('em'));return}if(!$('ok').checked){ck.classList.remove('no');void ck.offsetWidth;ck.classList.add('no');bm('Tap the white box to say yes, then tap the button.',$('ok'));return}
 const m=mine,b=$('bg');b.disabled=true;t.textContent='';bm('Sending your score to the North Pole...');const n=m.s.toLocaleString('en-US'),f={Initials:m.i,'Santa name':nick(m.n),'Name code':m.n.join('-'),Score:n,Email:em,'18 or older':'Yes','Agreed to email':'Yes','Agreement wording':$('okt').textContent.trim(),'Agreement time':new Date().toISOString(),'Elves caught':String(m.photos),'Seconds played':String(m.secs),'Final rate':'$'+m.rate,'Came from':FROM||'none','Page URL':location.origin+location.pathname};
 const c=new AbortController(),tm=setTimeout(()=>c.abort(),60000);try{const r=await fetch(RELAY,{method:'POST',signal:c.signal,headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'form',site:'yip',subject:`Santa scoreboard: ${m.i} ${n}`,honey:'',replyTo:em,fields:f,files:[]})}),j=await r.json();if(!r.ok||!j.ok)throw 0;
  const sent=store.get('santa-sent',[]);sent.push({i:m.i,s:m.s,n:m.n});store.set('santa-sent',sent.slice(-5));m.pub=false;bm('');$('be').hidden=true;$('be').reset();drawBoard();$('bd').open=true;t.textContent="You're on Santa's scoreboard. Everybody else will see it within the hour.";count('board');track('santa_board',{score:m.s})}
 catch(x){bm('That did not go through. Please try again.')}clearTimeout(tm);b.disabled=false});
{const y=new Date().getFullYear(),f=document.createDocumentFragment();for(let i=y-4;i>y-100;i--){const o=document.createElement('option');o.textContent=o.value=i;f.append(o)}$('yr').append(f)}

// ---------------------------------------------------------------- keys, taps, swipes
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.target.closest&&e.target.closest('input,select'))return;const k=e.key;if(!playing)return;if(/^(Arrow|\s$| $)/.test(k))e.preventDefault();if(e.repeat)return;if(k=='ArrowLeft'||k=='a'||k=='A')go_(-1);else if(k=='ArrowRight'||k=='d'||k=='D')go_(1);else if(k=='ArrowUp'||k=='w'||k=='W')hop();else if(k==' ')photo();else if(k=='m'||k=='M')mute()});
const go_=d=>{P.off=time;P.offL=P.lane;steer(d)};
let tch=null;const pg=$('g');
pg.addEventListener('pointerdown',e=>{if(!playing||e.target.closest('button,#call'))return;tch={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),d:0};if(e.pointerType=='mouse'){photo(e.clientX,e.clientY)||photo()}});
pg.addEventListener('pointermove',e=>{if(!tch||tch.d||e.pointerId!=tch.id||e.pointerType=='mouse')return;const x=e.clientX-tch.x,y=e.clientY-tch.y;if(Math.abs(x)>(tch.s?120:26)&&Math.abs(x)>Math.abs(y)){tch.d=1;go_(x<0?-1:1);tch={id:e.pointerId,x:e.clientX,y:e.clientY,t:0,d:0,s:1}}else if(y<-30){tch.d=1;hop()}});
addEventListener('pointerup',e=>{if(tch&&tch.id!=e.pointerId)return;if(tch&&!tch.d&&!tch.s&&e.pointerType!='mouse'&&playing&&!e.target.closest('button,#call')){if(!photo(e.clientX,e.clientY)){const f=e.clientX/innerWidth;if(f<.36)go_(-1);else if(f>.64)go_(1)}}tch=null});addEventListener('pointercancel',e=>{if(!tch||tch.id==e.pointerId)tch=null});for(const t of['pointerdown','touchend','click'])addEventListener(t,()=>Snd.wake(),{passive:true});
const tap=(i,f)=>{$(i).addEventListener('pointerdown',e=>{e.preventDefault();f()});$(i).addEventListener('click',e=>{if(e.detail===0)f()})};tap('pL',()=>go_(-1));tap('pR',()=>go_(1));tap('pHop',hop);tap('pPic',()=>photo());tap('ans',()=>hang(true));tap('ign',()=>hang(false));
function mute(){Snd.on=!Snd.on;if(Snd.main)Snd.main.gain.value=Snd.on?1:0;$('snd').setAttribute('aria-pressed',Snd.on);sndIcon()}const sndIcon=()=>{$('snd').querySelector('.on').style.display=Snd.on?'':'none';$('snd').querySelector('.off').style.display=Snd.on?'none':''};$('snd').onclick=mute;sndIcon();
$('go').onclick=go;$('ag').onclick=go;
$('shr').onclick=async()=>{count('share');const u='https://yourinspro.com/santa/?from=friend',t=`I scored ${(run.score|0).toLocaleString('en-US')}${run.photos?` and caught ${run.photos} ${run.photos==1?'elf':'elves'} faking crashes`:' in Santa Claims'}. Beat that:`;
 try{if(navigator.share){await navigator.share({title:'Santa Claims',text:t,url:u});return}}catch(e){if(e&&e.name=='AbortError')return}
 try{await navigator.clipboard.writeText(t+' '+u);$('shr').textContent='Copied. Paste it anywhere.';return}catch(e){}
 let ok=null;try{ok=prompt('Copy this and send it to a friend:',t+' '+u)}catch(e){}if(ok==null)$('shr').textContent='Send them yourinspro.com/santa'};
if(TOUCH){$('h1').textContent='with a swipe or the arrows';$('h2').textContent='with a swipe up';$('h3').textContent='with a tap'}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&playing&&!overT&&!REC){slow=.35;slowT=1.5;P.inv=Math.max(P.inv,2)}last=0;if(!Snd.x||REC)return;document.hidden?Snd.x.suspend():Snd.x.resume();last=0});
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!$('over').hidden){$('ag').onclick=()=>location.reload();return}let n=0;try{n=+sessionStorage.getItem('sx')||0;sessionStorage.setItem('sx',n+1)}catch(x){}if(n<2)location.reload();else{playing=false;Snd.stop();$('g').classList.remove('play');$('start').hidden=false;$('go').textContent='Tap to reload the game';$('go').onclick=()=>{try{sessionStorage.removeItem('sx')}catch(x){}location.reload()}}});

// ---------------------------------------------------------------- go
let last=0,slowF=0,frames=0;
function step(dt){if(slowT>0){slowT-=dt;if(slowT<=0)slow=1}const g=dt*(slowT>0?slow:1);if(sweep<1&&!demo)sweep=Math.min(1,sweep+dt/1.7);if(playing||demo||overT)update(g);shake=Math.max(0,shake-dt*2.1);flash=Math.max(0,flash-dt*3.4);$('flash').style.opacity=flash*.75;if(flash<=0)shot0=null;$('cool').style.height=clamp(P.cool/2.6,0,1)*100+'%';draw(g);pins_(dt)}
function loop(t){requestAnimationFrame(loop);const ms_=last?t-last:16;last=t;if(ms_>400)return;step(Math.min(.05,ms_/1000));
 frames++;slowF=slowF*.97+ms_*.03;if(frames>150&&slowF>21.5&&!(slowF>30.5&&slowF<36)&&!Q.has('hq')){frames=0;slowF=16;if(maxD>1.01)maxD=Math.max(1,maxD-.3);else if(ms>2){ms=2;W=0}else if(maxD>.75)maxD-=.12;else bloom=false}}
async function load(){const im=s=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=s});
 const[k,m,p,up,phone,arms,play,em,fp,memes]=await Promise.all([fetch('kit.glb').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null),fetch('kit.json').then(r=>r.ok?r.json():null).catch(()=>null),im('palette.png'),im('img/pro-up.webp'),im('img/pro-phone.webp'),im('img/pro-arms.webp'),im('img/pro-play.webp'),im('img/emblem.png'),im('img/flpu.webp'),im('img/memes.webp'),document.fonts?document.fonts.load('700 40px Mont').catch(()=>0):0]);
 if(k)loadKit(k,m.meshes||m);else if(window.fakeKit)window.fakeKit();else{$('go').textContent='The sleigh got stuck. Please reload.';return}
 palT=tex(p,true,0);gl.bindTexture(gl.TEXTURE_2D,palT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);{try{const today=new Date().toLocaleDateString('en-CA'),live=o=>o&&o.name&&(!o.from||o.from<=today)&&(!o.until||today<=o.until),rank={main:0,town:1,shop:2,sign:3};SPON=((await(await fetch('sponsors.json')).json()).sponsors||[]).filter(live).sort((a,b)=>(rank[a.spot]??3)-(rank[b.spot]??3)).slice(0,24);await Promise.all(SPON.map(async o=>{if(o.picture)o.im=await im('img/'+o.picture)}))}catch(e){SPON=[]}try{buildSigns({up,phone,arms,play,em,fp,memes})}catch(e){console.error(e);SPON=[];buildSigns({up,phone,arms,play,em,fp,memes})}sponsors()}tune();reset();
 $('go').disabled=false;$('go').textContent='Start the sleigh';$('go').focus({preventScroll:true});Snd.load();if(!REC)requestAnimationFrame(loop);window.SANTA={step,go,photo,hop,steer:go_,AI,get P(){return P},get run(){return run},get ents(){return ents},set ents(v){ents=v},get items(){return items},get signs(){return signs},proj(w){const z=Math.max(E_[2]-w[2],0)**2,b=[w[0]+KB[0]*z,w[1]-KB[1]*z,w[2],1],c=[0,1,2,3].map(i=>V[i]*b[0]+V[i+4]*b[1]+V[i+8]*b[2]+V[i+12]);return[c[0]/c[3]*.5+.5,.5-c[1]/c[3]*.5]},ADS,get flash(){return flash},get time(){return time},ends:()=>overT,card,big,msg,MESH,CFG,fix:(w,h)=>{fixed=[w,h];W=0;resize()},cam,set demo(v){demo=v},Snd,draw,get perf(){return{ms:slowF,maxD,msaa:ms,bloom,W,H,spr:sprN}},gl}}
function tune(){Object.assign(CFG,{arm:2.1,deerX:2.0,deerZ:9.6,elfS:1.22,hip:2.1,dizzy:5.4,pick:1.3,ps:{cookie:1.35,star:1.35,cocoa:1.9,gift:1.1},bearArm:2.15,sayY:10})}
load().catch(e=>{$('go').textContent='Something froze. Please reload.';console.error(e)});
