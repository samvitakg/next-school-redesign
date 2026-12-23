/* NEXT School in 20,000 dots, one for each hour the page talks about.
   The dots start as a plain grey grid, then fly together into the Mulund building. Drag to turn it, and move the cursor
   (or a finger) through the dots to push them aside. No library: one WebGL draw call, and all movement happens in the
   shader, so the processor stays free. It only draws while it is on screen.

   The shape is modelled by hand from the school's own photos (building-day, building-round, exterior-dusk). Those show
   the front only, so turning stops before the back would come into view. A dark body behind the dots hides what a real
   building would hide, so near walls cover far ones.
   Without WebGL or JavaScript the section shows the dusk photo instead. */
(function () {
  var box = document.querySelector('.nx-dots'); if (!box) return;
  var stage = box.querySelector('.nx-dots-stage'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  var N = 20000;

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
  var FL = [1.2, 2.25, 3.3, 4.35], MIN = -0.05, MAX = 1.3;   // floor heights; how far it turns (stops where the photos stop)
  function front(o) {   // only the part of an outline that can ever be seen
    return o.filter(function (q) { for (var y = MIN - 0.1; y < MAX + 0.15; y += 0.1) if (-q[2] * Math.sin(y) + q[3] * Math.cos(y) > -0.12) return true; return false; }); }
  function along(off, count) {   // `count` points spread over the visible part
    var o = front(outline(off, 1600)), out = []; for (var i = 0; i < count; i++) out.push(o[Math.floor(i * o.length / count)]); return out; }
  function roof(count) {   // pairs: a point on the roof edge and the middle of the roof behind it
    var o = outline(-0.1, count); return o.map(function (a) { var b = null; o.forEach(function (q) { if (a[3] * q[3] < 0 && (!b || Math.abs(q[0] - a[0]) < Math.abs(b[0] - a[0]))) b = q; }); return [a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }); }
  function build() {
    var A = new Float32Array(N * 10), n = 0;      // x y z | nx nz | r g b | size | glow
    function put(x, y, z, nx, nz, c, s, g, m) { if (n >= N) return; m = m === undefined ? 1 : m; A.set([x, y, z, nx, nz, c[0] * m, c[1] * m, c[2] * m, s, g || 0], n++ * 10); }
    var WHITE = [1, 0.98, 0.94], UNDER = [0.72, 0.55, 0.38], RAIL = [0.68, 0.74, 0.8], WARM = [1, 0.7, 0.2], PALE = [1, 0.87, 0.58], BLUE = [0.3, 0.62, 0.95],
      GRASS = [0.45, 0.7, 0.22], GRASS2 = [0.28, 0.5, 0.2], LEAF = [0.2, 0.46, 0.26], i, k, f, o;
    // white balcony edges, lit from the front left; tan undersides that show when you look up at them
    o = along(0.34, 300);
    for (f = 0; f < 4; f++) for (i = 0; i < o.length; i++) {
      var light = 0.6 + 0.4 * Math.max(0, -o[i][2] * 0.35 + o[i][3] * 0.94);
      for (k = 0; k < 5; k++) put(o[i][0], FL[f] + 0.05 * k, o[i][1], o[i][2], o[i][3], WHITE, 1.02, 0, light * (0.86 + 0.035 * k)); }
    for (k = 0; k < 3; k++) { o = along(0.27 - k * 0.09, 200); for (f = 1; f < 4; f++) for (i = 0; i < o.length; i++) put(o[i][0], FL[f] - 0.012, o[i][1], o[i][2], o[i][3], UNDER, 0.8, 0, 1 - k * 0.12); }
    // roof terrace
    o = roof(130); for (i = 0; i < o.length; i++) for (k = 0; k < 5; k++) { var h0 = (k + 0.3) / 5; put(o[i][0] + (o[i][2] - o[i][0]) * h0, 4.58, o[i][1] + (o[i][3] - o[i][1]) * h0, 0, 0, RAIL, 0.6, 0, 0.6); }
    // railings
    var top = along(0.31, 330), bars = along(0.31, 124);
    for (f = 0; f < 4; f++) {
      for (i = 0; i < top.length; i++) put(top[i][0], FL[f] + 0.64, top[i][1], top[i][2], top[i][3], RAIL, 0.62);
      for (i = 0; i < bars.length; i++) for (k = 0; k < 4; k++) put(bars[i][0], FL[f] + 0.29 + k * 0.088, bars[i][1], bars[i][2], bars[i][3], RAIL, 0.42, 0, 0.85);
    }
    // tall windows: warm rooms lit from the ceiling, evening sky in the top floor, as in the dusk photo
    for (f = 0; f < 4; f++) {
      var y0 = f ? FL[f - 1] + 0.27 : 0.05, y1 = FL[f] - 0.07, P = 50, pane = front(outline(f ? 0 : -0.3, 1600)), run = 0;
      for (i = 0; i < P; i++) {
        if (--run < 0) { run = 1 + Math.floor(rnd() * 5); var mood = rnd(); }
        for (k = 0; k < 32; k++) {
          var at = pane[Math.floor((i + 0.12 + 0.76 * ((k % 4) + 0.5) / 4) / P * pane.length)], v = (Math.floor(k / 4) + 0.5) / 8, sky = f === 3 || mood < 0.12;
          put(at[0], y0 + (y1 - y0) * v, at[1], at[2], at[3], sky ? BLUE : mood > 0.55 ? PALE : WARM, 0.72, sky ? 0.25 : 0.7, sky ? 0.42 + v * 0.5 : 0.36 + 0.64 * v * v + (rnd() > 0.93 ? 0.3 : 0));
        }
      }
    }
    // round white columns
    o = along(0.1, 9);
    for (i = 0; i < o.length; i++) for (k = 0; k < 64; k++) { var q = (k % 4) * 0.75 - 0.35; put(o[i][0] + Math.cos(q + 0.4) * 0.12, Math.floor(k / 4) / 16 * 1.16 + 0.03, o[i][1] + Math.sin(q + 0.4) * 0.12, o[i][2], o[i][3], WHITE, 0.9, 0, 0.62 + 0.1 * (k % 4)); }
    // trees behind and beside it, bushes in front of the round end
    [[7.9, -2.6, 1.3, 1.7], [9.2, -1.6, 0.95, 1.1], [-6.6, 4.1, 0.3, 0.22], [-5.6, 4.6, 0.34, 0.26], [-4.4, 4.8, 0.32, 0.24], [-3.2, 4.7, 0.3, 0.22]].forEach(function (t) {
      for (var j = 0; j < 60 + 170 * t[2] * t[2]; j++) {
        var h = rnd() * 2 - 1, r = Math.sqrt(1 - h * h) * t[2] * (0.35 + rnd() * 0.65), g = rnd() * 6.283;
        put(t[0] + Math.cos(g) * r, t[3] + h * t[2] * 0.95, t[1] + Math.sin(g) * r, 0, 0, rnd() > 0.5 ? LEAF : GRASS2, 0.78, 0, 0.7 + 0.4 * (h + 1) / 2); } });
    // the lawn takes whatever is left, so the total is always exactly 20,000
    var left = N - n;
    for (i = 0; i < left; i++) { var e = Math.sqrt((i + rnd() * 3) / left), g2 = i * 2.39996 + rnd() * 0.05; put(Math.cos(g2) * e * 9 + 1.9, 0, Math.sin(g2) * e * 5.4 + 1.6, 0, 0, rnd() > 0.4 ? GRASS : GRASS2, 0.55); }
    return A;
  }
  function body() {     // plain dark walls and balcony slabs, only there to hide what is behind them
    var T = [];
    function wall(off, y0, y1, m) { var o = outline(off, 140); for (var i = 0; i < 140; i++) { var a = o[i], b = o[(i + 1) % 140];
      T.push(a[0], y0, a[1], m, b[0], y0, b[1], m, a[0], y1, a[1], m, a[0], y1, a[1], m, b[0], y0, b[1], m, b[0], y1, b[1], m); } }
    function deck(y) { var p = outline(-0.1, 140), o = outline(0.31, 140); for (var i = 0; i < 140; i++) { var j = (i + 1) % 140;
      T.push(p[i][0], y, p[i][1], 1, o[i][0], y, o[i][1], 1, p[j][0], y, p[j][1], 1, p[j][0], y, p[j][1], 1, o[i][0], y, o[i][1], 1, o[j][0], y, o[j][1], 1); } }
    wall(-0.36, 0, 1.2, 0); wall(-0.05, 1.2, 4.4, 0); FL.forEach(function (y) { wall(0.31, y - 0.005, y + 0.21, 1); deck(y); deck(y + 0.2); });
    var R = roof(140); R.forEach(function (a, i) { var b = R[(i + 1) % 140]; T.push(a[0], 4.55, a[1], 0.6, b[0], 4.55, b[1], 0.6, a[2], 4.55, a[3], 0.6, a[2], 4.55, a[3], 0.6, b[0], 4.55, b[1], 0.6, b[2], 4.55, b[3], 0.6); });
    return new Float32Array(T);
  }

  // ---------------------------------------------------------------- drawing
  var TRAIL = 12;
  // the camera stands at eye level in front of the round end, close enough for the balconies to sweep away
  var CAM = 'uniform float yaw,tilt,scale;uniform vec2 res,shift;const float C=15.;'
    + 'vec3 turn(vec3 p){float cy=cos(yaw),sy=sin(yaw),cx=cos(tilt),sx=sin(tilt);vec3 q=p-vec3(-.6,1.75,0.);q=vec3(q.x*cy+q.z*sy,q.y,-q.x*sy+q.z*cy);return vec3(q.x,q.y*cx-q.z*sx,q.y*sx+q.z*cx);}'
    + 'float far(float z){return clamp((C-z)/40.,0.,1.);}';
  var VS = 'precision highp float;attribute vec3 p;attribute vec2 n;attribute vec3 c;attribute vec2 s;attribute vec4 g;' + CAM
    + 'uniform float form,time,dpr,calm;uniform vec3 tr[' + TRAIL + '];varying vec4 col;varying float glow;'
    + 'void main(){'
    // each dot leaves at its own moment
    + 'float t=clamp(form*1.55-g.z*.55,0.,1.);t=t*t*t*(t*(t*6.-15.)+10.);vec3 q=turn(p);'
    + 'float d=C/(C-q.z);vec2 m=q.xy*d*scale+shift;'                           // model, in pixels from the centre
    + 'vec2 a=g.xy*res*.5;'                                                    // grid, in pixels from the centre
    + 'float solid=step(.01,dot(n,n)),face=mix(1.,smoothstep(-.06,.16,-n.x*sin(yaw)+n.y*cos(yaw)),solid);'
    + 'float arc=sin(t*3.14159)*(1.-calm);vec2 mv=mix(a,m,calm>.5?step(.5,t):t);'
    + 'float w=g.w*6.283+time*.5;mv+=arc*vec2(cos(w),sin(w))*(40.+g.w*150.)*res.x/1400.;'
    // the cursor: a short trail of recent positions, each pushing dots outward with a little swirl
    + 'float hot=0.;vec2 push=vec2(0.);for(int i=0;i<' + TRAIL + ';i++){vec2 e=mv-tr[i].xy;float R=scale*.95+14.*dpr;float f=tr[i].z*exp(-dot(e,e)/(R*R));'
    + 'vec2 u=e/(length(e)+4.);push+=(u+vec2(-u.y,u.x)*.45)*f*(R*(.34+g.w*.5));hot+=f;}'
    + 'mv+=push*min(1.,1.6/(1.+hot*.35));hot=min(hot,1.);'
    + 'float fade=calm>.5?abs(t*2.-1.):1.;'
    + 'vec3 lit=c*mix(1.,.86+.14*sin(time*1.1+g.w*40.),s.y*(1.-calm));'
    + 'col=vec4(mix(mix(vec3(.62,.66,.69),lit,t),vec3(1.,.8,.25),hot*.4),mix(.62,face,t)*fade);glow=s.y*t*.5+hot*.08;'
    + 'float base=mix(max(1.25,res.x/dpr/620.)*dpr,s.x*max(1.05*dpr,scale*.07*d),t);'
    + 'gl_PointSize=base*(1.+hot*.3)*1.3;'
    // in flight or pushed aside, dots come to the front; at rest they sit at their true depth
    + 'float z=mix(-.99,far(q.z)*2.-1.-.004,smoothstep(.94,1.,t)*(1.-step(.03,hot)));gl_Position=vec4(mv/(res*.5),z,1.);}';
  var FS = 'precision mediump float;varying vec4 col;varying float glow;void main(){float r=length(gl_PointCoord-.5)*2.;'
    + 'float a=smoothstep(1.,.55,r)*col.a;if(a<.02)discard;gl_FragColor=vec4(col.rgb*a,a*(1.-glow));}';
  var BV = 'precision highp float;attribute vec4 b;' + CAM + 'varying float k;void main(){vec3 q=turn(b.xyz);k=b.w;gl_Position=vec4((q.xy*C/(C-q.z)*scale+shift)/(res*.5),far(q.z)*2.-1.,1.);}';
  var BF = 'precision mediump float;varying float k;uniform float show;void main(){gl_FragColor=vec4(mix(vec3(.07,.09,.13),vec3(.3,.3,.31),k)*show,show);}';

  function start() {
    var cv = document.createElement('canvas'), gl;
    try { gl = cv.getContext('webgl', { alpha: true, antialias: false, depth: true, premultipliedAlpha: true, powerPreference: 'low-power' }); } catch (e) { gl = null; }
    if (!gl) return fallback();
    function sh(type, src) { var x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; }
    function prog(v, f) { var x = gl.createProgram(); gl.attachShader(x, sh(gl.VERTEX_SHADER, v)); gl.attachShader(x, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(x); return gl.getProgramParameter(x, gl.LINK_STATUS) ? x : null; }
    var pr = prog(VS, FS), pb = prog(BV, BF); if (!pr || !pb) return fallback();
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', stage.getAttribute('data-label') || '');
    stage.appendChild(cv);

    var U = {}, B = {}; ['form', 'time', 'yaw', 'tilt', 'dpr', 'scale', 'calm', 'res', 'shift', 'tr'].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
    ['yaw', 'tilt', 'scale', 'res', 'shift', 'show'].forEach(function (k) { B[k] = gl.getUniformLocation(pb, k); });
    function store(data) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; }
    var dotBuf = store(build()), walls = body(), wallBuf = store(walls);
    function use(p, sets) {     // point a program at its buffers
      gl.useProgram(p); for (var i = 0; i < 5; i++) gl.disableVertexAttribArray(i);
      sets.forEach(function (q) { gl.bindBuffer(gl.ARRAY_BUFFER, q[0]); q[2].forEach(function (a) { var l = gl.getAttribLocation(p, a[0]); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, a[1], gl.FLOAT, false, q[1] * 4, a[2] * 4); }); });
    }
    var gridBuf = gl.createBuffer(), gridKey = '', order = []; (function () { for (var i = 0; i < N; i++) order.push(i); for (var j = N - 1; j > 0; j--) { var r = Math.floor(rnd() * (j + 1)), t = order[j]; order[j] = order[r]; order[r] = t; } })();
    function grid(w, h) {      // 20,000 dots in straight rows that fill the box
      var cols = Math.round(Math.sqrt(N * w / h)), rows = Math.ceil(N / cols), key = cols + 'x' + rows; if (key === gridKey) return; gridKey = key;
      var G = new Float32Array(N * 4);
      for (var i = 0; i < N; i++) { var k = order[i], x = ((k % cols) + 0.5) / cols * 2 - 1, y = 1 - (Math.floor(k / cols) + 0.5) / rows * 2, r = (k * 0.61803) % 1; G.set([x, y, (x + 1) * 0.36 + r * 0.28, r], i * 4); }
      gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf); gl.bufferData(gl.ARRAY_BUFFER, G, gl.STATIC_DRAW);
    }
    gl.enable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);

    var HOME = 0.41;   // the angle chosen with tests/angle: turn 0.41, up 0.18, distance 15, size 1.01, x -0.04
    var W = 0, H = 0, dpr = 1, scale = 1, shift = [0, 0], form = 0, goal = 0, yaw = HOME, turn = yaw, vel = 0, tilt = 0.18, drag = null, touched = false,
      trail = [], T = new Float32Array(TRAIL * 3), last = 0, seen = false, raf = 0, clock = 0, played = false;
    function size() {
      var r = stage.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2);
      W = Math.max(1, Math.round(r.width * dpr)); H = Math.max(1, Math.round(r.height * dpr));
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); }
      var wide = r.width > 900;    // beside the words on wide screens, centred on small ones
      scale = 1.01 * Math.min(W * (wide ? 0.62 : 0.96) / 14.2, H / (wide ? 8.6 : 7.6)); shift = [wide ? W * 0.192 : W * 0.045, wide ? -H * 0.02 : H * 0.035];
      grid(r.width, r.height); wake();
    }
    function frame(now) {
      raf = 0; var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; clock += dt;
      if (form !== goal) { var step = dt / (goal ? 3 : 2); form = goal > form ? Math.min(goal, form + step) : Math.max(goal, form - step); }
      if (!drag) { turn += vel * dt; vel *= Math.pow(0.04, dt); if (!touched && !calm.matches) turn = HOME + Math.sin(clock * 0.32) * 0.05; }
      turn = Math.max(MIN, Math.min(MAX, turn)); yaw += (turn - yaw) * Math.min(1, dt * 9);
      T.fill(0); trail = trail.filter(function (q) { q[2] -= dt * (q[3] ? 0 : 0.95); return q[2] > 0; });
      trail.slice(-TRAIL).forEach(function (q, i) { T.set([q[0], q[1], Math.min(1, q[2]) * q[2] * 0.62], i * 3); });
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      var show = Math.max(0, Math.min(1, (form - 0.8) * 5));
      if (show > 0) {
        use(pb, [[wallBuf, 4, [['b', 4, 0]]]]); gl.uniform1f(B.yaw, yaw); gl.uniform1f(B.tilt, tilt); gl.uniform1f(B.scale, scale); gl.uniform2f(B.res, W, H); gl.uniform2f(B.shift, shift[0], shift[1]); gl.uniform1f(B.show, show * 0.9);
        gl.drawArrays(gl.TRIANGLES, 0, walls.length / 4);
      }
      gl.depthMask(false);
      use(pr, [[dotBuf, 10, [['p', 3, 0], ['n', 2, 3], ['c', 3, 5], ['s', 2, 8]]], [gridBuf, 4, [['g', 4, 0]]]]);
      gl.uniform1f(U.form, form); gl.uniform1f(U.time, clock); gl.uniform1f(U.yaw, yaw); gl.uniform1f(U.tilt, tilt); gl.uniform1f(U.dpr, dpr);
      gl.uniform1f(U.scale, scale); gl.uniform1f(U.calm, calm.matches ? 1 : 0); gl.uniform2f(U.res, W, H); gl.uniform2f(U.shift, shift[0], shift[1]); gl.uniform3fv(U.tr, T);
      gl.drawArrays(gl.POINTS, 0, N); gl.depthMask(true);
      if (seen && (!calm.matches || form !== goal || trail.length || drag || Math.abs(vel) > 0.01 || Math.abs(turn - yaw) > 0.001)) raf = requestAnimationFrame(frame);
    }
    function wake() { if (seen && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }

    // cursor / finger
    function at(e) { var r = stage.getBoundingClientRect(); return [(e.clientX - r.left) * dpr - W / 2, H / 2 - (e.clientY - r.top) * dpr]; }
    box.addEventListener('pointermove', function (e) {
      var q = at(e), l = trail[trail.length - 1];
      if (l && Math.hypot(q[0] - l[0], q[1] - l[1]) < 14 * dpr) { l[0] = q[0]; l[1] = q[1]; l[2] = 1; } else trail.push([q[0], q[1], 1]);
      if (trail.length > TRAIL) trail.shift();
      if (drag) { var dx = (e.clientX - drag.x) / stage.clientWidth * 3.4; turn = drag.turn + dx; vel = (e.clientX - drag.px) / stage.clientWidth * 90; drag.px = e.clientX; }
      wake();
    });
    cv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, px: e.clientX, turn: turn }; touched = true; vel = 0; cv.setPointerCapture(e.pointerId); box.classList.add('nx-dragging'); wake(); });
    ['pointerup', 'pointercancel'].forEach(function (k) { cv.addEventListener(k, function () { drag = null; box.classList.remove('nx-dragging'); wake(); }); });

    // buttons: grid or school, and turning without a mouse
    var pick = [].slice.call(box.querySelectorAll('[data-dots]'));
    function show(v) { goal = v; pick.forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-dots') === v)); }); box.classList.toggle('nx-formed', !!v); wake(); }
    pick.forEach(function (b) { b.addEventListener('click', function () { played = true; show(+b.getAttribute('data-dots')); }); });
    [].forEach.call(box.querySelectorAll('[data-turn]'), function (b) { b.addEventListener('click', function () { touched = true; vel = 0; turn = Math.max(MIN, Math.min(MAX, turn + b.getAttribute('data-turn') * 0.35)); wake(); }); });
    box.classList.add('nx-dots-on');

    addEventListener('resize', size);
    new IntersectionObserver(function (es) {
      seen = es[es.length - 1].isIntersecting; if (seen) wake(); }).observe(stage);
    // the grid is held for a beat once it is properly in view, then the school appears
    var io = new IntersectionObserver(function (es) {
      if (!es[es.length - 1].isIntersecting) return; io.disconnect(); setTimeout(function () { if (!played) show(1); }, calm.matches ? 700 : 1100);
    }, { threshold: 0.45 }); io.observe(stage);
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); seen = false; cv.remove(); box.classList.remove('nx-dots-on'); fallback(); });
    size();
  }

  // built only when the reader is getting close, so it never slows the page opening
  if (!window.IntersectionObserver) return fallback();
  var near = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { near.disconnect(); start(); } }, { rootMargin: '500px 0px' });
  near.observe(box);
})();
