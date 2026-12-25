import {
  BackSide,
  Color,
  CubeUVReflectionMapping,
  DirectionalLight,
  HalfFloatType,
  ImageBitmapLoader,
  LinearFilter,
  Mesh,
  PMREMGenerator,
  RedFormat,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  WebGLRenderTarget,
} from "three";
import type { WebGLRenderer } from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { clamp, mix, RAW } from "../worldKit";
import cloudFile from "./clouds.webp?url";
import type { Weather } from "./rain";
import { AIR, bright, later, shared } from "./skins";

// One long evening and the morning after it: 0 a golden afternoon, 1 sunset,
// 2 night, 3 sunrise. The story moves this clock; sun, sky, fog, lamps and
// what is reflected everywhere follow.
type Hour = {
  at: number;
  zenith: string;
  middle: string;
  low: string;
  sun: string;
  power: number;
  east: number;
  high: number; // where the light stands
  glow: number; // how much of its colour is in the air
  night: number;
  ambient: number;
  lit: string; // clouds, where the sun gets to them and where it does not
  dark: string;
  thick: number; // the air: how much of it one sees over a hundred metres
  wet: number; // the street
};
const hours: Hour[] = [
  {
    at: 0,
    zenith: "#1f5cab",
    middle: "#6ba3d8",
    low: "#cfdcdf",
    sun: "#ffd9a6",
    power: 5.4,
    east: -1,
    high: 0.4,
    glow: 1,
    night: 0,
    ambient: 1.75,
    lit: "#fff1dc",
    dark: "#8fa3be",
    thick: 0.075,
    wet: 0.1,
  },
  // The hour that photographers wait for
  {
    at: 0.6,
    zenith: "#2b62ab",
    middle: "#94b3d3",
    low: "#ffdfab",
    sun: "#ffb562",
    power: 5.4,
    east: -1,
    high: 0.23,
    glow: 1,
    night: 0.22,
    ambient: 1.5,
    lit: "#ffdfb0",
    dark: "#8c93b6",
    thick: 0.095,
    wet: 0.14,
  },
  {
    at: 1,
    zenith: "#345794",
    middle: "#c68e8c",
    low: "#ffb066",
    sun: "#ff9148",
    power: 4.6,
    east: -1,
    high: 0.15,
    glow: 1,
    night: 0.62,
    ambient: 1.35,
    lit: "#ffb074",
    dark: "#77658c",
    thick: 0.11,
    wet: 0.2,
  },
  // The sun has gone, the lamps are on, and everything is blue
  {
    at: 1.4,
    zenith: "#142450",
    middle: "#46568a",
    low: "#d08a63",
    sun: "#ff8f5c",
    power: 0,
    east: -1,
    high: 0.12,
    glow: 0.4,
    night: 0.92,
    ambient: 2.2,
    lit: "#8a7288",
    dark: "#3c4364",
    thick: 0.1,
    wet: 0.27,
  },
  {
    at: 2,
    zenith: "#050a1a",
    middle: "#141d34",
    low: "#474341",
    sun: "#a9bfe4",
    power: 1.3,
    east: 0.6,
    high: 0.56,
    glow: 1,
    night: 1,
    ambient: 2.4,
    lit: "#4a4c58",
    dark: "#262b3a",
    thick: 0.09,
    wet: 0.36,
  },
  {
    at: 3,
    zenith: "#3a6aae",
    middle: "#c9a7bb",
    low: "#ffd29c",
    sun: "#ffbd80",
    power: 4.8,
    east: 1,
    high: 0.18,
    glow: 1,
    night: 0.2,
    ambient: 1.4,
    lit: "#ffd9b4",
    dark: "#8d8fb0",
    thick: 0.12,
    wet: 0.24,
  },
];
// Between which two it is, and how far on the way
const between = (hour: number) => {
  let i = hours.length - 2;
  while (i > 0 && hours[i].at > hour) i--;
  const [a, b] = [hours[i], hours[i + 1]];
  return { i, a, b, t: (hour - a.at) / (b.at - a.at) };
};

