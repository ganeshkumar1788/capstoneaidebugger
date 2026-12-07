import * as THREE from "three";
import type {
  BoardComponentSpec,
  BoardPinSpec,
  DevelopmentBoardProfile,
} from "@/lib/hardware-lab/pin-metadata";

export interface BuiltComponentEntry {
  spec: BoardComponentSpec;
  mesh: THREE.Object3D;
  materials: THREE.Material[];
}

export interface BuiltPinEntry {
  pin: BoardPinSpec;
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  basePos: THREE.Vector3;
}

export function getHeaderPinWorldPosition(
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
  const sideX = pin.headerSide === "left" ? -boardW * 0.435 : boardW * 0.435;
  const usableLen = boardL * 0.84;
  const t = maxIndex <= 1 ? 0.5 : (pin.headerIndex - 1) / (maxIndex - 1);
  const z = -usableLen / 2 + t * usableLen;
  return new THREE.Vector3(sideX, 0.25, z);
}

/**
 * Generates an extruded rounded-corner FR-4 PCB substrate geometry with smooth beveled chamfer.
 */
function createRoundedBoardGeometry(
  width: number,
  thickness: number,
  length: number,
  cornerRadius = 0.14,
): THREE.ExtrudeGeometry {
  const hw = width / 2;
  const hl = length / 2;
  const r = Math.min(cornerRadius, hw * 0.35, hl * 0.35);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hl);
  shape.lineTo(hw - r, -hl);
  shape.quadraticCurveTo(hw, -hl, hw, -hl + r);
  shape.lineTo(hw, hl - r);
  shape.quadraticCurveTo(hw, hl, hw - r, hl);
  shape.lineTo(-hw + r, hl);
  shape.quadraticCurveTo(-hw, hl, -hw, hl - r);
  shape.lineTo(-hw, -hl + r);
  shape.quadraticCurveTo(-hw, -hl, -hw + r, -hl);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.06, thickness - 0.02),
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 8,
  });
  // Orient extrusion along Y axis centered at origin
  geom.rotateX(-Math.PI / 2);
  geom.center();
  return geom;
}

/**
 * Creates top PCB solder-mask + copper traces + via array + readable pin silkscreen CanvasTexture.
 */
