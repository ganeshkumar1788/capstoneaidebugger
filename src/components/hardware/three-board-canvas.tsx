"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type {
  BoardComponentSpec,
  BoardPinSpec,
  DevelopmentBoardProfile,
  ExternalPeripheralPreset,
  SignalCategory,
} from "@/lib/hardware-lab/pin-metadata";
import type { PinConnectionEdge } from "@/lib/hardware-lab/connection-engine";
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
  firmwareConflictPinIds: string[];
  physicalConflictPinIds: string[];
  matchedPinIds: string[];
  cameraPreset: CameraPreset;
  cameraSeq: number;
  interactionMode: LabInteractionMode;
  exploded: boolean;
  wireframe: boolean;
  zoomCommand: { seq: number; factor: number } | null;
  focusTarget: { type: "pin" | "component"; id: string; seq: number } | null;
  onSelectPin: (pinId: string) => void;
  onHoverPin: (pinId: string | null) => void;
  onSelectComponent: (componentId: string) => void;
  onSelectPeripheralPin: (peripheralPinId: string) => void;
}

const SIGNAL_WIRE_COLORS: Record<SignalCategory, number> = {
  power: 0xef4444, // Red
  ground: 0x475569, // Slate dark
  i2c: 0xf59e0b, // Gold / Amber
  spi: 0x38bdf8, // Cyan
  uart: 0xa78bfa, // Violet
  can: 0x10b981, // Emerald
  digital: 0x2dd4bf, // Teal
  analog: 0xf472b6, // Pink
  unknown: 0x94a3b8, // Muted grey
};

function getHeaderPinWorldPosition(
  board: DevelopmentBoardProfile,
  pin: BoardPinSpec,
): THREE.Vector3 {
  const [boardW, , boardL] = board.boardDimensionsMm;
  const maxIndex = Math.max(
    1,
    ...board.pins
      .filter((p) => p.headerSide === pin.headerSide)
      .map((p) => p.headerIndex),
  );
  const sideX = pin.headerSide === "left" ? -boardW * 0.43 : boardW * 0.43;
  const usableLen = boardL * 0.84;
  const t = maxIndex <= 1 ? 0.5 : (pin.headerIndex - 1) / (maxIndex - 1);
  const z = -usableLen / 2 + t * usableLen;
  return new THREE.Vector3(sideX, 0.24, z);
}