// The clouds (scripts/city/clouds.py): four pictures in grey come one below the
// other, and go onto the graphics chip as the four numbers of one picture
export async function fetchClouds() {
  const picture = await new ImageBitmapLoader()
    .setOptions({ ...RAW, imageOrientation: "none" })
    .loadAsync(cloudFile);
  const sheet = new Texture(picture);
  sheet.format = RedFormat;
  sheet.minFilter = LinearFilter;
  sheet.generateMipmaps = false;
  sheet.flipY = false;
  sheet.needsUpdate = true;
  return sheet;
}
const layClouds = (renderer: WebGLRenderer, sheet: Texture) => {
  const { width, height } = sheet.image as ImageBitmap;
  const laid = new WebGLRenderTarget(width, height / 4, { depthBuffer: false });
  laid.texture.wrapS = RepeatWrapping;
  const quad = new FullScreenQuad(
    new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { uSheet: { value: sheet } },
      vertexShader:
        "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
      // The horizon at the bottom, how much cloud there is first
      fragmentShader: /* glsl */ `
        uniform sampler2D uSheet;
        void main() {
          ivec2 at = ivec2(gl_FragCoord.xy);
          int high = textureSize(uSheet, 0).y / 4;
          float part[4];
          for (int k = 0; k < 4; k++)
            part[k] = texelFetch(uSheet, ivec2(at.x, high * (k + 1) - 1 - at.y), 0).r;
          gl_FragColor = vec4(part[0], part[1], part[2], part[3]);
        }`,
    }),
  );
  renderer.setRenderTarget(laid);
  quad.render(renderer);
  renderer.setRenderTarget(null);
  later(quad.material, quad);
  sheet.dispose();
  (sheet.image as ImageBitmap).close();
  return laid;
};

export type Heaven = {
  sun: DirectionalLight;
  dome: Mesh;
  hour: number;
  glare: Color; // what the brightest things of the hour are tinted with
  shafts: number; // how much of the sunlight one sees in the air (glow.ts)
  set(hour: number, weather?: Weather): void;
  dispose(): void;
};

// Directions spread evenly over a ball, and how much of the sky is cloud
const ways = Array.from({ length: 160 }, (_, k) => {
  const y = 1 - (k + 0.5) / 80;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(k * 2.39996) * r, y, Math.sin(k * 2.39996) * r];
});
const CLOUDY = 0.18;
const smooth = (from: number, to: number, v: number) => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};

