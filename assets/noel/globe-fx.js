/* ============================================================
   Crystal Snow Globe FX — WebGL2 overlay cho quả cầu pha lê
   Cucu <3 Vanvan · Noel 2026
   - Lõi tuyết xoáy 3D (GPU-driven vortex, hạt bokeh, glint)
   - Viền pha lê tán sắc + vệt sáng quét + sao băng + quầng sáng
   - Vòng bụi vàng / hồng / băng xoay quanh quả cầu
   - Nghiêng theo con trỏ, click để bung "crystal burst"
   - Tự dừng khi tắt chuyển động / ẩn tab / ra khỏi khung
   ============================================================ */
(function () {
  'use strict';
  if (window.__noelGlobeFX && window.__noelGlobeFX.canvas && window.__noelGlobeFX.canvas.isConnected) return;

  var img = document.querySelector('#globe-btn img') || document.querySelector('.globe-rig img') || document.getElementById('globe');
  if (!img) return;
  var host = img.closest('#globe-btn') || img.closest('.globe-rig');
  if (!host) return;

  /* ---------- shared overlay styles ---------- */
  host.title = host.title || 'Chạm để bung một mùa đông pha lê ✦';
  if (!host.matches('button')) host.style.cursor = 'pointer';

  var style = document.createElement('style');
  style.id = 'globe-fx-style';
  style.textContent =
    '.globe-fx-canvas{position:absolute;inset:0;width:100%!important;height:100%!important;display:block;pointer-events:none;z-index:6;mix-blend-mode:screen;opacity:.98;-webkit-user-drag:none}' +
    '#globe-btn,.globe-rig{isolation:isolate}';
  document.head.appendChild(style);

  var canvas = document.createElement('canvas');
  canvas.className = 'globe-fx-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  var gl = null;
  try {
    gl = canvas.getContext('webgl2', {alpha:true, antialias:false, premultipliedAlpha:true, powerPreference:'high-performance', preserveDrawingBuffer:false});
  } catch (e) { gl = null; }

  /* If WebGL2 is unavailable, leave the original animated SVG in charge. */
  if (!gl) { canvas.remove(); return; }

  var ORB = {cx: 360 / 720, cy: 296 / 780, r: 250 / 780};
  var TAU = 6.28318530718;

  function makeShader(type, source) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(sh);
      if (window.console && console.warn) console.warn('globe-fx shader: ' + log);
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }
  function makeProgram(vsSource, fsSource, attribs) {
    var vs = makeShader(gl.VERTEX_SHADER, vsSource);
    var fs = makeShader(gl.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) return null;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs);
    if (attribs) for (var i = 0; i < attribs.length; i++) gl.bindAttribLocation(prog, i, attribs[i]);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      if (window.console && console.warn) console.warn('globe-fx link: ' + gl.getProgramInfoLog(prog));
      return null;
    }
    gl.deleteShader(vs); gl.deleteShader(fs);
    return prog;
  }

  /* ============================================================
     FULL-SCREEN GLASS PASS: viền pha lê tán sắc, sweep, sao băng,
     quầng sáng, shock ring khi click
     ============================================================ */
  var GLASS_VS = `#version 300 es
precision highp float;
void main(){
  vec2 v = vec2(float((gl_VertexID & 1) << 2) - 1.0, float((gl_VertexID & 2) << 1) - 1.0);
  gl_Position = vec4(v, 0.0, 1.0);
}`;

  var GLASS_FS = `#version 300 es
precision highp float;
uniform vec2 u_res;
uniform float u_aspect;
uniform vec2 u_center;
uniform float u_R;
uniform float u_time;
uniform float u_burst;
uniform vec2 u_tilt;
out vec4 outColor;

vec3 irisPalette(float t){
  t = fract(t);
  vec3 c1 = vec3(0.48, 0.82, 1.0);   // ice blue
  vec3 c2 = vec3(1.0, 0.86, 0.55);   // champagne gold
  vec3 c3 = vec3(1.0, 0.66, 0.74);   // rose quartz
  vec3 c4 = vec3(0.62, 0.94, 0.86);  // pale jade
  vec3 a = mix(c1, c2, smoothstep(0.0, 0.34, t));
  vec3 b = mix(c3, c4, smoothstep(0.34, 0.68, t));
  return mix(a, b, smoothstep(0.62, 1.0, t));
}

void main(){
  vec2 uv = vec2(gl_FragCoord.x / u_res.x, 1.0 - gl_FragCoord.y / u_res.y);
  vec2 p = vec2((uv.x - u_center.x) * u_aspect, uv.y - u_center.y);
  vec2 pn = p / u_R;
  float d = length(pn);
  float ang = atan(pn.y, pn.x);
  vec3 col = vec3(0.0);
  float alpha = 0.0;

  /* ----- outer winter aura ----- */
  float halo = exp(-pow((d - 1.0) * 3.8, 2.0));
  float hb = 0.045 + 0.018 * sin(u_time * 0.8);
  col += vec3(0.56, 0.79, 1.0) * halo * hb * 1.4;
  col += vec3(1.0, 0.82, 0.55) * exp(-pow((d - 1.16) * 6.0, 2.0)) * (0.022 + 0.01 * sin(u_time * 0.55 + 1.7));
  alpha += halo * hb;

  /* ----- iridescent crystal rim ----- */
  float band = smoothstep(0.955, 0.992, d) * (1.0 - smoothstep(1.004, 1.032, d));
  float sweep = pow(0.5 + 0.5 * cos(ang - u_time * 0.62 + 0.25), 5.0);
  float sweep2 = pow(0.5 + 0.5 * cos(ang + 2.45 + u_time * 0.37), 13.0);
  float arcs = pow(0.5 + 0.5 * cos(ang * 3.0 + u_time * 0.28 + d * 6.0), 18.0);
  vec3 rimCol = irisPalette(ang / 6.2831853 * 2.2 + d * 0.3 + u_time * 0.03);
  float rimI = band * (0.34 + 0.62 * sweep + 0.34 * sweep2 + 0.4 * arcs);
  col += rimCol * rimI * 0.95;
  col += vec3(0.92, 0.95, 1.0) * band * pow(0.5 + 0.5 * cos(ang - u_time * 0.62 + 0.25), 18.0) * 0.7;
  alpha += clamp(rimI * 0.9, 0.0, 1.0);

  /* ----- crisp glass line + inner edge reflection ----- */
  float edge = exp(-pow((d - 1.0) * 135.0, 2.0));
  col += vec3(1.0, 0.94, 0.82) * edge * (0.26 + 0.42 * sweep + 0.4 * sweep2);
  alpha += edge * (0.24 + 0.38 * sweep + 0.36 * sweep2);
  float innerEdge = exp(-pow((d - 0.975) * 70.0, 2.0));
  col += vec3(0.68, 0.88, 1.0) * innerEdge * (0.14 + 0.28 * sweep2);
  alpha += innerEdge * (0.1 + 0.2 * sweep2);

  /* ----- two fixed glass highlights that roll gently ----- */
  float rimMask = smoothstep(0.62, 0.95, d) * (1.0 - smoothstep(0.995, 1.012, d));
  float hl1 = pow(max(0.0, dot(normalize(pn + 1e-4), normalize(vec2(-0.58, -0.81)))), 24.0) * rimMask;
  col += vec3(0.93, 0.97, 1.0) * hl1 * (0.40 + 0.10 * sin(u_time * 0.7));
  alpha += hl1 * 0.34;
  float hl2 = pow(max(0.0, dot(normalize(pn + 1e-4), normalize(vec2(0.61, 0.79)))), 38.0) * rimMask;
  col += vec3(1.0, 0.86, 0.63) * hl2 * 0.34;
  alpha += hl2 * 0.26;

  /* ----- rotating frost swirls just inside the glass ----- */
  float swirl = 0.5 + 0.5 * sin(ang * 2.0 + d * 9.0 - u_time * 0.72 + sin(ang * 3.0 + u_time * 0.2) * 1.4);
  float swirlBand = smoothstep(0.56, 0.93, d) * (1.0 - smoothstep(0.982, 1.0, d));
  float swirlAmt = pow(swirl, 7.0) * swirlBand;
  col += mix(vec3(0.42, 0.74, 1.0), vec3(1.0, 0.8, 0.5), swirl) * swirlAmt * 0.22;
  alpha += swirlAmt * 0.16;

  /* ----- shooting stars inside the glass (2 staggered loops) ----- */
  for (int k = 0; k < 2; k++) {
    float shift = (k == 0) ? 0.0 : 5.4;
    float lt = mod(u_time + shift, 11.5);
    float prog = clamp(lt / 1.18, 0.0, 1.0);
    if (lt < 1.28) {
      vec2 sa = (k == 0) ? vec2(-0.82, -0.42) : vec2(0.34, -0.88);
      vec2 sb = (k == 0) ? vec2(0.62, 0.24) : vec2(-0.34, 0.12);
      vec2 pos = mix(sa, sb, prog);
      vec2 dir = normalize(sb - sa);
      vec2 q = pn - pos;
      float along = dot(q, dir);
      float perp = abs(dot(q, vec2(-dir.y, dir.x)));
      float tail = smoothstep(0.0, 1.0, clamp(-along / 0.34 + 0.06, 0.0, 1.0)) * smoothstep(0.05, -0.02, along);
      float trail = exp(-perp * perp * 1600.0) * tail;
      float head = exp(-dot(q, q) * 950.0);
      float amt = (trail * 0.46 + head * 1.0) * sin(prog * 3.14159265);
      vec3 sc = mix(vec3(1.0, 0.94, 0.78), vec3(0.72, 0.88, 1.0), 0.42);
      col += sc * amt * 0.82;
      alpha += amt * 0.56;
    }
  }

  /* ----- crystal star flares sitting on the rim ----- */
  for (int k = 0; k < 2; k++) {
    float a0 = (k == 0) ? -2.28 : 0.64;
    vec2 sp = vec2(cos(a0), sin(a0)) * 1.005;
    vec2 dp = pn - sp;
    float dd = length(dp);
    float tw = pow(max(0.0, sin(u_time * (k == 0 ? 0.82 : 0.65) + (k == 0 ? 0.5 : 2.15))), 7.0);
    float base = (0.14 + 0.86 * tw) * (k == 0 ? 1.0 : 0.68);
    vec2 ad = abs(dp);
    float star = exp(-dd * dd * 95.0) * 1.3
      + (exp(-ad.x * 60.0) * exp(-ad.y * 5.2) + exp(-ad.y * 60.0) * exp(-ad.x * 5.2)) * smoothstep(0.62, 0.0, dd) * 0.7;
    vec3 sc = mix(vec3(1.0, 0.9, 0.68), vec3(0.78, 0.93, 1.0), k == 0 ? 0.26 : 0.66);
    col += sc * star * base * 0.95;
    alpha += star * base * 0.62;
  }

  /* ----- click burst: shock ring + soft flash ----- */
  float shockD = mix(0.2, 1.03, 1.0 - clamp(u_burst, 0.0, 1.0));
  float shock = exp(-pow((d - shockD) * 24.0, 2.0)) * clamp(u_burst, 0.0, 1.0);
  col += vec3(1.0, 0.86, 0.6) * shock * 0.9;
  alpha += shock * 0.55;
  float flash = exp(-d * d * 4.5) * clamp(u_burst, 0.0, 1.0) * 0.1;
  col += vec3(0.9, 0.95, 1.0) * flash;
  alpha += flash * 0.7;

  /* subtle tilt: shift the whole highlight field by a few pixels */
  col *= 1.0 + 0.025 * dot(u_tilt, vec2(0.4, 0.8));

  col = clamp(col, 0.0, 1.0);
  float lum = max(col.r, max(col.g, col.b));
  float outA = clamp(max(alpha, lum * 0.85), 0.0, 1.0);
  outColor = vec4(col, outA);
}`;

  /* ============================================================
     POINT PASS: bông tuyết xoáy 3D, bokeh, glint, bụi vàng quay
     ============================================================ */
  var POINT_VS = `#version 300 es
precision highp float;
uniform float u_time, u_R, u_aspect, u_scale, u_burst;
uniform vec2 u_center, u_tilt;
layout(location=0) in vec4 a_pos;
layout(location=1) in vec4 a_meta;
out vec3 v_col;
out float v_a;
out float v_kind;
out float v_seed;
const float TAU = 6.28318530718;
void main(){
  float kind = a_meta.z;
  float size = a_meta.x;
  float phase = a_meta.y;
  float seed = a_meta.w;
  vec2 q = vec2(0.0);
  vec3 col = vec3(1.0);
  float alpha = 0.0;

  if (kind < 0.5) {                 // xoáy tuyết trong cầu
    float rho = a_pos.x, yy = a_pos.y, a0 = a_pos.z, sp = a_pos.w;
    float ang = a0 + u_time * sp * (0.62 + 0.55 / (0.35 + rho)) + u_burst * 1.15 * (0.35 + rho);
    float rr = rho * (1.0 + 0.045 * sin(u_time * 0.7 + phase * TAU) + u_burst * 0.12);
    float z = sin(ang);
    float cx = cos(ang) * rr;
    float cy = yy + 0.12 * cx * sin(phase * 3.0 + 0.5) + 0.055 * sin(u_time * 0.55 + phase * TAU + rho * 3.0);
    q = vec2(cx, cy) + u_tilt * (0.03 + 0.055 * rho);
    float lenq = length(q); if (lenq > 0.975) q *= 0.975 / lenq;
    float depth = z * 0.5 + 0.5;
    size *= mix(0.62, 1.3, depth) * (1.0 + u_burst * 0.55);
    alpha = mix(0.38, 0.96, depth) * (0.7 + 0.3 * sin(u_time * (1.0 + seed * 1.6) + phase * TAU)) * (1.0 + u_burst * 0.35);
    col = mix(vec3(0.88, 0.95, 1.0), vec3(1.0, 0.85, 0.62), smoothstep(0.62, 1.0, seed));
    if (seed > 0.88) col = vec3(1.0, 0.78, 0.82);
  } else if (kind < 1.5) {          // glint / tinh thể lấp lánh trong cầu
    float rho = a_pos.x, yy = a_pos.y, a0 = a_pos.z, sp = a_pos.w;
    float ang = a0 + u_time * sp + u_burst * 1.35;
    float rr = rho * (1.0 + 0.035 * sin(u_time * 0.85 + phase * TAU));
    q = vec2(cos(ang) * rr, yy + 0.13 * sin(ang) * rr) + u_tilt * 0.075 * rho;
    float lenq = length(q); if (lenq > 0.96) q *= 0.96 / lenq;
    float tw = pow(max(0.0, sin(u_time * (0.75 + seed * 2.0) + phase * TAU)), 12.0);
    float glow = 0.15 + tw * 1.12 + u_burst * 0.85;
    size = a_meta.x * (0.7 + 0.55 * tw + 0.45 * u_burst);
    alpha = clamp(glow, 0.0, 1.0);
    col = mix(vec3(1.0, 0.85, 0.58), vec3(0.72, 0.9, 1.0), step(0.6, seed));
    if (seed > 0.82) col = vec3(1.0, 0.68, 0.75);
  } else if (kind < 2.5) {          // bụi vàng / hồng / băng quay quanh cầu
    float rad = a_pos.x, ecc = a_pos.y, a0 = a_pos.z, sp = a_pos.w;
    float ang = a0 + u_time * sp + u_burst * 0.9;
    q = vec2(cos(ang) * rad, 0.035 + sin(ang) * rad * ecc) + vec2(0.018 * sin(u_time * 0.5 + phase * TAU), 0.0);
    q += u_tilt * 0.07 * vec2(rad * 0.55, 0.3);
    float tw = 0.5 + 0.5 * sin(u_time * (1.1 + seed * 1.8) + phase * TAU);
    size *= 0.85 + 0.35 * tw + 0.45 * u_burst;
    alpha = (0.42 + 0.58 * tw) * (1.0 + 0.3 * u_burst);
    col = mix(vec3(1.0, 0.82, 0.5), vec3(1.0, 0.72, 0.78), step(0.72, seed));
    if (seed < 0.28) col = vec3(0.78, 0.92, 1.0);
  } else if (kind < 3.5) {          // ngôi sao bay quanh quả cầu
    float rad = a_pos.x, ecc = a_pos.y, a0 = a_pos.z, sp = a_pos.w;
    float ang = a0 + u_time * sp + u_burst * 0.5;
    q = vec2(cos(ang) * rad, 0.035 + sin(ang) * rad * ecc) + u_tilt * 0.05 * vec2(rad * 0.4, 0.3);
    float tw = pow(max(0.0, sin(u_time * (0.55 + seed * 0.85) + phase * TAU)), 9.0);
    size *= 0.65 + 0.55 * tw + 0.6 * u_burst;
    alpha = 0.14 + 1.0 * tw + u_burst * 0.45;
    col = mix(vec3(1.0, 0.86, 0.58), vec3(0.8, 0.93, 1.0), step(0.62, seed));
  } else {                          // bokeh mềm bên trong cầu
    float rho = a_pos.x, yy = a_pos.y, a0 = a_pos.z, sp = a_pos.w;
    float ang = a0 + u_time * sp * (0.5 + 0.5 / (0.5 + rho)) + u_burst * 0.9 * (0.3 + rho);
    float rr = rho * (1.0 + 0.05 * sin(u_time * 0.6 + phase * TAU) + 0.08 * u_burst);
    q = vec2(cos(ang) * rr, yy + 0.12 * sin(ang) * rr) + u_tilt * 0.09 * rho;
    float lenq = length(q); if (lenq > 0.95) q *= 0.95 / lenq;
    float tw = 0.55 + 0.45 * sin(u_time * (0.5 + seed) + phase * TAU);
    size *= 1.0 + 0.12 * sin(u_time * 0.7 + phase * TAU) + 0.15 * u_burst;
    alpha = (0.10 + 0.22 * tw) * (1.0 + 0.4 * u_burst);
    col = mix(vec3(1.0, 0.86, 0.6), vec3(0.73, 0.88, 1.0), seed);
  }

  v_col = col;
  v_a = clamp(alpha, 0.0, 1.0);
  v_kind = kind;
  v_seed = seed;
  vec2 uv = u_center + vec2(q.x * u_R / u_aspect, q.y * u_R);
  gl_Position = vec4(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 0.0, 1.0);
  gl_PointSize = clamp(size * u_scale, 1.0, 96.0);
}`;

  var POINT_FS = `#version 300 es
precision highp float;
in vec3 v_col;
in float v_a;
in float v_kind;
in float v_seed;
out vec4 outColor;
void main(){
  vec2 pc = gl_PointCoord * 2.0 - 1.0;
  float d = length(pc);
  if (d > 1.0) discard;
  float a = 0.0;
  if (v_kind < 0.5 || v_kind > 3.5) {          // snow / bokeh
    float soft = smoothstep(1.0, 0.06, d);
    a = pow(soft, v_kind > 3.5 ? 1.35 : 2.25);
    a += exp(-d * d * 22.0) * 0.5;
  } else if (v_kind < 1.5) {                   // crystal glint
    float core = exp(-d * d * 13.0);
    float sx = abs(pc.x), sy = abs(pc.y);
    float rays = exp(-sy * 17.0) * exp(-sx * 2.3) + exp(-sx * 17.0) * exp(-sy * 2.3);
    float diag = exp(-abs(pc.x + pc.y) * 17.0) * exp(-abs(pc.x - pc.y) * 4.2) * 0.34
               + exp(-abs(pc.x - pc.y) * 17.0) * exp(-abs(pc.x + pc.y) * 4.2) * 0.34;
    rays *= smoothstep(1.0, 0.35, d);
    a = clamp(core * 1.5 + rays * 0.9 + diag + exp(-d * d * 3.2) * 0.28, 0.0, 1.0);
  } else if (v_kind < 2.5) {                   // outer dust
    a = pow(smoothstep(1.0, 0.04, d), 1.55) + exp(-d * d * 9.0) * 0.5;
  } else {                                      // outer star
    float core = exp(-d * d * 11.0);
    float sx = abs(pc.x), sy = abs(pc.y);
    float rays = exp(-sy * 19.0) * exp(-sx * 2.0) + exp(-sx * 19.0) * exp(-sy * 2.0);
    rays *= smoothstep(1.0, 0.22, d);
    float halo = exp(-d * d * 2.2) * 0.32;
    a = clamp(core * 1.55 + rays * 0.85 + halo, 0.0, 1.0);
  }
  a = clamp(a, 0.0, 1.0) * smoothstep(1.0, 0.76, d) * v_a;
  outColor = vec4(v_col * a, a);
}`;

  var glassProg = makeProgram(GLASS_VS, GLASS_FS, null);
  var pointProg = makeProgram(POINT_VS, POINT_FS, ['a_pos', 'a_meta']);
  if (!glassProg || !pointProg) { canvas.remove(); return; }

  var glassLoc = {
    res: gl.getUniformLocation(glassProg, 'u_res'),
    aspect: gl.getUniformLocation(glassProg, 'u_aspect'),
    center: gl.getUniformLocation(glassProg, 'u_center'),
    r: gl.getUniformLocation(glassProg, 'u_R'),
    time: gl.getUniformLocation(glassProg, 'u_time'),
    burst: gl.getUniformLocation(glassProg, 'u_burst'),
    tilt: gl.getUniformLocation(glassProg, 'u_tilt')
  };
  var pointLoc = {
    time: gl.getUniformLocation(pointProg, 'u_time'),
    r: gl.getUniformLocation(pointProg, 'u_R'),
    aspect: gl.getUniformLocation(pointProg, 'u_aspect'),
    scale: gl.getUniformLocation(pointProg, 'u_scale'),
    burst: gl.getUniformLocation(pointProg, 'u_burst'),
    center: gl.getUniformLocation(pointProg, 'u_center'),
    tilt: gl.getUniformLocation(pointProg, 'u_tilt')
  };

  var glassVao = gl.createVertexArray();
  var pointVao = gl.createVertexArray();
  var pointBuf = gl.createBuffer();

  /* Build particle field (interleaved a_pos[4] + a_meta[4]) */
  function buildParticles(cssW) {
    var compact = cssW < 360 || window.innerWidth < 620;
    var nSnow = compact ? 320 : 620;
    var nBokeh = compact ? 20 : 32;
    var nGlint = compact ? 20 : 34;
    var nDust = compact ? 108 : 196;
    var nStar = compact ? 11 : 20;
    var total = nSnow + nBokeh + nGlint + nDust + nStar;
    totalCount = total;
    var data = new Float32Array(total * 8);
    var p = 0;
    function push(kind, a, b, c, e, size, phase, seed) {
      data[p++] = a; data[p++] = b; data[p++] = c; data[p++] = e;
      data[p++] = size; data[p++] = phase; data[p++] = kind; data[p++] = seed;
    }
    function rnd() { return Math.random(); }
    for (var i = 0; i < nSnow; i++) {
      var rho = 0.06 + Math.pow(rnd(), 0.62) * 0.9;
      var yy = (rnd() * 2 - 1) * Math.sqrt(Math.max(0, 1 - rho * rho)) * 0.82;
      var ang = rnd() * TAU;
      var dir = rnd() < 0.87 ? 1 : -1;
      var sp = dir * (0.23 + rnd() * 0.42) / (0.58 + rho * 0.7);
      push(0, rho, yy, ang, sp, 2.3 + rnd() * 3.4, rnd() * TAU, rnd());
    }
    for (var j = 0; j < nBokeh; j++) {
      var rb = 0.12 + rnd() * 0.78;
      var yb = (rnd() * 2 - 1) * Math.sqrt(Math.max(0, 1 - rb * rb)) * 0.72;
      push(4, rb, yb, rnd() * TAU, (0.12 + rnd() * 0.22) / (0.5 + rb * 0.9), 11 + rnd() * 14, rnd() * TAU, rnd());
    }
    for (var k = 0; k < nGlint; k++) {
      var rg = 0.24 + rnd() * 0.7;
      var yg = (rnd() * 2 - 1) * Math.sqrt(Math.max(0, 1 - rg * rg)) * 0.76;
      var dirg = rnd() < 0.72 ? 1 : -1;
      push(1, rg, yg, rnd() * TAU, dirg * (0.025 + rnd() * 0.14), 13 + rnd() * 23, rnd() * TAU, rnd());
    }
    for (var m = 0; m < nDust; m++) {
      var rd = 1.05 + rnd() * 0.31;
      var ed = 0.22 + rnd() * 0.22;
      var sd = (rnd() < 0.88 ? 1 : -1) * (0.15 + rnd() * 0.32) / Math.pow(rd, 0.55);
      push(2, rd, ed, rnd() * TAU, sd, 2.6 + rnd() * 4.6, rnd() * TAU, rnd());
    }
    for (var n = 0; n < nStar; n++) {
      var rs = 1.0 + rnd() * 0.27;
      var es = 0.22 + rnd() * 0.2;
      var ss = (rnd() < 0.5 ? 1 : -1) * (0.035 + rnd() * 0.085);
      push(3, rs, es, rnd() * TAU, ss, 20 + rnd() * 26, rnd() * TAU, rnd());
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, pointBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.bindVertexArray(pointVao);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
    gl.bindVertexArray(null);
  }

  var cssW = 0, cssH = 0, dpr = 1;
  var aspect = 720 / 780;
  var time = 0;
  var burst = 0;
  var tilt = {x:0, y:0};
  var targetTilt = {x:0, y:0};
  var running = false, raf = 0, last = 0;
  var inView = true;
  var builtFor = 0;
  var totalCount = 0;

  function isPaused() {
    if (document.documentElement.classList.contains('motion-off')) return true;
    if (document.body && document.body.classList.contains('motion-paused')) return true;
    try { if (localStorage.getItem('vanvan:motion') === 'off') return true; } catch (e) {}
    return false;
  }
  function shouldRun() {
    return host.isConnected && canvas.isConnected && inView && !document.hidden && !isPaused();
  }

  function resize() {
    var nw = Math.max(1, Math.round(host.clientWidth || host.getBoundingClientRect().width));
    var nh = Math.max(1, Math.round(host.clientHeight || host.getBoundingClientRect().height));
    if (nw === cssW && nh === cssH && builtFor) return;
    cssW = nw; cssH = nh;
    dpr = Math.min(window.devicePixelRatio || 1, cssW < 380 ? 1.75 : 2);
    canvas.width = Math.max(1, Math.round(cssW * dpr));
    canvas.height = Math.max(1, Math.round(cssH * dpr));
    aspect = cssW / Math.max(1, cssH);
    if (builtFor !== cssW) { buildParticles(cssW); builtFor = cssW; }
    draw(0, true);
  }

  function draw(staticFrame, isResize) {
    if (!gl || !canvas.width || !canvas.height) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(glassProg);
    gl.bindVertexArray(glassVao);
    gl.uniform2f(glassLoc.res, canvas.width, canvas.height);
    gl.uniform1f(glassLoc.aspect, aspect);
    gl.uniform2f(glassLoc.center, ORB.cx, ORB.cy);
    gl.uniform1f(glassLoc.r, ORB.r);
    gl.uniform1f(glassLoc.time, time);
    gl.uniform1f(glassLoc.burst, burst);
    gl.uniform2f(glassLoc.tilt, tilt.x, tilt.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(pointProg);
    gl.bindVertexArray(pointVao);
    gl.uniform1f(pointLoc.time, time);
    gl.uniform1f(pointLoc.r, ORB.r);
    gl.uniform1f(pointLoc.aspect, aspect);
    gl.uniform1f(pointLoc.scale, Math.max(0.6, cssW / 720) * dpr);
    gl.uniform1f(pointLoc.burst, burst);
    gl.uniform2f(pointLoc.center, ORB.cx, ORB.cy);
    gl.uniform2f(pointLoc.tilt, tilt.x, tilt.y);
    gl.bindBuffer(gl.ARRAY_BUFFER, pointBuf);
    gl.drawArrays(gl.POINTS, 0, builtCount());
    gl.bindVertexArray(null);
  }

  function builtCount() { return totalCount; }

  function frame(now) {
    raf = 0;
    if (!shouldRun()) { running = false; draw(0, false); return; }
    var dt = (now - last) / 1000;
    if (!isFinite(dt) || dt <= 0) dt = 0.016;
    dt = Math.min(dt, 0.05);
    last = now;
    time += dt;
    burst *= Math.exp(-dt * 2.2);
    if (burst < 0.001) burst = 0;
    tilt.x += (targetTilt.x - tilt.x) * Math.min(1, dt * 5.2);
    tilt.y += (targetTilt.y - tilt.y) * Math.min(1, dt * 5.2);
    draw(false, false);
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (running || !shouldRun()) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  function syncState() {
    if (shouldRun()) start();
    else { stop(); draw(0, false); }
  }

  function pulse(amount) {
    burst = Math.min(1.35, burst + (amount || 1.0));
    if (!shouldRun()) {
      time += 0.5;
      draw(0, false);
    }
  }

  /* pointer tilt + click burst */
  host.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    var r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    targetTilt.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
    targetTilt.y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
  }, {passive:true});
  host.addEventListener('pointerleave', function () { targetTilt.x = 0; targetTilt.y = 0; }, {passive:true});
  host.addEventListener('click', function () { pulse(1.0); });

  /* pause/resume when classes change, tab hidden, or off-screen */
  var mo = new MutationObserver(syncState);
  mo.observe(document.documentElement, {attributes:true, attributeFilter:['class']});
  if (document.body) mo.observe(document.body, {attributes:true, attributeFilter:['class']});
  document.addEventListener('visibilitychange', syncState);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting;
      syncState();
    }, {rootMargin:'90px 0px'}).observe(host);
  }

  var ro = null;
  if ('ResizeObserver' in window) {
    ro = new ResizeObserver(function () { resize(); });
    ro.observe(host);
  }
  window.addEventListener('resize', resize, {passive:true});

  var prefersReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  if (prefersReduce) {
    var onPref = function () { syncState(); };
    if (prefersReduce.addEventListener) prefersReduce.addEventListener('change', onPref);
    else if (prefersReduce.addListener) prefersReduce.addListener(onPref);
  }

  window.__noelGlobeFX = {canvas: canvas, pulse: pulse, refresh: function () { builtFor = 0; resize(); }};
  canvas.dataset.ready = '1';

  // First paint as soon as layout settles; setTimeout bypasses initial font/layout jitter.
  resize();
  requestAnimationFrame(function () { resize(); syncState(); });
  setTimeout(function () { resize(); syncState(); }, 350);
})();
