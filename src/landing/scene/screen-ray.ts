import { Ray, Vector3, type PerspectiveCamera } from 'three';

/** From the camera through a point of the screen: -1 to 1 on both axes, y down. */
export function screenRay(camera: PerspectiveCamera, x: number, y: number) {
  const direction = new Vector3(x, -y, 0.5).unproject(camera).sub(camera.position).normalize();
  return new Ray(camera.position.clone(), direction);
}
