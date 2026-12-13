import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildHouseGroup, disposeHouseGroup } from '../arch/geometry3d';
import { createMaterialLibrary, type ProceduralMaterialLibrary } from '../arch/textures';
import type { CameraPreset, HouseProject, SelectedObject } from '../arch/types';

export interface Viewport3DHandle {
  setCameraPreset: (preset: CameraPreset) => void;
  zoomBy: (factor: number) => void;
  capturePng: () => string | null;
}

interface Viewport3DProps {
  project: HouseProject;
  selected: SelectedObject;
  showRoof: boolean;
  activeFloorFilter: 'all' | 1 | 2;
  onSelect: (sel: SelectedObject) => void;
}

const PRESET_VECTORS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  iso: { pos: [14, 11, 15], target: [0, 2.2, 0] },
  front: { pos: [0, 4.2, 19], target: [0, 2.4, 0] },
  side: { pos: [19, 4.2, 0], target: [0, 2.4, 0] },
  top: { pos: [0, 24, 0.01], target: [0, 0, 0] },
};

export const Viewport3D = forwardRef<Viewport3DHandle, Viewport3DProps>(function Viewport3D(
  { project, selected, showRoof, activeFloorFilter, onSelect },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const [contextLost, setContextLost] = useState(false);

  const engineRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    matLib: ProceduralMaterialLibrary;
    houseGroup: THREE.Group | null;
    requestRender: () => void;
    setPreset: (preset: CameraPreset) => void;
    zoomBy: (factor: number) => void;
  } | null>(null);

  useImperativeHandle(ref, () => ({
    setCameraPreset: (preset) => engineRef.current?.setPreset(preset),
    zoomBy: (factor) => engineRef.current?.zoomBy(factor),
    capturePng: () => {
      const eng = engineRef.current;
      if (!eng) return null;
      eng.renderer.render(eng.scene, eng.camera);
      return eng.renderer.domElement.toDataURL('image/png');
    },
  }));

  // Initialize WebGL once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0xeef2f6);
    scene.background = bgColor;
    scene.fog = new THREE.Fog(0xeef2f6, 38, 95);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.2, 200);
    camera.position.set(...PRESET_VECTORS.iso.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...PRESET_VECTORS.iso.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.minDistance = 4;
    controls.maxDistance = 65;

    // 3-point warm/cool architectural daylight rig
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x94a3b8, 0.72);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff4e0, 1.85);
    sunLight.position.set(16, 24, 14);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 70;
    const d = 17;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xcbd5e1, 0.45);
    rimLight.position.set(-14, 10, -14);
    scene.add(rimLight);

    // Subtle ground grid outside lot
    const grid = new THREE.GridHelper(60, 60, 0xcbd5e1, 0xdbe2ea);
    grid.position.y = -0.02;
    scene.add(grid);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const matLib = createMaterialLibrary(maxAniso, isSoftwareGl);

    // Smooth camera transition state
    let transitionActive = false;
    const targetCamPos = new THREE.Vector3();
    const targetCtrlTarget = new THREE.Vector3();
    let lastTime = performance.now();

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.1, (now - lastTime) / 1000);
        lastTime = now;

        if (transitionActive) {
          const lambda = 9;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamPos.x, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamPos.y, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamPos.z, lambda, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, targetCtrlTarget.x, lambda, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, targetCtrlTarget.y, lambda, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, targetCtrlTarget.z, lambda, dt);

          if (
            camera.position.distanceTo(targetCamPos) < 0.04 &&
            controls.target.distanceTo(targetCtrlTarget) < 0.04
          ) {
            camera.position.copy(targetCamPos);
            controls.target.copy(targetCtrlTarget);
            transitionActive = false;
          } else {
            renderDirty = true;
          }
        }

        const changed = controls.update();
        if (changed && controls.enableDamping) {
          renderDirty = true;
        }
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const onControlsStart = () => {
      transitionActive = false;
    };
    controls.addEventListener('start', onControlsStart);
    controls.addEventListener('change', requestRender);

    // Click picking (distinguish drag vs click)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return;
      const eng = engineRef.current;
      if (!eng?.houseGroup) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(eng.houseGroup.children, true);
      const hit = hits.find((h) => h.object.userData.selectKind && h.object.userData.selectId);
      if (hit) {
        onSelectRef.current({
          kind: hit.object.userData.selectKind,
          id: hit.object.userData.selectId,
        });
      } else {
        onSelectRef.current(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    const setPreset = (preset: CameraPreset) => {
      const p = PRESET_VECTORS[preset];
      targetCamPos.set(...p.pos);
      targetCtrlTarget.set(...p.target);
      if (isSoftwareGl) {
        camera.position.copy(targetCamPos);
        controls.target.copy(targetCtrlTarget);
        transitionActive = false;
      } else {
        lastTime = performance.now();
        transitionActive = true;
      }
      requestRender();
    };

    const zoomBy = (factor: number) => {
      const offset = camera.position.clone().sub(controls.target);
      const newLen = THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance);
      offset.setLength(newLen);
      targetCamPos.copy(controls.target).add(offset);
      targetCtrlTarget.copy(controls.target);
      if (isSoftwareGl) {
        camera.position.copy(targetCamPos);
      } else {
        lastTime = performance.now();
        transitionActive = true;
      }
      requestRender();
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    engineRef.current = {
      renderer,
      scene,
      camera,
      controls,
      matLib,
      houseGroup: null,
      requestRender,
      setPreset,
      zoomBy,
    };

    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('change', requestRender);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      controls.dispose();
      if (engineRef.current?.houseGroup) {
        scene.remove(engineRef.current.houseGroup);
        disposeHouseGroup(engineRef.current.houseGroup, matLib);
      }
      matLib.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      engineRef.current = null;
    };
  }, []);

  // Rebuild house geometry when project / selection / floor filter changes
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    if (eng.houseGroup) {
      eng.scene.remove(eng.houseGroup);
      disposeHouseGroup(eng.houseGroup, eng.matLib);
    }

    const nextGroup = buildHouseGroup(project, eng.matLib, selected, showRoof, activeFloorFilter);
    eng.houseGroup = nextGroup;
    eng.scene.add(nextGroup);
    eng.requestRender();
  }, [project, selected, showRoof, activeFloorFilter]);

  return (
    <div className="relative w-full h-full bg-slate-100 select-none overflow-hidden">
      <div ref={containerRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100/95 text-slate-700 text-sm font-medium p-6 text-center">
          3D grafik konteksti vaqtincha uzildi. Sahifani qayta yuklash orqali tiklash mumkin.
        </div>
      )}
    </div>
  );
});
