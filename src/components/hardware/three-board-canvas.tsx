"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { animate } from "animejs";
import type {
  DevelopmentBoardProfile,
  ExternalPeripheralPreset,
  SignalCategory,
} from "@/lib/hardware-lab/pin-metadata";
import type { PinConnectionEdge } from "@/lib/hardware-lab/connection-engine";
import {
  buildDetailedBoardScene,
  type BuiltComponentEntry,
  type BuiltPinEntry,
} from "@/components/hardware/cad-board-builder";
import { Box, Eye, Layers, Sparkles } from "lucide-react";

export type CameraPreset = "iso" | "front" | "back" | "top" | "reset";
export type LabInteractionMode =
  | "rotate"
  | "pan"
  | "pin"
  | "connection"
  | "learning"
  | "analysis";

export interface ThreeBoardCanvasProps {
  board: DevelopmentBoardProfile;
  activePeripheral: ExternalPeripheralPreset;
  edges: PinConnectionEdge[];
  selectedPinId: string | null;
  pendingSourcePinId: string | null;
  selectedComponentId: string | null;
  selectedWireId: string | null;
  firmwareConflictPinIds: string[];
  physicalConflictPinIds: string[];
  matchedPinIds: string[];
  cameraPreset: CameraPreset;
  cameraSeq: number;
  interactionMode: LabInteractionMode;
  exploded: boolean;
  wireframe: boolean;
  isolateSelected: boolean;
  zoomCommand: { seq: number; factor: number } | null;
  focusTarget: { type: "pin" | "component"; id: string; seq: number } | null;
  onSelectPin: (pinId: string) => void;
  onHoverPin: (pinId: string | null) => void;
  onSelectComponent: (componentId: string) => void;
  onSelectPeripheralPin: (peripheralPinId: string) => void;
  onSelectWire: (edgeId: string) => void;
}

const SIGNAL_WIRE_COLORS: Record<SignalCategory, number> = {
  power: 0xef4444, // Red
  ground: 0x3b4252, // Slate charcoal
  i2c: 0xf59e0b, // Gold / Amber
  spi: 0x38bdf8, // Cyan
  uart: 0xa78bfa, // Violet
  can: 0x10b981, // Emerald
  digital: 0x2dd4bf, // Teal
  analog: 0xf472b6, // Pink
  unknown: 0x94a3b8, // Muted grey
};

function getPeripheralPinWorldPosition(index: number, total: number): THREE.Vector3 {
  const baseX = 3.22;
  const spacing = 0.44;
  const startZ = -((total - 1) * spacing) / 2;
  return new THREE.Vector3(baseX, 0.25, startZ + index * spacing);
}

function subscribeNoop() {
  return () => {};
}

function isWebglAvailable(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl")),
    );
  } catch {
    return false;
  }
}