function getPeripheralPinWorldPosition(
  index: number,
  total: number,
): THREE.Vector3 {
  const baseX = 3.25;
  const spacing = 0.42;
  const startZ = -((total - 1) * spacing) / 2;
  return new THREE.Vector3(baseX, 0.24, startZ + index * spacing);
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
  firmwareConflictPinIds,
  physicalConflictPinIds,
  matchedPinIds,
  cameraPreset,
  cameraSeq,
  interactionMode,
  exploded,
  wireframe,
  zoomCommand,
  focusTarget,
  onSelectPin,
  onHoverPin,
  onSelectComponent,
  onSelectPeripheralPin,
}: ThreeBoardCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewFallback, setViewFallback] = useState<"auto" | "svg" | "3d">("auto");
  const [contextLost, setContextLost] = useState<boolean>(false);
  const webglAvailable = useSyncExternalStore(
    subscribeNoop,
    isWebglAvailable,
    () => true,
  );
  const [hoveredPinId, setHoveredPinId] = useState<string | null>(null);

  // Refs synced inside render without rebuilding entire Three.js scene
  const callbacksRef = useRef({
    onSelectPin,
    onHoverPin,
    onSelectComponent,
    onSelectPeripheralPin,
  });
  useEffect(() => {
    callbacksRef.current = {
      onSelectPin,
      onHoverPin,
      onSelectComponent,
      onSelectPeripheralPin,
    };
  }, [onSelectPin, onHoverPin, onSelectComponent, onSelectPeripheralPin]);

  const highlightStateRef = useRef({
    selectedPinId,
    pendingSourcePinId,
    selectedComponentId,
    firmwareConflictPinIds,
    physicalConflictPinIds,
    matchedPinIds,
    exploded,
    wireframe,
    hoveredPinId,
    interactionMode,
  });
  useEffect(() => {
    highlightStateRef.current = {
      selectedPinId,
      pendingSourcePinId,
      selectedComponentId,
      firmwareConflictPinIds,
      physicalConflictPinIds,
      matchedPinIds,
      exploded,
      wireframe,
      hoveredPinId,
      interactionMode,
    };
  }, [
    selectedPinId,
    pendingSourcePinId,
    selectedComponentId,
    firmwareConflictPinIds,
    physicalConflictPinIds,
    matchedPinIds,
    exploded,
    wireframe,
    hoveredPinId,
    interactionMode,
  ]);

  // References for imperative updates (camera, wires, focus) without tearing down scene
  const sceneHandlesRef = useRef<{
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    wireGroup: THREE.Group;
    componentEntries: Array<{
      spec: BoardComponentSpec;
      mesh: THREE.Object3D;
      materials: THREE.MeshStandardMaterial[];
    }>;
    pinEntries: Array<{
      pin: BoardPinSpec;
      mesh: THREE.Mesh;
      material: THREE.MeshStandardMaterial;
      basePos: THREE.Vector3;
    }>;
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

  const webglSupported = webglAvailable && !contextLost;
  const showSvgMode = viewFallback === "svg" || (viewFallback === "auto" && !webglSupported);

  // Main Three.js scene lifecycle — runs per board change
  useEffect(() => {
    if (showSvgMode || !webglSupported) return;

    const container = containerRef.current;
    if (!container) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 380);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0d12);
    scene.fog = new THREE.FogExp2(0x0b0d12, 0.032);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(4.8, 5.2, 6.2);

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
    renderer.toneMappingExposure = 1.15;

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !reducedMotion;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.4;
    controls.maxDistance = 16;
    controls.maxPolarAngle = Math.PI * 0.92;
    controls.target.set(0.6, 0.15, 0);

    // Subtle workbench grid
    const grid = new THREE.GridHelper(16, 32, 0x2a2f3d, 0x171a22);
    grid.position.y = -0.35;
    scene.add(grid);

    // Three-point engineering studio lighting
    const ambient = new THREE.AmbientLight(0xdce3f5, 0.75);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff4e8, 2.2);
    keyLight.position.set(5, 9, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x9fb8ff, 0.9);
    fillLight.position.set(-6, 4, -4);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0xb8ace3, 1.1, 18);
    rimLight.position.set(0, 4.5, -5);
    scene.add(rimLight);

    const disposables: Array<{ dispose: () => void }> = [];
    const interactiveMeshes: THREE.Object3D[] = [];
    const componentEntries: NonNullable<typeof sceneHandlesRef.current>["componentEntries"] = [];
    const pinEntries: NonNullable<typeof sceneHandlesRef.current>["pinEntries"] = [];

    // Build all modeled board components
    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    for (const comp of board.components) {
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(comp.colorHex),
        metalness: comp.metalness,
        roughness: comp.roughness,
      });
      disposables.push(mat);

      const geom = new THREE.BoxGeometry(comp.size[0], comp.size[1], comp.size[2]);
      disposables.push(geom);

      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(comp.position[0], comp.position[1], comp.position[2]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = { kind: "component", id: comp.id };

      // Detail flourishes for RF shield, PCB, USB, and meander antenna
      if (comp.id === "pcb" || comp.id === "stm-pcb" || comp.id === "pico-pcb" || comp.id === "uno-pcb") {
        // Gold mounting rings at PCB corners
        const holeGeom = new THREE.CylinderGeometry(0.11, 0.11, comp.size[1] + 0.02, 16);
        const holeMat = new THREE.MeshStandardMaterial({
          color: 0xd4af37,
          metalness: 0.9,
          roughness: 0.25,
        });
        disposables.push(holeGeom, holeMat);
        const cx = comp.size[0] * 0.42;
        const cz = comp.size[2] * 0.45;
        const corners: Array<[number, number]> = [
          [-cx, -cz],
          [cx, -cz],
          [-cx, cz],
          [cx, cz],
        ];
        for (const [hx, hz] of corners) {
          const ring = new THREE.Mesh(holeGeom, holeMat);
          ring.position.set(hx, 0, hz);
          mesh.add(ring);
        }
      }

      if (comp.id === "antenna") {
        // Fine copper meander strips on top of antenna keep-out zone
        const traceMat = new THREE.MeshStandardMaterial({
          color: 0xd89f4e,
          metalness: 0.92,
          roughness: 0.2,
        });
        disposables.push(traceMat);
        for (let i = -3; i <= 3; i += 2) {
          const barGeom = new THREE.BoxGeometry(0.1, 0.02, 0.42);
          disposables.push(barGeom);
          const bar = new THREE.Mesh(barGeom, traceMat);
          bar.position.set(i * 0.15, 0.015, 0);
          mesh.add(bar);
        }
      }

      if (comp.id === "usb-port") {
        // Inner dark connector tongue
        const tongueGeom = new THREE.BoxGeometry(0.46, 0.1, 0.35);
        const tongueMat = new THREE.MeshStandardMaterial({
          color: 0x16181f,
          roughness: 0.7,
        });
        disposables.push(tongueGeom, tongueMat);
        const tongue = new THREE.Mesh(tongueGeom, tongueMat);
        tongue.position.set(0, 0, 0.15);
        mesh.add(tongue);
      }

      boardGroup.add(mesh);
      interactiveMeshes.push(mesh);
      componentEntries.push({ spec: comp, mesh, materials: [mat] });
    }

    // Dual-row black pin header plastic strips + gold metal header pins
    const [boardW, , boardL] = board.boardDimensionsMm;
    const stripGeom = new THREE.BoxGeometry(0.24, 0.16, boardL * 0.88);
    const stripMat = new THREE.MeshStandardMaterial({
      color: 0x101218,
      metalness: 0.1,
      roughness: 0.82,
    });
    disposables.push(stripGeom, stripMat);
    for (const sx of [-boardW * 0.43, boardW * 0.43]) {
      const strip = new THREE.Mesh(stripGeom, stripMat);
      strip.position.set(sx, 0.12, 0);
      strip.castShadow = true;
      strip.receiveShadow = true;
      boardGroup.add(strip);
    }

    // Create interactive 3D pin geometry for every BoardPinSpec
    const pinShaftGeom = new THREE.CylinderGeometry(0.042, 0.042, 0.32, 10);
    const pinCapGeom = new THREE.SphereGeometry(0.068, 12, 12);
    disposables.push(pinShaftGeom, pinCapGeom);

    for (const pin of board.pins) {
      const worldPos = getHeaderPinWorldPosition(board, pin);
      const baseColor =
        pin.pinType === "power"
          ? 0xef4444
          : pin.pinType === "ground"
            ? 0x64748b
            : pin.pinType === "flash_reserved"
              ? 0xd97706
              : pin.directionCapability === "input_only"
                ? 0x60a5fa
                : 0xd4af37;

      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        metalness: 0.78,
        roughness: 0.25,
      });
      disposables.push(mat);

      const pinMesh = new THREE.Mesh(pinCapGeom, mat);
      pinMesh.position.copy(worldPos);
      pinMesh.userData = { kind: "pin", id: pin.id, baseColor };

      const shaft = new THREE.Mesh(pinShaftGeom, mat);
      shaft.position.set(0, -0.1, 0);
      pinMesh.add(shaft);

      boardGroup.add(pinMesh);
      interactiveMeshes.push(pinMesh);
      pinEntries.push({
        pin,
        mesh: pinMesh,
        material: mat,
        basePos: worldPos.clone(),
      });
    }

    // Peripheral group + 3D wire group updated dynamically
    const peripheralGroup = new THREE.Group();
    scene.add(peripheralGroup);
    const wireGroup = new THREE.Group();
    scene.add(wireGroup);

    sceneHandlesRef.current = {
      camera,
      controls,
      wireGroup,
      componentEntries,
      pinEntries,
      peripheralGroup,
      peripheralPinEntries: [],
      cameraGoal: null,
      reducedMotion,
    };

    // Raycasting for hover + click
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const getHitObject = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const targets = [
        ...pinEntries.map((p) => p.mesh),
        ...(sceneHandlesRef.current?.peripheralPinEntries.map((p) => p.mesh) ?? []),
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
      } else if (hit?.userData?.kind === "peripheral-pin") {
        renderer.domElement.style.cursor = "crosshair";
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
      if (moved > 6) return; // Ignore camera orbit drags
      const hit = getHitObject(ev);
      if (!hit) return;
      if (hit.userData.kind === "pin") {
        callbacksRef.current.onSelectPin(String(hit.userData.id));
      } else if (hit.userData.kind === "peripheral-pin") {
        callbacksRef.current.onSelectPeripheralPin(String(hit.userData.id));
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

    const animateScene = () => {
      rafId = window.requestAnimationFrame(animateScene);
      const elapsed = clock.getElapsedTime();
      const state = highlightStateRef.current;

      // Update interaction mode (Orbit vs Pan)
      if (state.interactionMode === "pan") {
        controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
      } else {
        controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
      }

      // Smooth camera preset/focus interpolation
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

      // Smooth exploded assembly + wireframe + selection highlight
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
        for (const m of entry.materials) {
          m.wireframe = state.wireframe;
          m.emissive.setHex(isSel ? 0x6b5b95 : 0x000000);
          m.emissiveIntensity = isSel ? 0.55 : 0;
        }
      }

      // Pin visual highlight encoding (Physical vs Firmware Conflict vs Selected vs Hovered)
      const pulse = reducedMotion ? 0.7 : 0.45 + 0.45 * Math.sin(elapsed * 4.5);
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
          entry.material.emissiveIntensity = 0.85;
          entry.mesh.scale.setScalar(1.38);
        } else if (isFwConflict) {
          entry.material.emissive.setHex(0xfb7185);
          entry.material.emissiveIntensity = 0.4 + 0.5 * pulse;
          entry.mesh.scale.setScalar(1.26);
        } else if (isPhysConflict) {
          entry.material.emissive.setHex(0xf59e0b);
          entry.material.emissiveIntensity = 0.55;
          entry.mesh.scale.setScalar(1.22);
        } else if (isMatched) {
          entry.material.emissive.setHex(0x34d399);
          entry.material.emissiveIntensity = 0.55;
          entry.mesh.scale.setScalar(1.18);
        } else if (isHovered) {
          entry.material.emissive.setHex(0xc4b5fd);
          entry.material.emissiveIntensity = 0.65;
          entry.mesh.scale.setScalar(1.25);
        } else {
          entry.material.emissive.setHex(0x000000);
          entry.material.emissiveIntensity = 0;
          entry.mesh.scale.setScalar(1);
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    animateScene();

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
      sceneHandlesRef.current = null;
    };
  }, [board, showSvgMode, webglSupported]);

  // Dynamic update: External peripheral module + 3D connection wires
  useEffect(() => {
    const handles = sceneHandlesRef.current;
    if (!handles || showSvgMode) return;

    const { peripheralGroup, wireGroup, pinEntries } = handles;

    const clearGroup = (group: THREE.Group) => {
      while (group.children.length > 0) {
        const child = group.children[0]!;
        group.remove(child);
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      }
    };

    clearGroup(peripheralGroup);
    clearGroup(wireGroup);

    // Draw external sensor/module carrier board on the right workbench
    const periphLen = Math.max(1.8, activePeripheral.pins.length * 0.52);
    const modPcb = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.14, periphLen),
      new THREE.MeshStandardMaterial({ color: 0x161b26, metalness: 0.25, roughness: 0.65 }),
    );
    modPcb.position.set(3.75, 0.02, 0);
    modPcb.castShadow = true;
    peripheralGroup.add(modPcb);

    // Subtle metallic sensor package on breakout PCB
    const sensorPkg = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.12, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xc2c8d6, metalness: 0.85, roughness: 0.25 }),
    );
    sensorPkg.position.set(3.85, 0.15, 0);
    peripheralGroup.add(sensorPkg);

    const newPeripheralPins: NonNullable<typeof sceneHandlesRef.current>["peripheralPinEntries"] = [];
    activePeripheral.pins.forEach((ppin, idx) => {
      const worldPos = getPeripheralPinWorldPosition(idx, activePeripheral.pins.length);
      const color = SIGNAL_WIRE_COLORS[ppin.signalCategory] ?? 0xd4af37;
      const mat = new THREE.MeshStandardMaterial({
        color,
        metalness: 0.72,
        roughness: 0.25,
      });
      const pinMesh = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), mat);
      pinMesh.position.copy(worldPos);
      pinMesh.userData = { kind: "peripheral-pin", id: ppin.id };
      peripheralGroup.add(pinMesh);
      newPeripheralPins.push({ pinId: ppin.id, mesh: pinMesh, material: mat, worldPos });
    });
    handles.peripheralPinEntries = newPeripheralPins;

    // Build smooth arched 3D wires for every edge
    for (const edge of edges) {
      const boardEntry = pinEntries.find((p) => p.pin.id === edge.boardPinId);
      const periphEntry = newPeripheralPins.find((p) => p.pinId === edge.peripheralPinId);
      if (!boardEntry || !periphEntry) continue;

      const start = boardEntry.basePos.clone().add(new THREE.Vector3(0, 0.04, 0));
      const end = periphEntry.worldPos.clone().add(new THREE.Vector3(0, 0.04, 0));
      const midX = (start.x + end.x) * 0.5;
      const midZ = (start.z + end.z) * 0.5;
      const archHeight = Math.max(start.y, end.y) + 0.85 + Math.abs(start.z - end.z) * 0.16;

      const curve = new THREE.CatmullRomCurve3([
        start,
        new THREE.Vector3(start.x + (start.x < 0 ? -0.35 : 0.35), archHeight * 0.65, start.z),
        new THREE.Vector3(midX, archHeight, midZ),
        new THREE.Vector3(end.x - 0.3, archHeight * 0.65, end.z),
        end,
      ]);

      const isConflict =
        firmwareConflictPinIds.includes(edge.boardPinId) ||
        physicalConflictPinIds.includes(edge.boardPinId);

      const wireColor = isConflict
        ? 0xfb7185
        : (SIGNAL_WIRE_COLORS[edge.signalCategory] ?? 0x94a3b8);

      const tubeGeom = new THREE.TubeGeometry(curve, 28, 0.028, 8, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: wireColor,
        roughness: 0.38,
        metalness: 0.15,
        emissive: isConflict ? new THREE.Color(0xe11d48) : new THREE.Color(0x000000),
        emissiveIntensity: isConflict ? 0.35 : 0,
      });
      const wireMesh = new THREE.Mesh(tubeGeom, tubeMat);
      wireMesh.castShadow = true;
      wireGroup.add(wireMesh);
    }
  }, [activePeripheral, edges, firmwareConflictPinIds, physicalConflictPinIds, showSvgMode]);

  // Camera presets
  useEffect(() => {
    const handles = sceneHandlesRef.current;
    if (!handles || showSvgMode) return;

    const target = new THREE.Vector3(0.75, 0.15, 0);
    if (cameraPreset === "top") {
      handles.cameraGoal = { pos: new THREE.Vector3(0.75, 8.6, 0.01), target };
    } else if (cameraPreset === "front") {
      handles.cameraGoal = { pos: new THREE.Vector3(0.75, 2.8, 7.6), target };
    } else if (cameraPreset === "back") {
      handles.cameraGoal = { pos: new THREE.Vector3(0.75, 2.8, -7.6), target };
    } else {
      handles.cameraGoal = { pos: new THREE.Vector3(4.8, 5.2, 6.2), target };
    }
  }, [cameraPreset, cameraSeq, showSvgMode]);

  // Zoom commands from bottom toolbar
  useEffect(() => {
    const handles = sceneHandlesRef.current;
    if (!handles || !zoomCommand || showSvgMode) return;
    const offset = handles.camera.position.clone().sub(handles.controls.target);
    const nextDist = THREE.MathUtils.clamp(offset.length() * zoomCommand.factor, 2.5, 15.5);
    offset.setLength(nextDist);
    handles.cameraGoal = {
      pos: handles.controls.target.clone().add(offset),
      target: handles.controls.target.clone(),
    };
  }, [zoomCommand, showSvgMode]);

  // Focus camera onto pin or component (used by Learning Modules & Correlation panel)
  useEffect(() => {
    const handles = sceneHandlesRef.current;
    if (!handles || !focusTarget || showSvgMode) return;

    if (focusTarget.type === "pin") {
      const pEntry = handles.pinEntries.find((p) => p.pin.id === focusTarget.id);
      if (pEntry) {
        const target = pEntry.basePos.clone();
        const dir = pEntry.pin.headerSide === "left" ? -1 : 1;
        handles.cameraGoal = {
          pos: target.clone().add(new THREE.Vector3(dir * 2.2, 2.2, 2.4)),
          target,
        };
      }
    } else {
      const cEntry = handles.componentEntries.find((c) => c.spec.id === focusTarget.id);
      if (cEntry) {
        const target = cEntry.mesh.position.clone();
        handles.cameraGoal = {
          pos: target.clone().add(new THREE.Vector3(2.8, 3.0, 3.2)),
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
    <div className="relative flex h-full min-h-[440px] w-full flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#0b0d12]">
      {/* Top Viewer HUD */}
      <div className="z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0d1016]/90 px-3.5 py-2 text-[11px] backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-lavender)]/30 bg-[var(--accent-lavender)]/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[var(--accent-lavender)]">
            <Box className="h-3 w-3" />
            {board.isPrimaryDemo ? "Primary Physical Demo" : "Multi-MCU Lab Model"}
          </span>
          <span className="font-mono text-white/80">{board.name}</span>
          <span className="hidden text-white/40 sm:inline">•</span>
          <span className="hidden font-mono text-[10px] text-white/50 md:inline">
            {board.exactMcu}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setViewFallback(showSvgMode ? "3d" : "svg")}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] text-white/80 transition hover:bg-white/10"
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

      {/* Main Viewport Area */}
      <div className="relative flex-1">
        {!showSvgMode ? (
          <div
            ref={containerRef}
            className="h-full min-h-[380px] w-full select-none"
            aria-label={`Interactive 3D hardware board model for ${board.name}`}
          />
        ) : (
          /* Clean 2D Interactive SVG Pinout Fallback */
          <div className="h-full min-h-[380px] overflow-auto bg-[#0b0d12] p-5">
            <div className="mx-auto max-w-2xl rounded-xl border border-white/10 bg-[#12151e] p-5">
              <div className="mb-4 flex items-center justify-between text-xs text-white/70">
                <span className="font-mono font-semibold text-white">{board.name} — 2D Pinout Diagram</span>
                <span className="font-mono text-[10px] text-white/50">Click any pin to inspect or wire</span>
              </div>
              <div className="grid grid-cols-3 items-start gap-3">
                <div className="space-y-1.5">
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
                        className={`flex w-full items-center justify-between rounded-md border px-2.5 py-1 text-left font-mono text-[11px] transition ${
                          isSelected
                            ? "border-[var(--accent-amber)] bg-[var(--accent-amber)]/20 text-white"
                            : isFw
                              ? "border-[var(--accent-rose)] bg-[var(--accent-rose)]/20 text-rose-200"
                              : isPhys
                                ? "border-amber-400 bg-amber-500/20 text-amber-100"
                                : isMatch
                                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                                  : "border-white/10 bg-black/40 text-white/80 hover:border-white/30"
                        }`}
                      >
                        <span className="text-[10px] text-white/45">L{pin.headerIndex}</span>
                        <span className="font-semibold">{pin.gpioId}</span>
                        <span className="text-[10px] text-white/55">{pin.silkscreen}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Central Silicon Package Representation */}
                <div className="flex h-full flex-col items-center justify-center rounded-xl border border-white/15 bg-[#191d28] p-4 text-center">
                  <div className="rounded-lg border border-white/20 bg-zinc-700/30 px-3 py-5 font-mono text-xs text-white/90">
                    {board.moduleName}
                    <div className="mt-1 text-[10px] text-white/50">{board.exactMcu}</div>
                  </div>
                  <div className="mt-4 w-full space-y-1.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-white/45">
                      {activePeripheral.name}
                    </div>
                    <div className="flex flex-wrap justify-center gap-1.5">
                      {activePeripheral.pins.map((pp) => (
                        <button
                          key={pp.id}
                          type="button"
                          onClick={() => onSelectPeripheralPin(pp.id)}
                          className="rounded border border-white/15 bg-white/5 px-2 py-1 font-mono text-[10px] text-white/85 hover:bg-white/15"
                        >
                          {pp.pinLabel}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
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
                        className={`flex w-full items-center justify-between rounded-md border px-2.5 py-1 text-left font-mono text-[11px] transition ${
                          isSelected
                            ? "border-[var(--accent-amber)] bg-[var(--accent-amber)]/20 text-white"
                            : isFw
                              ? "border-[var(--accent-rose)] bg-[var(--accent-rose)]/20 text-rose-200"
                              : isPhys
                                ? "border-amber-400 bg-amber-500/20 text-amber-100"
                                : isMatch
                                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                                  : "border-white/10 bg-black/40 text-white/80 hover:border-white/30"
                        }`}
                      >
                        <span className="text-[10px] text-white/55">{pin.silkscreen}</span>
                        <span className="font-semibold">{pin.gpioId}</span>
                        <span className="text-[10px] text-white/45">R{pin.headerIndex}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Hovered Pin Floating Callout */}
        {hoveredPin && (
          <div className="pointer-events-none absolute top-3 left-3 z-20 max-w-xs rounded-xl border border-white/15 bg-[#0f131b]/95 px-3 py-2 shadow-xl backdrop-blur-md">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
              <span>{hoveredPin.gpioId}</span>
              <span className="text-white/40">|</span>
              <span className="text-[var(--accent-amber)]">Silk: {hoveredPin.silkscreen}</span>
            </div>
            <div className="mt-0.5 text-[11px] text-white/70">
              {hoveredPin.mcuPackagePin} • {hoveredPin.voltageDomain} •{" "}
              {hoveredPin.directionCapability.replace("_", " ")}
            </div>
            {hoveredPin.specialLimitation && (
              <div className="mt-1 text-[10px] text-rose-300">{hoveredPin.specialLimitation}</div>
            )}
          </div>
        )}

        {/* Connection Mode Instruction Banner */}
        {interactionMode === "connection" && (
          <div className="pointer-events-none absolute top-3 right-3 z-20 rounded-xl border border-cyan-400/35 bg-cyan-950/85 px-3 py-2 text-[11px] text-cyan-100 backdrop-blur-md">
            <div className="flex items-center gap-1.5 font-mono font-semibold">
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
              {pendingSourcePinId
                ? "Step 2: Click a Peripheral pin on the right breakout board"
                : "Step 1: Click a Gold Pin on the MCU board"}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Color Legend + Model Authenticity Disclosure */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0d1016]/95 px-3.5 py-2 text-[10px] text-white/60">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#34d399]" /> Matched Net
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#fb7185]" /> Firmware Mismatch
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
        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-white/45">
          <Eye className="h-3 w-3" /> {board.modelDisclaimer}
        </span>
      </div>
    </div>
  );
}