function createPcbArtworkTexture(
  board: DevelopmentBoardProfile,
  disposables: Array<{ dispose: () => void }>,
): { colorMap: THREE.CanvasTexture; roughMap: THREE.CanvasTexture } {
  const w = 1024;
  const h = 1920;

  // Diffuse / Albedo Canvas
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  // Roughness Canvas (solder mask slightly matte, copper traces under mask slightly shinier)
  const rCanvas = document.createElement("canvas");
  rCanvas.width = 512;
  rCanvas.height = 960;
  const rCtx = rCanvas.getContext("2d");

  if (ctx && rCtx) {
    ctx.fillStyle = board.pcbColorHex;
    ctx.fillRect(0, 0, w, h);

    rCtx.fillStyle = "#b8b8b8"; // ~0.72 roughness for matte solder mask
    rCtx.fillRect(0, 0, rCanvas.width, rCanvas.height);

    // Subtle woven fiberglass / solder mask grain
    ctx.fillStyle = "rgba(255,255,255,0.018)";
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 1);
    }
    for (let x = 0; x < w; x += 6) {
      ctx.fillRect(x, 0, 1, h);
    }

    // Perimeter keep-out ground pour accent
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 4;
    ctx.strokeRect(26, 26, w - 52, h - 52);

    // Draw copper PCB traces fanning from center IC outward to header pads
    const traceTint =
      board.id === "rpi-pico-rp2040"
        ? "rgba(38, 138, 86, 0.72)"
        : board.id === "stm32f4-disc1"
          ? "rgba(42, 108, 194, 0.72)"
          : board.id === "arduino-uno-r3"
            ? "rgba(34, 132, 145, 0.72)"
            : "rgba(36, 44, 58, 0.85)";

    const leftPins = board.pins
      .filter((p) => p.headerSide === "left")
      .sort((a, b) => a.headerIndex - b.headerIndex);
    const rightPins = board.pins
      .filter((p) => p.headerSide === "right")
      .sort((a, b) => a.headerIndex - b.headerIndex);

    const drawPinSideTracesAndSilkscreen = (
      sidePins: BoardPinSpec[],
      side: "left" | "right",
    ) => {
      const count = sidePins.length;
      const startY = h * 0.08;
      const spanY = h * 0.84;

      sidePins.forEach((pin, idx) => {
        const y = count <= 1 ? h / 2 : startY + (idx / (count - 1)) * spanY;
        const padX = side === "left" ? 68 : w - 68;
        const midX = side === "left" ? w * 0.25 : w * 0.75;
        const innerX = side === "left" ? w * 0.34 : w * 0.66;

        // Subtle embossed copper trace underneath solder mask
        ctx.strokeStyle = traceTint;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(padX, y);
        ctx.lineTo(midX, y);
        ctx.lineTo(innerX, y + (side === "left" ? 18 : -18));
        ctx.stroke();

        // Shinier trace line on roughness map
        rCtx.strokeStyle = "#828282";
        rCtx.lineWidth = 4;
        rCtx.beginPath();
        rCtx.moveTo(padX / 2, y / 2);
        rCtx.lineTo(midX / 2, y / 2);
        rCtx.lineTo(innerX / 2, (y + (side === "left" ? 18 : -18)) / 2);
        rCtx.stroke();

        // Through-hole via dot along trace
        ctx.fillStyle = "#c9a449";
        ctx.beginPath();
        ctx.arc(midX - (side === "left" ? 16 : -16), y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#090b0f";
        ctx.beginPath();
        ctx.arc(midX - (side === "left" ? 16 : -16), y, 2.5, 0, Math.PI * 2);
        ctx.fill();

        // White PCB silkscreen pin label beside each header pad
        ctx.fillStyle = "rgba(241, 245, 249, 0.94)";
        ctx.font = "bold 26px monospace";
        ctx.textAlign = side === "left" ? "left" : "right";
        ctx.textBaseline = "middle";
        const labelX = side === "left" ? 102 : w - 102;
        ctx.fillText(pin.silkscreen, labelX, y);
      });
    };

    drawPinSideTracesAndSilkscreen(leftPins, "left");
    drawPinSideTracesAndSilkscreen(rightPins, "right");

    // Silkscreen board identification markings
    ctx.fillStyle = "rgba(241, 245, 249, 0.88)";
    ctx.font = "bold 30px monospace";
    ctx.textAlign = "center";
    if (board.id === "esp32-devkitc-v4") {
      ctx.fillText("ESP32-DEVKITC V4", w / 2, h * 0.565);
      ctx.font = "bold 20px monospace";
      ctx.fillStyle = "rgba(226, 232, 240, 0.72)";
      ctx.fillText("ESPRESSIF REFERENCE", w / 2, h * 0.585);
      ctx.fillText("EN (SW1)", w * 0.28, h * 0.835);
      ctx.fillText("BOOT (SW2)", w * 0.72, h * 0.835);
      ctx.fillText("PWR", w * 0.3, h * 0.935);
      ctx.fillText("U2 CP2102", w / 2, h * 0.735);
      ctx.fillText("U3 AMS1117", w * 0.3, h * 0.645);
    } else {
      ctx.fillText(board.name.toUpperCase(), w / 2, h * 0.82);
    }
  }

  const colorMap = new THREE.CanvasTexture(canvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = 4;

  const roughMap = new THREE.CanvasTexture(rCanvas);
  roughMap.anisotropy = 4;

  disposables.push(colorMap, roughMap);
  return { colorMap, roughMap };
}

/**
 * Generates laser-etched brushed nickel-silver metallic lid texture for RF Shield Can.
 */
function createRfShieldTexture(disposables: Array<{ dispose: () => void }>): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, "#bfc5d2");
    grad.addColorStop(0.5, "#d2d7e2");
    grad.addColorStop(1, "#aeb5c4");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Horizontal brushed metal lines
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    for (let y = 0; y < 512; y += 3) {
      if (y % 6 === 0) ctx.fillRect(0, y, 512, 1);
    }

    // Stamped recessed perimeter seam
    ctx.strokeStyle = "rgba(35,40,52,0.4)";
    ctx.lineWidth = 6;
    ctx.strokeRect(20, 20, 472, 472);

    // Laser-etched module typography
    ctx.fillStyle = "rgba(26,30,38,0.82)";
    ctx.textAlign = "center";
    ctx.font = "bold 40px sans-serif";
    ctx.fillText("ESPRESSIF", 256, 170);
    ctx.font = "bold 32px monospace";
    ctx.fillText("ESP32-WROOM-32", 256, 232);
    ctx.font = "22px monospace";
    ctx.fillStyle = "rgba(35,40,50,0.68)";
    ctx.fillText("Wi-Fi + BT / BLE", 256, 280);
    ctx.fillText("FCC / CE / IC MODEL", 256, 360);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  disposables.push(tex);
  return tex;
}

