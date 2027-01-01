// Loads the 3D models. Every address goes through Vite, so files get names that can be cached
// for a year, the Draco decoder included.
import { LoadingManager } from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import decoderScript from 'three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js?url';
import decoderWasm from 'three/examples/jsm/libs/draco/gltf/draco_decoder.wasm?url';

/** The names DRACOLoader asks for. */
const DECODER: Record<string, string> = {
  'draco_wasm_wrapper.js': decoderScript,
  'draco_decoder.wasm': decoderWasm
};

export function createLoader(signal: AbortSignal) {
  const manager = new LoadingManager();
  manager.setURLModifier((url) => DECODER[url] ?? url);
  const draco = new DRACOLoader(manager).setDecoderPath('').preload();
  signal.addEventListener('abort', () => draco.dispose());
  const loader = new GLTFLoader(manager).setDRACOLoader(draco);
  return (url: string) => loader.loadAsync(url);
}