export function ThreeBoardCanvas({
  board,
  activePeripheral,
  edges,
  selectedPinId,
  pendingSourcePinId,
  selectedComponentId,
  selectedWireId,
  firmwareConflictPinIds,
  physicalConflictPinIds,
  matchedPinIds,
  cameraPreset,
  cameraSeq,
  interactionMode,
  exploded,
  wireframe,
  isolateSelected,
  zoomCommand,
  focusTarget,
  onSelectPin,
  onHoverPin,
  onSelectComponent,
  onSelectPeripheralPin,
  onSelectWire,
}: ThreeBoardCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hudCardRef = useRef<HTMLDivElement | null>(null);
  const [viewFallback, setViewFallback] = useState<"auto" | "svg" | "3d">("auto");
  const [contextLost, setContextLost] = useState<boolean>(false);
  const webglAvailable = useSyncExternalStore(
    subscribeNoop,
    isWebglAvailable,
    () => true,
  );
  const [hoveredPinId, setHoveredPinId] = useState<string | null>(null);

  const webglSupported = webglAvailable && !contextLost;
  const showSvgMode = viewFallback === "svg" || (viewFallback === "auto" && !webglSupported);

  const callbacksRef = useRef({
    onSelectPin,
    onHoverPin,
    onSelectComponent,
    onSelectPeripheralPin,
    onSelectWire,
  });
  useEffect(() => {
    callbacksRef.current = {
      onSelectPin,
      onHoverPin,
      onSelectComponent,
      onSelectPeripheralPin,
      onSelectWire,
    };
  }, [onSelectPin, onHoverPin, onSelectComponent, onSelectPeripheralPin, onSelectWire]);

  const highlightStateRef = useRef({
    selectedPinId,
    pendingSourcePinId,
    selectedComponentId,
    selectedWireId,
    firmwareConflictPinIds,
    physicalConflictPinIds,
    matchedPinIds,
    exploded,
    wireframe,
    isolateSelected,
    hoveredPinId,
    interactionMode,
  });
  useEffect(() => {
    highlightStateRef.current = {
      selectedPinId,
      pendingSourcePinId,
      selectedComponentId,
      selectedWireId,
      firmwareConflictPinIds,
      physicalConflictPinIds,
      matchedPinIds,
      exploded,
      wireframe,
      isolateSelected,
      hoveredPinId,
      interactionMode,
    };
  }, [
    selectedPinId,
    pendingSourcePinId,
    selectedComponentId,
    selectedWireId,
    firmwareConflictPinIds,
    physicalConflictPinIds,
    matchedPinIds,
    exploded,
    wireframe,
    isolateSelected,
    hoveredPinId,
    interactionMode,
  ]);

  const sceneHandlesRef = useRef<{
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    wireGroup: THREE.Group;
    wireEntries: Array<{ edgeId: string; mesh: THREE.Object3D; mat: THREE.MeshStandardMaterial }>;
    componentEntries: BuiltComponentEntry[];
    pinEntries: BuiltPinEntry[];
    peripheralGroup: THREE.Group;
    peripheralPinEntries: Array<{
      pinId: string;
      mesh: THREE.Mesh;
      material: THREE.MeshStandardMaterial;
      worldPos: THREE.Vector3;
    }>;
    cameraGoal: { pos: THREE.Vector3; target: THREE.Vector3 } | null;
    reducedMotion: boolean;
  } | null>(null);

  // Subtle Anime.js feedback animation on floating hovered pin callout
  useEffect(() => {
    const el = hudCardRef.current;
    if (!el || !hoveredPinId) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const anim = animate(el, {
      opacity: [0.5, 1],
      translateY: [-4, 0],
      duration: 180,
      ease: "outQuad",
    });
    return () => {
      anim.pause();
    };
  }, [hoveredPinId]);

  // Main Three.js studio scene lifecycle
  useEffect(() => {
    if (showSvgMode || !webglSupported) return;

    const container = containerRef.current;
    if (!container) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 440);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0d12);
    scene.fog = new THREE.FogExp2(0x0b0d12, 0.025);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(4.5, 4.9, 5.8);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // PMREM studio environment lighting for realistic metallic solder/RF-can/gold reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !reducedMotion;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.0;
    controls.maxDistance = 15.0;
    controls.maxPolarAngle = Math.PI * 0.92;
    controls.target.set(0.65, 0.15, 0);

    // Matte anti-static ESD workbench surface + subtle bench grid
    const matPlaneGeom = new THREE.PlaneGeometry(18, 18);
    matPlaneGeom.rotateX(-Math.PI / 2);
    const matPlaneMat = new THREE.MeshStandardMaterial({
      color: 0x0e1118,
      metalness: 0.05,
      roughness: 0.88,
    });
    const workbenchMat = new THREE.Mesh(matPlaneGeom, matPlaneMat);
    workbenchMat.position.y = -0.34;
    workbenchMat.receiveShadow = true;
    scene.add(workbenchMat);

    const grid = new THREE.GridHelper(16, 32, 0x262c3a, 0x161922);
    grid.position.y = -0.33;
    scene.add(grid);

    // Calibrated 3-point electronics lab photography lighting
    const ambient = new THREE.AmbientLight(0xe2e8f5, 0.45);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff5ea, 1.9);
    keyLight.position.set(5.5, 9.5, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xaec6ff, 0.75);
    fillLight.position.set(-6, 4.5, -3.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xd8c8ff, 0.65);
    rimLight.position.set(0.5, 4.0, -6.5);
    scene.add(rimLight);

    const disposables: Array<{ dispose: () => void }> = [
      envTarget,
      matPlaneGeom,
      matPlaneMat,
    ];

    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    const { componentEntries, pinEntries } = buildDetailedBoardScene(
      board,
      boardGroup,
      disposables,
    );

    const peripheralGroup = new THREE.Group();
    scene.add(peripheralGroup);
    const wireGroup = new THREE.Group();
    scene.add(wireGroup);

    sceneHandlesRef.current = {
      camera,
      controls,
      wireGroup,
      wireEntries: [],
      componentEntries,
      pinEntries,
      peripheralGroup,
      peripheralPinEntries: [],
      cameraGoal: null,
      reducedMotion,
    };

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const getHitObject = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const handles = sceneHandlesRef.current;
      const targets: THREE.Object3D[] = [
        ...pinEntries.map((p) => p.mesh),
        ...(handles?.peripheralPinEntries.map((p) => p.mesh) ?? []),
        ...(handles?.wireEntries.map((w) => w.mesh) ?? []),
        ...componentEntries.map((c) => c.mesh),
      ];
      const hits = raycaster.intersectObjects(targets, true);
      for (const hit of hits) {
        let obj: THREE.Object3D | null = hit.object;
        while (obj && !obj.userData?.kind) {
          obj = obj.parent;
        }
        if (obj?.userData?.kind) return obj;
      }
      return null;
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerMove = (ev: PointerEvent) => {
      const hit = getHitObject(ev);
      if (hit?.userData?.kind === "pin") {
        const pinId = String(hit.userData.id);
        renderer.domElement.style.cursor = "pointer";
        setHoveredPinId(pinId);
        callbacksRef.current.onHoverPin(pinId);
      } else if (hit?.userData?.kind === "peripheral-pin" || hit?.userData?.kind === "wire") {
        renderer.domElement.style.cursor = "pointer";
        setHoveredPinId(null);
        callbacksRef.current.onHoverPin(null);
      } else {
        renderer.domElement.style.cursor =
          highlightStateRef.current.interactionMode === "pan" ? "grab" : "default";
        setHoveredPinId(null);
        callbacksRef.current.onHoverPin(null);
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      const moved = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (moved > 6) return;
      const hit = getHitObject(ev);
      if (!hit) return;
      if (hit.userData.kind === "pin") {
        callbacksRef.current.onSelectPin(String(hit.userData.id));
      } else if (hit.userData.kind === "peripheral-pin") {
        callbacksRef.current.onSelectPeripheralPin(String(hit.userData.id));
      } else if (hit.userData.kind === "wire") {
        callbacksRef.current.onSelectWire(String(hit.userData.id));
      } else if (hit.userData.kind === "component") {
        callbacksRef.current.onSelectComponent(String(hit.userData.id));
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 380);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();

    const renderFrame = () => {
      rafId = window.requestAnimationFrame(renderFrame);
      const elapsed = clock.getElapsedTime();
      const state = highlightStateRef.current;

      controls.mouseButtons.LEFT =
        state.interactionMode === "pan" ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;

      // Camera target transitions
      const goal = sceneHandlesRef.current?.cameraGoal;
      if (goal) {
        if (reducedMotion) {
          camera.position.copy(goal.pos);
          controls.target.copy(goal.target);
          sceneHandlesRef.current!.cameraGoal = null;
        } else {
          camera.position.lerp(goal.pos, 0.14);
          controls.target.lerp(goal.target, 0.14);
          if (
            camera.position.distanceTo(goal.pos) < 0.04 &&
            controls.target.distanceTo(goal.target) < 0.04
          ) {
            sceneHandlesRef.current!.cameraGoal = null;
          }
        }
      }

      // Component exploded positioning, wireframe, isolation opacity, and selection highlight
      for (const entry of componentEntries) {
        const targetPos = new THREE.Vector3(
          entry.spec.position[0] + (state.exploded ? entry.spec.explodeOffset[0] : 0),
          entry.spec.position[1] + (state.exploded ? entry.spec.explodeOffset[1] : 0),
          entry.spec.position[2] + (state.exploded ? entry.spec.explodeOffset[2] : 0),
        );
        if (reducedMotion) {
          entry.mesh.position.copy(targetPos);
        } else {
          entry.mesh.position.lerp(targetPos, 0.12);
        }

        const isSel = state.selectedComponentId === entry.spec.id;
        const dimForIsolation =
          state.isolateSelected && state.selectedComponentId !== null && !isSel;

        for (const m of entry.materials) {
          if (m instanceof THREE.MeshStandardMaterial) {
            m.wireframe = state.wireframe;
            m.emissive.setHex(isSel ? 0x6b5b95 : 0x000000);
            m.emissiveIntensity = isSel ? 0.38 : 0;
            if (dimForIsolation) {
              m.transparent = true;
              m.opacity = 0.22;
            } else if (!entry.spec.isConceptual && entry.spec.id !== "led-pwr" && entry.spec.id !== "led-status") {
              m.transparent = false;
              m.opacity = 1;
            }
          }
        }
      }

      // Metallic Pin Highlights
      const pulse = reducedMotion ? 0.6 : 0.4 + 0.45 * Math.sin(elapsed * 4.2);
      for (const entry of pinEntries) {
        const id = entry.pin.id;
        const isSelected = state.selectedPinId === id;
        const isPending = state.pendingSourcePinId === id;
        const isFwConflict = state.firmwareConflictPinIds.includes(id);
        const isPhysConflict = state.physicalConflictPinIds.includes(id);
        const isMatched = state.matchedPinIds.includes(id);
        const isHovered = state.hoveredPinId === id;

        if (isSelected || isPending) {
          entry.material.emissive.setHex(isPending ? 0x38bdf8 : 0xe4b87e);
          entry.material.emissiveIntensity = 0.75;
          entry.mesh.scale.setScalar(1.3);
        } else if (isFwConflict) {
          entry.material.emissive.setHex(0xfb7185);
          entry.material.emissiveIntensity = 0.35 + 0.45 * pulse;
          entry.mesh.scale.setScalar(1.22);
        } else if (isPhysConflict) {
          entry.material.emissive.setHex(0xf59e0b);
          entry.material.emissiveIntensity = 0.5;
          entry.mesh.scale.setScalar(1.18);
        } else if (isMatched) {
          entry.material.emissive.setHex(0x34d399);
          entry.material.emissiveIntensity = 0.5;
          entry.mesh.scale.setScalar(1.14);
        } else if (isHovered) {
          entry.material.emissive.setHex(0xc4b5fd);
          entry.material.emissiveIntensity = 0.55;
          entry.mesh.scale.setScalar(1.2);
        } else {
          entry.material.emissive.setHex(0x000000);
          entry.material.emissiveIntensity = 0;
          entry.mesh.scale.setScalar(1);
        }
      }

      // Selected wire subtle highlight
      for (const w of sceneHandlesRef.current?.wireEntries ?? []) {
        const isWireSel = state.selectedWireId === w.edgeId;
        if (isWireSel) {
          w.mat.emissive.setHex(0x38bdf8);
          w.mat.emissiveIntensity = 0.45;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    renderFrame();

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      controls.dispose();
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      container.innerHTML = "";
      sceneHandlesRef.current = null;
    };
  }, [board, showSvgMode, webglSupported]);

  // Dynamic Peripheral Breakout PCB + Realistic DuPont Jumper Wires
  useEffect(() => {
    const handles = sceneHandlesRef.current;
    if (!handles || showSvgMode) return;

    const { peripheralGroup, wireGroup, pinEntries } = handles;

    const clearGroup = (group: THREE.Group) => {
      while (group.children.length > 0) {
        const child = group.children[0]!;
        group.remove(child);
        child.traverse((node) => {
          if (node instanceof THREE.Mesh) {
            node.geometry.dispose();
            if (Array.isArray(node.material)) {
              node.material.forEach((m) => m.dispose());
            } else {
              node.material.dispose();
            }
          }
        });
      }
    };

    clearGroup(peripheralGroup);
    clearGroup(wireGroup);

    // Realistic breakout module carrier board on workbench
    const periphLen = Math.max(1.9, activePeripheral.pins.length * 0.5);
    const modPcb = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 0.14, periphLen),
      new THREE.MeshStandardMaterial({ color: 0x161b26, metalness: 0.2, roughness: 0.68 }),
    );
    modPcb.position.set(3.75, 0.02, 0);
    modPcb.castShadow = true;
    modPcb.receiveShadow = true;
    peripheralGroup.add(modPcb);

    // Metallic sensor LGA housing + decoupling passives on peripheral breakout
    const sensorPkg = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.11, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xc2c8d6, metalness: 0.9, roughness: 0.24 }),
    );
    sensorPkg.position.set(3.92, 0.145, 0);
    sensorPkg.castShadow = true;
    peripheralGroup.add(sensorPkg);

    const newPeripheralPins: NonNullable<typeof sceneHandlesRef.current>["peripheralPinEntries"] = [];
    const pinGeom = new THREE.BoxGeometry(0.068, 0.28, 0.068);
    const hitGeom = new THREE.CylinderGeometry(0.115, 0.115, 0.36, 10);
    const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

    activePeripheral.pins.forEach((ppin, idx) => {
      const worldPos = getPeripheralPinWorldPosition(idx, activePeripheral.pins.length);
      const color = SIGNAL_WIRE_COLORS[ppin.signalCategory] ?? 0xd9b24c;
      const mat = new THREE.MeshStandardMaterial({
        color,
        metalness: 0.82,
        roughness: 0.24,
      });
      const pinMesh = new THREE.Mesh(pinGeom.clone(), mat);
      pinMesh.position.copy(worldPos);
      pinMesh.castShadow = true;
      pinMesh.userData = { kind: "peripheral-pin", id: ppin.id };

      const hit = new THREE.Mesh(hitGeom.clone(), hitMat.clone());
      hit.userData = { kind: "peripheral-pin", id: ppin.id };
      pinMesh.add(hit);

      peripheralGroup.add(pinMesh);
      newPeripheralPins.push({ pinId: ppin.id, mesh: pinMesh, material: mat, worldPos });
    });
    pinGeom.dispose();
    hitGeom.dispose();
    hitMat.dispose();
    handles.peripheralPinEntries = newPeripheralPins;

    // Realistic DuPont-booted Insulated Jumper Wires
    const nextWireEntries: NonNullable<typeof sceneHandlesRef.current>["wireEntries"] = [];
    const dupontMat = new THREE.MeshStandardMaterial({
      color: 0x111319,
      metalness: 0.1,
      roughness: 0.72,
    });

    for (const edge of edges) {
      const boardEntry = pinEntries.find((p) => p.pin.id === edge.boardPinId);
      const periphEntry = newPeripheralPins.find((p) => p.pinId === edge.peripheralPinId);
      if (!boardEntry || !periphEntry) continue;

      const pinTop = boardEntry.basePos.clone().add(new THREE.Vector3(0, 0.18, 0));
      const periphTop = periphEntry.worldPos.clone().add(new THREE.Vector3(0, 0.14, 0));
      const bootHeight = 0.22;

      const cableStart = pinTop.clone().add(new THREE.Vector3(0, bootHeight * 0.65, 0));
      const cableEnd = periphTop.clone().add(new THREE.Vector3(0, bootHeight * 0.65, 0));

      const midX = (cableStart.x + cableEnd.x) * 0.5;
      const midZ = (cableStart.z + cableEnd.z) * 0.5;
      const archY =
        Math.max(cableStart.y, cableEnd.y) + 0.75 + Math.abs(cableStart.z - cableEnd.z) * 0.15;

      const curve = new THREE.CatmullRomCurve3([
        cableStart,
        new THREE.Vector3(
          cableStart.x + (cableStart.x < 0 ? -0.25 : 0.25),
          archY * 0.78,
          cableStart.z,
        ),
        new THREE.Vector3(midX, archY, midZ),
        new THREE.Vector3(cableEnd.x - 0.22, archY * 0.78, cableEnd.z),
        cableEnd,
      ]);

      const isConflict =
        firmwareConflictPinIds.includes(edge.boardPinId) ||
        physicalConflictPinIds.includes(edge.boardPinId);
      const isUncertain =
        edge.confidence === "ambiguous" || edge.evidenceSource === "Uncertain";

      const wireColor = isConflict
        ? 0xfb7185
        : (SIGNAL_WIRE_COLORS[edge.signalCategory] ?? 0x94a3b8);

      const cableMat = new THREE.MeshStandardMaterial({
        color: wireColor,
        roughness: 0.42,
        metalness: 0.08,
        emissive: isConflict ? new THREE.Color(0xe11d48) : new THREE.Color(0x000000),
        emissiveIntensity: isConflict ? 0.28 : 0,
        transparent: isUncertain,
        opacity: isUncertain ? 0.68 : 1,
      });

      const wireContainer = new THREE.Group();
      wireContainer.userData = { kind: "wire", id: edge.id };

      // Insulated PVC wire tube
      const tubeGeom = new THREE.TubeGeometry(curve, 32, 0.032, 10, false);
      const wireMesh = new THREE.Mesh(tubeGeom, cableMat);
      wireMesh.castShadow = true;
      wireMesh.userData = { kind: "wire", id: edge.id };
      wireContainer.add(wireMesh);

      // DuPont black connector boots gripping both pins
      const bootGeom = new THREE.BoxGeometry(0.11, bootHeight, 0.11);
      const startBoot = new THREE.Mesh(bootGeom, dupontMat.clone());
      startBoot.position.copy(pinTop);
      startBoot.castShadow = true;
      const endBoot = new THREE.Mesh(bootGeom.clone(), dupontMat.clone());
      endBoot.position.copy(periphTop);
      endBoot.castShadow = true;
      wireContainer.add(startBoot, endBoot);

      // Subtle dashed ring beads on unverified connections so uncertain edges are unmistakable
      if (isUncertain) {
        const ringGeom = new THREE.TorusGeometry(0.048, 0.01, 6, 12);
        const beadMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });
        for (const t of [0.25, 0.5, 0.75]) {
          const bead = new THREE.Mesh(ringGeom.clone(), beadMat.clone());
          bead.position.copy(curve.getPoint(t));
          wireContainer.add(bead);
        }
        ringGeom.dispose();
        beadMat.dispose();
      }

      wireGroup.add(wireContainer);
      nextWireEntries.push({ edgeId: edge.id, mesh: wireContainer, mat: cableMat });
    }
    dupontMat.dispose();
    handles.wireEntries = nextWireEntries;
  }, [
    activePeripheral,
    edges,
    firmwareConflictPinIds,
    physicalConflictPinIds,
    showSvgMode,
  ]);

  // Camera presets
  useEffect(() => {
    const handles = sceneHandlesRef.current;
    if (!handles || showSvgMode) return;

    const target = new THREE.Vector3(0.7, 0.15, 0);
    if (cameraPreset === "top") {
      handles.cameraGoal = { pos: new THREE.Vector3(0.7, 8.2, 0.01), target };
    } else if (cameraPreset === "front") {
      handles.cameraGoal = { pos: new THREE.Vector3(0.7, 2.7, 7.2), target };
    } else if (cameraPreset === "back") {
      handles.cameraGoal = { pos: new THREE.Vector3(0.7, 2.7, -7.2), target };
    } else {
      handles.cameraGoal = { pos: new THREE.Vector3(4.5, 4.9, 5.8), target };
    }
  }, [cameraPreset, cameraSeq, showSvgMode]);

  // Toolbar Zoom +/-
  useEffect(() => {
    const handles = sceneHandlesRef.current;
    if (!handles || !zoomCommand || showSvgMode) return;
    const offset = handles.camera.position.clone().sub(handles.controls.target);
    const nextDist = THREE.MathUtils.clamp(offset.length() * zoomCommand.factor, 2.0, 14.5);
    offset.setLength(nextDist);
    handles.cameraGoal = {
      pos: handles.controls.target.clone().add(offset),
      target: handles.controls.target.clone(),
    };
  }, [zoomCommand, showSvgMode]);

  // Focus camera onto selected pin or component
  useEffect(() => {
    const handles = sceneHandlesRef.current;
    if (!handles || !focusTarget || showSvgMode) return;

    if (focusTarget.type === "pin") {
      const pEntry = handles.pinEntries.find((p) => p.pin.id === focusTarget.id);
      if (pEntry) {
        const target = pEntry.basePos.clone();
        const dir = pEntry.pin.headerSide === "left" ? -1 : 1;
        handles.cameraGoal = {
          pos: target.clone().add(new THREE.Vector3(dir * 2.0, 2.0, 2.2)),
          target,
        };
      }
    } else {
      const cEntry = handles.componentEntries.find((c) => c.spec.id === focusTarget.id);
      if (cEntry) {
        const target = cEntry.mesh.position.clone();
        handles.cameraGoal = {
          pos: target.clone().add(new THREE.Vector3(2.4, 2.6, 2.8)),
          target,
        };
      }
    }
  }, [focusTarget, showSvgMode]);

  const hoveredPin = useMemo(
    () => board.pins.find((p) => p.id === hoveredPinId) ?? null,
    [board.pins, hoveredPinId],
  );

  const leftPins = useMemo(
    () =>
      board.pins
        .filter((p) => p.headerSide === "left")
        .sort((a, b) => a.headerIndex - b.headerIndex),
    [board.pins],
  );
  const rightPins = useMemo(
    () =>
      board.pins
        .filter((p) => p.headerSide === "right")
        .sort((a, b) => a.headerIndex - b.headerIndex),
    [board.pins],
  );

  return (
    <div className="relative flex w-full flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#0b0d12]">
      {/* Top Viewer HUD */}
      <div className="z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0d1016]/95 px-3.5 py-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-lavender)]/30 bg-[var(--accent-lavender)]/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[var(--accent-lavender)]">
            <Box className="h-3 w-3" />
            {board.isPrimaryDemo ? "Primary Physical Demo" : "Multi-MCU Lab Model"}
          </span>
          <span className="font-mono text-white/85">{board.name}</span>
          <span className="hidden text-white/40 sm:inline">•</span>
          <span className="hidden font-mono text-[10px] text-white/55 md:inline">
            {board.exactMcu}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setViewFallback(showSvgMode ? "3d" : "svg")}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] text-white/85 transition hover:bg-white/15"
        >
          {showSvgMode ? (
            <>
              <Box className="h-3 w-3 text-[var(--accent-lavender)]" /> Switch to 3D View
            </>
          ) : (
            <>
              <Layers className="h-3 w-3 text-[var(--accent-emerald)]" /> 2D Pinout Fallback
            </>
          )}
        </button>
      </div>

      {/* Fixed-Height Bounded Viewport (prevents oversized empty voids in both 3D & 2D modes) */}
      <div className="relative h-[500px] w-full overflow-hidden lg:h-[560px]">
        {!showSvgMode ? (
          <div
            key="viewport-3d"
            ref={containerRef}
            className="h-full w-full select-none"
            aria-label={`Interactive 3D hardware board model for ${board.name}`}
          />
        ) : (
          /* Compact, Self-Contained 2D Pinout Fallback (zero empty space, zero horizontal scroll) */
          <div
            key="viewport-2d"
            className="h-full w-full overflow-y-auto overflow-x-hidden bg-[#0b0d12] p-3 sm:p-4"
          >
            <div className="mx-auto w-full rounded-xl border border-white/10 bg-[#12151e] p-3.5 sm:p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2 text-xs text-white/75">
                <span className="font-mono font-semibold text-white">
                  {board.name} — Compact 2D Pinout Reference
                </span>
                <span className="font-mono text-[10px] text-white/50">
                  Click any pin to inspect or wire
                </span>
              </div>

              <div className="grid grid-cols-[minmax(0,1fr)_minmax(115px,155px)_minmax(0,1fr)] items-start gap-2 sm:gap-3">
                {/* Left Header Pins */}
                <div className="space-y-1">
                  {leftPins.map((pin) => {
                    const isSelected = selectedPinId === pin.id || pendingSourcePinId === pin.id;
                    const isFw = firmwareConflictPinIds.includes(pin.id);
                    const isPhys = physicalConflictPinIds.includes(pin.id);
                    const isMatch = matchedPinIds.includes(pin.id);
                    return (
                      <button
                        key={pin.id}
                        type="button"
                        onClick={() => onSelectPin(pin.id)}
                        className={`flex w-full items-center justify-between gap-1 rounded border px-2 py-0.5 text-left font-mono text-[10px] transition ${
                          isSelected
                            ? "border-[var(--accent-amber)] bg-[var(--accent-amber)]/20 text-white"
                            : isFw
                              ? "border-[var(--accent-rose)] bg-[var(--accent-rose)]/20 text-rose-200"
                              : isPhys
                                ? "border-amber-400 bg-amber-500/20 text-amber-100"
                                : isMatch
                                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                                  : "border-white/10 bg-black/40 text-white/85 hover:border-white/30"
                        }`}
                      >
                        <span className="shrink-0 text-[9px] text-white/45">L{pin.headerIndex}</span>
                        <span className="truncate font-semibold">{pin.gpioId}</span>
                        <span className="shrink-0 text-[9px] text-white/55">{pin.silkscreen}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Central Module & Breakout Pins */}
                <div className="sticky top-2 flex flex-col items-center rounded-xl border border-white/15 bg-[#191d28] p-2.5 text-center">
                  <div className="w-full rounded-lg border border-white/20 bg-zinc-700/25 px-2 py-3 font-mono text-[11px] font-semibold text-white">
                    {board.moduleName}
                    <div className="mt-0.5 truncate text-[9px] font-normal text-white/55">
                      {board.exactMcu}
                    </div>
                  </div>
                  <div className="mt-3 w-full space-y-1.5 border-t border-white/10 pt-2.5">
                    <div className="font-mono text-[9px] uppercase tracking-wider text-white/50">
                      {activePeripheral.category}
                    </div>
                    <div className="flex flex-wrap justify-center gap-1">
                      {activePeripheral.pins.map((pp) => (
                        <button
                          key={pp.id}
                          type="button"
                          onClick={() => onSelectPeripheralPin(pp.id)}
                          className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-white/90 hover:bg-white/15"
                        >
                          {pp.pinLabel}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Header Pins */}
                <div className="space-y-1">
                  {rightPins.map((pin) => {
                    const isSelected = selectedPinId === pin.id || pendingSourcePinId === pin.id;
                    const isFw = firmwareConflictPinIds.includes(pin.id);
                    const isPhys = physicalConflictPinIds.includes(pin.id);
                    const isMatch = matchedPinIds.includes(pin.id);
                    return (
                      <button
                        key={pin.id}
                        type="button"
                        onClick={() => onSelectPin(pin.id)}
                        className={`flex w-full items-center justify-between gap-1 rounded border px-2 py-0.5 text-left font-mono text-[10px] transition ${
                          isSelected
                            ? "border-[var(--accent-amber)] bg-[var(--accent-amber)]/20 text-white"
                            : isFw
                              ? "border-[var(--accent-rose)] bg-[var(--accent-rose)]/20 text-rose-200"
                              : isPhys
                                ? "border-amber-400 bg-amber-500/20 text-amber-100"
                                : isMatch
                                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                                  : "border-white/10 bg-black/40 text-white/85 hover:border-white/30"
                        }`}
                      >
                        <span className="shrink-0 text-[9px] text-white/55">{pin.silkscreen}</span>
                        <span className="truncate font-semibold">{pin.gpioId}</span>
                        <span className="shrink-0 text-[9px] text-white/45">R{pin.headerIndex}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Floating Hovered Pin Callout with Anime.js pop */}
        {hoveredPin && (
          <div
            ref={hudCardRef}
            className="pointer-events-none absolute top-3 left-3 z-20 max-w-xs rounded-xl border border-white/15 bg-[#0f131b]/95 px-3 py-2 shadow-xl backdrop-blur-md"
          >
            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
              <span>{hoveredPin.gpioId}</span>
              <span className="text-white/40">|</span>
              <span className="text-[var(--accent-amber)]">Silk: {hoveredPin.silkscreen}</span>
            </div>
            <div className="mt-0.5 text-[11px] text-white/75">
              {hoveredPin.mcuPackagePin} • {hoveredPin.voltageDomain} •{" "}
              {hoveredPin.directionCapability.replace("_", " ")}
            </div>
            {hoveredPin.specialLimitation && (
              <div className="mt-1 text-[10px] text-rose-300">{hoveredPin.specialLimitation}</div>
            )}
          </div>
        )}

        {/* Wire Builder Guide Callout */}
        {interactionMode === "connection" && (
          <div className="pointer-events-none absolute top-3 right-3 z-20 rounded-xl border border-cyan-400/35 bg-cyan-950/90 px-3 py-2 text-[11px] text-cyan-100 backdrop-blur-md">
            <div className="flex items-center gap-1.5 font-mono font-semibold">
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
              {pendingSourcePinId
                ? "Step 2: Click a Peripheral pin on the right breakout PCB"
                : "Step 1: Click any gold Header Pin on the MCU board"}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Legend + Engineering Authenticity Notice */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0d1016]/95 px-3.5 py-2 text-[10px] text-white/65">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#34d399]" /> Matched Net
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#fb7185]" /> Firmware Conflict
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#f59e0b]" /> Electrical Warning
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#60a5fa]" /> Input-Only
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#d97706]" /> Flash Reserved
          </span>
        </div>
        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-white/50">
          <Eye className="h-3 w-3" /> {board.modelDisclaimer}
        </span>
      </div>
    </div>
  );
}
