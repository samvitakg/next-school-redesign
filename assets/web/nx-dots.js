/* NEXT School in dots. They start as a plain block of exactly 20,000, one for each hour the page talks about; more fade in
   as the building forms, enough to cover every side of it without gaps. The dots drift together into the Mulund building. Drag to turn it; the cursor (or a
   finger) stirs the dots like liquid, and they spring back. No library: one WebGL draw call.

   What keeps it calm: every dot is small and sits on one even spacing over the walls; nothing is drawn except dots (the
   walls that hide the far side are invisible); how far a dot can drift has a fixed limit, so it can never burst; and the canvas is drawn at
   double size on ordinary screens, so rows of dots do not shimmer into lines.

   The shape is modelled by hand from the school's own photos (building-day, building-round, exterior-dusk). Those show
   the front and the round end; the back carries the same floors, bands and windows on round the outline. It turns all
   the way round, and where the cursor parts the dots the far side of the building shows dimly through the gap.
   Without WebGL or JavaScript the section shows the dusk photo instead. */
(function () {
  var box = document.querySelector('.nx-dots'); if (!box) return;
  var stage = box.querySelector('.nx-dots-stage'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  var HOURS = 20000, N = 0, space = stage.clientWidth < 700 ? 0.074 : 0.055;   // small screens need fewer dots

  function fallback() { box.classList.add('nx-dots-off'); }

  // ---------------------------------------------------------------- the building, as points
  var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  // outline seen from above, going round clockwise from the round end
  var PLAN = [[-6.6, 0.2], [-6, 1.9], [-4.5, 2.75], [-2.8, 2.45], [-1.1, 1.2], [0.6, 0.1], [2.6, -0.2], [4.7, 0.3], [5.9, 0.15],
    [6.3, -0.7], [5.8, -1.6], [4, -2], [1, -2], [-2, -2.1], [-4.7, -2.3], [-6.1, -1.4]];
  function outline(off, count) {   // evenly spaced points on the smooth outline: [x, z, normal x, normal z]
    var fine = [], n = PLAN.length, i, k;
    for (i = 0; i < n; i++) for (k = 0; k < 24; k++) {
      var a = PLAN[(i + n - 1) % n], b = PLAN[i], c = PLAN[(i + 1) % n], d = PLAN[(i + 2) % n], t = k / 24, t2 = t * t, t3 = t2 * t;
      fine.push([0, 1].map(function (j) {
        return 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3); }));
    }
    var m = fine.length, pts = fine.map(function (p, q) {
      var u = fine[(q + m - 1) % m], v = fine[(q + 1) % m], dx = v[0] - u[0], dz = v[1] - u[1], l = Math.hypot(dx, dz) || 1;
      return [p[0] - dz / l * off, p[1] + dx / l * off, -dz / l, dx / l]; });
    var len = [0]; for (i = 1; i <= m; i++) len.push(len[i - 1] + Math.hypot(pts[i % m][0] - pts[i - 1][0], pts[i % m][1] - pts[i - 1][1]));
    var out = []; for (i = 0, k = 0; i < count; i++) {
      var want = len[m] * i / count; while (len[k + 1] < want) k++;
      var f = (want - len[k]) / (len[k + 1] - len[k] || 1), p = pts[k], r = pts[(k + 1) % m];
      out.push([p[0] + (r[0] - p[0]) * f, p[1] + (r[1] - p[1]) * f, p[2] + (r[2] - p[2]) * f, p[3] + (r[3] - p[3]) * f]);
    }
    return out;
  }
  var FL = [1.2, 2.25, 3.3, 4.35], LOW = 0.02, HIGH = 0.62;   // floor heights; how low and how high it can be looked at from
  function roof(count) {   // pairs: a point on the roof edge and the middle of the roof behind it
    var o = outline(-0.1, count); return o.map(function (a) { var b = null; o.forEach(function (q) { if (a[3] * q[3] < 0 && (!b || Math.abs(q[0] - a[0]) < Math.abs(b[0] - a[0]))) b = q; }); return [a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }); }
  function soft(x) { var i = Math.floor(x), t = x - i; t = t * t * (3 - 2 * t); function h(n) { n = Math.sin(n * 127.1) * 43758.5; return n - Math.floor(n); } return h(i) + (h(i + 1) - h(i)) * t; }
  function mix3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  var LEN = 27, LINES = {};
  function line(off) { return LINES[off] || (LINES[off] = outline(off, 7200)); }
  function dots(sp) {   // every dot for a given spacing: x y z | nx nz | r g b | size | glow
    var D = [], WHITE = [1, 0.985, 0.955], WARM = [1, 0.74, 0.3], CREAM = [1, 0.9, 0.7], BLUE = [0.36, 0.62, 0.92], f, y, k;
    function row(off, y, step, shift, look) {   // one row round the building; the same share of the way round lines up on every floor
      var o = line(off), n = Math.round(LEN / step);
      for (var i = 0; i < n; i++) { var u = (i + shift) / n, q = o[Math.floor(u * o.length) % o.length];
        var l = look(u * LEN, q); if (l) D.push([q[0], y, q[1], q[2], q[3], l[0][0] * l[2], l[0][1] * l[2], l[0][2] * l[2], l[1], l[3] || 0]); } }
    // white balcony bands, lit from the front left, and a little less from behind
    for (f = 0; f < 4; f++) for (k = 0; k < 4; k++) row(0.34, FL[f] + 0.01 + k * 0.062, sp, (k % 2) * 0.5, function (u, q) { return [WHITE, 1, 0.5 + 0.5 * Math.max(0, -q[2] * 0.42 + q[3] * 0.9, (q[2] * 0.5 - q[3] * 0.85) * 0.8) - (3 - k) * 0.05]; });
    // windows: panes with a gap at every frame, lit rooms below and evening sky on the top floor, as in the dusk photo
    var PANES = 48, cols = Math.round(LEN / PANES * 0.86 / sp);
    for (f = 0; f < 4; f++) {
      var y0 = f ? FL[f - 1] + 0.27 : 0.04, y1 = FL[f] - 0.045, rows = Math.round((y1 - y0) / (sp * 1.06)), o = line(f ? 0 : -0.3);
      for (var w = 0; w < PANES; w++) for (k = 0; k <= rows; k++) for (var m = 0; m < cols; m++) {
        var v = k / rows, q = o[Math.floor((w + 0.07 + 0.86 * m / (cols - 1)) / PANES * o.length) % o.length], room = soft(w * 0.37 + f * 9.7);
        var lit = f === 3 ? 0.42 + 0.42 * v + room * 0.2 : 0.4 + 0.42 * v * v + 0.42 * room, hue = f === 3 ? BLUE : mix3(WARM, CREAM, soft((w + m / cols) * 0.21 + f * 5));
        D.push([q[0], y0 + (y1 - y0) * v, q[1], q[2], q[3], hue[0] * lit, hue[1] * lit, hue[2] * lit, 0.92, f === 3 ? 0.2 : 0.6]);
      }
    }
    // round white columns under the first floor
    var col = line(0.12); for (var c = 0; c < 15; c++) { q = col[Math.floor(c / 15 * col.length)]; 
      for (k = 0; k * sp < 1.17; k++) for (var a = 0; a < 5; a++) { var g = Math.atan2(q[3], q[2]) + (a - 2) * 0.62; D.push([q[0] + Math.cos(g) * 0.12, 0.03 + k * sp, q[1] + Math.sin(g) * 0.12, q[2], q[3], 0.8, 0.79, 0.765, 0.9, 0]); } }
    // the floor of each balcony, seen from above
    for (f = 0; f < 3; f++) for (k = 0; k < 4; k++) row(0.27 - k * 0.07, FL[f] + 0.215, sp * 1.25, (k % 2) * 0.5, function () { return [[0.86, 0.93, 1], 1.05, 0.48 - k * 0.03]; });
    // the roof: three rows that follow the rim, so no gap shows beside it, then even rows inside (no handrails: one row of dots in mid-air reads as a stray line)
    var step = sp * 1.4, odd = 0, edge2 = outline(0.27 - step * 2.2, 160);
    for (k = 0; k < 3; k++) row(0.27 - k * step * 0.9, 4.57, step, (k % 2) * 0.5, function () { return [[0.86, 0.93, 1], 1.15, 0.54]; });
    D.forEach(function (q) { if (q[1] === 4.57) q[3] = q[4] = 0; });
    for (var z = -2.6; z < 3; z += step, odd ^= 1) {      // where this row crosses the edge, then dots between each pair of crossings
      var hit = []; for (k = 0; k < 160; k++) { var e = edge2[k], h = edge2[(k + 1) % 160]; if ((e[1] > z) !== (h[1] > z)) hit.push((h[0] - e[0]) * (z - e[1]) / (h[1] - e[1]) + e[0]); }
      hit.sort(function (a, b) { return a - b; });
      for (k = 0; k + 1 < hit.length; k += 2) for (var i = Math.ceil((hit[k] + 7) / step - odd / 2); ; i++) { var x = -7 + (i + odd / 2) * step; if (x >= hit[k + 1]) break; D.push([x, 4.57, z, 0, 0, 0.46, 0.5, 0.54, 1.15, 0]); }
    }
    return D;
  }
  function build() {
    var D = dots(space); while (D.length < HOURS) D = dots(space *= 0.99);
    N = D.length; var A = new Float32Array(N * 10); for (var i = 0; i < N; i++) A.set(D[i], i * 10); return A;
  }
  function body() {     // plain dark walls and balcony slabs, never visible: they are drawn into a small hidden picture of distances, and each dot looks itself up in it
    var T = [];
    function wall(off, y0, y1, m) { var o = outline(off, 140); for (var i = 0; i < 140; i++) { var a = o[i], b = o[(i + 1) % 140];
      T.push(a[0], y0, a[1], m, b[0], y0, b[1], m, a[0], y1, a[1], m, a[0], y1, a[1], m, b[0], y0, b[1], m, b[0], y1, b[1], m); } }
    function deck(y) { var p = outline(-0.1, 140), o = outline(0.31, 140); for (var i = 0; i < 140; i++) { var j = (i + 1) % 140;
      T.push(p[i][0], y, p[i][1], 1, o[i][0], y, o[i][1], 1, p[j][0], y, p[j][1], 1, p[j][0], y, p[j][1], 1, o[i][0], y, o[i][1], 1, o[j][0], y, o[j][1], 1); } }
    wall(-0.36, 0, 1.2, 0); wall(-0.06, 1.2, 4.4, 0); FL.forEach(function (y) { wall(0.31, y - 0.005, y + 0.21, 1); deck(y); deck(y + 0.2); });
    var R = roof(140); R.forEach(function (a, i) { var b = R[(i + 1) % 140]; T.push(a[0], 4.55, a[1], 0.6, b[0], 4.55, b[1], 0.6, a[2], 4.55, a[3], 0.6, a[2], 4.55, a[3], 0.6, b[0], 4.55, b[1], 0.6, b[2], 4.55, b[3], 0.6); });
    return new Float32Array(T);
  }

  // ---------------------------------------------------------------- drawing
  // the camera stands at eye level in front of the round end, close enough for the balconies to sweep away
  var CAM = 'uniform float yaw,tilt,scale;uniform vec2 res,shift;const float C=15.;'
    + 'vec3 turn(vec3 p){float cy=cos(yaw),sy=sin(yaw),cx=cos(tilt),sx=sin(tilt);vec3 q=p-vec3(-.6,1.75,0.);q=vec3(q.x*cy+q.z*sy,q.y,-q.x*sy+q.z*cy);return vec3(q.x,q.y*cx-q.z*sx,q.y*sx+q.z*cx);}'
    + 'float far(float z){return clamp((C-z)/40.,0.,1.);}';
  var VS = '#define FARSIDE .62\nprecision highp float;attribute vec3 p;attribute vec2 n;attribute vec3 c;attribute vec2 s;attribute vec4 g;attribute vec2 o;' + CAM
    + 'uniform float form,time,ss,calm,space;uniform sampler2D hide;uniform vec4 gap;uniform float back;varying vec4 col;varying float glow;'
    + 'float clear(vec2 u,float z){return step(z-.002,dot(texture2D(hide,u).rgb,vec3(1.,1./255.,1./65025.)));}'
    + 'void main(){'
    + 'float rnd=fract(g.w),extra=step(5.,g.w);float t=clamp(form*1.5-g.z*.5,0.,1.);t=t*t*t*(t*(t*6.-15.)+10.);vec3 q=turn(p);'    // each dot leaves at its own moment
    + 'float d=C/(C-q.z);vec2 m=q.xy*d*scale+shift;'
    + 'vec3 w3=vec3(n.x*cos(yaw)+n.y*sin(yaw),0.,-n.x*sin(yaw)+n.y*cos(yaw));w3=vec3(w3.x,-w3.z*sin(tilt),w3.z*cos(tilt));'
    + 'float turned=dot(w3,normalize(vec3(-q.xy,C-q.z))),face=mix(1.,smoothstep(-.04,.2,turned),step(.01,dot(n,n)));'   // 1 facing us, 0 facing away
    + 'vec2 mv=mix(g.xy,m,calm>.5?step(.5,t):t);'
    + 'float w=rnd*6.283;mv+=sin(t*3.14159)*(1.-calm)*vec2(cos(w),sin(w))*(4.+rnd*16.)*ss;'   // a slight drift on the way, never a burst
    + 'vec2 u=m/res+.5,e=vec2(1.2*ss)/res;float z=far(q.z),see=(clear(u,z)*2.+clear(u+vec2(e.x,0.),z)+clear(u-vec2(e.x,0.),z)+clear(u+vec2(0.,e.y),z)+clear(u-vec2(0.,e.y),z))/6.;'
    + 'mv+=o;float hot=min(1.,length(o)/(14.*ss));'
    + 'vec3 lit=c*mix(1.,.93+.07*sin(time*.9+rnd*40.),step(.2,s.y)*(1.-calm));'
    + 'col=vec4(mix(vec3(.55,.61,.68),lit*(1.+hot*.25),t),mix(.8*(1.-extra),face,t)*(calm>.5?abs(t*2.-1.):1.)*mix(1.,see,smoothstep(.9,1.,t)));glow=s.y*t*.5;'
    + 'if(back>.5){float far2=1.-smoothstep(gap.z*.4,gap.z*.85,distance(m,gap.xy));col=vec4(c*vec3(.62,.72,.9),step(turned,0.)*step(.01,dot(n,n))*smoothstep(.9,1.,t)*far2*gap.w*FARSIDE);glow=0.;mv=m;}'   // the far side, seen through the gap
    + 'gl_PointSize=max(1.5,mix(1.7*ss,s.x*space*scale*d*.8,t))*1.25;'
    + 'gl_Position=vec4(mv/(res*.5),0.,1.);}';
  var FS = 'precision mediump float;varying vec4 col;varying float glow;void main(){float r=length(gl_PointCoord-.5)*2.;'
    + 'float a=smoothstep(1.,.6,r)*col.a;if(a<.02)discard;gl_FragColor=vec4(col.rgb*a,a*(1.-glow));}';
  var BV = 'precision highp float;attribute vec4 b;varying float z;' + CAM + 'void main(){vec3 q=turn(b.xyz);z=far(q.z);gl_Position=vec4((q.xy*C/(C-q.z)*scale+shift)/(res*.5),z*2.-1.,1.);}';
  var BF = 'precision highp float;varying float z;void main(){vec3 k=fract(z*vec3(1.,255.,65025.));gl_FragColor=vec4(k.x-k.y/255.,k.y-k.z/255.,k.z,1.);}';

  function start() {
    var cv = document.createElement('canvas'), gl;
    try { gl = cv.getContext('webgl', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: 'low-power' }); } catch (e) { gl = null; }
    if (!gl || !gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)) return fallback();
    function sh(type, src) { var x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; }
    function prog(v, f) { var x = gl.createProgram(); gl.attachShader(x, sh(gl.VERTEX_SHADER, v)); gl.attachShader(x, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(x); return gl.getProgramParameter(x, gl.LINK_STATUS) ? x : null; }
    var pr = prog(VS, FS), pb = prog(BV, BF); if (!pr || !pb) return fallback();
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', stage.getAttribute('data-label') || '');
    stage.appendChild(cv);

    var U = {}, B = {}; ['form', 'time', 'yaw', 'tilt', 'ss', 'scale', 'calm', 'res', 'shift', 'space', 'hide', 'gap', 'back'].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
    ['yaw', 'tilt', 'scale', 'res', 'shift'].forEach(function (k) { B[k] = gl.getUniformLocation(pb, k); });
    function store(data) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; }
    var P = build(), dotBuf = store(P), walls = body(), wallBuf = store(walls), G = new Float32Array(N * 4), O = new Float32Array(N * 2), V = new Float32Array(N * 2), offBuf = store(O);
    function use(p, sets) {     // point a program at its buffers
      gl.useProgram(p); for (var i = 0; i < 6; i++) gl.disableVertexAttribArray(i);
      sets.forEach(function (q) { gl.bindBuffer(gl.ARRAY_BUFFER, q[0]); q[2].forEach(function (a) { var l = gl.getAttribLocation(p, a[0]); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, a[1], gl.FLOAT, false, q[1] * 4, a[2] * 4); }); });
    }
    var gridBuf = gl.createBuffer(), gridKey = '', order = []; (function () { for (var i = 0; i < N; i++) order.push(i); for (var j = N - 1; j > 0; j--) { var r = Math.floor(rnd() * (j + 1)), t = order[j]; order[j] = order[r]; order[r] = t; } })();
    function grid(cx, cy, w, h) {   // exactly 20,000 dots in straight rows on whole pixels, so the rows never blur into lines; the others wait unseen among them
      var pitch = Math.max(3, Math.floor(Math.sqrt(w * h / HOURS))), cols = Math.floor(w / pitch), rows = Math.ceil(HOURS / cols), key = [cx, cy, w, h].join(); if (key === gridKey) return; gridKey = key;
      var x0 = Math.round(cx - cols * pitch / 2) + 0.5, y0 = Math.round(cy + rows * pitch / 2) + 0.5;
      for (var i = 0; i < N; i++) { var n = order[i], k = n % HOURS, x = k % cols, r = (n * 0.61803) % 1; G[i * 4] = x0 + x * pitch; G[i * 4 + 1] = y0 - Math.floor(k / cols) * pitch; G[i * 4 + 2] = x / cols * 0.8 + r * 0.2; G[i * 4 + 3] = n < HOURS ? r : r + 10; }
      gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf); gl.bufferData(gl.ARRAY_BUFFER, G, gl.STATIC_DRAW);
    }
    var far = { tex: gl.createTexture(), depth: gl.createRenderbuffer(), fb: gl.createFramebuffer(), w: 0, h: 0 };
    function hidden(w, h) {    // the picture of distances, at ordinary screen size
      far.w = w; far.h = h; gl.bindTexture(gl.TEXTURE_2D, far.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); });
      gl.bindRenderbuffer(gl.RENDERBUFFER, far.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, far.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, far.tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, far.depth);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);

    var HOME = 0.41;   // the angle chosen with tests/angle: turn 0.41, up 0.18, distance 15, size 1.01, x -0.04
    var W = 0, H = 0, ss = 1, fit = 1, scale = 1, up = 0.18, shift = [0, 0], spot = [0, 0], form = 0, goal = 0, yaw = HOME, turn = yaw, vel = 0, tilt = 0.18, drag = null, touched = false,
      cur = null, amp = 0, moving = false, last = 0, seenNow = false, raf = 0, clock = 0, played = false, light = false, slow = 0;
    function size() {
      var r = stage.getBoundingClientRect(); ss = light ? 1 : 2;   // drawn at double size: smooth on ordinary screens, exact on sharp ones; normal size where that is too slow
      W = Math.max(1, Math.round(r.width * ss)); H = Math.max(1, Math.round(r.height * ss));
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; hidden(Math.ceil(W / ss), Math.ceil(H / ss)); }
      var wide = r.width > 900;    // beside the words on wide screens, centred on small ones
      fit = 1.01 * Math.min(W * (wide ? 0.62 : 0.96) / 14.2, H / (wide ? 8.6 : 7.6)); spot = [wide ? W * 0.192 : W * 0.045, wide ? -H * 0.02 : H * 0.035];
      if (wide) grid(W * 0.192, 0, W * 0.56, H * 0.66); else grid(0, H * 0.06, W * 0.9, H * 0.7);
      liquid(); wake();
    }
    // the cursor stirs a small sheet of liquid (a coarse grid of currents); the dots lean with those currents and part around
    // the cursor itself. No two dots do quite the same: some are pushed further, some come home
    // sooner, and the gap has an uneven edge. Every spring still stops without swinging past, so nothing wobbles.
    var FW = 0, FH = 0, CELL = 1, FU, FV, F2, F3, PR, DV, stir = 0;
    function liquid() { CELL = 26 * ss; FW = Math.ceil(W / CELL) + 3; FH = Math.ceil(H / CELL) + 3; var n = FW * FH; FU = new Float32Array(n); FV = new Float32Array(n); F2 = new Float32Array(n); F3 = new Float32Array(n); PR = new Float32Array(n); DV = new Float32Array(n); stir = 0; }
    function look(A, x, y) { x = x < 0 ? 0 : x > FW - 1.01 ? FW - 1.01 : x; y = y < 0 ? 0 : y > FH - 1.01 ? FH - 1.01 : y; var i = x | 0, j = y | 0, k = j * FW + i; x -= i; y -= j;
      return (A[k] * (1 - x) + A[k + 1] * x) * (1 - y) + (A[k + FW] * (1 - x) + A[k + FW + 1] * x) * y; }
    function flow(dt) {
      var i, j, k, n, t, fade = Math.exp(-5 * dt), top = 0;
      if (cur && cur.on) {   // the whole stroke since the last frame, so a fast swipe leaves no gaps
        var ax = (cur.px + W / 2) / CELL + 1, ay = (cur.py + H / 2) / CELL + 1, bx = (cur.sx + W / 2) / CELL + 1, by = (cur.sy + H / 2) / CELL + 1, sx = bx - ax, sy = by - ay, ll = sx * sx + sy * sy;
        var vx = (cur.sx - cur.px) / dt, vy = (cur.sy - cur.py) / dt, sp = Math.hypot(vx, vy), lim = 1500 * ss; if (sp > lim) { vx *= lim / sp; vy *= lim / sp; }
        if (sp > 4) { for (j = 0, k = 0; j < FH; j++) for (i = 0; i < FW; i++, k++) {
          t = ll ? ((i - ax) * sx + (j - ay) * sy) / ll : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; var ex = i - ax - sx * t, ey = j - ay - sy * t, w = Math.exp(-(ex * ex + ey * ey) / 2.6) * 0.75;
          if (w > 0.01) { FU[k] += (vx - FU[k]) * w; FV[k] += (vy - FV[k]) * w; } } stir = 1; }
      }
      if (!stir) return;
      for (n = 0; n < 10; n++) for (j = 1; j < FH - 1; j++) for (i = 1; i < FW - 1; i++) {   // liquid cannot pile up, so it curls round instead
        k = j * FW + i; if (!n) { DV[k] = (FU[k + 1] - FU[k - 1] + FV[k + FW] - FV[k - FW]) / 2; PR[k] *= 0.6; } PR[k] = (PR[k - 1] + PR[k + 1] + PR[k - FW] + PR[k + FW] - DV[k]) / 4; }
      for (j = 1; j < FH - 1; j++) for (i = 1; i < FW - 1; i++) { k = j * FW + i; FU[k] -= (PR[k + 1] - PR[k - 1]) / 2; FV[k] -= (PR[k + FW] - PR[k - FW]) / 2; }
      for (j = 0, k = 0; j < FH; j++) for (i = 0; i < FW; i++, k++) { var qx = i - FU[k] * dt / CELL, qy = j - FV[k] * dt / CELL; F2[k] = look(FU, qx, qy) * fade; F3[k] = look(FV, qx, qy) * fade; t = Math.abs(F2[k]) + Math.abs(F3[k]); if (t > top) top = t; }
      t = FU; FU = F2; F2 = t; t = FV; FV = F3; F3 = t; if (top < 3) { FU.fill(0); FV.fill(0); PR.fill(0); stir = 0; }
    }
    function gapR() { return Math.min(86, stage.clientWidth * 0.15) * ss; }
    function push(dt) {
      amp += ((cur && cur.on ? 1 : 0) - amp) * (1 - Math.exp(-dt * 10));
      if (cur) { var e = 1 - Math.exp(-dt * 26); cur.px = cur.sx; cur.py = cur.sy; cur.sx += (cur.x - cur.sx) * e; cur.sy += (cur.y - cur.sy) * e; }   // mouse reports come unevenly; this evens them out
      flow(dt);
      if (!moving && !stir && amp < 0.01) return;
      var R = gapR(), PART = R * 0.36 * amp, CAP = 60 * ss, LEAN = 0.022, U1 = 0.024 / ss, U2 = 0.041 / ss, WIDE = R * R * 1.7, NEAR = 324 * ss * ss, cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt), most = 0, x = cur ? cur.sx : 1e6, y = cur ? cur.sy : 1e6;
      for (var i = 0, a = 0, b = 0, g = 0; i < N; i++, a += 10, b += 2, g += 4) {
        var t = form * 1.5 - G[g + 2] * 0.5; t = t < 0 ? 0 : t > 1 ? 1 : t; t = t * t * t * (t * (t * 6 - 15) + 10);
        var px = P[a] + 0.6, py = P[a + 1] - 1.75, pz = P[a + 2], qx = px * cy + pz * sy, qz = pz * cy - px * sy, z = py * st + qz * ct, d = 15 / (15 - z) * scale;
        var hx = G[g] + (qx * d + shift[0] - G[g]) * t, hy = G[g + 1] + ((py * ct - qz * st) * d + shift[1] - G[g + 1]) * t, dx = hx - x, dy = hy - y, l = dx * dx + dy * dy, tx = 0, ty = 0, ux, uy, ox = O[b], oy = O[b + 1];
        var r = G[g + 3] % 1, r2 = r * 7.13 % 1, h = Math.min(1, (ox * ox + oy * oy) / NEAR), K = 110 + (45 + 135 * r2 * r2 - 110) * h, F = 2 * Math.sqrt(K), c = l / (WIDE * 2.6);   // K: how quickly this dot answers; dots that have barely moved all answer alike, so the rest of the school stays neat
        var away = t > 0.95 && P[a + 3] * P[a + 3] + P[a + 4] * P[a + 4] > 0.01 && -qx * (P[a + 3] * cy + P[a + 4] * sy) + (P[a + 4] * cy - P[a + 3] * sy) * (15 * ct - qz) < 0;   // on the far side: stays put, so it can be seen through the gap
        if (!away && l < WIDE && PART > 0.01) {
          var n1 = Math.sin(hx * U1 + hy * U2) * 0.6 + Math.sin(hy * U1 * 1.7 - hx * U2 * 0.8) * 0.4;   // smooth unevenness that belongs to the place, so a resting cursor stays still
          l = Math.sqrt(l) || 1; h = 1 - l / (R * (1 + n1 * 0.28));
          if (h > 0) { h = h * h * (3 - 2 * h) * PART * (0.65 + r * 0.7 + (r > 0.92 ? 0.55 : 0)); var curl = n1 * 0.55 + (r2 - 0.5) * 0.5; tx = (dx - dy * curl) / l * h; ty = (dy + dx * curl) / l * h; }
        }
        if (stir && !away) { ux = (hx + W / 2) / CELL + 1; uy = (hy + H / 2) / CELL + 1; h = LEAN / (1 + c * c); tx += look(FU, ux, uy) * h; ty += look(FV, ux, uy) * h; }
        if (!tx && !ty && !ox && !oy) continue;
        l = Math.sqrt(tx * tx + ty * ty); if (l > 1) { h = CAP * Math.tanh(l / CAP) / l; tx *= h; ty *= h; }
        V[b] += ((tx - ox) * K - V[b] * F) * dt; V[b + 1] += ((ty - oy) * K - V[b + 1] * F) * dt; ox += V[b] * dt; oy += V[b + 1] * dt;
        var big = Math.abs(ox) + Math.abs(oy) + (Math.abs(V[b]) + Math.abs(V[b + 1])) * 0.1; if (big < 0.05 && !tx && !ty) { ox = oy = V[b] = V[b + 1] = 0; } else if (big > most) most = big;
        O[b] = ox; O[b + 1] = oy;
      }
      moving = most > 0; gl.bindBuffer(gl.ARRAY_BUFFER, offBuf); gl.bufferData(gl.ARRAY_BUFFER, O, gl.DYNAMIC_DRAW);
    }
    var RIM = outline(0.34, 48), homeBox = null;
    function span(y, up) {   // the space the building takes up at this angle, before scaling: middle x, middle y, width, height
      var c = Math.cos(y), n = Math.sin(y), ct = Math.cos(up), st = Math.sin(up), x0 = 99, x1 = -99, y0 = 99, y1 = -99;
      RIM.forEach(function (p) { for (var h = -1.75; h < 3; h += 4.57) { var px = p[0] + 0.6, qx = px * c + p[1] * n, qz = p[1] * c - px * n, d = 15 / (15 - h * st - qz * ct), a = qx * d, b = (h * ct - qz * st) * d; if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; } });
      return [(x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0];
    }
    function frame(now) {
      raf = 0; if (!light && (slow = Math.max(0, slow + (now - last > 34 ? 1 : -1))) > 24) { light = true; for (var i = 0; i < N * 2; i++) { O[i] /= 2; V[i] /= 2; } if (cur) ['x', 'y', 'sx', 'sy', 'px', 'py'].forEach(function (k) { cur[k] /= 2; }); size(); cancelAnimationFrame(raf); raf = 0; }
      var dt = Math.min(0.033, (now - last) / 1000 || 0.016); last = now; clock += dt;
      if (form !== goal) { var step = dt / (goal ? 2.8 : 2.2); form = goal > form ? Math.min(goal, form + step) : Math.max(goal, form - step); }
      if (!drag) { turn += vel * dt; vel *= Math.pow(0.04, dt); if (!touched && !calm.matches) turn = HOME + Math.sin(clock * 0.32) * 0.05; }
      yaw += (turn - yaw) * Math.min(1, dt * 9); tilt += (up - tilt) * Math.min(1, dt * 9);
      var bx = span(yaw, tilt); homeBox = homeBox || span(HOME, 0.18); scale = fit * Math.min(1, homeBox[2] / bx[2], homeBox[3] * 1.12 / bx[3]);   // steps back when an end swings towards us, so it always fits
      shift = [spot[0] + homeBox[0] * fit - bx[0] * scale, spot[1] + homeBox[1] * fit - bx[1] * scale];   // and stays in the same place on the page
      push(dt);
      if (form > 0.6) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, far.fb); gl.viewport(0, 0, far.w, far.h); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        use(pb, [[wallBuf, 4, [['b', 4, 0]]]]); gl.uniform1f(B.yaw, yaw); gl.uniform1f(B.tilt, tilt); gl.uniform1f(B.scale, scale); gl.uniform2f(B.res, W, H); gl.uniform2f(B.shift, shift[0], shift[1]);
        gl.drawArrays(gl.TRIANGLES, 0, walls.length / 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      use(pr, [[dotBuf, 10, [['p', 3, 0], ['n', 2, 3], ['c', 3, 5], ['s', 2, 8]]], [gridBuf, 4, [['g', 4, 0]]], [offBuf, 2, [['o', 2, 0]]]]);
      gl.uniform1i(U.hide, 0); gl.uniform1f(U.form, form); gl.uniform1f(U.time, clock); gl.uniform1f(U.yaw, yaw); gl.uniform1f(U.tilt, tilt); gl.uniform1f(U.ss, ss); gl.uniform1f(U.space, space);
      gl.uniform1f(U.scale, scale); gl.uniform1f(U.calm, calm.matches ? 1 : 0); gl.uniform2f(U.res, W, H); gl.uniform2f(U.shift, shift[0], shift[1]);
      gl.uniform4f(U.gap, cur ? cur.sx : 1e6, cur ? cur.sy : 1e6, gapR(), cur ? amp : 0);
      if (cur && amp > 0.01 && form > 0.6) { gl.uniform1f(U.back, 1); gl.drawArrays(gl.POINTS, 0, N); }   // far side first, then the near side over it
      gl.uniform1f(U.back, 0); gl.drawArrays(gl.POINTS, 0, N);
      if (seenNow && (!calm.matches || form !== goal || moving || amp > 0.01 || drag || Math.abs(vel) > 0.01 || Math.abs(turn - yaw) > 0.001 || Math.abs(up - tilt) > 0.001)) raf = requestAnimationFrame(frame);
    }
    function wake() { if (seenNow && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }

    // cursor / finger
    box.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect(), x = (e.clientX - r.left) * ss - W / 2, y = H / 2 - (e.clientY - r.top) * ss;
      if (!cur || !cur.on) cur = { x: x, y: y, sx: x, sy: y, px: x, py: y, on: true }; else { cur.x = x; cur.y = y; }
      if (drag) { var dx = (e.clientX - drag.x) / stage.clientWidth * 3.4; turn = drag.turn + dx; up = Math.max(LOW, Math.min(HIGH, drag.up + (e.clientY - drag.y) / stage.clientHeight * 1.5)); vel = (e.clientX - drag.px) / stage.clientWidth * 90; drag.px = e.clientX; }
      wake();
    });
    ['pointerleave', 'pointercancel', 'pointerup'].forEach(function (k) { box.addEventListener(k, function (e) { if (cur && (k !== 'pointerup' || e.pointerType !== 'mouse')) cur.on = false; wake(); }); });
    cv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, px: e.clientX, turn: turn, up: up }; touched = true; vel = 0; cv.setPointerCapture(e.pointerId); box.classList.add('nx-dragging'); wake(); });
    ['pointerup', 'pointercancel'].forEach(function (k) { cv.addEventListener(k, function () { drag = null; box.classList.remove('nx-dragging'); wake(); }); });

    // buttons: grid or school, and turning without a mouse
    var pick = [].slice.call(box.querySelectorAll('[data-dots]'));
    function show(v) { goal = v; pick.forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-dots') === v)); }); box.classList.toggle('nx-formed', !!v); wake(); }
    pick.forEach(function (b) { b.addEventListener('click', function () { played = true; show(+b.getAttribute('data-dots')); }); });
    [].forEach.call(box.querySelectorAll('[data-turn]'), function (b) { b.addEventListener('click', function () { touched = true; vel = 0; turn += b.getAttribute('data-turn') * 0.45; wake(); }); });
    [].forEach.call(box.querySelectorAll('[data-up]'), function (b) { b.addEventListener('click', function () { touched = true; up = Math.max(LOW, Math.min(HIGH, up + b.getAttribute('data-up') * 0.17)); wake(); }); });
    box.classList.add('nx-dots-on');

    addEventListener('resize', size);
    new IntersectionObserver(function (es) {
      seenNow = es[es.length - 1].isIntersecting; if (seenNow) wake(); }).observe(stage);
    // the grid is held for a beat once it is properly in view, then the school appears
    var io = new IntersectionObserver(function (es) {
      if (!es[es.length - 1].isIntersecting) return; io.disconnect(); setTimeout(function () { if (!played) show(1); }, calm.matches ? 700 : 1100);
    }, { threshold: 0.45 }); io.observe(stage);
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); seenNow = false; cv.remove(); box.classList.remove('nx-dots-on'); fallback(); });
    size();
  }

  // built only when the reader is getting close, so it never slows the page opening
  if (!window.IntersectionObserver) return fallback();
  var near = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { near.disconnect(); start(); } }, { rootMargin: '500px 0px' });
  near.observe(box);
})();
