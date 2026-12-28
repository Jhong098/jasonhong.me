// Backdrops drawn as flat layers that slide by their own amounts. Loaded with the sections.
import { NearestFilter, TextureLoader, type Camera, type Vector3 } from 'three';
import { clamp, RADIANS } from '../math';
import type { Viewport } from '../types';
import { pixelSize } from './pixels';

/** Loads an image whose colours are data for a shader: every pixel has to arrive unchanged. */
export async function loadLayers(url: string) {
  const texture = await new TextureLoader().loadAsync(url);
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.premultiplyAlpha = false;
  return texture;
}

/** The screen measured in backdrop pixels, called cells. */
export function createGrid() {
  let pixel = 3;
  const grid = {
    columns: 1,
    rows: 1,
    resize({ bufferWidth, bufferHeight }: Viewport) {
      pixel = pixelSize(bufferHeight);
      grid.columns = bufferWidth / pixel;
      grid.rows = bufferHeight / pixel;
    },
    /** To whole screen pixels, so nothing shimmers while it slides. */
    snapped: (cells: number) => Math.round(cells * pixel) / pixel
  };
  return grid;
}

/** Which way the camera faces, sideways, in degrees. */
export const facingAngle = (camera: Camera, facing: Vector3) => {
  camera.getWorldDirection(facing);
  return Math.atan2(facing.x, -facing.z) / RADIANS;
};

/** How far down the screen the floor is, `distance` metres ahead of the middle: 0 to 1. */
export function floorAt(camera: Camera, facing: Vector3, distance: number) {
  facing.setY(0).normalize().multiplyScalar(distance).project(camera);
  return clamp((1 - facing.y) / 2, -10, 10);
}
