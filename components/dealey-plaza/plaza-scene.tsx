"use client";

import { useEffect, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildPlaza1963, legacyToPlaza } from "./plaza-1963";
import {
  PLAZA_VIEWS,
  type PlazaCameraActions,
  type PlazaView,
} from "./plaza-1963-views";
import type { TrajectoryPoint } from "@/lib/trajectory";
import type { ComparisonRay } from "@/lib/trajectory-hypotheses";
import styles from "./trajectory-sandbox.module.css";

type CriticState = {
  view: PlazaView;
  eye: number[];
  target: number[];
  originPlaza?: number[];
  targetPlaza?: number[];
  renders: number;
  camera: { matrixWorldInverse: number[]; projectionMatrix: number[] };
  objects: Record<string, {
    center: number[];
    min: number[];
    max: number[];
    parts?: { min: number[]; max: number[] }[];
  }>;
};

declare global {
  interface Window {
    __plazaCritic?: CriticState;
  }
}

export type PlazaSceneProps = {
  view: PlazaView;
  lowPower: boolean;
  showLabels: boolean;
  showRay: boolean;
  origin: TrajectoryPoint;
  target: TrajectoryPoint;
  uncertaintyDegrees: number;
  comparisonRays?: readonly ComparisonRay[];
  onError: (failed: boolean) => void;
  cameraActionsRef: MutableRefObject<PlazaCameraActions | null>;
};

const DEFAULT_MAX_POLAR_ANGLE = Math.PI * 0.49;

