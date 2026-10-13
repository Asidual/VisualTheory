import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { interpolateViridis } from 'd3';
import type { Domain } from './grid';

type Point = readonly [number, number];

interface Props {
  f: (x: number, y: number) => number;
  domain: Domain;
  path: readonly Point[];
  ariaLabel: string;
  /** Called if WebGL cannot be initialised, so the owner can fall back to the 2D view. */
  onError?(): void;
}

const GRID = 64;
const HEIGHT_SCALE = 0.9;
/** Heights above the 95th percentile are flattened so one steep wall does not crush the rest of the surface. */
const HEIGHT_CAP = 1.15;

/** Resolves a CSS custom property to a color three.js understands, with a fallback. */
function cssColor(element: HTMLElement, name: string, fallback: number): THREE.Color {
  try {
    const raw = getComputedStyle(element).getPropertyValue(name).trim();
    if (!raw) return new THREE.Color(fallback);
    // Round-tripping through a canvas turns any CSS color syntax into #rrggbb.
    const ctx = document.createElement('canvas').getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#000000';
      ctx.fillStyle = raw;
      return new THREE.Color(ctx.fillStyle);
    }
    return new THREE.Color(raw);
  } catch {
    return new THREE.Color(fallback);
  }
}

function disposeObject(object: THREE.Object3D) {
  object.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
      child.geometry.dispose();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.forEach((m: THREE.Material) => m.dispose());
    }
  });
}

interface Scene3D {
  setPath(points: readonly Point[]): void;
  dispose(): void;
}

