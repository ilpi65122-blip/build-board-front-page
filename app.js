/* Build Board front page. Order: helpers, films, scroll scenes, carousel, 22 lights, panels, hold to say yes, simulation. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var all = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  var portrait = matchMedia('(max-width: 900px) and (orientation: portrait)');
  var still = root.classList.contains('calm'), paused = false;
  calm.addEventListener('change', function () { location.reload(); });
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function span(x, a, b) { return clamp((x - a) / (b - a), 0, 1); }
  function ease(x) { return x * x * (3 - 2 * x); }
  function mix(a, b, t) { return a + (b - a) * t; }
  /* How far a tall section has been scrolled through: 0 when it fills the window, 1 when it starts to leave. */
  function through(el) { var r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1); }
  function near(el, m) { var r = el.getBoundingClientRect(); return r.bottom > -m && r.top < innerHeight + m; }

  /* ---------- Headline letters ---------- */
  function cut(h) {
    var lines = all(':scope > span', h), text = lines.map(function (l) { return l.textContent; }).join(' '), n = 0;
    h.setAttribute('aria-label', text);
    lines.forEach(function (l) {
      var words = l.textContent.split(' '); l.textContent = ''; l.setAttribute('aria-hidden', 'true');
      words.forEach(function (w, i) {
        if (i) l.appendChild(document.createTextNode(' '));
        var b = document.createElement('span'); b.className = 'w'; b.style.display = 'inline-block';
        w.split('').forEach(function (c) { var e = document.createElement('i'); e.textContent = c; e.style.setProperty('--n', n++); b.appendChild(e); });
        l.appendChild(b);
      });
    });
    h.classList.add('cut');
  }
  function say(h, a, b) {
    h.textContent = ''; [a, b].forEach(function (t, i) { if (i) h.appendChild(document.createTextNode(' ')); var s = document.createElement('span'); s.textContent = t; h.appendChild(s); });
    h.classList.remove('go'); cut(h); void h.offsetWidth; h.classList.add('go');
  }
  var wides = all('.wide'); wides.forEach(cut);
  /* Near the mouse a letter grows wide and heavy, then springs back. */
  var warm = [], hx = -1e4, hy = -1e4;
  addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; hx = e.clientX; hy = e.clientY; }, { passive: true });
  function swell() {
    if (paused) return;
    wides.forEach(function (h) {
      if (!h.classList.contains('go')) return;
      var r = h.getBoundingClientRect(), R = 150, close = hx > r.left - R && hx < r.right + R && hy > r.top - R * .6 && hy < r.bottom + R * .6;
      if (!close && !h.warm) return; h.warm = false;
      all('i', h).forEach(function (l) {
        var b = l.getBoundingClientRect(), d = close ? Math.hypot(b.left + b.width / 2 - hx, (b.top + b.height / 2 - hy) * 1.4) : 1e4, to = d < R ? ease(1 - d / R) : 0;
        var v = (l.v || 0) + (to - (l.v || 0)) * .16; if (v < .004 && !to) v = 0; if (v === (l.v || 0)) return;
        l.v = v; if (v) h.warm = true; l.style.fontStretch = v ? 62 + v * 60 + '%' : ''; l.style.fontWeight = v ? Math.round(800 + v * 100) : ''; l.style.color = v > .25 ? 'color-mix(in srgb, currentcolor, var(--glint) ' + Math.round(v * 90) + '%)' : '';
      });
    });
  }

  /* ---------- Films. They simply play: jumping inside a film is what makes a page stutter. ---------- */
  function Film(id, name, phone) { this.el = $(id); this.name = name; this.phone = phone; this.state = 0; }
  Film.prototype.load = function () {
    if (this.state) return; this.state = 1;
    var me = this, v = this.el, h264 = v.canPlayType('video/mp4; codecs="avc1.640033"'), tall = this.phone && portrait.matches;
    var big = !tall && h264 && Math.max(innerWidth, innerHeight * 16 / 9) * (devicePixelRatio || 1) > 2700;
    var url = 'film/' + this.name + (tall ? '-phone' : big ? '-big' : '') + (h264 ? '.mp4' : '.webm');
    v.addEventListener('loadeddata', function () { me.state = 2; me.end = v.duration; if (me.onready) me.onready(); }, { once: true });
    /* If the browser refuses the copy in memory, play the file itself; if that fails too, the still picture stays. */
    v.addEventListener('error', function () { if (v.src.indexOf('blob:') === 0) { v.src = url; v.load(); } });
    fetch(url).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) { v.src = URL.createObjectURL(b); v.load(); }).catch(function () { v.src = url; v.load(); });
  };
  Film.prototype.play = function (at) { if (this.state !== 2) return; if (this.secs) this.el.playbackRate = this.end / this.secs; if (at !== undefined) this.el.currentTime = at; var p = this.el.play(); if (p) p.catch(function () {}); };

  /* ---------- 1. The flight. The sea is drawn live, see sea.js ---------- */
  var flight = $('flight'), copy = $('copy'), app = $('app'), tell = $('tell'), dusk = $('dusk'), shade = flight.querySelector('.shade'), pops = all('.pop'), says = all('#tell li');
  var sea = null, seaOn = false, lit0 = 0, water = 0, then = 0, fp = -1, drawn = '';
  /* The screen switches on once. If the pictures are slow to arrive, the page shows the lit screen at once instead. */
  var late = setTimeout(function () { $('off').classList.add('gone'); lit0 = -1e5; }, 1800);
  function startSea() {
    var small = innerWidth <= 900;
    sea = window.Sea && window.Sea($('sea'), small ? 'img/sky-small.webp' : 'img/sky.webp', small ? 'img/tour-small.webp' : 'img/tour.webp', function () {
      clearTimeout(late); seaOn = true; if (!lit0) lit0 = performance.now() + 250; if (through(flight) > .005 || paused) lit0 = -1e5; $('sea').classList.add('ready');
    }, function () { clearTimeout(late); $('off').classList.add('gone'); });
  }
  var mx = 0, my = 0, sx = 0, sy = 0;
  addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; } }, { passive: true });
  function fly(now) {
    var dt = Math.min(.1, (now - then) / 1000); then = now;
    if (!near(flight, 0)) { fp = -1; return; }
    /* The picture glides after the scroll wheel instead of jumping with each click of it. */
    var to = through(flight); fp = fp < 0 || paused ? to : fp + (to - fp) * (1 - Math.exp(-dt * 11)); if (Math.abs(to - fp) < 2e-5) fp = to;
    var p = fp, W = innerWidth, H = flight.firstElementChild.clientHeight, tall = portrait.matches;
    var out = span(p, .03, .16);
    copy.style.opacity = 1 - out; copy.style.translate = '0 ' + (-out * 90) + 'px'; copy.style.visibility = out === 1 ? 'hidden' : 'visible'; shade.style.opacity = 1 - out;
    /* The flight ends right in front of the app; from there the same picture goes on as a normal image. It is never blown up past its real size. */
    var dpr = devicePixelRatio || 1, fw = tall ? Math.max(W, H * 9 / 16) : Math.min(Math.max(W, H * 16 / 9), Math.max(1400, 4300 / dpr)), swap = span(p, .485, .53), s = ease(span(p, .53, .66));
    var small = W <= 900, tw = small ? Math.min(W * .9, 620) : Math.min(W * .56, H * 1.15), cx = small ? 0 : W * .18, cy = small ? -H * (H < 720 ? .3 : .24) : -H * .02;
    var k = mix(1, tw / fw, s);
    app.style.width = fw + 'px'; app.style.height = fw * 1520 / 2560 + 'px'; app.style.borderRadius = mix(fw < W ? fw * .012 : 0, 14 / k, Math.min(1, s * 5)) + 'px';
    app.style.visibility = swap > 0 ? 'visible' : 'hidden'; app.style.opacity = swap;
    var soft = paused ? 0 : 1 - Math.exp(-dt * 5); sx += (mx - sx) * soft; sy += (my - sy) * soft; if (!paused && Math.abs(mx - sx) + Math.abs(my - sy) < .004) { sx = mx; sy = my; }
    if (seaOn && p < .56) { if (!paused) water += dt; swim(now, span(p, 0, .5), W, H, fw, tall, Math.min(dpr, small ? 2 : 3)); }
    app.style.transform = 'translate(-50%, -50%) translate(' + cx * s + 'px,' + cy * s + 'px) perspective(1800px) rotateY(' + (s * (-9 + sx * 8)) + 'deg) rotateX(' + (s * (3 - sy * 7)) + 'deg) scale(' + k + ')';
    dusk.style.opacity = span(p, .525, .55);
    var r = ease(span(p, .615, .68)); tell.style.visibility = r > .01 ? 'visible' : 'hidden'; tell.style.opacity = r; tell.style.translate = (1 - r) * -60 + 'px 0';
    var n = p > .88 ? 3 : p > .79 ? 2 : p > .7 ? 1 : 0;
    pops.forEach(function (x, i) { x.classList.toggle('in', i < n); x.style.translate = sx * (i + 1) * -22 + 'px ' + sy * (i + 1) * -16 + 'px'; });
    says.forEach(function (x, i) { x.classList.toggle('on', i === n - 1); });
  }

  /* Where the camera is: low above the water at first, straight in front of the app at the end. */
  function swim(now, a, W, H, fw, tall, dpr) {
    var e = a * a * a * (a * (a * 6 - 15) + 10), as = W / H, scr = tall ? [0, .0345, .15] : [.0425, .0345, .135], A = tall ? -.12 : -.2, w = tall ? .118 : .098;
    var tanV = tall ? Math.max(.9, .506 / as) : as > 1.778 ? Math.max(.889 / as, .42) : .5 * Math.min(1.35, Math.max(1, 1.45 / as));
    var D = w * H / (2 * tanV * fw), q = 1 - e, sway = Math.sin(water * .5) * .0004 * q;
    /* Paused and nothing moved: the last picture simply stays. */
    var key = [W, H, dpr, e, sx, sy, water].join(); if (key === drawn && now - lit0 > 1500) return; drawn = key;
    sea({ now: now, W: Math.round(W * dpr), H: Math.round(H * dpr), t: water, scr: scr, w: w, A: A, tanV: tanV, on: ease(span(now - lit0, 0, 1300)),
      cam: [mix(sx * .003, scr[0] + Math.sin(A) * D, e), mix(.012 - sy * .0012, scr[1], e) + sway, mix(0, scr[2] - Math.cos(A) * D, e)],
      pitch: mix(tall ? -.005 : .035, 0, ease(Math.min(1, e / .8))), yaw: mix(sx * .012, -A, e) });
  }

  /* ---------- 2. The chat that forgets ---------- */
  var forget = $('forget'), bubbles = all('#chat .fade'), notes = all('#notes li');
  function lose() {
    if (!near(forget, 0)) return; var p = through(forget);
    bubbles.forEach(function (b, i) { var g = ease(span(p, .1 + i * .15, .24 + i * .15)); b.style.setProperty('--g', g); notes[i].classList.toggle('in', g > .55); });
    forget.classList.toggle('kept', p > .36);
    /* Phone: the chat moves up as messages vanish, and the paper rises under it. */
    var s = innerWidth <= 900 ? ease(span(p, .1, .68)) : 0, up = bubbles[3].nextElementSibling.offsetTop - bubbles[0].offsetTop;
    $('chat').style.translate = '0 ' + -up * s + 'px'; $('notes').style.translate = innerWidth <= 900 ? '0 ' + (1 - s) * 400 + 'px' : '';
  }

  /* ---------- Shimmers: lost messages turn to dust, fly to the paper and become notes ---------- */
  var dust = $('dust'), gl = null, U = {}, spots = null, clock = 0, seenAt = 0;
  function layout() {
    var pin = forget.firstElementChild, W = pin.clientWidth, H = pin.clientHeight, small = W <= 900, o = { W: W, H: H, a: [], b: [] };
    function at(e) { var x = 0, y = 0, n = e; while (n && n !== pin) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return [x, y, e.offsetWidth, e.offsetHeight]; }
    bubbles.forEach(function (e) { o.a.push.apply(o.a, at(e)); }); notes.forEach(function (e) { o.b.push.apply(o.b, at(e)); });
    o.paper = at($('notes')); o.flock = small ? [W * .5, H * .74, W * .40, H * .13] : [W * .70, H * .25, Math.min(W * .24, 430), H * .16];
    spots = o; var d = Math.min(devicePixelRatio || 1, 2); dust.width = W * d; dust.height = H * d; o.d = d;
  }
  var VS = 'precision highp float;attribute vec4 s;attribute vec4 q;uniform vec2 R;uniform float p,t,d,lift,sink;uniform vec4 A[4],B[4],F,P;uniform vec2 M;varying vec4 c;' +
    'float S(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}' +
    /* The flock: a tilted ring that breathes, thick on one side, like a swarm of starlings. */
    'vec2 flock(){float a=s.x*6.2832;a+=.8*sin(a-1.1+t*.05)+t*.09;float w=.10+.26*(.5+.5*sin(a*2.+t*.21));float r=1.+w*(q.x-.5)*2.6+.07*sin(a*3.-t*.5);vec2 e=vec2(cos(a),sin(a))*r;e+=w*vec2(q.y-.5,q.z-.5)*1.5;e=vec2(e.x*.96-e.y*.28,e.y+e.x*.42*sin(t*.11+.8));return F.xy+e*F.zw;}' +
    'void main(){vec2 f=flock(),x;float al=1.,g=floor(s.y*4.);vec4 a=A[0],b=B[0];if(g>2.5){a=A[3];b=B[3];}else if(g>1.5){a=A[2];b=B[2];}else if(g>.5){a=A[1];b=B[1];}' +
    'if(s.w<.42){float e=S(.70+.12*q.w,.86+.12*q.w,p);float u=fract(s.z+t*.012)*2.*(P.z+P.w);vec2 o;if(u<P.z)o=vec2(u,0.);else if(u<P.z+P.w)o=vec2(P.z,u-P.z);else if(u<2.*P.z+P.w)o=vec2(2.*P.z+P.w-u,P.w);else o=vec2(0.,2.*(P.z+P.w)-u);vec2 n=o-P.zw*.5;o+=normalize(n+.01)*(q.x*q.y*64.-3.);x=mix(f,P.xy+vec2(0.,sink)+o,e);}' +
    'else{float T=.11+g*.15+s.z*.07,k=S(0.,1.,(p-T)/.25);vec2 m=a.xy+vec2(0.,lift)+a.zw*vec2(q.x,q.y),e=b.xy+vec2(0.,sink)+b.zw*vec2(q.z,.5+.5*(q.y-.5));vec2 v=f+vec2(q.z-.5,q.w-.5)*60.;x=mix(mix(m,v,k),mix(v,e,k),k);al=S(.0,.06,k)*(1.-S(.93,1.,k));}' +
    'x+=4.*vec2(sin(t*1.3+s.z*40.),cos(t*1.1+s.x*40.));vec2 z=x-M;float l=length(z);x+=z/(l+1.)*46.*(1.-S(0.,130.,l));' +
    'float tw=.45+.55*sin(t*(1.2+q.w*2.6)+q.z*40.);gl_Position=vec4(x.x/R.x*2.-1.,1.-x.y/R.y*2.,0.,1.);gl_PointSize=d*(1.7+3.4*pow(q.w,4.)+1.1*tw);' +
    'vec3 C=q.y>.87?vec3(1.,.70,.47):vec3(.92,.97,1.);c=vec4(C,al*(.28+.72*tw));}';
  var FS = 'precision mediump float;varying vec4 c;void main(){float r=length(gl_PointCoord-.5);float a=c.a*smoothstep(.5,.22,r);gl_FragColor=vec4(c.rgb*a,a);}';
  function dustOn() {
    try {
      gl = dust.getContext('webgl', { antialias: false }); if (!gl) return;
      var pr = gl.createProgram(); [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(pr, s); });
      gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(pr)); gl = null; return; } gl.useProgram(pr);
      ['R', 'p', 't', 'd', 'lift', 'sink', 'A', 'B', 'F', 'P', 'M'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
      var N = innerWidth <= 900 ? 7000 : 17000, v = new Float32Array(N * 8); for (var i = 0; i < v.length; i++) v[i] = Math.random(); dust.n = N;
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      ['s', 'q'].forEach(function (n, i) { var l = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, i * 16); });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    } catch (e) { gl = null; }
  }
  dust.addEventListener('webglcontextlost', function (e) { e.preventDefault(); gl = null; });
  dust.addEventListener('webglcontextrestored', dustOn);
  function shimmer(now) {
    if (!near(forget, 0)) { seenAt = 0; return; } if (!gl || gl.isContextLost()) return;
    if (!spots) layout(); if (seenAt && !paused) clock += Math.min(.05, (now - seenAt) / 1000); seenAt = now;
    var o = spots, p = still ? 1 : through(forget), r = dust.getBoundingClientRect(), s = !still && innerWidth <= 900 ? ease(span(p, .1, .68)) : 0;
    gl.viewport(0, 0, dust.width, dust.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U.R, o.W, o.H); gl.uniform1f(U.p, p); gl.uniform1f(U.t, clock + 20); gl.uniform1f(U.d, o.d);
    gl.uniform1f(U.lift, s ? -(bubbles[3].nextElementSibling.offsetTop - bubbles[0].offsetTop) * s : 0); gl.uniform1f(U.sink, !still && innerWidth <= 900 ? (1 - s) * 400 : 0);
    gl.uniform4fv(U.A, o.a); gl.uniform4fv(U.B, o.b); gl.uniform4fv(U.F, o.flock); gl.uniform4fv(U.P, o.paper); gl.uniform2f(U.M, hx - r.left, hy - r.top);
    gl.drawArrays(gl.POINTS, 0, dust.n);
  }
  dustOn();

  /* ---------- 5. Tickets: each one pops its picture, the ones below shrink a little ---------- */
  var tickets = all('.ticket');
  function pile() {
    tickets.forEach(function (t, i) {
      var r = t.getBoundingClientRect(); if (r.top < innerHeight * .62) t.classList.add('in');
      var n = tickets[i + 1]; if (n) t.style.setProperty('--q', ease(1 - span(n.getBoundingClientRect().top - r.top, 0, innerHeight * .8)));
    });
  }

  /* ---------- 6. The 22 lights ---------- */
  var B = ['d-done', 'l-done', 'Finished'], T = ['d-wait', 'l-wait', 'Being tested'], N = ['d-on', 'l-on', 'Not ready'];
  var PARTS = [
    ['Open a project', 'You choose a folder. The board opens it and remembers it.', B],
    ['Read the notes', 'The board reads the notes of your project. It cannot read every kind yet.', N],
    ['Set up the notes', 'In a new project, the board offers to create the note files for you.', B],
    ['Connect GitHub', 'GitHub is an online store for code. The board shows whether it is connected.', T],
    ['The big list', 'All parts of your app in one list that you can fold open and closed.', T],
    ['Search', 'Find parts of your app by a word or by their mark.', B],
    ['One part in full', 'Everything about one part: the text, the numbers and the progress.', N],
    ['Change a part', 'What you change on the board is saved in your project’s own text file.', B],
    ['The people', 'See who uses your app, and which parts are for them.', B],
    ['Add an idea', 'One sentence is enough. The idea stays with the part it belongs to.', B],
    ['Make a ticket', 'An idea becomes a small job. Today the ticket opens with empty fields, and you fill them in.', N],
    ['Plan the waves', 'The board puts jobs in groups, so that two jobs never change the same file at the same time.', B],
    ['Start the builders', 'One AI writes the test first. Then another AI writes the code.', T],
    ['Watch the work', 'Follow each job while it runs. You can stop it at any time.', T],
    ['Collect the result', 'Work that passes its test is saved as one change. If it fails, the builder gets one more try.', T],
    ['Send a proposal', 'The change goes to GitHub as a proposal. Your main version stays as it is.', T],
    ['A second look', 'Another AI reads the work. It may look, but it may not change anything.', T],
    ['The list of problems', 'Problems, suggestions and warnings stay with the part they are about.', B],
    ['Park a problem', 'Set a problem aside for later, with a reason. It stays on the list.', B],
    ['Sign off', 'You say that a part is finished. The board can still miss a problem that nobody wrote down.', N],
    ['Ask a question', 'Ask the Genie, the helper in the app, about your project. It names the notes behind its answer.', T],
    ['Get suggestions', 'The Genie can write a first version of a note. Nothing is saved until you accept it.', T]
  ];
  var SPOTS = {"d":[[13.55,48.08],[16.14,49.11],[19.04,49.51],[22.1,50.3],[25.35,50.66],[28.48,51.65],[32.14,52.15],[35.79,52.95],[39.58,54.0],[43.61,54.72],[47.68,55.97],[52.26,55.97],[56.32,55.22],[60.44,54.3],[64.4,53.04],[68.14,52.2],[71.48,51.5],[74.9,50.74],[77.77,50.45],[81.04,49.39],[83.89,48.69],[86.65,48.07]],"p":[[28.42,47.46],[29.82,48.3],[31.54,48.91],[33.36,49.7],[35.34,50.35],[37.07,51.27],[39.38,52.03],[41.55,52.94],[43.78,53.99],[46.2,54.94],[48.54,56.14],[51.39,56.14],[53.72,55.14],[56.24,54.1],[58.68,52.98],[60.98,52.05],[62.87,51.21],[64.96,50.38],[66.48,49.76],[68.56,48.86],[70.2,48.13],[71.82,47.45]]};
  var parts = $('parts'), sky = $('sky'), f2 = new Film('v2', 'lights', true), lit = -1, formed = false, since = 0;
  var dots = PARTS.map(function (x, i) {
    var b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-label', x[0] + ', ' + x[2][2]); b.appendChild(document.createElement('i'));
    b.addEventListener('click', function () { light(i); }); b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') light(i); }); sky.appendChild(b); return b;
  });
  function badge(el, kind, dark) { el.innerHTML = '<svg aria-hidden="true"><use href="#' + kind[dark ? 0 : 1] + '"/></svg>' + kind[2]; }
  function light(i) {
    i = (i + 22) % 22; if (i === lit) return; lit = i;
    dots.forEach(function (d, k) { d.setAttribute('aria-pressed', k === i); });
    $('part-t').textContent = PARTS[i][0]; $('part-p').textContent = PARTS[i][1]; badge($('part-s'), PARTS[i][2]);
    $('p-range').value = i + 1; $('p-range').setAttribute('aria-valuetext', (i + 1) + ' of 22: ' + PARTS[i][0] + ', ' + PARTS[i][2][2]);
  }
  $('p-prev').addEventListener('click', function () { light(lit - 1); });
  $('p-next').addEventListener('click', function () { light(lit + 1); });
  $('p-range').addEventListener('input', function () { light(this.value - 1); });
  function place() {
    var pin = parts.firstElementChild, W = pin.clientWidth, H = pin.clientHeight, t = portrait.matches, r = t ? 9 / 16 : 16 / 9, w = Math.max(W, H * r);
    sky.style.width = w + 'px'; sky.style.height = w / r + 'px';
    (t ? SPOTS.p : SPOTS.d).forEach(function (s, i) { dots[i].style.left = s[0] + '%'; dots[i].style.top = s[1] + '%'; });
  }
  light(0);
  function form() {
    if (formed || !near(parts, 0)) return; var top = parts.getBoundingClientRect().top, v = f2.el;
    if (f2.state === 2 && !v.classList.contains('ready')) v.classList.add('ready');
    if (top > innerHeight * .12) return; if (!since) since = performance.now();
    if (paused && f2.state === 2) v.currentTime = f2.end - .02; else if (f2.state === 2 && v.paused && !v.ended) f2.play();
    /* A film that is late gets 2.5 seconds. Without it the still picture already shows all lights in place. */
    if (f2.state === 2 ? paused || v.ended || v.currentTime > f2.end - .35 : performance.now() - since > 2500) { formed = true; parts.classList.add('formed'); }
  }

  /* ---------- 3. The carousel and the pop-up ---------- */
  var SHOTS = [
    ['flow-picked', 1800, 873, 'Every part has a mark', 'Pick a part and read what it should do, in plain words.', 'The list of parts with Reserve a loaf picked. Its details are on the right.'],
    ['tour', 2560, 1520, 'Your whole app at a glance', 'The menu, the list of all parts, and their marks. The GitHub connection in this picture is a test stand-in.', 'The main screen with the menu, the list of ten parts, and the status marks.'],
    ['idea', 960, 552, 'One sentence is enough', 'Write down an idea the moment you have it. It stays with the part it belongs to.', 'The window Add idea with the text: Show a small picture of each bread.', 1],
    ['waves', 1328, 840, 'Jobs in the right order', 'Jobs that would change the same file wait for each other, and the board tells you why.', 'Two waves with two tickets each.', 1],
    ['personas', 1800, 687, 'Who is each part for?', 'See the people your app is made for, and the parts each of them uses.', 'The people screen: Neighbour and Baker, with the parts for the neighbour.'],
    ['genie-answer', 1304, 676, 'Ask about your own project', 'The Genie answers and names its sources. Still being tested: a test program wrote this answer, not an AI.', 'An example answer with a list of the notes it used.', 1],
    ['signoff-blocked', 680, 1080, 'No yes while a problem is open', 'One problem is still open, so the board refuses. First you fix it or park it.', 'A part with the red line: 1 open problem. Sign-off waits until it is parked or fixed.', 1],
    ['signed-off', 1800, 893, 'Built, because you said so', 'After your yes, the mark of this part turns green.', 'The part Reserve a loaf with a green mark and the word Built.']
  ];
  var reel = $('reel'), box = $('box'), cur = -1;
  SHOTS.forEach(function (s, i) {
    var li = document.createElement('li'), b = document.createElement('button'), im = document.createElement('img');
    b.type = 'button'; b.className = 'shot' + (s[6] ? ' pad' : ''); b.tabIndex = -1; b.setAttribute('aria-label', 'See large: ' + s[3]);
    im.src = 'img/' + s[0] + '.webp'; im.width = s[1]; im.height = s[2]; im.alt = s[5]; im.draggable = false; im.loading = 'lazy'; im.decoding = 'async';
    b.appendChild(im); li.appendChild(b); reel.appendChild(li);
    b.addEventListener('click', function () { if (moved) return; if (i !== cur) go(i); else open(i); });
  });
  var slides = all('li', reel);
  function go(i, now) { i = clamp(i, 0, SHOTS.length - 1); reel.scrollTo({ left: slides[i].offsetLeft - slides[0].offsetLeft, behavior: now || still ? 'instant' : 'smooth' }); }
  function turn3d() {
    var mid = reel.scrollLeft + reel.clientWidth / 2, best = 0, bd = 1e9;
    slides.forEach(function (li, i) {
      var d = (li.offsetLeft - reel.offsetLeft + li.offsetWidth / 2 - mid) / li.offsetWidth, a = Math.min(1.4, Math.abs(d)), c = li.firstChild;
      c.style.setProperty('--d', clamp(d, -1.4, 1.4).toFixed(3)); c.style.setProperty('--a', a.toFixed(3)); li.style.setProperty('--z', 10 - Math.round(a * 4));
      if (a < bd) { bd = a; best = i; }
    });
    if (best !== cur) { cur = best; $('shot-t').textContent = SHOTS[cur][3]; $('shot-p').textContent = SHOTS[cur][4]; slides.forEach(function (li, i) { li.firstChild.tabIndex = i === cur ? 0 : -1; }); $('prev').disabled = cur === 0; $('next').disabled = cur === SHOTS.length - 1; }
  }
  reel.addEventListener('scroll', function () { requestAnimationFrame(turn3d); }, { passive: true });
  $('prev').addEventListener('click', function () { go(cur - 1); }); $('next').addEventListener('click', function () { go(cur + 1); });
  reel.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go(cur + (e.key === 'ArrowRight' ? 1 : -1)); } });
  var grab = null, moved = false;
  reel.addEventListener('pointerdown', function (e) { moved = false; if (e.pointerType === 'mouse' && e.button === 0) grab = { x: e.clientX, s: reel.scrollLeft }; });
  addEventListener('pointermove', function (e) { if (!grab) return; var d = e.clientX - grab.x; if (Math.abs(d) > 6) { moved = true; reel.classList.add('drag'); } if (moved) reel.scrollLeft = grab.s - d; });
  addEventListener('pointerup', function (e) { if (!grab) return; var d = e.clientX - grab.x, w = slides[0].offsetWidth; grab = null; if (!moved) return; var to = Math.round((reel.scrollLeft - Math.sign(d) * w * .22) / w); go(to); setTimeout(function () { reel.classList.remove('drag'); moved = false; }, 450); });
  var shown = 0;
  function fill(i) { shown = (i + SHOTS.length) % SHOTS.length; var s = SHOTS[shown], im = $('box-i'); im.src = 'img/' + s[0] + '.webp'; im.width = s[1]; im.height = s[2]; im.alt = s[5]; $('box-t').textContent = s[3]; $('box-p').textContent = s[4]; }
  function open(i) { fill(i); box.showModal(); $('box-next').focus(); }
  $('box-prev').addEventListener('click', function () { fill(shown - 1); }); $('box-next').addEventListener('click', function () { fill(shown + 1); });
  $('box-close').addEventListener('click', function () { box.close(); });
  box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
  box.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') fill(shown - 1); if (e.key === 'ArrowRight') fill(shown + 1); });
  box.addEventListener('close', function () { go(shown, true); turn3d(); slides[shown].firstChild.focus({ preventScroll: true }); });

  /* ---------- 7. Panels ---------- */
  var panels = all('.panel');
  function unfold(p) { panels.forEach(function (x) { x.setAttribute('aria-expanded', x === p); }); }
  panels.forEach(function (p) { p.addEventListener('click', function () { unfold(p); }); p.addEventListener('focus', function () { unfold(p); }); p.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') unfold(p); }); });

  /* ---------- 8. 22 cells and the numbers ---------- */
  var order = PARTS.map(function (x) { return x[2]; }).sort(function (a, b) { return [B, T, N].indexOf(a) - [B, T, N].indexOf(b); });
  $('cells').innerHTML = order.map(function (k, i) { return '<i class="' + (k === B ? 'b' : k === T ? 't' : 'n') + '" style="--i:' + i + '"></i>'; }).join('');
  var counted = false;
  function count() {
    var c = $('count'); if (counted || still || c.getBoundingClientRect().top > innerHeight * .8) return; counted = true; c.classList.add('run');
    var t0 = performance.now(); (function step(t) { var k = clamp((t - t0) / 1100, 0, 1); all('.num').forEach(function (n) { n.textContent = Math.round(n.dataset.n * ease(k)); }); if (k < 1) requestAnimationFrame(step); })(t0);
  }

  /* ---------- 9. Hold to say yes ---------- */
  var f3 = new Film('v3', 'sunrise', false), hold = $('hold'), press = false, level = 0, done = false, last = 0, glow = 0;
  f3.secs = 2.4;
  function agreed() {
    done = true; press = false; level = 1; $('yes').classList.add('up'); say($('yes-t'), 'You said yes.', 'Now it counts.');
    $('hold-l').textContent = 'Again'; $('hint').textContent = 'In Build Board, only your yes turns a part green.';
  }
  function again() { done = false; level = 0; $('yes').classList.remove('up'); say($('yes-t'), 'Nothing is built', 'until you say so.'); $('hold-l').innerHTML = 'Hold to<br>say yes'; $('hint').textContent = 'Keep the button pressed and watch the sky.'; }
  var auto = false;
  hold.addEventListener('pointerdown', function (e) { if (e.button) return; if (done) { again(); } press = true; auto = false; });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { hold.addEventListener(n, function () { if (press && !auto) { press = false; if (!done && level < 1) $('hint').textContent = 'Almost. Keep it pressed a little longer.'; } }); });
  hold.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  /* Keyboard and screen readers: one press is enough, the sun rises by itself. */
  hold.addEventListener('click', function (e) { if (e.detail !== 0) return; if (done) { again(); return; } auto = press = true; if (still) agreed(); });
  function dawn(now) {
    var dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!done) { level = clamp(level + (press ? dt / 2.4 : -dt / .9), 0, 1); if (level === 1) agreed(); }
    if (!near($('yes'), 0)) return;
    hold.style.setProperty('--h', level.toFixed(3)); $('fill').setAttribute('stroke-dasharray', level * 100 + ' 100');
    /* Pressed: the film plays on from here. Let go: it fades back to the night picture. */
    var v = f3.el; if (f3.state !== 2) return;
    if (press && !done && v.paused) f3.play(level * f3.end); else if (!press && !done && !v.paused) v.pause();
    glow = clamp(glow + (press || done ? dt * 6 : -dt / .9), 0, 1); v.style.opacity = glow;
  }

  /* ---------- Everything that follows the page ---------- */
  var links = all('.dock a'), bgs = all('[data-bg]'), ring = $('ring');
  function page() {
    ring.setAttribute('stroke-dasharray', clamp(scrollY / Math.max(1, root.scrollHeight - innerHeight), 0, 1) * 100 + ' 100');
    var on = null, mid = innerHeight * .5;
    links.forEach(function (a) { var r = $(a.hash.slice(1)).getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) on = a; });
    links.forEach(function (a) { if (a === on && !a.classList.contains('go')) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    var bg = null; bgs.forEach(function (s) { if (s.getBoundingClientRect().top <= mid) bg = s.dataset.bg; }); if (bg && document.body.dataset.now !== bg) { document.body.dataset.now = bg; document.body.style.backgroundColor = bg; }
    /* A headline plays its letters once, when it can really be seen. */
    wides.forEach(function (h) { if (h.classList.contains('go')) return; var r = h.getBoundingClientRect(); if (r.top > innerHeight * .86 || r.bottom < -900) return; if (h.parentNode === tell && through(flight) < .63 || h.classList.contains('second') && !forget.classList.contains('kept')) return; h.classList.add('go'); });
    if (near(parts, innerHeight * 5)) f2.load(); if (near($('yes'), innerHeight * 5)) f3.load();
    count();
  }
  var seen = -1;
  function frame(now) {
    if (scrollY !== seen) { seen = scrollY; lose(); page(); pile(); }
    fly(now); swell(); shimmer(now); form(); dawn(now); requestAnimationFrame(frame);
  }
  function fit() { place(); turn3d(); seen = -1; spots = null; if (still) requestAnimationFrame(shimmer); }
  addEventListener('resize', fit);
  if (still) {
    /* Reduced motion: films stay pictures, all scenes lie open. */
    tickets.forEach(function (t) { t.classList.add('in'); }); parts.classList.add('formed'); $('quiet').hidden = true;
    addEventListener('scroll', function () { page(); shimmer(0); }, { passive: true }); page();
    f3.load(); (function slow() { hold.style.setProperty('--h', level); $('fill').setAttribute('stroke-dasharray', level * 100 + ' 100'); if (f3.state === 2) { if (done && f3.el.currentTime < f3.end - .1 && !f3.el.seeking) f3.el.currentTime = f3.end - .03; f3.el.style.opacity = done ? 1 : 0; } if (press && !done) { level = clamp(level + .02, 0, 1); if (level === 1) agreed(); } else if (!done) level = 0; setTimeout(slow, 50); })();
  } else { startSea(); requestAnimationFrame(frame); }
  fit(); go(1, true); turn3d();
  $('quiet').addEventListener('click', function () { paused = !paused; this.setAttribute('aria-pressed', paused); this.textContent = paused ? 'Play motion' : 'Pause motion'; root.classList.toggle('paused', paused); });
  $('ask').addEventListener('click', function () { $('said').textContent = 'This page is a preview, so nothing was sent. Later, this button will open the contact form.'; });

})();

