import {
  DirectionalLight,
  PMREMGenerator,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LIGHT } from '../config/stage';

export function addLights(scene: Scene, camera: PerspectiveCamera, renderer: WebGLRenderer) {
  const generator = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = generator.fromScene(room);
  room.dispose();
  generator.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = LIGHT.room;

  const sun = new DirectionalLight(LIGHT.sun.colour, LIGHT.sun.strength);
  sun.position.set(...LIGHT.sun.position);
  scene.add(sun);

  const fill = new DirectionalLight(LIGHT.fill.colour, LIGHT.fill.strength);
  fill.position.set(...LIGHT.fill.position);
  fill.target.position.set(0, 0, -1);
  camera.add(fill, fill.target);
  scene.add(camera);

  return { dispose: () => environment.dispose() };
}
