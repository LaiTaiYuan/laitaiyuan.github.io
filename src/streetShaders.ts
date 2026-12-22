// How the toolbox street (src/streetModel.ts) looks: baked light twice over
// (evening and lamps), fur in thin shells, wet eyes, glowing lamps.

export const BONES = 24; // see scripts/street/cast.py
export const LONG = 1.9; // how much further off than the page's camera it is seen from
export const STEP = 2.5; // from shop to shop

// Everything on the street hangs on bones and is seen as through a long lens:
// depth is pressed together after the turn, which is what moving the camera
// away and zooming in would do.
const STAGE = /* glsl */ `
uniform mat4 uBones[${BONES}];
uniform float uMid;
vec4 seen(vec4 p) {
  vec4 view = modelViewMatrix * p;
  view.z = uMid + (view.z - uMid) / ${LONG.toFixed(2)};
  return view;
}
vec3 toEye(vec4 view) {
  return vec3(-view.xy / ${LONG.toFixed(2)}, -uMid);
}`;
// A film's response to light, close to the "AgX" view the street was lit in
const FILM = /* glsl */ `
vec3 film(vec3 c) {
  c = max(mix(c, vec3(dot(c, vec3(0.333))), 0.1), 0.0);
  return pow(c / (c + 0.24), vec3(0.91));
}`;

export const BODY_VERTEX = /* glsl */ `
attribute vec4 place, way, info; // with length of fur; normal, comb; bone, gloss, sway, cue
attribute vec2 sheet;
uniform vec3 uLow, uSize;
uniform vec4 uPower, uAir;
uniform float uTime;
#ifdef BOTH
varying float vAir;
#endif
#ifdef FUR
uniform float uFur;
varying vec2 vHair;
#endif
varying vec2 vUv;
varying vec3 vN, vV;
varying vec3 vInfo;
${STAGE}
vec3 octa(vec2 e) {
  vec3 v = vec3(e, 1.0 - abs(e.x) - abs(e.y));
  if (v.z < 0.0) v.xy = (1.0 - abs(v.yx)) * vec2(v.x < 0.0 ? -1.0 : 1.0, v.y < 0.0 ? -1.0 : 1.0);
  return normalize(v);
}
void main() {
  vec3 p = uLow + place.xyz * uSize;
  vec3 n = octa(way.xy);
  // Leaves stir
  p.xz += info.z * 0.045 * vec2(sin(uTime * 1.3 + p.x * 2.1 + p.y * 1.7), cos(uTime * 1.1 + p.z * 2.3 + p.x));
  // Lamplight belongs to the nearest shops
  vec4 near = max(1.0 - abs(clamp(p.x, -3.75, 3.75) - vec4(-3.75, -1.25, 1.25, 3.75)) / ${STEP.toFixed(1)}, 0.0);
  vInfo = vec3(info.y, dot(near, uPower), floor(info.w * 255.0 + 0.5));
  #ifdef BOTH
  // Whether the animal that stands here has jumped
  vAir = uAir[int(clamp(floor(p.x / ${STEP.toFixed(1)} + 2.0), 0.0, 3.0))];
  #endif
  vUv = sheet;
  #ifdef FUR
  float h = (float(gl_InstanceID) + 0.6) / LAYERS;
  vHair = vec2(h, place.w);
  p += (n * (1.0 - 0.3 * h) + octa(way.zw) * h * 0.95) * place.w * uFur * h;
  #endif
  mat4 bone = uBones[int(info.x * 255.0 + 0.5)];
  vec4 view = seen(bone * vec4(p, 1.0));
  vN = normalMatrix * (mat3(bone) * n);
  vV = toEye(view);
  gl_Position = projectionMatrix * view;
}`;

