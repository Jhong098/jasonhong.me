// Seattle at night, behind Engineer. The camera's turn slides it sideways, so it reads as the view
// from a rooftop.
import { NearestFilter, TextureLoader, Vector2, Vector3, type Camera } from 'three';
import map from '../images/seattle-map.png?url';
import { clamp, RADIANS } from '../math';
import { pixelSize, type Backdrop } from './pixels';

// The map is 480 x 300: red is light, green is a lit window, blue is solid building.
const SHADER = /* glsl */ `
  uniform sampler2D uCity;
  uniform vec2 uCityView, uCityPan;
  uniform float uCityPixel, uCityTime;
  float cityHash(vec2 p) {
    p = fract(p * vec2(.1031, .1030));
    p += dot(p, p.yx + 33.33);
    return fract((p.x + p.y) * p.x * 43.7);
  }
  vec3 city(vec3 colour, vec2 uv, float near) {
    vec2 g = vec2(uv.x, 1. - uv.y) * uCityView / uCityPixel + uCityPan, cell = floor(g);
    float x = mod(cell.x, 960.);
    if (x > 479.5) x = 959. - x; // mirrored, so it never ends
    vec3 k = texture2D(uCity, (vec2(x, clamp(cell.y, 0., 299.)) + .5) / vec2(480., 300.)).rgb;
    k.r *= 1. - smoothstep(282., 302., cell.y);
    float room = 1. - near, dotted = dotShape((g - cell) * uCityPixel, uCityPixel);
    colour = mix(colour, vec3(.0065, .0203, .2122), k.b * min(1., room * 1.5));
    if (k.g > .5 && room > .6) {
      float s = cityHash(vec2(x, cell.y));
      float on = step(.16, cityHash(vec2(x + floor(uCityTime * (.12 + s * .2) + s * 9.) * 7., cell.y + 3.)));
      return mix(colour, LAMP, dotted * mix(.25, 1., on));
    }
    return mix(colour, CREAM, step(dots8(vec2(x, mod(cell.y, 8.))), k.r * room) * dotted);
  }
`;

export async function createSeattle(calm: boolean) {
  const texture = await new TextureLoader().loadAsync(map);
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;
  const uniforms = {
    uCity: { value: texture },
    uCityView: { value: new Vector2(1, 1) },
    uCityPan: { value: new Vector2() },
    uCityPixel: { value: 3 },
    uCityTime: { value: 0 }
  };
  const facing = new Vector3();
  return {
    shader: SHADER,
    call: 'city',
    uniforms,
    resize({ bufferWidth, bufferHeight }) {
      uniforms.uCityView.value.set(bufferWidth, bufferHeight);
      uniforms.uCityPixel.value = pixelSize(bufferHeight);
    },
    /** `centre`: the point of the screen the view turns around, 0 to 1 */
    update(camera: Camera, now: number, centre: number) {
      camera.getWorldDirection(facing);
      let angle = Math.atan2(facing.x, -facing.z) / RADIANS;
      if (angle > 30) angle -= 360; // the camera only ever turns one way round him
      const pitch = Math.asin(clamp(-facing.y, -1, 1)) / RADIANS;
      const pixel = uniforms.uCityPixel.value;
      const { x: width, y: height } = uniforms.uCityView.value;
      const snapped = (value: number) => Math.round(value * pixel) / pixel;
      uniforms.uCityPan.value.set(
        snapped(240 + angle * 5.333 - (width / pixel) * centre),
        snapped((300 - height / pixel) * 0.7 + clamp(pitch - 3, 0, 60) * 0.9)
      );
      if (!calm) uniforms.uCityTime.value = now;
    },
    dispose: () => texture.dispose()
  } satisfies Backdrop & Record<string, unknown>;
}
