import {
  AdditiveBlending,
  Color,
  HalfFloatType,
  NoBlending,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  WebGLRenderTarget,
} from "three";
import type { Blending, Texture, WebGLRenderer } from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// What is brighter than a screen can show spills over into the air around it:
// the low sun and its image in a window, headlights, lamps. Every surface says
// how bright it really was in the fourth number of its dots (LIMIT in
// skins.ts), so the picture itself stays as small as it is without a glow, and
// the glow is worked out on small copies of it.

// A picture that is painted the way the screen is, so that the same shaders
// serve for both
export function likeScreen(samples = 0) {
  const target = new WebGLRenderTarget(16, 16, {
    samples,
    colorSpace: SRGBColorSpace,
    resolveDepthBuffer: false,
    storeMultisampledDepthBuffer: false,
  });
  target.texture.internalFormat = "RGBA8";
  return Object.assign(target, { isXRRenderTarget: true });
}

const pass = (
  body: string,
  { head = "", blending = NoBlending as Blending } = {},
) =>
  new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    blending,
    uniforms: {
      uFrom: { value: null as Texture | null },
      uDot: { value: new Vector2() }, // how large one of its dots is
      uGlow: { value: null as Texture | null },
      uPower: { value: 0 },
      uTint: { value: new Color() },
    },
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt;
      uniform sampler2D uFrom, uGlow; uniform vec2 uDot; uniform float uPower; uniform vec3 uTint;
      ${head}
      void main() { ${body} }`,
  });

const SMALLER = 6; // copies, each half as large as the one before

export function makeGlow(renderer: WebGLRenderer) {
  const picture = likeScreen(4);
  const copies = Array.from(
    { length: SMALLER },
    () =>
      new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false }),
  );
  const four = (read: string) => `vec3 sum = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      vec2 at = vAt + uDot * vec2(i < 2 ? -1.0 : 1.0, i % 2 == 0 ? -1.0 : 1.0);
      ${read}
    }
    gl_FragColor = vec4(sum * 0.25, 1.0);`;
  // Only what is brighter than white, in the colour it had before the screen
  // washed it out: where nothing is left of it, in that of the sun
  const pick = pass(
    four(`vec4 seen = texture2D(uFrom, at);
      vec3 hue = pow(seen.rgb, vec3(3.6));
      hue *= mix(vec3(1.0), uTint, min(hue.r, min(hue.g, hue.b)));
      sum += hue / max(dot(hue, vec3(0.2126, 0.7152, 0.0722)), 0.02) * (exp2((1.0 - seen.a) * 6.0) - 1.0);`),
  );
  const shrink = pass(four("sum += texture2D(uFrom, at).rgb;"));
  // Back up again, each laid softly over the next larger one
  const spread = pass(
    `vec3 sum = vec3(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++)
      sum += texture2D(uFrom, vAt + uDot * 1.25 * vec2(x, y)).rgb * float((2 - x * x) * (2 - y * y));
    gl_FragColor = vec4(sum * 1.15 / 16.0, 1.0);`,
    { blending: AdditiveBlending },
  );
  // Light on light never gets brighter than white
  const show = pass(
    `vec3 c = texture2D(uFrom, vAt).rgb;
    if (uPower > 0.0) {
      vec3 more = 1.0 - exp(-uPower * max(texture2D(uGlow, vAt).rgb, 0.0));
      c = pow(max(c, 0.0), vec3(2.2));
      c = pow(c + more * (1.0 - c), vec3(1.0 / 2.2));
    }
    // A grain too fine to be seen keeps the evening sky from showing steps
    c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
    gl_FragColor = vec4(c, 1.0);`,
  );
  const sheet = new FullScreenQuad();
  const run = (
    material: ShaderMaterial,
    from: WebGLRenderTarget,
    to: WebGLRenderTarget | null,
  ) => {
    material.uniforms.uFrom.value = from.texture;
    material.uniforms.uDot.value.set(1 / from.width, 1 / from.height);
    sheet.material = material;
    renderer.setRenderTarget(to);
    sheet.render(renderer);
  };
  return {
    picture, // to be painted into, and then
    develop(power: number, tint: Color) {
      const clear = renderer.autoClear;
      renderer.autoClear = false;
      if (power) {
        pick.uniforms.uTint.value.copy(tint);
        run(pick, picture, copies[0]);
        for (let i = 1; i < SMALLER; i++) run(shrink, copies[i - 1], copies[i]);
        for (let i = SMALLER - 1; i > 0; i--)
          run(spread, copies[i], copies[i - 1]);
      }
      show.uniforms.uGlow.value = copies[0].texture;
      show.uniforms.uPower.value = power;
      run(show, picture, null);
      renderer.autoClear = clear;
    },
    fit(wide: number, high: number) {
      picture.setSize(wide, high);
      copies.forEach((copy, i) =>
        copy.setSize(
          Math.max(2, Math.round(wide / 4 / 2 ** i)),
          Math.max(2, Math.round(high / 4 / 2 ** i)),
        ),
      );
    },
    dispose() {
      for (const target of [picture, ...copies]) target.dispose();
      for (const material of [pick, shrink, spread, show]) material.dispose();
      sheet.dispose();
    },
  };
}