export const BODY_FRAGMENT = /* glsl */ `
uniform sampler2D uDay, uLamps;
uniform vec2 uReach;
uniform float uSun, uFlash, uCue;
#ifdef FUR
uniform sampler2D uHairs;
uniform float uTile;
varying vec2 vHair;
#endif
varying vec2 vUv;
varying vec3 vN, vV;
varying vec3 vInfo;
#ifdef BOTH
varying float vAir;
#endif
${FILM}
const vec3 KEY = vec3(-0.45, 0.62, 0.64);
void main() {
  float cover = 1.0;
  #ifdef FUR
  vec2 spot = vUv * uTile;
  vec2 hair = texture2D(uHairs, spot).rg;
  // From afar hairs melt into one another instead of flickering
  float blur = clamp(length(fwidth(spot)) * 9.0, 0.07, 0.5);
  cover = smoothstep(vHair.x - blur * 0.5, vHair.x + blur, hair.r) * smoothstep(0.03, 0.14, vHair.y);
  if (cover < 0.02) discard;
  #endif
  vec4 light = texture2D(uDay, vUv);
  vec3 day = light.rgb * light.rgb * light.rgb * uReach.x;
  vec3 lamp = texture2D(uLamps, vUv).rgb;
  lamp *= lamp * lamp * uReach.y;
  #ifdef BOTH
  // The shadow under feet leaves the ground with them
  float tread = mix(light.a, 1.0, vAir);
  day *= tread;
  lamp *= tread;
  #endif
  vec3 n = normalize(vN);
  #ifdef BOTH
  if (!gl_FrontFacing) n = -n;
  #endif
  vec3 v = normalize(vV);
  float edge = 1.0 - clamp(dot(n, v), 0.0, 1.0);
  float cue = vInfo.z;
  #ifdef FUR
  // Seen edge-on the shells come apart into lines: there they give way
  cover *= mix(1.0, smoothstep(0.02, 0.45, 1.0 - edge), vHair.x);
  #endif
  // What turns is lit as it turns
  if (cue > 254.0) day *= vec3(0.2, 0.28, 0.5) * (0.75 + 0.5 * n.y) + vec3(1.5, 1.18, 0.86) * max(dot(n, KEY), 0.0);
  // How open to the sky it is here
  float open = smoothstep(0.01, 0.22, max(day.r, max(day.g, day.b)));
  vec3 c = day * (uSun + uFlash) + lamp * vInfo.y;
  #ifdef FUR
  c *= mix(0.62, 1.16, vHair.x) * (0.86 + 0.28 * hair.g);
  c += (day * 0.9 + vec3(0.02, 0.05, 0.12)) * edge * edge * vHair.x * 0.9 * uSun;
  #else
  float gloss = vInfo.x;
  float key = max(dot(reflect(-v, n), KEY), 0.0);
  float shine = pow(key, mix(6.0, 90.0, gloss * gloss)) * gloss * gloss;
  c += open * uSun * (vec3(1.0, 0.88, 0.72) * shine * 0.9 + vec3(0.35, 0.5, 0.95) * gloss * edge * edge * edge * 0.35);
  #endif
  // Evening blue along the edges that face away to the right
  c += vec3(0.16, 0.34, 0.95) * edge * edge * edge * open * uSun * smoothstep(0.1, 0.9, n.x + n.y * 0.25) * 0.5;
  // Ideas on the board light up one after another
  if (cue > 0.5 && cue < 6.5) {
    float wave = uCue - cue * 0.16;
    c += day * 2.4 * smoothstep(0.0, 0.08, wave) * exp(-max(wave, 0.0) * 2.2);
  }
  gl_FragColor = vec4(film(c), cover);
}`;