/**
 * Generates dark epoxy IC laser marking texture with Pin-1 orientation marker dot.
 */
function createIcTexture(
  line1: string,
  line2: string,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#16181f";
    ctx.fillRect(0, 0, 256, 256);

    // Subtle Pin-1 engraved circle
    ctx.fillStyle = "#3f4656";
    ctx.beginPath();
    ctx.arc(38, 38, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#cfd5e3";
    ctx.font = "bold 24px monospace";
    ctx.textAlign = "center";
    ctx.fillText(line1, 128, 118);
    ctx.font = "20px monospace";
    ctx.fillStyle = "#949db0";
    ctx.fillText(line2, 128, 152);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function addComponentGroup(
  comp: BoardComponentSpec,
  group: THREE.Group,
  mats: THREE.Material[],
  boardGroup: THREE.Group,
  entries: BuiltComponentEntry[],
) {
  group.position.set(comp.position[0], comp.position[1], comp.position[2]);
  group.userData = { kind: "component", id: comp.id };
  boardGroup.add(group);
  entries.push({ spec: comp, mesh: group, materials: mats });
}

export function buildDetailedBoardScene(
  board: DevelopmentBoardProfile,
  boardGroup: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
): {
  componentEntries: BuiltComponentEntry[];
  pinEntries: BuiltPinEntry[];
} {
  const componentEntries: BuiltComponentEntry[] = [];
  const pinEntries: BuiltPinEntry[] = [];

  // Shared PBR metallic & insulator materials
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd9b24c,
    metalness: 0.92,
    roughness: 0.22,
  });
  const solderMat = new THREE.MeshStandardMaterial({
    color: 0xcbd2dd,
    metalness: 0.88,
    roughness: 0.26,
  });
  const nylonBlackMat = new THREE.MeshStandardMaterial({
    color: 0x111319,
    metalness: 0.08,
    roughness: 0.78,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xd19449,
    metalness: 0.9,
    roughness: 0.24,
  });
  const ceramicBodyMat = new THREE.MeshStandardMaterial({
    color: 0x9b7e5c,
    metalness: 0.05,
    roughness: 0.55,
  });
  const resistorBlackMat = new THREE.MeshStandardMaterial({
    color: 0x181a21,
    metalness: 0.08,
    roughness: 0.65,
  });
  disposables.push(
    goldMat,
    solderMat,
    nylonBlackMat,
    copperMat,
    ceramicBodyMat,
    resistorBlackMat,
  );

  // 1. Build Primary Rounded FR-4 PCB with silkscreen traces + mounting holes
  const pcbSpec =
    board.components.find(
      (c) =>
        c.id === "pcb" ||
        c.id === "stm32-pcb" ||
        c.id === "pico-pcb" ||
        c.id === "uno-pcb",
    ) ?? board.components[0]!;

  const { colorMap: pcbColorMap, roughMap: pcbRoughMap } = createPcbArtworkTexture(
    board,
    disposables,
  );
  const pcbGeom = createRoundedBoardGeometry(
    pcbSpec.size[0],
    pcbSpec.size[1],
    pcbSpec.size[2],
    board.id === "rpi-pico-rp2040" ? 0.06 : 0.14,
  );
  const pcbEdgeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(board.pcbColorHex),
    metalness: 0.15,
    roughness: 0.72,
  });
  const pcbTopMat = new THREE.MeshStandardMaterial({
    map: pcbColorMap,
    roughnessMap: pcbRoughMap,
    metalness: 0.16,
    roughness: 0.68,
  });
  disposables.push(pcbGeom, pcbEdgeMat, pcbTopMat);

  const pcbGroup = new THREE.Group();
  const pcbMesh = new THREE.Mesh(pcbGeom, pcbEdgeMat);
  pcbMesh.castShadow = true;
  pcbMesh.receiveShadow = true;
  pcbMesh.userData = { kind: "component", id: pcbSpec.id };
  pcbGroup.add(pcbMesh);

  // Also lay a crisp top silkscreen decal plane flush over extruded PCB top face for exact UV orientation
  const silkPlaneGeom = new THREE.PlaneGeometry(pcbSpec.size[0] - 0.04, pcbSpec.size[2] - 0.04);
  silkPlaneGeom.rotateX(-Math.PI / 2);
  const silkPlaneMesh = new THREE.Mesh(silkPlaneGeom, pcbTopMat);
  silkPlaneMesh.position.y = pcbSpec.size[1] / 2 + 0.008;
  silkPlaneMesh.receiveShadow = true;
  silkPlaneMesh.userData = { kind: "component", id: pcbSpec.id };
  pcbGroup.add(silkPlaneMesh);
  disposables.push(silkPlaneGeom);

  // Brass ENIG mounting holes at corners + dark drill through-holes
  const cx = pcbSpec.size[0] * 0.415;
  const cz = pcbSpec.size[2] * 0.455;
  const ringGeom = new THREE.RingGeometry(0.065, 0.125, 20);
  ringGeom.rotateX(-Math.PI / 2);
  const boreGeom = new THREE.CylinderGeometry(0.065, 0.065, pcbSpec.size[1] + 0.03, 16);
  const boreMat = new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.95 });
  disposables.push(ringGeom, boreGeom, boreMat);

  const holeCorners: Array<[number, number]> = [
    [-cx, -cz],
    [cx, -cz],
    [-cx, cz],
    [cx, cz],
  ];
  for (const [hx, hz] of holeCorners) {
    const pad = new THREE.Mesh(ringGeom, goldMat);
    pad.position.set(hx, pcbSpec.size[1] / 2 + 0.011, hz);
    pcbGroup.add(pad);
    const bore = new THREE.Mesh(boreGeom, boreMat);
    bore.position.set(hx, 0, hz);
    pcbGroup.add(bore);
  }

  addComponentGroup(pcbSpec, pcbGroup, [pcbEdgeMat, pcbTopMat], boardGroup, componentEntries);

  // 2. Build Multi-Part Detailed Components per Board
  for (const comp of board.components) {
    if (comp.id === pcbSpec.id) continue;

    if (comp.id === "esp32-module") {
      // ESP32-WROOM-32 Sub-PCB with 38 castellated gold solder edge half-moons
      const modGroup = new THREE.Group();
      const modMat = new THREE.MeshStandardMaterial({
        color: 0x162229,
        metalness: 0.22,
        roughness: 0.62,
      });
      const modGeom = new THREE.BoxGeometry(comp.size[0], comp.size[1], comp.size[2]);
      disposables.push(modMat, modGeom);
      const modBody = new THREE.Mesh(modGeom, modMat);
      modBody.castShadow = true;
      modBody.receiveShadow = true;
      modGroup.add(modBody);

      // Gold castellated half-pad fillets along left/right edges (14 each) & bottom edge (10)
      const castPadGeom = new THREE.BoxGeometry(0.075, comp.size[1] + 0.015, 0.065);
      const solderDropGeom = new THREE.SphereGeometry(0.04, 8, 8);
      disposables.push(castPadGeom, solderDropGeom);

      for (let i = 0; i < 14; i++) {
        const tz = -comp.size[2] * 0.14 + i * 0.14;
        for (const sx of [-comp.size[0] / 2, comp.size[0] / 2]) {
          const pad = new THREE.Mesh(castPadGeom, goldMat);
          pad.position.set(sx, -0.01, tz);
          modGroup.add(pad);
          const fillet = new THREE.Mesh(solderDropGeom, solderMat);
          fillet.scale.set(1.1, 0.65, 1.0);
          fillet.position.set(sx + (sx < 0 ? -0.025 : 0.025), -comp.size[1] * 0.35, tz);
          modGroup.add(fillet);
        }
      }
      for (let i = 0; i < 10; i++) {
        const tx = -comp.size[0] * 0.36 + i * (comp.size[0] * 0.08);
        const pad = new THREE.Mesh(castPadGeom, goldMat);
        pad.position.set(tx, -0.01, comp.size[2] / 2);
        modGroup.add(pad);
      }

      addComponentGroup(comp, modGroup, [modMat], boardGroup, componentEntries);
      continue;
    }

    if (comp.id === "rf-shield") {
      // Stamped brushed metallic EMI shield can with chamfered top lid & laser-etched Espressif markings
      const shieldGroup = new THREE.Group();
      const rfTex = createRfShieldTexture(disposables);
      const wallMat = new THREE.MeshStandardMaterial({
        color: 0xb9c0cd,
        metalness: 0.9,
        roughness: 0.24,
      });
      const lidMat = new THREE.MeshStandardMaterial({
        map: rfTex,
        metalness: 0.88,
        roughness: 0.22,
      });
      disposables.push(wallMat, lidMat);

      const wallGeom = new THREE.BoxGeometry(comp.size[0], comp.size[1] * 0.82, comp.size[2]);
      const lidGeom = new THREE.BoxGeometry(
        comp.size[0] * 0.92,
        comp.size[1] * 0.22,
        comp.size[2] * 0.92,
      );
      disposables.push(wallGeom, lidGeom);

      const wallMesh = new THREE.Mesh(wallGeom, wallMat);
      wallMesh.position.y = -0.02;
      wallMesh.castShadow = true;
      shieldGroup.add(wallMesh);

      const lidMesh = new THREE.Mesh(lidGeom, [
        wallMat,
        wallMat,
        lidMat,
        wallMat,
        wallMat,
        wallMat,
      ]);
      lidMesh.position.y = comp.size[1] * 0.42;
      lidMesh.castShadow = true;
      shieldGroup.add(lidMesh);

      addComponentGroup(comp, shieldGroup, [wallMat, lidMat], boardGroup, componentEntries);
      continue;
    }

    if (comp.id === "antenna") {
      // Exposed fiberglass antenna section + genuine 2.4 GHz serpentine Inverted-F copper meander trace
      const antGroup = new THREE.Group();
      const fibMat = new THREE.MeshStandardMaterial({
        color: 0x26292d,
        metalness: 0.1,
        roughness: 0.78,
      });
      const fibGeom = new THREE.BoxGeometry(comp.size[0], 0.04, comp.size[2]);
      disposables.push(fibMat, fibGeom);
      const fibMesh = new THREE.Mesh(fibGeom, fibMat);
      antGroup.add(fibMesh);

      // Copper meander serpentine path
      const segs: Array<[number, number, number, number]> = [
        [-0.55, 0.05, 0.05, 0.42],
        [-0.45, -0.14, 0.25, 0.05],
        [-0.35, 0.05, 0.05, 0.42],
        [-0.22, 0.23, 0.3, 0.05],
        [-0.09, 0.05, 0.05, 0.42],
        [0.04, -0.14, 0.3, 0.05],
        [0.17, 0.05, 0.05, 0.42],
        [0.3, 0.23, 0.3, 0.05],
        [0.43, 0.05, 0.05, 0.42],
      ];
      for (const [sx, sz, sw, sl] of segs) {
        const segGeom = new THREE.BoxGeometry(sw, 0.025, sl);
        disposables.push(segGeom);
        const segMesh = new THREE.Mesh(segGeom, copperMat);
        segMesh.position.set(sx, 0.028, sz);
        antGroup.add(segMesh);
      }

      addComponentGroup(comp, antGroup, [fibMat, copperMat], boardGroup, componentEntries);
      continue;
    }

    if (comp.id === "usb-port") {
      // Multi-part Micro-USB (or USB-B on Uno): brushed steel shell, internal hollow tongue, gold fingers, solder anchors
      const usbGroup = new THREE.Group();
      const steelMat = new THREE.MeshStandardMaterial({
        color: 0xbec5d1,
        metalness: 0.92,
        roughness: 0.2,
      });
      const cavityMat = new THREE.MeshStandardMaterial({
        color: 0x090a0e,
        roughness: 0.9,
      });
      disposables.push(steelMat, cavityMat);

      const shellTop = new THREE.Mesh(new THREE.BoxGeometry(comp.size[0], 0.045, comp.size[2]), steelMat);
      shellTop.position.y = comp.size[1] * 0.42;
      const shellBottom = new THREE.Mesh(new THREE.BoxGeometry(comp.size[0], 0.04, comp.size[2]), steelMat);
      shellBottom.position.y = -comp.size[1] * 0.42;
      const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.045, comp.size[1] * 0.85, comp.size[2]), steelMat);
      wallL.position.x = -comp.size[0] * 0.47;
      const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.045, comp.size[1] * 0.85, comp.size[2]), steelMat);
      wallR.position.x = comp.size[0] * 0.47;
      const cavity = new THREE.Mesh(
        new THREE.BoxGeometry(comp.size[0] * 0.86, comp.size[1] * 0.74, comp.size[2] * 0.92),
        cavityMat,
      );
      const tongue = new THREE.Mesh(
        new THREE.BoxGeometry(comp.size[0] * 0.62, 0.045, comp.size[2] * 0.72),
        nylonBlackMat,
      );
      tongue.position.set(0, 0.01, comp.size[2] * 0.08);
      disposables.push(
        shellTop.geometry,
        shellBottom.geometry,
        wallL.geometry,
        wallR.geometry,
        cavity.geometry,
        tongue.geometry,
      );

      usbGroup.add(shellTop, shellBottom, wallL, wallR, cavity, tongue);

      // 5 gold contacts on tongue + 2 structural side mounting solder fillets
      for (let i = -2; i <= 2; i++) {
        const contact = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 0.24), goldMat);
        contact.position.set(i * 0.085, 0.036, 0.05);
        disposables.push(contact.geometry);
        usbGroup.add(contact);
      }
      for (const sx of [-comp.size[0] * 0.51, comp.size[0] * 0.51]) {
        const lug = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.18), solderMat);
        lug.position.set(sx, -comp.size[1] * 0.35, -0.05);
        disposables.push(lug.geometry);
        usbGroup.add(lug);
      }

      addComponentGroup(comp, usbGroup, [steelMat, cavityMat], boardGroup, componentEntries);
      continue;
    }

    if (comp.id === "vreg") {
      // Authentic SOT-223 AMS1117-3.3 Voltage Regulator: copper thermal tab + epoxy body + 3 gull-wing leads
      const vGroup = new THREE.Group();
      const icTex = createIcTexture("AMS1117", "3.3V LDO", disposables);
      const bodyMat = new THREE.MeshStandardMaterial({
        map: icTex,
        metalness: 0.14,
        roughness: 0.58,
      });
      const bodyGeom = new THREE.BoxGeometry(comp.size[0] * 0.72, comp.size[1] * 0.75, comp.size[2]);
      const tabGeom = new THREE.BoxGeometry(comp.size[0] * 0.42, 0.045, comp.size[2] * 0.62);
      const leadGeom = new THREE.BoxGeometry(0.08, 0.045, 0.15);
      disposables.push(bodyMat, bodyGeom, tabGeom, leadGeom);

      const body = new THREE.Mesh(bodyGeom, bodyMat);
      body.castShadow = true;
      vGroup.add(body);

      const tab = new THREE.Mesh(tabGeom, solderMat);
      tab.position.set(-comp.size[0] * 0.38, -0.03, 0);
      vGroup.add(tab);

      for (const lz of [-0.11, 0, 0.11]) {
        const lead = new THREE.Mesh(leadGeom, solderMat);
        lead.position.set(comp.size[0] * 0.42, -0.045, lz);
        lead.rotation.y = Math.PI / 2;
        vGroup.add(lead);
      }

      addComponentGroup(comp, vGroup, [bodyMat, solderMat], boardGroup, componentEntries);
      continue;
    }

    if (comp.id === "usb-uart" || comp.id === "stm32-ic" || comp.id === "rp2040-ic" || comp.id === "avr-ic") {
      const icGroup = new THREE.Group();
      const label =
        comp.id === "usb-uart"
          ? ["SILABS", "CP2102N"]
          : comp.id === "stm32-ic"
            ? ["STM32F407", "VGT6"]
            : comp.id === "rp2040-ic"
              ? ["RP2040", "B2"]
              : ["ATMEGA", "328P-PU"];
      const icTex = createIcTexture(label[0]!, label[1]!, disposables);
      const icMat = new THREE.MeshStandardMaterial({
        map: icTex,
        metalness: 0.16,
        roughness: 0.52,
      });
      const icGeom = new THREE.BoxGeometry(comp.size[0], comp.size[1], comp.size[2]);
      disposables.push(icMat, icGeom);
      const icMesh = new THREE.Mesh(icGeom, icMat);
      icMesh.castShadow = true;
      icGroup.add(icMesh);

      // Perimeter leads/lands (DIP for AVR, QFP/QFN pins for STM32/CP2102/RP2040)
      const leadsPerSide = comp.id === "stm32-ic" ? 12 : comp.id === "avr-ic" ? 14 : 7;
      const leadGeom = new THREE.BoxGeometry(0.035, 0.035, 0.08);
      disposables.push(leadGeom);
      for (let i = 0; i < leadsPerSide; i++) {
        const frac = (i / Math.max(1, leadsPerSide - 1) - 0.5) * 0.84;
        for (const sideX of [-comp.size[0] * 0.52, comp.size[0] * 0.52]) {
          const pin = new THREE.Mesh(leadGeom, solderMat);
          pin.rotation.y = Math.PI / 2;
          pin.position.set(sideX, -comp.size[1] * 0.3, frac * comp.size[2]);
          icGroup.add(pin);
        }
        if (comp.id !== "avr-ic") {
          for (const sideZ of [-comp.size[2] * 0.52, comp.size[2] * 0.52]) {
            const pin = new THREE.Mesh(leadGeom, solderMat);
            pin.position.set(frac * comp.size[0], -comp.size[1] * 0.3, sideZ);
            icGroup.add(pin);
          }
        }
      }

      addComponentGroup(comp, icGroup, [icMat], boardGroup, componentEntries);
      continue;
    }

    if (comp.id === "btn-en" || comp.id === "btn-boot") {
      // Tactile Pushbutton: stamped stainless retaining cap + black base + cylindrical actuator plunger + gull-wing feet
      const btnGroup = new THREE.Group();
      const baseGeom = new THREE.BoxGeometry(comp.size[0], comp.size[1] * 0.55, comp.size[2]);
      const collarGeom = new THREE.BoxGeometry(comp.size[0] * 0.92, 0.03, comp.size[2] * 0.92);
      const plungerGeom = new THREE.CylinderGeometry(0.085, 0.09, 0.09, 16);
      const metalCapMat = new THREE.MeshStandardMaterial({
        color: 0xc2c8d4,
        metalness: 0.88,
        roughness: 0.25,
      });
      disposables.push(baseGeom, collarGeom, plungerGeom, metalCapMat);

      const base = new THREE.Mesh(baseGeom, nylonBlackMat);
      base.position.y = -0.02;
      const collar = new THREE.Mesh(collarGeom, metalCapMat);
      collar.position.y = 0.035;
      const plunger = new THREE.Mesh(plungerGeom, nylonBlackMat);
      plunger.position.y = 0.075;
      btnGroup.add(base, collar, plunger);

      for (const sx of [-comp.size[0] * 0.52, comp.size[0] * 0.52]) {
        for (const sz of [-comp.size[2] * 0.32, comp.size[2] * 0.32]) {
          const foot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.05), solderMat);
          foot.position.set(sx, -0.05, sz);
          disposables.push(foot.geometry);
          btnGroup.add(foot);
        }
      }

      addComponentGroup(comp, btnGroup, [metalCapMat, nylonBlackMat], boardGroup, componentEntries);
      continue;
    }

    if (comp.id === "led-pwr" || comp.id === "led-status") {
      // 0603 SMD LED package with white carrier + translucent lens dome + tiny die glow
      const ledGroup = new THREE.Group();
      const carrierGeom = new THREE.BoxGeometry(comp.size[0], 0.035, comp.size[2]);
      const carrierMat = new THREE.MeshStandardMaterial({ color: 0xdfe3ec, roughness: 0.45 });
      const lensGeom = new THREE.BoxGeometry(comp.size[0] * 0.65, 0.055, comp.size[2] * 0.78);
      const lensMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(comp.colorHex),
        emissive: comp.id === "led-pwr" ? new THREE.Color(0xdc2626) : new THREE.Color(0x000000),
        emissiveIntensity: comp.id === "led-pwr" ? 0.55 : 0,
        transparent: true,
        opacity: 0.85,
        roughness: 0.15,
      });
      disposables.push(carrierGeom, carrierMat, lensGeom, lensMat);

      const carrier = new THREE.Mesh(carrierGeom, carrierMat);
      const lens = new THREE.Mesh(lensGeom, lensMat);
      lens.position.y = 0.038;
      ledGroup.add(carrier, lens);

      addComponentGroup(comp, ledGroup, [lensMat, carrierMat], boardGroup, componentEntries);
      continue;
    }

    if (comp.id === "caps" || comp.id === "resistors") {
      // Realistic array of 0603/0805 SMD MLCC capacitors or thick-film resistors with silver end caps
      const smdGroup = new THREE.Group();
      const isCap = comp.id === "caps";
      const bodyMat = isCap ? ceramicBodyMat : resistorBlackMat;
      const bodyGeom = new THREE.BoxGeometry(0.11, 0.06, 0.075);
      const capGeom = new THREE.BoxGeometry(0.03, 0.064, 0.078);
      disposables.push(bodyGeom, capGeom);

      const offsets = isCap
        ? [
            [-0.22, 0.0, -0.15],
            [-0.22, 0.0, 0.15],
            [0.18, 0.0, -0.05],
          ]
        : [
            [-0.14, 0.0, -0.1],
            [-0.14, 0.0, 0.08],
            [0.12, 0.0, -0.1],
            [0.12, 0.0, 0.08],
          ];

      for (const [ox, oy, oz] of offsets) {
        const sub = new THREE.Group();
        sub.position.set(ox!, oy!, oz!);
        const body = new THREE.Mesh(bodyGeom, bodyMat);
        const capL = new THREE.Mesh(capGeom, solderMat);
        capL.position.x = -0.055;
        const capR = new THREE.Mesh(capGeom, solderMat);
        capR.position.x = 0.055;
        sub.add(body, capL, capR);
        smdGroup.add(sub);
      }

      addComponentGroup(comp, smdGroup, [bodyMat], boardGroup, componentEntries);
      continue;
    }

    if (comp.id === "headers") {
      // Represented cleanly via actual 3D header strips + selectable pins built below
      const hdrAnchor = new THREE.Group();
      const markerMat = new THREE.MeshStandardMaterial({
        color: 0x101218,
        roughness: 0.78,
      });
      disposables.push(markerMat);
      addComponentGroup(comp, hdrAnchor, [markerMat], boardGroup, componentEntries);
      continue;
    }

    // Crystal / generic IC / fallback component
    const genGroup = new THREE.Group();
    const genMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(comp.colorHex),
      metalness: comp.metalness,
      roughness: comp.roughness,
      transparent: Boolean(comp.isConceptual),
      opacity: comp.isConceptual ? 0.72 : 1,
    });
    const genGeom = new THREE.BoxGeometry(comp.size[0], comp.size[1], comp.size[2]);
    disposables.push(genMat, genGeom);
    const mesh = new THREE.Mesh(genGeom, genMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    genGroup.add(mesh);
    addComponentGroup(comp, genGroup, [genMat], boardGroup, componentEntries);
  }

  // 3. Detailed Black Molded Header Strips + Individual Metallic Square Pins + Top/Bottom Solder Fillets
  const [boardW, boardH, boardL] = board.boardDimensionsMm;
  const sidePinCounts = {
    left: board.pins.filter((p) => p.headerSide === "left").length,
    right: board.pins.filter((p) => p.headerSide === "right").length,
  };

  for (const side of ["left", "right"] as const) {
    if (sidePinCounts[side] === 0) continue;
    const sideX = side === "left" ? -boardW * 0.435 : boardW * 0.435;
    const stripGeom = new THREE.BoxGeometry(0.24, 0.15, boardL * 0.89);
    const stripMesh = new THREE.Mesh(stripGeom, nylonBlackMat);
    stripMesh.position.set(sideX, boardH / 2 + 0.08, 0);
    stripMesh.castShadow = true;
    stripMesh.receiveShadow = true;
    boardGroup.add(stripMesh);
    disposables.push(stripGeom);
  }

  // Realistic 0.64mm-style chamfered square gold post + solder fillet cone + bottom protruding pin tip
  const squarePostGeom = new THREE.BoxGeometry(0.068, 0.34, 0.068);
  const bottomTipGeom = new THREE.BoxGeometry(0.062, 0.24, 0.062);
  const padWasherGeom = new THREE.CylinderGeometry(0.085, 0.085, 0.02, 12);
  const filletConeGeom = new THREE.ConeGeometry(0.072, 0.065, 12);
  const hitTargetGeom = new THREE.CylinderGeometry(0.115, 0.115, 0.44, 10);
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  disposables.push(
    squarePostGeom,
    bottomTipGeom,
    padWasherGeom,
    filletConeGeom,
    hitTargetGeom,
    hitMat,
  );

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
              : 0xd9b24c;

    const pinMat = new THREE.MeshStandardMaterial({
      color: baseColor,
      metalness: 0.88,
      roughness: 0.22,
    });
    disposables.push(pinMat);

    // Selectable top metallic pin head / post
    const pinMesh = new THREE.Mesh(squarePostGeom, pinMat);
    pinMesh.position.set(worldPos.x, worldPos.y + 0.04, worldPos.z);
    pinMesh.castShadow = true;
    pinMesh.userData = { kind: "pin", id: pin.id, baseColor };

    // ENIG pad & solder fillet underneath header
    const padWasher = new THREE.Mesh(padWasherGeom, goldMat);
    padWasher.position.set(0, -0.19, 0);
    pinMesh.add(padWasher);

    // Protruding pin tail + domed solder joint below PCB bottom
    const bottomTip = new THREE.Mesh(bottomTipGeom, pinMat);
    bottomTip.position.set(0, -0.31, 0);
    pinMesh.add(bottomTip);

    const bottomFillet = new THREE.Mesh(filletConeGeom, solderMat);
    bottomFillet.rotation.x = Math.PI;
    bottomFillet.position.set(0, -0.27, 0);
    pinMesh.add(bottomFillet);

    // Invisible forgiving cylinder hit volume for smooth raycasting
    const hitProxy = new THREE.Mesh(hitTargetGeom, hitMat);
    hitProxy.userData = { kind: "pin", id: pin.id };
    pinMesh.add(hitProxy);

    boardGroup.add(pinMesh);
    pinEntries.push({
      pin,
      mesh: pinMesh,
      material: pinMat,
      basePos: worldPos.clone(),
    });
  }

  return { componentEntries, pinEntries };
}
