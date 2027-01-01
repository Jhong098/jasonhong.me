// Draws his hair in under the cap, in the vertex shader. The numbers are the inside of the cap as
// modelled by travel.py in the prototype's Blender scripts: change both together.
import { Mesh, SkinnedMesh, Vector3, type Material, type Object3D } from 'three';

/** Metres and radians. `centre` is measured from between his eyes; `power` rounds the crown. */
export const CAP = {
  centre: [0, 0.0415, -0.1146],
  tilt: -0.2269,
  halfWidth: 0.1075,
  front: 0.1165,
  back: 0.113,
  height: 0.127,
  power: 2.35
} as const;

const glsl = (value: number) => value.toFixed(4);

const TUCK = /* glsl */ `
  #include <begin_vertex>
  if (uTuck > .001) {
    float c = cos(${glsl(CAP.tilt)}), n = sin(${glsl(CAP.tilt)});
    vec3 q = transformed - uCapCentre;
    vec3 l = vec3(q.x, c * q.y + n * q.z, -n * q.y + c * q.z); // across, up from the rim, forward
    float ring = length(vec2(l.x / ${glsl(CAP.halfWidth)},
      l.z / (l.z > 0. ? ${glsl(CAP.front)} : ${glsl(CAP.back)})));
    float out_ = pow(pow(ring, ${glsl(CAP.power)})
      + pow(max(l.y, 0.) / ${glsl(CAP.height)}, ${glsl(CAP.power)}), 1. / ${glsl(CAP.power)});
    float brim = .022 * smoothstep(-.01, .03, l.z); // lower at the front, to clear the brim
    float amount = smoothstep(-.03 - brim, -brim, l.y) * uTuck * step(l.y, .3);
    if (out_ > .95 && amount > 0.) {
      float g = .95 / out_;
      l = mix(l, vec3(l.x * g, l.y > 0. ? l.y * g : l.y, l.z * g), amount);
      transformed = vec3(l.x, c * l.y - n * l.z, n * l.y + c * l.z) + uCapCentre;
    }
  }
`;

/** Returns the amount as a uniform: 0 loose, 1 under the cap. Call before the first frame. */
export function tuckHair(model: Object3D, eyes: Vector3) {
  const uTuck = { value: 0 };
  const uCapCentre = { value: new Vector3(...CAP.centre).add(eyes) };
  model.traverse((object) => {
    if (!(object instanceof SkinnedMesh)) return;
    ((object as Mesh).material as Material).onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uTuck, uCapCentre });
      shader.vertexShader = `uniform float uTuck;\nuniform vec3 uCapCentre;\n${shader.vertexShader.replace('#include <begin_vertex>', TUCK)}`;
    };
  });
  return uTuck;
}