export default function PlazaScene({
  view,
  lowPower,
  showLabels,
  showRay,
  origin,
  target,
  uncertaintyDegrees,
  comparisonRays,
  onError,
  cameraActionsRef,
}: PlazaSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const objectsRef = useRef<{
    origin: THREE.Mesh;
    target: THREE.Mesh;
    ray: THREE.Line;
    cone: THREE.Mesh;
    comparisonGroup: THREE.Group;
  } | null>(null);

  /**
   * Scene lifecycle: mount creates the Y-up Three.js scene, camera, renderer,
   * lights, landmarks, ray, and cone; controls render on demand while
   * resize keeps the canvas fit to its panel. Cleanup removes the renderer DOM
   * node and disposes geometries/materials found by scene.traverse. The camera
   * uses the selected historical vicinity. ConeGeometry has its apex at +Y and
   * open base at -Y, so orientation aligns -Y along the origin-to-target vector.
   */
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd4dfdf);
    scene.fog = new THREE.Fog(0xd4dfdf, 1000, 2100);

    const camera = new THREE.PerspectiveCamera(43, 1, 0.5, 2500);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !lowPower });
    } catch {
      onErrorRef.current(true);
      return;
    }
    onErrorRef.current(false);
    renderer.setPixelRatio(lowPower ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = !lowPower;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.className = styles.canvas;
    renderer.domElement.tabIndex = 0;
    renderer.domElement.setAttribute(
      "aria-label",
      "1963 Dealey Plaza reconstruction. Drag to orbit, scroll or pinch to zoom. Use viewpoint and zoom buttons for keyboard navigation.",
    );
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xf6f4e7, 0x6a7761, 2));
    const sun = new THREE.DirectionalLight(0xffecd0, 2.8);
    sun.position.set(-170, 480, 300);
    sun.castShadow = !lowPower;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -650,
      right: 650,
      top: 500,
      bottom: -500,
      far: 1400,
    });
    sun.shadow.normalBias = 0.45;
    scene.add(sun);
    const plaza = buildPlaza1963(scene);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.minDistance = 5;
    controls.maxDistance = 1300;
    controls.maxPolarAngle = DEFAULT_MAX_POLAR_ANGLE;
    controls.enableDamping = false;
    // Static landmark bounds are computed only for an explicitly requested critic.
    const critic: CriticState | null =
      new URLSearchParams(window.location.search).get("critic") === "1"
        ? {
            view: "overview", eye: [], target: [], renders: 0, objects: {},
            camera: { matrixWorldInverse: [], projectionMatrix: [] },
          }
        : null;
    if (critic) {
      for (const name of ["tsbd", "tsbd-sniper-window", "zapruder-pedestal", "stockade-fence", "north-pergola"]) {
        const object = scene.getObjectByName(name);
        if (!object) continue;
        const bounds = new THREE.Box3().setFromObject(object);
        critic.objects[name] = {
          center: bounds.getCenter(new THREE.Vector3()).toArray(),
          min: bounds.min.toArray(),
          max: bounds.max.toArray(),
          ...(name === "stockade-fence" ? {
            parts: object.children.map((picket) => {
              const part = new THREE.Box3().setFromObject(picket);
              return { min: part.min.toArray(), max: part.max.toArray() };
            }),
          } : {}),
        };
      }
    }
    const render = () => {
      // Keep annotations legible without letting them fill street-level views.
      const h = Math.max(mount.clientHeight, 1);
      scene.traverse((object) => {
        if (object.userData.label) {
          const size =
            camera.position.distanceTo(object.position) *
            2 *
            Math.tan((43 * Math.PI) / 360) *
            22 /
            h;
          object.scale.set(size * 8, size, 1);
        }
      });
      renderer.render(scene, camera);
      if (critic) {
        camera.updateMatrixWorld();
        critic.camera.matrixWorldInverse = camera.matrixWorldInverse.toArray();
        critic.camera.projectionMatrix = camera.projectionMatrix.toArray();
        critic.eye = camera.position.toArray();
        critic.target = controls.target.toArray();
        if (objectsRef.current) {
          critic.originPlaza = objectsRef.current.origin.position.toArray();
          critic.targetPlaza = objectsRef.current.target.position.toArray();
        }
        critic.renders++;
        window.__plazaCritic = critic;
      }
    };
    const setView = (v: PlazaView) => {
      const preset = PLAZA_VIEWS[v];
      if (critic) critic.view = v;
      camera.position.set(preset.eye[0], preset.eye[1], preset.eye[2]);
      controls.target.set(preset.at[0], preset.at[1], preset.at[2]);
      const offset = new THREE.Vector3().subVectors(camera.position, controls.target);
      const radius = offset.length();
      const presetPolar =
        radius > 1e-6
          ? Math.acos(THREE.MathUtils.clamp(offset.y / radius, -1, 1))
          : DEFAULT_MAX_POLAR_ANGLE;
      controls.maxPolarAngle = Math.min(
        Math.PI * 0.95,
        Math.max(DEFAULT_MAX_POLAR_ANGLE, presetPolar + 0.01),
      );
      controls.update();
      render();
    };
    cameraActionsRef.current = {
      view: setView,
      render,
      zoom: (factor) => {
        camera.position
          .sub(controls.target)
          .multiplyScalar(factor)
          .add(controls.target);
        controls.update();
        render();
      },
      labels: (visible) => {
        plaza.setLabels(visible);
        render();
      },
    };
    controls.addEventListener("change", render);

    const originMesh = markerMesh(0xb3422f, 2.7);
    const targetMesh = markerMesh(0x1f6f8b, 3.1);
    scene.add(originMesh, targetMesh);

    const ray = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0x111111, linewidth: 2 }),
    );
    scene.add(ray);

    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(4.8, 34, 36, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xb3422f,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    scene.add(cone);

    const comparisonGroup = new THREE.Group();
    comparisonGroup.name = "comparison-rays";
    scene.add(comparisonGroup);

    objectsRef.current = {
      origin: originMesh,
      target: targetMesh,
      ray,
      cone,
      comparisonGroup,
    };

    const resize = () => {
      const rect = mount.getBoundingClientRect();
      camera.aspect = rect.width / Math.max(rect.height, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height, false);
      render();
    };
    const contextLost = (e: Event) => {
      e.preventDefault();
      onErrorRef.current(true);
    };
    renderer.domElement.addEventListener("webglcontextlost", contextLost);
    resize();
    setView("overview");
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    return () => {
      if (critic && window.__plazaCritic === critic) delete window.__plazaCritic;
      observer.disconnect();
      controls.dispose();
      cameraActionsRef.current = null;
      renderer.domElement.removeEventListener("webglcontextlost", contextLost);
      renderer.dispose();
      renderer.domElement.remove();
      scene.traverse((object) => {
        disposeSceneObject(object);
      });
      objectsRef.current = null;
    };
    // Recreate the renderer only when low-power settings change, matching
    // the previous sandbox lifecycle so orbit/zoom is not reset on re-render.
  }, [cameraActionsRef, lowPower]);

  useEffect(() => {
    cameraActionsRef.current?.view(view);
  }, [cameraActionsRef, view, lowPower]);

  useEffect(() => {
    cameraActionsRef.current?.labels(showLabels);
  }, [cameraActionsRef, showLabels, lowPower]);

  useEffect(() => {
    const objects = objectsRef.current;
    if (!objects) return;

    const o = toVector(origin);
    const t = toVector(target);
    objects.origin.position.copy(o);
    objects.target.position.copy(t);
    objects.ray.geometry.dispose();
    objects.ray.geometry = new THREE.BufferGeometry().setFromPoints([o, t]);

    const lineDistance = orientCone(objects.cone, o, t, uncertaintyDegrees);
    for (const object of [
      objects.origin,
      objects.target,
      objects.ray,
    ]) {
      object.visible = showRay;
    }
    objects.cone.visible = showRay && lineDistance > 1e-4;
    cameraActionsRef.current?.render();
  }, [
    cameraActionsRef,
    origin,
    target,
    uncertaintyDegrees,
    showRay,
    lowPower,
  ]);

  useEffect(() => {
    const objects = objectsRef.current;
    if (!objects) return;

    const { comparisonGroup } = objects;
    for (const child of [...comparisonGroup.children]) {
      child.traverse(disposeSceneObject);
    }
    comparisonGroup.clear();

    for (const ray of comparisonRays ?? []) {
      const o = toVector(ray.origin);
      const t = toVector(ray.target);
      const originMarker = markerMesh(ray.colorInt, 2.5);
      originMarker.position.copy(o);
      const targetMarker = markerMesh(ray.colorInt, 1.8);
      targetMarker.position.copy(t);
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([o, t]),
        new THREE.LineBasicMaterial({ color: ray.colorInt }),
      );
      comparisonGroup.add(originMarker, targetMarker, line);

      if (ray.showCone) {
        if (o.distanceTo(t) > 1e-4) {
          const cone = new THREE.Mesh(
            new THREE.ConeGeometry(4.8, 34, 32, 1, true),
            new THREE.MeshBasicMaterial({
              color: ray.colorInt,
              transparent: true,
              opacity: 0.14,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
          );
          orientCone(cone, o, t, ray.uncertaintyDegrees);
          comparisonGroup.add(cone);
        }
      }
    }

    cameraActionsRef.current?.render();
  }, [cameraActionsRef, comparisonRays, lowPower]);

  return <div ref={mountRef} className={styles.sceneMount} />;
}

