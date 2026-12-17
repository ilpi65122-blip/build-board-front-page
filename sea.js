/* The opening, drawn live on the graphics card: a still sky picture, a moving sea and the real app screenshot.
   Nothing here is a film, so it is as sharp as the screen and never has to jump inside a file.
   The water is drawn first, on a picture of its own that gets smaller on a slow computer; the app and sky are always drawn at full size.
   window.Sea(canvas, skyUrl, appUrl, onready) gives back draw(options) or stays silent when WebGL 2 is missing. */
window.Sea = function (canvas, skyUrl, appUrl, onready, onfail) {
  'use strict';
  var gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  if (!gl) { onfail(); return null; }
  var VS = '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}';
  var HEAD = ['#version 300 es', 'precision highp float;out vec4 o;uniform sampler2D sky,app,water;uniform vec2 R;uniform vec3 cam,scr;uniform float t,pitch,yaw,tanV,A,w,on;',
    /* Back from screen colours to light and forth again (same film curve as the sky picture), so reflections keep their glow. */
    'vec3 lin(vec3 c){vec3 y=min(pow(c,vec3(2.2)),.985),a=1.-.983729*y,b=.0245786-.432951*y,k=-.0000905-.238081*y;return (-b+sqrt(max(b*b-4.*a*k,0.)))/(2.*a);}',
    'vec3 scrn(vec3 x){x=(x*(x+.0245786)-.0000905)/(x*(.983729*x+.432951)+.238081);return pow(clamp(x,0.,1.),vec3(1./2.2));}',
    'vec2 at(vec3 d){return vec2(atan(d.x,d.z)/2.5+.5,1.-pow(clamp((asin(clamp(d.y,-1.,1.))-.0004)/.9,0.,1.),.66667));}',
    'const vec2 H=vec2(.5,.296875);',
    /* Where a ray meets the app: x, y on its face and the distance. */
    'vec3 hit(vec3 p,vec3 d){vec3 n=vec3(sin(A),0.,-cos(A)),r=vec3(cos(A),0.,sin(A));float k=dot(scr-p,n)/dot(d,n);vec3 h=p+d*k-scr;return vec3(dot(h,r)/w,h.y/w,k);}',
    'float box(vec2 q,float r){vec2 a=abs(q)-H+r;return length(max(a,0.))+min(max(a.x,a.y),0.)-r;}',
    'float lit(float x){return smoothstep(0.,1.,on*1.5-abs(x)*.9);}',
    /* Waves: twenty-six of them, long to short. Those too small for a pixel are left out and make the mirror softer instead. */
    'vec3 sea(vec2 p,float foot){float a=0.,f=.21,s=1.18,m=1.;vec2 g=vec2(0.);float lost=0.;for(int i=0;i<26;i++){vec2 d=vec2(sin(a),cos(a));d=normalize(d*vec2(.62,1.));float x=dot(d,p)*f+t*s*sqrt(f*9.8)*.30;float e=exp(sin(x)-1.),q=-e*cos(x);float keep=exp(-pow(f*foot*1.1,2.));vec2 k=d*q*m*f;g+=k*keep;lost+=(1.-keep*keep)*m*m*f*f*.12;p+=d*q*m*.32;a+=2.399+.17*float(i);m*=.80;f*=1.205;}return vec3(g,lost);}',
    'vec3 world(vec3 p,vec3 d,float lod){d.y=max(abs(d.y),.0006);d=normalize(d);vec3 c=lin(textureLod(sky,at(d),lod).rgb);vec3 h=hit(p,d);if(h.z>0.){float b=box(h.xy,.012),e=.004+lod*.004;float m=1.-smoothstep(-e,e,b);if(m>0.){vec3 s=pow(textureLod(app,vec2(h.x+.5,.5-h.y/.59375),2.+lod).rgb,vec3(2.2))*lit(h.x)*.30+.0015;c=mix(c,s,m);}}return c;}',
    'vec3 ray(){vec2 u=(gl_FragCoord.xy*2.-R)/R.y*tanV;float cp=cos(pitch),sp=sin(pitch);vec3 d=normalize(vec3(u,1.));d=vec3(d.x,d.y*cp+d.z*sp,d.z*cp-d.y*sp);return vec3(d.x*cos(yaw)+d.z*sin(yaw),d.y,d.z*cos(yaw)-d.x*sin(yaw));}'].join('\n');
  /* Pass 1: the water. */
  var WATER = HEAD + ['', 'void main(){vec3 d=ray(),c;float hz=2.*tanV/R.y;vec3 h=hit(cam,d);if(h.z>0.&&box(h.xy,.012)<-.02){o=vec4(0.,0.,0.,1.);return;}d.y=min(d.y,-.0003);',
    'float k=min(-cam.y/d.y,30.);vec3 p=cam+d*k;p.y=.0005;float foot=k*1000.*hz*mix(1.,min(1./max(-d.y,.002),60.),.35);vec3 s=sea(p.xz*1000.,foot);',
    'vec2 g=s.xy*.40;float rough=sqrt(s.z)*.40+.010;vec3 sum=vec3(0.);float fr=0.;for(int i=0;i<5;i++){float j=(float(i)-2.)*.62;vec3 n=normalize(vec3(-g.x,1.,-g.y-j*rough));vec3 r=reflect(d,n);float f=.02+.98*pow(1.-clamp(dot(-d,n),0.,1.),5.);sum+=world(p,r,1.5+rough*14.)*f;fr+=f;}sum*=.2;fr*=.2;',
    'c=sum+(1.-fr)*vec3(.010,.018,.040);vec3 far=lin(textureLod(sky,at(vec3(d.x,.0012,d.z)),2.).rgb);c=mix(c,far,smoothstep(1.5,14.,k)*.55);o=vec4(scrn(c),1.);}'].join('\n');
  /* Pass 2: sky, water and the untouched app screenshot, four samples per pixel, with a thin metal edge. */
  var SCENE = HEAD + ['', 'void main(){vec3 d=ray(),c;float hz=2.*tanV/R.y;vec3 w0=textureLod(water,gl_FragCoord.xy/R,0.).rgb;',
    'vec3 sk=textureGrad(sky,at(vec3(d.x,max(d.y,0.),d.z)),vec2(hz/2.5,0.),vec2(0.,hz/1.2)).rgb;c=mix(w0,sk,smoothstep(-hz*.5,hz*.5,d.y));',
    'vec3 h=hit(cam,d);vec2 dx=dFdx(h.xy),dy=dFdy(h.xy);if(h.z>0.){float b=box(h.xy,.012),e=length(vec2(dFdx(b),dFdy(b)))*.7+1e-6;float body=1.-smoothstep(-e,e,b-.0030),face=1.-smoothstep(-e,e,b);if(body>0.){vec3 s=vec3(0.);for(int i=0;i<4;i++){vec2 j=vec2(i==0?.125:i==1?.375:i==2?-.125:-.375,i==0?.375:i==1?-.125:i==2?-.375:.125),q=h.xy+dx*j.x+dy*j.y;s+=textureGrad(app,vec2(q.x+.5,.5-q.y/.59375),dx*vec2(1.,-1.684)*.5,dy*vec2(1.,-1.684)*.5).rgb;}s=s*.25*lit(h.x)+vec3(.018,.022,.032)*(1.-lit(h.x));vec3 rim=mix(vec3(.34,.40,.49),vec3(.62,.60,.64),smoothstep(-.3,.3,h.y));c=mix(c,mix(rim,s,face),body);}}',
    'c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;o=vec4(c,1.);}'].join('\n');
  var A, B, fb, wt, ww = 0, wh = 0, ready = 0, dead = false, sources = [], timer = null;
  var NAMES = ['sky', 'app', 'water', 'R', 'cam', 'scr', 't', 'pitch', 'yaw', 'tanV', 'A', 'w', 'on'];
  function make(fs) {
    var pr = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(pr, s); });
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    var u = { pr: pr }; gl.useProgram(pr); NAMES.forEach(function (n) { u[n] = gl.getUniformLocation(pr, n); });
    gl.uniform1i(u.sky, 0); gl.uniform1i(u.app, 1); gl.uniform1i(u.water, 2); return u;
  }
  function build() { A = make(WATER); B = A && make(SCENE); fb = gl.createFramebuffer(); wt = null; ww = wh = 0; asks = []; timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'); return !!B; }
  /* How large the water (and, only as a last resort, the whole picture) is drawn. The speed decides. */
  var STEPS = [[1, 1], [1, .84], [1, .7], [1, .58], [1, .48], [1, .4], [.8, .4], [.64, .4]], step = -1, asks = [], slow = 0, fast = 0, n = 0, last = 0, rest = 0;
  function judge(ms, limit) {
    if (rest > 0) { rest--; return; }
    if (ms > limit) { fast = 0; if (++slow > 4 && step < STEPS.length - 1) { step++; slow = 0; rest = 6; } }
    else if (ms < limit * .3) { slow = 0; if (++fast > 30 && step > 0) { step--; fast = 0; rest = 6; } } else slow = fast = 0;
  }
  function measure(now) {
    if (timer) {
      while (asks.length && gl.getQueryParameter(asks[0], gl.QUERY_RESULT_AVAILABLE)) { var q = asks.shift(); if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) judge(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6, 5); gl.deleteQuery(q); }
      return n++ % 6 === 0 && asks.length < 4;
    }
    var d = now - last; last = now; if (d < 100) judge(d > 21 ? 99 : 10, 21); return false;
  }
  function upload(i) {
    var fine = gl.getExtension('EXT_texture_filter_anisotropic');
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, sources[i]); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (fine) gl.texParameterf(gl.TEXTURE_2D, fine.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(16, gl.getParameter(fine.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }
  if (!build()) { onfail(); return null; }
  [skyUrl, appUrl].forEach(function (u, i) {
    var im = new Image(); im.onload = function () { im.decode().catch(function () {}).then(function () { sources[i] = im; if (dead) return; upload(i); if (++ready === 2) onready(); }); }; im.onerror = onfail; im.src = u;
  });
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); dead = true; });
  canvas.addEventListener('webglcontextrestored', function () { dead = false; if (build()) { upload(0); upload(1); } });
  function tell(u, o, W, H) {
    gl.useProgram(u.pr); gl.viewport(0, 0, W, H); gl.uniform2f(u.R, W, H); gl.uniform3fv(u.cam, o.cam); gl.uniform3fv(u.scr, o.scr);
    ['t', 'pitch', 'yaw', 'tanV', 'A', 'w', 'on'].forEach(function (k) { gl.uniform1f(u[k], o[k]); });
  }
  return function (o) {
    if (ready < 2 || dead) return;
    if (step < 0) { var want = Math.sqrt(1.8e6 / (o.W * o.H)); step = 0; while (step < 5 && STEPS[step][1] > want) step++; }
    var ask = measure(o.now), K = STEPS[step][0], W = Math.round(o.W * K), H = Math.round(o.H * K), a = Math.round(W * STEPS[step][1]), b = Math.round(H * STEPS[step][1]), q;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    gl.activeTexture(gl.TEXTURE2); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    if (a !== ww || b !== wh) {
      if (wt) gl.deleteTexture(wt); wt = gl.createTexture(); ww = a; wh = b; gl.bindTexture(gl.TEXTURE_2D, wt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, a, b);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (x) { gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]); });
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, wt, 0);
    }
    if (ask) { q = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, q); }
    /* Only the part below the horizon needs water. */
    gl.bindTexture(gl.TEXTURE_2D, null); tell(A, o, a, b);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, a, Math.max(1, Math.min(b, Math.ceil((1 - Math.tan(o.pitch) / o.tanV) / 2 * b) + 3))); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, wt); tell(B, o, W, H); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (ask) { gl.endQuery(timer.TIME_ELAPSED_EXT); asks.push(q); }
    canvas.dataset.step = step;
  };
};