function createScene(container: HTMLDivElement, f: Props['f'], domain: Domain, ariaLabel: string): Scene3D {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);
  renderer.domElement.style.display = 'block';
  // The canvas is the control: focusable, with the chart label, and operable from the keyboard (see onKeyDown).
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', ariaLabel);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
  camera.position.set(2.2, 2.7, 2.8);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.35, 0);
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 1.8;
  controls.maxDistance = 8;
  controls.update();

  // Sample f on a (GRID+1)² vertex lattice, normalise heights between the minimum and the 95th percentile.
  const n = GRID + 1;
  const [x0, x1] = domain.x;
  const [y0, y1] = domain.y;
  const raw = new Float64Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) raw[j * n + i] = f(x0 + (i / GRID) * (x1 - x0), y0 + (j / GRID) * (y1 - y0));
  }
  const finite = Array.from(raw).filter(Number.isFinite).sort((a, b) => a - b);
  const lo = finite[0] ?? 0;
  const p95 = finite[Math.floor(0.95 * (finite.length - 1))] ?? lo + 1;
  const range = p95 - lo > 0 ? p95 - lo : 1;
  const height = (value: number) => (Number.isFinite(value) ? Math.min(HEIGHT_CAP, Math.max(0, (value - lo) / range)) : HEIGHT_CAP);
  const worldX = (x: number) => ((x - x0) / (x1 - x0)) * 2 - 1;
  const worldZ = (y: number) => 1 - ((y - y0) / (y1 - y0)) * 2;

  const positions = new Float32Array(n * n * 3);
  const colors = new Float32Array(n * n * 3);
  const tint = new THREE.Color();
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const h = height(raw[k]);
      positions.set([(i / GRID) * 2 - 1, h * HEIGHT_SCALE, 1 - (j / GRID) * 2], k * 3);
      tint.set(interpolateViridis(Math.min(1, h)));
      colors.set([tint.r, tint.g, tint.b], k * 3);
    }
  }
  const indices: number[] = [];
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const a = j * n + i;
      indices.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const surface = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const wire = new THREE.LineSegments(
    new THREE.WireframeGeometry(geometry),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07 }),
  );
  const sun = new THREE.DirectionalLight(0xffffff, 1.1);
  sun.position.set(2, 4, 3);
  scene.add(new THREE.AmbientLight(0xffffff, 1.5), sun, surface, wire);

  const pathColor = cssColor(container, '--path', 0xe8590c);
  const pathGroup = new THREE.Group();
  scene.add(pathGroup);

  let frame = 0;
  const render = () => {
    frame = 0;
    renderer.render(scene, camera);
  };
  const requestRender = () => {
    if (!frame) frame = requestAnimationFrame(render);
  };
  controls.addEventListener('change', requestRender);

  // Keyboard: arrows rotate around the surface, + and - zoom. Mirrors what dragging and scrolling do.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const spherical = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    const turn = Math.PI / 18;
    switch (event.key) {
      case 'ArrowLeft':
        spherical.theta -= turn;
        break;
      case 'ArrowRight':
        spherical.theta += turn;
        break;
      case 'ArrowUp':
        spherical.phi -= turn;
        break;
      case 'ArrowDown':
        spherical.phi += turn;
        break;
      case '+':
      case '=':
        spherical.radius *= 0.9;
        break;
      case '-':
        spherical.radius *= 1.1;
        break;
      default:
        return;
    }
    spherical.phi = Math.min(controls.maxPolarAngle, Math.max(0.05, spherical.phi));
    spherical.radius = Math.min(controls.maxDistance, Math.max(controls.minDistance, spherical.radius));
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical));
    controls.update();
    event.preventDefault();
  };
  renderer.domElement.addEventListener('keydown', onKeyDown);

  const resize = () => {
    const { clientWidth, clientHeight } = container;
    if (clientWidth === 0 || clientHeight === 0) return;
    renderer.setSize(clientWidth, clientHeight, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    requestRender();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  const clearPath = () => {
    pathGroup.children.slice().forEach((child) => {
      pathGroup.remove(child);
      disposeObject(child);
    });
  };

  return {
    setPath(points) {
      clearPath();
      // Clamp to the domain (a diverging path leaves it) and skip duplicates, which would make a degenerate tube.
      const vertices: THREE.Vector3[] = [];
      for (const [px_, py_] of points) {
        if (!Number.isFinite(px_) || !Number.isFinite(py_)) continue;
        const cx = Math.min(x1, Math.max(x0, px_));
        const cy = Math.min(y1, Math.max(y0, py_));
        const v = new THREE.Vector3(worldX(cx), height(f(cx, cy)) * HEIGHT_SCALE + 0.015, worldZ(cy));
        const previous = vertices[vertices.length - 1];
        if (!previous || previous.distanceToSquared(v) > 1e-10) vertices.push(v);
      }
      if (vertices.length >= 2) {
        const curve = new THREE.CurvePath<THREE.Vector3>();
        for (let i = 1; i < vertices.length; i++) curve.add(new THREE.LineCurve3(vertices[i - 1], vertices[i]));
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, Math.min(vertices.length * 2, 1000), 0.012, 6, false),
          new THREE.MeshBasicMaterial({ color: pathColor }),
        );
        pathGroup.add(tube);
      }
      const tip = vertices[vertices.length - 1];
      if (tip) {
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), new THREE.MeshBasicMaterial({ color: pathColor }));
        ball.position.copy(tip);
        pathGroup.add(ball);
      }
      requestRender();
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener('keydown', onKeyDown);
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      clearPath();
      disposeObject(surface);
      disposeObject(wire);
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

export default function Surface3D({ f, domain, path, ariaLabel, onError }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<Scene3D | null>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const pathRef = useRef(path);
  pathRef.current = path;
  const ariaLabelRef = useRef(ariaLabel);
  ariaLabelRef.current = ariaLabel;

  // The scene is rebuilt only when the surface itself changes (function or domain).
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    try {
      sceneRef.current = createScene(container, f, domain, ariaLabelRef.current);
      sceneRef.current.setPath(pathRef.current);
    } catch {
      // WebGL unavailable: the owner falls back to the 2D view.
      onErrorRef.current?.();
    }
    return () => {
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [f, domain]);

  useEffect(() => {
    sceneRef.current?.setPath(path);
  }, [path]);

  return (
    <div ref={containerRef} className="lk-surface3d" data-testid="surface3d" />
  );
}