// Eyes are true balls: the white, an iris that lies deeper, a wet surface with
// the window in it, and lids that come down.
export const EYE_VERTEX = /* glsl */ `
attribute vec4 spot;   // place and radius
attribute vec4 ahead;  // direction and size of the iris
attribute vec4 tint;   // colour of the iris, and the bone
attribute vec4 lid;    // colour of the lid, and whose eye it is
uniform vec4 uGaze[4]; // to the side, up, closed, wide
varying vec3 vP, vN, vV, vIris, vLid, vAhead, vUp, vFacts;
${STAGE}
void main() {
  mat4 bone = uBones[int(tint.w + 0.5)];
  vec4 gaze = uGaze[int(lid.w + 0.5)];
  vec4 view = seen(bone * vec4(spot.xyz + position * spot.w, 1.0));
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), ahead.xyz));
  vP = position;
  vN = normalMatrix * (mat3(bone) * position);
  vV = toEye(view);
  vAhead = normalize(ahead.xyz + side * gaze.x + vec3(0.0, 1.0, 0.0) * gaze.y);
  vUp = cross(ahead.xyz, side);
  vIris = tint.rgb;
  vLid = lid.rgb;
  vFacts = vec3(ahead.w / spot.w, gaze.zw);
  gl_Position = projectionMatrix * view;
}`;
export const EYE_FRAGMENT = /* glsl */ `
uniform float uSun;
varying vec3 vP, vN, vV, vIris, vLid, vAhead, vUp, vFacts;
${FILM}
void main() {
  vec3 p = normalize(vP);
  vec3 n = normalize(vN);
  vec3 v = normalize(vV);
  float height = dot(p, vUp);
  float light = clamp(dot(n, normalize(vec3(-0.35, 0.5, 0.75))) * 0.6 + 0.45, 0.0, 1.2);
  // The iris: a shallow bowl, lightest opposite the window, dark at its rim
  float size = clamp(vFacts.x, 0.01, 0.95);
  float facing = dot(p, vAhead);
  float r = acos(clamp(facing, -1.0, 1.0)) / asin(size);
  float soft = fwidth(r) * 1.2 + 0.012;
  vec3 across = (p - vAhead * facing) / size;
  float x = dot(across, cross(vUp, vAhead));
  float y = dot(across, vUp);
  float low = clamp(0.5 - y * 0.62 + x * 0.4, 0.0, 1.0);
  float a = atan(y, x);
  vec3 iris = vIris * (0.5 + 2.1 * low * low) * (0.9 + 0.1 * sin(a * 23.0) * sin(a * 9.0 + 2.0));
  iris *= mix(1.0, 0.16, smoothstep(0.8, 1.0, r));
  float pupil = mix(0.5, 0.6, vFacts.z);
  iris = mix(vec3(0.004, 0.003, 0.004), iris, smoothstep(pupil - soft, pupil + soft, r));
  vec3 white = vec3(0.86, 0.85, 0.86) * mix(vec3(0.42, 0.47, 0.72), vec3(1.12, 1.06, 0.98), light);
  vec3 c = mix(iris * (0.55 + 0.75 * light), white, smoothstep(1.0 - soft, 1.0 + soft, r));
  c *= mix(0.42, 1.0, smoothstep(0.72, 0.2, height)); // shade under the lid
  // A window and a lamp in the wet surface
  vec3 q = reflect(-v, n);
  vec2 pane = abs(q.xy - vec2(-0.42, 0.5)) - vec2(0.17, 0.2);
  float lamp = smoothstep(0.962, 0.985, dot(q, normalize(vec3(0.62, -0.5, 0.6))));
  c += smoothstep(0.05, -0.03, max(pane.x, pane.y)) * 1.35 + lamp * vec3(0.4, 0.34, 0.26);
  float edge = 1.0 - clamp(dot(n, v), 0.0, 1.0);
  c += vec3(0.12, 0.18, 0.4) * edge * edge * 0.6;
  // The lids meet a little under the middle
  float closed = vFacts.y;
  float top = mix(1.3, -0.24, closed);
  float bottom = mix(-1.3, -0.24, smoothstep(0.3, 1.0, closed));
  float line = fwidth(height) + 0.01;
  float shut = max(smoothstep(top - line, top + line, height), smoothstep(bottom + line, bottom - line, height));
  float lash = smoothstep(0.07, 0.0, min(abs(height - top), abs(height - bottom))) * step(0.02, closed);
  vec3 skin = vLid * mix(vec3(0.3, 0.32, 0.5), vec3(1.5, 1.26, 1.02), light);
  gl_FragColor = vec4(film(mix(c, skin * (1.0 - 0.75 * lash), shut) * uSun), 1.0);
}`;

export const HALO_VERTEX = /* glsl */ `
attribute vec4 spot;  // place and size
attribute vec4 tint;  // colour, and whose lamp it is: a shop, all (-1) or the flash (9)
attribute vec2 hang;  // its bone, and how far in front of it the glow is
uniform vec4 uPower;
uniform float uTime, uFlash, uScale;
varying vec2 vUv;
varying vec3 vTint;
${STAGE}
void main() {
  vec4 view = seen(uBones[int(hang.x + 0.5)] * vec4(spot.xyz, 1.0));
  float power = tint.w < 0.0 ? dot(uPower, vec4(0.25)) : tint.w > 5.0 ? uFlash : uPower[int(tint.w + 0.5)];
  float size = spot.w * uScale;
  // Nearer along the line of sight, so that it stays on its lamp
  view.xyz *= 1.0 + min(size * hang.y, 0.3 * uScale) / view.z;
  view.xy += position.xy * size;
  vUv = position.xy * 2.0;
  vTint = tint.rgb * power * (0.93 + 0.07 * sin(uTime * 3.0 + spot.x * 9.0 + spot.z * 5.0));
  gl_Position = projectionMatrix * view;
}`;
export const HALO_FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying vec3 vTint;
void main() {
  float r = length(vUv);
  float glow = pow(max(1.0 - r, 0.0), 2.4) * 0.6 + exp(-r * r * 26.0) * 0.5;
  vec3 light = vTint * glow;
  // What lies behind gives way a little, or a pale wall would turn it white
  gl_FragColor = vec4(light, 0.6 * max(light.r, max(light.g, light.b)));
}`;

// The light under the slab that carries it
export const LIFT_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
export const LIFT_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uSun;
varying vec2 vUv;
void main() {
  float x = pow(max(1.0 - vUv.x * vUv.x, 0.0), 1.5);
  float y = exp(-vUv.y * vUv.y * 9.0) * (1.0 - abs(vUv.y));
  gl_FragColor = vec4(uColor * x * y * 0.5 * uSun, 0.0);
}`;