const CONE_BASE_DIRECTION = new THREE.Vector3(0, -1, 0);

function orientCone(
  cone: THREE.Mesh,
  origin: THREE.Vector3,
  target: THREE.Vector3,
  uncertaintyDegrees: number,
): number {
  const direction = target.clone().sub(origin);
  const lineDistance = direction.length();
  if (lineDistance <= 1e-4) return 0;

  const coneRadius = Math.max(
    0.6,
    Math.tan((uncertaintyDegrees * Math.PI) / 180) * lineDistance,
  );
  cone.position.copy(origin.clone().lerp(target, 0.5));
  cone.scale.set(
    coneRadius / 4.8,
    Math.max(lineDistance / 34, 0.01),
    coneRadius / 4.8,
  );
  // ConeGeometry places its apex at +Y and open base at -Y, so aligning -Y
  // with origin -> target puts the apex at the shooter and widens toward target.
  cone.quaternion.setFromUnitVectors(
    CONE_BASE_DIRECTION,
    direction.normalize(),
  );
  return lineDistance;
}

function markerMesh(color: number, radius: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 16),
    new THREE.MeshStandardMaterial({ color, roughness: 0.4 }),
  );
  mesh.castShadow = true;
  return mesh;
}

function toVector(point: TrajectoryPoint): THREE.Vector3 {
  return legacyToPlaza(point);
}

function disposeMaterial(material: THREE.Material | THREE.Material[]) {
  if (Array.isArray(material)) {
    material.forEach((m) => m.dispose());
  } else {
    if ("map" in material && material.map instanceof THREE.Texture)
      material.map.dispose();
    material.dispose();
  }
}

function disposeSceneObject(object: THREE.Object3D) {
  if (
    object instanceof THREE.Mesh ||
    object instanceof THREE.Line ||
    object instanceof THREE.GridHelper ||
    object instanceof THREE.Sprite
  ) {
    if ("geometry" in object) object.geometry.dispose();
    disposeMaterial(object.material);
  }
}