export function makeSky(
  scene: Scene,
  renderer: WebGLRenderer,
  sheet: Texture,
): Heaven {
  const clouds = layClouds(renderer, sheet);
  const uniforms = {
    ...shared,
    uZenith: { value: new Color() },
    uClouds: { value: clouds.texture },
    uLit: { value: new Color() },
    uDark: { value: new Color() },
    uEast: { value: 0 }, // which side the clouds are lit from
    uStars: { value: 0 },
    uDisc: { value: 1 },
    uBow: { value: 0 }, // a rainbow, once the rain is over
    uFlash: { value: 0 },
  };
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWay;
      void main() {
        vWay = position;
        vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vWay;
      uniform sampler2D uNoise, uClouds;
      uniform vec3 uZenith, uLit, uDark;
      uniform float uStars, uTime, uDisc, uEast, uRain, uBow, uFlash;
      ${AIR}
      void main() {
        vec3 d = normalize(vWay);
        float h = max(d.y, 0.0);
        float s = max(dot(d, uSunWay), 0.0);
        vec3 low = horizon(d);
        vec3 c = mix(low, uAirMiddle, smoothstep(0.0, 0.3, h));
        c = mix(c, uZenith, smoothstep(0.08, 0.7, h));
        c += uAirSun * (0.9 * pow(s, 160.0) + 1.3 * uGlare * uDisc * pow(s, 320.0)) * (1.0 - uStars * 0.7);
        if (uStars > 0.1 && d.y > 0.02) {
          vec2 q = d.xz / (0.4 + d.y) * 1.6;
          float star = texture2D(uNoise, q).a;
          c += vec3(0.8, 0.88, 1.0) * smoothstep(0.93, 1.0, star) * uStars * smoothstep(0.02, 0.3, h) * 1.6;
        }
        float disc = smoothstep(0.99925, 0.9996, dot(d, uSunWay));
        if (uStars > 0.6 && s > 0.98) {
          // Others see a rabbit in the moon
          vec3 aside = normalize(vec3(-uSunWay.z, 0.0, uSunWay.x));
          vec2 m = vec2(dot(d, aside), dot(d, cross(aside, uSunWay))) * 25.0, e = vec2(abs(m.x), m.y);
          float r = length(m), a = atan(m.x, m.y);
          float mane = smoothstep(1.62 + 0.24 * cos(a * 13.0), 1.02, r) * (0.55 + 0.45 * cos(a * 26.0));
          mane = max(mane, 0.8 * smoothstep(0.4, 0.3, length(e - vec2(0.86, 0.98))));
          float face = smoothstep(0.17, 0.11, length((e - vec2(0.36, 0.2)) * vec2(1.0, 0.8)));
          face = max(face, smoothstep(0.2, 0.13, length((m - vec2(0.0, -0.2)) * vec2(0.8, 1.35))));
          face = max(face, 0.8 * smoothstep(0.05, 0.02, abs(length(e - vec2(0.2, -0.33)) - 0.2)) * step(m.y, -0.36));
          face = max(face, 0.5 * smoothstep(0.045, 0.015, abs(length(e - vec2(0.36, 0.2)) - 0.31)));
          float moon = smoothstep(1.03, 0.98, r);
          disc = moon * (1.0 - 0.55 * face) * (0.9 + 0.25 * texture2D(uNoise, m * 0.21).g);
          c += uAirSun * vec3(1.15, 0.86, 0.5) * mane * (1.0 - moon) * 0.42 * uDisc * smoothstep(0.6, 1.0, uStars);
        }
        c += uAirSun * disc * uDisc * mix(22.0, 3.0, uStars);
        if (d.y > 0.0) {
          // The rows of the picture are closer together near the horizon
          float up = (sqrt(0.356293 + 3.895575 * asin(min(d.y, 1.0))) - 0.596903) / 1.947787;
          vec4 seen = textureLod(uClouds, vec2(atan(d.z, d.x) * 0.1591549 - uTime * 0.0002, up), 0.0);
          // Finer at the edges than any picture of them
          float torn = textureLod(uNoise, d.xz / (d.y + 0.3) * 1.7, 0.0).g - 0.5;
          float much = clamp(seen.r + torn * 1.1 * seen.r * (1.0 - seen.r), 0.0, 1.0);
          float light = mix(seen.g, seen.b, uEast), open = seen.a * seen.a;
          vec3 cloud = uLit * (light * light) * (1.0 + 1.6 * pow(s, 6.0) * (1.0 - uStars)) * 1.9 + uDark * open * 1.35;
          cloud = mix(cloud, low, 0.75 * exp(-h * 11.0));
          c = mix(c, cloud, much);
          if (uRain > 0.0) {
            // A lid of cloud, and it hangs low
            vec2 q = d.xz / (h + 0.22);
            float deck = 0.62 * textureLod(uNoise, q * 0.11 + uTime * 0.0021, 0.0).r + 0.38 * textureLod(uNoise, q * 0.37 - uTime * 0.0014, 0.0).g;
            vec3 lid = mix(uDark, uLit, smoothstep(0.32, 0.66, deck));
            lid *= 1.0 + 2.2 * uFlash * smoothstep(0.35, 0.6, deck);
            c = mix(c, mix(lid, low, exp(-h * 7.0)), smoothstep(0.0, 0.7, uRain));
          }
          if (uBow > 0.0) {
            // Opposite the sun, 42 degrees around where one's own shadow falls;
            // and once more outside, fainter and the other way round
            float away = acos(clamp(-dot(d, uSunWay), -1.0, 1.0));
            vec2 t = vec2((away - 0.706) / 0.04, (0.93 - away) / 0.06);
            vec3 hues = vec3(0.84, 0.5, 0.2);
            vec3 one = max(1.0 - 2.3 * abs(t.x - hues), 0.0), two = max(1.0 - 2.3 * abs(t.y - hues), 0.0);
            c += (one + 0.22 * two) * uBow * 0.34 * dot(uAirLow, vec3(0.3333)) * smoothstep(0.0, 0.05, h) * (1.0 - 0.5 * much);
          }
        } else c = mix(c, uAirLow * 0.5, min(-d.y * 3.0, 1.0));
        gl_FragColor.rgb = c;
        ${bright("c")}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new Mesh(new SphereGeometry(1, 32, 20), material);
  dome.frustumCulled = false;
  dome.renderOrder = 5; // after what hides it
  dome.layers.enable(1); // the wet street mirrors it (see add in town.ts)
  scene.add(dome);
  const sun = new DirectionalLight();
  sun.layers.enable(1);
  scene.add(sun, sun.target);
  // What shiny things reflect: the same sky, without the disc of the sun
  const studio = new Scene();
  const mirror = new Mesh(dome.geometry, material);
  mirror.scale.setScalar(50);
  mirror.frustumCulled = false;
  studio.add(mirror);
  // It is worked out once for each of the hours, before the game begins: on the
  // way from one to the next, they are laid over each other
  let skies: WebGLRenderTarget[] = [];
  const dry: Weather = { rain: 0, damp: 0, bow: 0, flash: 0 };
  let weather = dry;
  let around: WebGLRenderTarget | null = null;
  const blend = new FullScreenQuad(
    new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uFrom: { value: null as Texture | null },
        uTo: { value: null as Texture | null },
        uShare: { value: 0 },
        uStorm: { value: null as Texture | null },
        uPours: { value: 0 },
      },
      vertexShader:
        "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: /* glsl */ `
        uniform sampler2D uFrom, uTo, uStorm; uniform float uShare, uPours;
        void main() {
          ivec2 at = ivec2(gl_FragCoord.xy);
          gl_FragColor = mix(texelFetch(uFrom, at, 0), texelFetch(uTo, at, 0), uShare);
          gl_FragColor = mix(gl_FragColor, texelFetch(uStorm, at, 0), uPours);
        }`,
    }),
  );
  const reflect = (hour: number) => {
    if (!skies.length) {
      const maker = new PMREMGenerator(renderer);
      uniforms.uDisc.value = 0;
      const take = () => maker.fromScene(studio, 0, 0.1, 100, { size: 128 });
      const now = weather;
      weather = dry;
      shared.uRain.value = 0;
      skies = hours.map(({ at }) => {
        paint(at);
        return take();
      });
      // And one in the rain
      weather = { ...dry, rain: 1 };
      shared.uRain.value = 1;
      paint(0.4);
      skies.push(take());
      weather = now;
      shared.uRain.value = now.rain;
      uniforms.uDisc.value = 1;
      later(maker);
      const { width, height } = skies[0];
      around = new WebGLRenderTarget(width, height, {
        type: HalfFloatType,
        depthBuffer: false,
      });
      around.texture.mapping = CubeUVReflectionMapping;
      scene.environment = around.texture;
    }
    const { i, t } = between(hour);
    const { uFrom, uTo, uShare, uStorm, uPours } = (
      blend.material as ShaderMaterial
    ).uniforms;
    uFrom.value = skies[i].texture;
    uTo.value = skies[i + 1].texture;
    uShare.value = t;
    // By night it is dark with or without clouds
    uStorm.value = skies[hours.length].texture;
    uPours.value =
      weather.rain * (1 - mix(hours[i].night, hours[i + 1].night, t) ** 2);
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(around);
    blend.render(renderer);
    renderer.setRenderTarget(before);
  };
  // The same sky once more, in numbers: what it sends down from each side, as
  // nine colours (spherical harmonics, dulled the way a rough surface does it).
  // Its clouds are laid evenly over it
  const skylight = (power: number) => {
    const { uZenith, uAirMiddle, uAirLow, uAirSun, uDark, uSunWay, uStars } =
      uniforms;
    const [way, stars] = [uSunWay.value, uStars.value];
    const flat = Math.hypot(way.x, way.z);
    const sums = new Float32Array(27);
    const c = [0, 0, 0];
    const over = (share: number, color: (k: 0 | 1 | 2) => number) => {
      for (const k of [0, 1, 2] as const) c[k] = mix(c[k], color(k), share);
    };
    const rgb = (color: Color) => color.toArray();
    const [zenith, middle, low, sun, cloud] = [
      uZenith,
      uAirMiddle,
      uAirLow,
      uAirSun,
      uDark,
    ].map(({ value }) => rgb(value));
    for (const [x, y, z] of ways) {
      const s = Math.max(0, x * way.x + y * way.y + z * way.z);
      const beside = Math.max(
        0,
        (x * way.x + z * way.z) / (Math.hypot(x, z) * flat),
      );
      over(1, (k) => mix(low[k], middle[k], 0.55 * (1 - beside * beside)));
      over(smooth(0, 0.3, y), (k) => middle[k]);
      over(smooth(0.08, 0.7, y), (k) => zenith[k]);
      const halo = (0.3 * s ** 7 + 0.9 * s ** 160) * (1 - stars * 0.7);
      over(1, (k) => c[k] + sun[k] * halo);
      over(CLOUDY, (k) => cloud[k] + sun[k] * 0.3 * (1 - stars));
      // From below comes what the sunny side of the street throws back
      over(
        clamp(-y * 3),
        (k) => low[k] * 0.5 + sun[k] * 0.45 * way.y * (1 - stars),
      );
      const shape = [
        1,
        2 * x,
        2 * y,
        2 * z,
        3.75 * x * y,
        3.75 * y * z,
        3.75 * z * x,
        0.9375 * (x * x - z * z),
        0.3125 * (3 * y * y - 1),
      ];
      shape.forEach((share, i) => {
        for (const k of [0, 1, 2]) sums[i * 3 + k] += share * c[k];
      });
    }
    // The town itself throws light about too, and takes the colour out of it
    shared.uSky.value.forEach((color, i) => {
      color.fromArray(sums, i * 3).multiplyScalar(power / ways.length);
      const grey = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
      color.lerp(plain.setScalar(grey), 0.4);
    });
  };
  const plain = new Color();
  const one = new Color();
  const two = new Color();
  const glare = new Color();
  const paint = (hour: number) => {
    const { a, b, t } = between(hour);
    const mixed = (
      to: Color,
      key: "zenith" | "middle" | "low" | "lit" | "dark",
    ) => to.copy(one.set(a[key])).lerp(two.set(b[key]), t);
    mixed(uniforms.uZenith.value, "zenith");
    mixed(shared.uAirMiddle.value, "middle");
    mixed(shared.uAirLow.value, "low");
    mixed(uniforms.uLit.value, "lit");
    mixed(uniforms.uDark.value, "dark");
    shared.uAir.value = mix(a.thick, b.thick, t) / 100;
    shared.uWet.value = mix(a.wet, b.wet, t);
    const night = mix(a.night, b.night, t);
    shared.uNight.value = night;
    const { rain, damp, bow, flash } = weather;
    uniforms.uStars.value = clamp(night * 2.5 - 1.5) * (1 - rain);
    scene.environmentIntensity = mix(a.ambient, b.ambient, t);
    // The sun goes under before the moon comes up
    const swap = a.high > 0.5 || b.high > 0.5;
    const now = !swap ? null : t < 0.5 ? a : b;
    const power = now
      ? now.power * Math.abs(1 - 2 * t)
      : mix(a.power, b.power, t);
    const high = now ? now.high : mix(a.high, b.high, t);
    const east = now ? now.east : mix(a.east, b.east, t);
    uniforms.uEast.value = east > 0 ? 1 : 0;
    sun.color.set(now?.sun ?? a.sun);
    if (!now) sun.color.lerp(two.set(b.sun), t);
    sun.intensity = power;
    // At night these are the lamps, and not the moon
    glare.copy(sun.color).lerp(one.set("#ffe9c8"), uniforms.uStars.value);
    shared.uSunWay.value
      .set(east, high, now && now.high > 0.5 ? -0.5 : 0.24)
      .normalize();
    shared.uAirSun.value
      .copy(sun.color)
      .multiplyScalar(
        now ? now.glow * Math.abs(1 - 2 * t) : mix(a.glow, b.glow, t),
      );
    sun.userData.way = shared.uSunWay.value;
    if (rain > 0) {
      // One grey from the hills to the sea, and so dark that the lamps come on
      one.copy(shared.uAirMiddle.value).lerp(shared.uAirLow.value, 0.4);
      const light = 0.2126 * one.r + 0.7152 * one.g + 0.0722 * one.b;
      for (const [color, share] of [
        [uniforms.uZenith.value, 0.4],
        [shared.uAirMiddle.value, 0.56],
        [shared.uAirLow.value, 0.62],
        [uniforms.uLit.value, 0.72],
        [uniforms.uDark.value, 0.34],
      ] as const)
        color.lerp(
          two.setRGB(0.88, 0.98, 1.08).multiplyScalar(light * share),
          rain,
        );
      sun.intensity *= 1 - 0.96 * rain;
      shared.uAirSun.value.multiplyScalar(1 - 0.96 * rain);
      shared.uAir.value *= 1 + 1.5 * rain;
      scene.environmentIntensity *= 1 + 0.35 * rain;
      shared.uNight.value = Math.max(night, 0.62 * rain);
    }
    shared.uWet.value = mix(shared.uWet.value, 1, damp);
    // Heaps of cloud only stand before a sun that is high enough. The lower it
    // is, the more air it shines through
    const day = clamp(power / 4) * (1 - uniforms.uStars.value) * (1 - rain);
    shared.uSunLight.value.copy(sun.color).multiplyScalar(sun.intensity);
    shared.uSail.value = night > 0.9 ? 0 : 0.5 * day * smooth(0.16, 0.32, high);
    heaven.shafts =
      night > 0.9 ? 0 : day * mix(0.75, 0.35, smooth(0.15, 0.4, high));
    // Without the sun there is none
    uniforms.uBow.value = bow * clamp(power / 4) * (night > 0.7 ? 0 : 1);
    uniforms.uFlash.value = flash;
    skylight(scene.environmentIntensity * (1 + 0.5 * flash * rain));
  };
  let mirrored = [-1, 0]; // when it was, and how hard it rained
  const heaven: Heaven = {
    sun,
    dome,
    glare,
    shafts: 0,
    hour: 0,
    set(hour, now) {
      if (now) weather = now;
      heaven.hour = hour = clamp(hour, 0, 3);
      if (mirrored[0] !== hour || mirrored[1] !== weather.rain) reflect(hour);
      mirrored = [hour, weather.rain];
      paint(hour);
    },
    dispose() {
      around?.dispose();
      clouds.dispose();
      for (const one of skies) one.dispose();
      blend.material.dispose();
      blend.dispose();
      material.dispose();
      dome.geometry.dispose();
    },
  };
  return heaven;
}