/* The simulation, in its own box so its names stay apart. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- The simulation ---------- */
  var STOPS = ['Idea', 'Ticket', 'Wave', 'Test', 'Code', 'Proposal', 'Review', 'Sign-off'], YOURS = { 1: 'your yes', 5: 'your yes', 7: 'your yes' };
  var IDEAS = {
    'Let members skip a week': { done: ['A member can skip next week with one tap', 'The skipped week is not charged', 'The baker sees one loaf fewer'], problem: 'You can still skip after the baker has started.', other: 'Show the next delivery' },
    'Show which loaves are sold out': { done: ['A sold-out loaf shows “Sold out”', 'Nobody can order it', 'It comes back when there is new bread'], problem: 'Two people can order the last loaf at the same moment.', other: 'Sort loaves by name' },
    'Remind people on Friday evening': { done: ['Members get one message on Friday at 18:00', 'People who skip a week get no message', 'Members can turn it off'], problem: 'Members in another country get the message at the wrong hour.', other: 'Welcome message' }
  };
  var OWN = { done: ['It does what your sentence says', 'It still works after you close and open the app', 'A mistake gets a clear message'], problem: 'An empty field is accepted without a message.', other: 'Show the next delivery' };

  var rail = $('rail');
  rail.innerHTML = '<span class="track" aria-hidden="true"><i></i></span><span class="chip" id="chip" aria-hidden="true">Idea</span>' + STOPS.map(function (s, i) {
    return '<div class="stop" role="listitem"><span class="lamp" aria-hidden="true"><svg><use href="#l-off"/></svg></span><span>' + s + '</span><small>' + (YOURS[i] || '') + '</small></div>';
  }).join('');
  var lamps = rail.querySelectorAll('.stop');
  function lamp(i, st) { lamps[i].querySelector('use').setAttribute('href', '#l-' + st); $('chip').style.left = (6.25 + i * 12.5) + '%'; rail.style.setProperty('--p', i / 7); }

  var ac = null, loud = false;
  function beep(f, d) {
    if (!loud || !ac) return;
    var o = ac.createOscillator(), g = ac.createGain(); d = d || .16;
    o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.13, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + d);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d);
  }
  $('sound').addEventListener('click', function () {
    loud = !loud; if (loud) { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); beep(660); } catch (e) { loud = false; } }
    this.setAttribute('aria-checked', loud);
  });

  var yes = 0, turn = 0, next = null;
  function say(big, sub, list) {
    $('big').textContent = big; $('sub').textContent = sub; var ul = $('list'); ul.textContent = '';
    (list || []).forEach(function (x) { var li = document.createElement('li'); li.className = x[1] || ''; li.appendChild(document.createElement('i')); li.appendChild(document.createTextNode(x[0])); ul.appendChild(li); });
  }
  function print(a, b) {
    var li = document.createElement('li'), s = document.createElement('b'), t = document.createElement('span');
    s.textContent = a; t.textContent = b; li.className = 'new'; li.appendChild(s); li.appendChild(t); $('log').appendChild(li); beep(1200, .05);
  }
  function decided() { yes++; $('tot').textContent = 'Your decisions so far: ' + yes; }
  function wait(ms) { var me = turn; return new Promise(function (ok) { setTimeout(function () { if (me === turn) ok(); }, calm.matches ? Math.min(ms, 500) : ms); }); }
  function button(label, fn) { var p = $('push'); p.textContent = label; p.setAttribute('aria-disabled', fn ? 'false' : 'true'); next = fn || null; }
  function side(text, keys) {
    $('nowtext').textContent = text; var s = $('side'); s.textContent = '';
    (keys || []).forEach(function (k) { var b = document.createElement('button'); b.type = 'button'; b.className = 'key'; b.textContent = k[0]; b.addEventListener('click', k[1]); s.appendChild(b); });
  }
  function reel(n, on) { $('reel' + n).classList.toggle('on', on); }
  $('push').addEventListener('click', function () { if (next) { var f = next; beep(320, .12); f(); } });
  $('keys').addEventListener('click', function (e) { if (e.target.matches('.key')) { $('idea').value = e.target.textContent; beep(520, .06); } });
  $('idea').addEventListener('keydown', function (e) { if (e.key === 'Enter' && next) { e.preventDefault(); next(); $('push').focus({ preventScroll: true }); } });

  function reset() {
    turn++; yes = 0; $('machine').classList.remove('run'); reel(1, false); reel(2, false);
    for (var i = STOPS.length - 1; i >= 0; i--) lamp(i, 'off');
    $('chip').textContent = 'Idea'; $('tot').textContent = 'Your decisions so far: 0';
    var log = $('log'); while (log.children.length > 1) log.removeChild(log.lastChild);
    say('Ready for an idea', 'Our example is Bread Club, an invented app for ordering bread every week. Pick an idea below, or write your own.');
    button('Run this idea', start);
  }
  var again = ['Start over', function () { reset(); $('push').focus({ preventScroll: true }); }];

  function start() {
    var idea = $('idea').value.trim().replace(/\s+/g, ' ');
    if (!idea) { say('No idea yet', 'Write one sentence, or pick one of the examples.'); $('idea').focus(); return; }
    var x = IDEAS[idea] || OWN, own = !IDEAS[idea];
    turn++; $('machine').classList.add('run'); button('Working', null); side('First your idea is saved, so it cannot get lost.', [again]);
    lamp(0, 'on'); say('Saving your idea', '“' + idea + '”');
    wait(1300).then(function () {
      lamp(0, 'done'); print('Idea', idea); lamp(1, 'on'); $('chip').textContent = 'Ticket';
      say('Writing the ticket', 'A ticket is one small job, with a list that says when the job is done.'); return wait(1900);
    }).then(function () {
      lamp(1, 'wait'); print('Ticket', 'Written. It waits for your yes.');
      say('Is this what you want?', 'The job is done when:', x.done.map(function (d) { return [d]; }));
      side(own ? 'For your own idea we filled in three general points. In the real app you write them yourself. Nothing is built before your yes.' : 'Read the three points. Nothing is built before your yes.', [again]);
      button('Approve the ticket', function () { wave(x); }); beep(880, .2);
    });
  }
  function wave(x) {
    decided(); lamp(1, 'done'); print('Ticket', 'Approved by you.'); lamp(2, 'on'); button('Working', null);
    side('A wave is a group of jobs that can run at the same time.', [again]);
    say('Choosing the order', 'Two jobs that change the same file must wait for each other.', [['Wave 1: your ticket, and “Opening hours”', 'ok'], ['Wave 2: “' + x.other + '”, because it changes the same file']]);
    wait(3600).then(function () {
      lamp(2, 'done'); print('Wave', 'Your ticket goes first, in wave 1.'); lamp(3, 'on'); reel(1, true);
      say('First the test', 'Builder one turns your three points into a test. It does not write the app itself.');
      side('In the real app, the builders are two different AI tools: Claude and Codex.', [again]); return wait(2800);
    }).then(function () {
      reel(1, false); lamp(3, 'done'); print('Test', 'Builder one wrote a test for your three points.'); lamp(4, 'on'); reel(2, true);
      say('Now the code', 'Builder two works in a separate copy, so your own version stays safe.'); return wait(2800);
    }).then(function () {
      beep(200, .3); print('Try 1', '2 of the 3 points work.');
      say('2 of 3 points work', 'That is not enough. The builder gets one more try. After that, the board calls you.', [[x.done[0], 'ok'], [x.done[1], 'ok'], [x.done[2] + ' (not yet)', 'no']]); return wait(3200);
    }).then(function () {
      reel(2, false); lamp(4, 'done'); print('Try 2', 'All 3 points work. The result is saved.'); lamp(5, 'wait'); beep(880, .2);
      say('3 of 3 points work', 'The work is ready to show.', x.done.map(function (d) { return [d, 'ok']; }));
      side('A proposal shows you the change. Your own version stays as it is.', [again]); button('Open the proposal', function () { review(x); });
    });
  }
  function review(x) {
    decided(); lamp(5, 'done'); print('Proposal', 'Opened by you.'); lamp(6, 'on'); button('Working', null);
    say('A fresh look', 'Another AI reads the work. It may look, but it may not change anything.'); side('The test passed. Was that enough?', [again]);
    wait(2900).then(function () {
      beep(200, .35); lamp(6, 'done'); print('Problem', x.problem); lamp(7, 'wait');
      say('1 problem found', 'The test passed, but the reviewer still found this:', [[x.problem, 'no']]);
      side('Try to sign off anyway. Or fix the problem, or park it: keep it on the list, with a reason, for later.', [['Fix it', function () { fix(x); }], ['Park it', function () { park(x); }], again]);
      button('Sign off', refuse);
    });
  }
  function refuse() {
    beep(140, .4); var m = $('machine'); m.classList.remove('shake'); void m.offsetWidth; m.classList.add('shake');
    $('big').textContent = 'Not yet'; $('sub').textContent = 'One problem is still open. First fix it or park it, then you can sign off.';
    if ($('log').lastChild.firstChild.textContent !== 'Refused') print('Refused', 'No sign-off while a problem is open.');
    var f = $('side').querySelector('.key'); if (f) f.focus({ preventScroll: true });
  }
  function fix(x) {
    button('Working', null); side('A fix goes the same way: first the test, then the code.', [again]); $('push').focus({ preventScroll: true });
    reel(1, true); reel(2, true); say('Fixing the problem', x.problem);
    wait(2400).then(function () { reel(1, false); reel(2, false); print('Fixed', 'The problem is solved.'); ready('No open problems', 'The test passes, and nothing is open.'); });
  }
  function park(x) { print('Parked', x.problem + ' Reason: it is rare, look at it next month.'); ready('Parked, not hidden', 'The problem stays on the list, with your reason. Now you can sign off.'); $('push').focus({ preventScroll: true }); }
  function ready(a, b) { beep(880, .2); say(a, b); side('Only you can take this last step.', [again]); button('Sign off', finish); }
  function finish() {
    decided(); lamp(7, 'done'); [523, 659, 784, 1047].forEach(function (f, i) { setTimeout(function () { beep(f, .3); }, i * 110); });
    print('Built', 'Signed off by you.');
    say('Built, because you said so', 'One idea, two builders, one reviewer and ' + yes + ' decisions by you.');
    side('You can read every step on the paper below.', [['Ask for a demo', function () { $('demo').scrollIntoView({ block: 'center' }); $('ask').focus({ preventScroll: true }); }]]);
    button('Run another idea', function () { reset(); $('idea').focus({ preventScroll: true }); $('idea').select(); });
  }
  reset();
})();
