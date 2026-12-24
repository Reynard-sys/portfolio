import type * as THREE from "three";

/** Structural type satisfied by every stage's ResourceTracker. */
export interface RenderTracker {
  trackGeo<T extends THREE.BufferGeometry>(geo: T): T;
  trackMat<T extends THREE.Material>(mat: T): T;
  trackTex<T extends THREE.Texture>(tex: T): T;
}
