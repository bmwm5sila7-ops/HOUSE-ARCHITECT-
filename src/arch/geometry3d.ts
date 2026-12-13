import * as THREE from 'three';
import {
  PLINTH_HEIGHT,
  SLAB_THICKNESS,
  getFloorElevation,
  getFloorHeight,
  getFootprintBounds,
  getWallAngle,
  getWallLength,
} from './geometryHelpers';
import type { ProceduralMaterialLibrary } from './textures';
import type {
  ArchElement,
  HouseProject,
  Opening,
  Room,
  SelectedObject,
  Wall,
} from './types';

function tagSelectable(obj: THREE.Object3D, kind: NonNullable<SelectedObject>['kind'], id: string) {
  obj.userData.selectKind = kind;
  obj.userData.selectId = id;
  obj.traverse((child) => {
    child.userData.selectKind = kind;
    child.userData.selectId = id;
  });
}

/**
 * Builds a wall mesh with true extruded rectangular cutouts for doors & windows,
 * plus multi-part door/window frames, sills, glass panes, and handles.
 */
function buildWallWithOpenings(
  wall: Wall,
  openings: Opening[],
  baseY: number,
  matLib: ProceduralMaterialLibrary,
  project: HouseProject,
  isSelected: boolean,
  highlightLineMat: THREE.LineBasicMaterial
): THREE.Group {
  const group = new THREE.Group();
  const len = getWallLength(wall);
  if (len < 0.1) return group;

  const angle = getWallAngle(wall);
  group.position.set(wall.x1, baseY, wall.z1);
  group.rotation.y = -angle;

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(len, 0);
  shape.lineTo(len, wall.height);
  shape.lineTo(0, wall.height);
  shape.closePath();

  const validOpenings: Opening[] = [];
  for (const op of openings) {
    const xStart = Math.max(0.05, op.offset - op.width / 2);
    const xEnd = Math.min(len - 0.05, op.offset + op.width / 2);
    const yStart = Math.max(0, op.sillHeight);
    const yEnd = Math.min(wall.height - 0.05, op.sillHeight + op.height);
    if (xEnd - xStart > 0.2 && yEnd - yStart > 0.2) {
      const hole = new THREE.Path();
      hole.moveTo(xStart, yStart);
      hole.lineTo(xEnd, yStart);
      hole.lineTo(xEnd, yEnd);
      hole.lineTo(xStart, yEnd);
      hole.closePath();
      shape.holes.push(hole);
      validOpenings.push(op);
    }
  }

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: wall.thickness,
    bevelEnabled: false,
    steps: 1,
  });
  // Center extrusion thickness along local Z
  extrudeGeo.translate(0, 0, -wall.thickness / 2);

  const wallMat = wall.isExterior
    ? matLib.walls[project.exteriorWallMaterial]
    : matLib.interiorWall;
  const wallMesh = new THREE.Mesh(extrudeGeo, wallMat);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  tagSelectable(wallMesh, 'wall', wall.id);
  group.add(wallMesh);

  // Build detailed 3D frames & glazing for each opening
  for (const op of validOpenings) {
    const opGroup = new THREE.Group();
    opGroup.position.set(op.offset, op.sillHeight, 0);

    const frameDepth = wall.thickness + 0.04;
    const frameThick = 0.055;
    const w = op.width;
    const h = op.height;

    const frameMat = op.type === 'door' ? matLib.frameWood : matLib.frameDark;

    // Left, right, top jambs
    const leftJamb = new THREE.Mesh(
      new THREE.BoxGeometry(frameThick, h, frameDepth),
      frameMat
    );
    leftJamb.position.set(-w / 2 + frameThick / 2, h / 2, 0);
    leftJamb.castShadow = true;

    const rightJamb = new THREE.Mesh(
      new THREE.BoxGeometry(frameThick, h, frameDepth),
      frameMat
    );
    rightJamb.position.set(w / 2 - frameThick / 2, h / 2, 0);
    rightJamb.castShadow = true;

    const topJamb = new THREE.Mesh(
      new THREE.BoxGeometry(w, frameThick, frameDepth),
      frameMat
    );
    topJamb.position.set(0, h - frameThick / 2, 0);
    topJamb.castShadow = true;

    opGroup.add(leftJamb, rightJamb, topJamb);

    if (op.type === 'window') {
      // Bottom frame & exterior sill
      const bottomJamb = new THREE.Mesh(
        new THREE.BoxGeometry(w, frameThick, frameDepth),
        frameMat
      );
      bottomJamb.position.set(0, frameThick / 2, 0);

      const sill = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.12, 0.04, wall.thickness + 0.14),
        matLib.plinth
      );
      sill.position.set(0, -0.015, 0);
      sill.castShadow = true;

      // Center mullion if wide window
      if (w >= 1.2) {
        const mullion = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, h - frameThick * 2, frameDepth * 0.65),
          frameMat
        );
        mullion.position.set(0, h / 2, 0);
        opGroup.add(mullion);
      }

      const glassPane = new THREE.Mesh(
        new THREE.BoxGeometry(w - frameThick * 2, h - frameThick * 2, 0.025),
        matLib.glass
      );
      glassPane.position.set(0, h / 2, 0);
      glassPane.renderOrder = 2;

      opGroup.add(bottomJamb, sill, glassPane);
    } else {
      // Door leaf slightly ajar (20 deg) so interior spatial depth reads cleanly
      const leafW = w - frameThick * 2;
      const leafH = h - frameThick;
      const pivotGroup = new THREE.Group();
      const hingeX = op.swingDirection === 'left' ? -leafW / 2 : leafW / 2;
      pivotGroup.position.set(hingeX, 0, 0);
      pivotGroup.rotation.y = op.swingDirection === 'left' ? 0.28 : -0.28;

      const leafMesh = new THREE.Mesh(
        new THREE.BoxGeometry(leafW, leafH, 0.045),
        matLib.doorLeaf
      );
      leafMesh.position.set(op.swingDirection === 'left' ? leafW / 2 : -leafW / 2, leafH / 2, 0);
      leafMesh.castShadow = true;

      const handleMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.025, 0.08),
        matLib.metalTrim
      );
      handleMesh.position.set(
        op.swingDirection === 'left' ? leafW - 0.12 : -(leafW - 0.12),
        1.0,
        0
      );

      pivotGroup.add(leafMesh, handleMesh);
      opGroup.add(pivotGroup);
    }

    tagSelectable(opGroup, 'opening', op.id);
    group.add(opGroup);
  }

  if (isSelected) {
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(len + 0.04, wall.height + 0.04, wall.thickness + 0.04)),
      highlightLineMat
    );
    outline.position.set(len / 2, wall.height / 2, 0);
    group.add(outline);
  }

  return group;
}

/**
 * Builds a room floor slab with calibrated material and optional selection highlight.
 */
function buildRoomFloor(
  room: Room,
  baseY: number,
  matLib: ProceduralMaterialLibrary,
  isSelected: boolean,
  highlightLineMat: THREE.LineBasicMaterial
): THREE.Group {
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(room.width, 0.04, room.depth);
  const mesh = new THREE.Mesh(geo, matLib.floors[room.floorMaterial]);
  mesh.position.set(room.x + room.width / 2, baseY + 0.021, room.z + room.depth / 2);
  mesh.receiveShadow = true;
  tagSelectable(mesh, 'room', room.id);
  group.add(mesh);

  if (isSelected) {
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(room.width + 0.04, 0.08, room.depth + 0.04)),
      highlightLineMat
    );
    outline.position.copy(mesh.position);
    group.add(outline);
  }

  return group;
}

/**
 * Builds composite architectural elements: staircase, balcony, column.
 */
function buildArchElement(
  el: ArchElement,
  project: HouseProject,
  matLib: ProceduralMaterialLibrary,
  isSelected: boolean,
  highlightLineMat: THREE.LineBasicMaterial
): THREE.Group {
  const group = new THREE.Group();
  const baseY = getFloorElevation(project, el.floor);

  if (el.type === 'column') {
    const h = getFloorHeight(project, el.floor);
    const colGroup = new THREE.Group();
    colGroup.position.set(el.x, baseY, el.z);

    const basePlinth = new THREE.Mesh(
      new THREE.BoxGeometry(el.width + 0.08, 0.14, el.depth + 0.08),
      matLib.plinth
    );
    basePlinth.position.y = 0.07;
    basePlinth.castShadow = true;

    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(el.width, h - 0.24, el.depth),
      matLib.walls.stucco
    );
    shaft.position.y = 0.14 + (h - 0.24) / 2;
    shaft.castShadow = true;
    shaft.receiveShadow = true;

    const capital = new THREE.Mesh(
      new THREE.BoxGeometry(el.width + 0.08, 0.1, el.depth + 0.08),
      matLib.plinth
    );
    capital.position.y = h - 0.05;
    capital.castShadow = true;

    colGroup.add(basePlinth, shaft, capital);
    tagSelectable(colGroup, 'element', el.id);
    group.add(colGroup);
  } else if (el.type === 'staircase') {
    const stairGroup = new THREE.Group();
    const totalRise = project.floor1Height + SLAB_THICKNESS;
    const steps = el.steps || 15;
    const stepRise = totalRise / steps;
    const stepRun = el.depth / steps;

    // Position around center for clean rotation
    stairGroup.position.set(el.x + el.width / 2, baseY, el.z + el.depth / 2);
    stairGroup.rotation.y = THREE.MathUtils.degToRad(-el.rotation);

    for (let i = 0; i < steps; i++) {
      const tread = new THREE.Mesh(
        new THREE.BoxGeometry(el.width - 0.08, 0.05, stepRun + 0.02),
        matLib.floors.parquet
      );
      const zPos = -el.depth / 2 + stepRun * (i + 0.5);
      const yPos = stepRise * (i + 1) - 0.025;
      tread.position.set(0, yPos, zPos);
      tread.castShadow = true;
      tread.receiveShadow = true;
      stairGroup.add(tread);
    }

    // Dual sloped stringers
    const diagLen = Math.hypot(el.depth, totalRise);
    const slopeAngle = Math.atan2(totalRise, el.depth);
    for (const side of [-1, 1]) {
      const stringer = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.18, diagLen),
        matLib.frameDark
      );
      stringer.position.set(side * (el.width / 2 - 0.03), totalRise / 2 - 0.06, 0);
      stringer.rotation.x = -slopeAngle;
      stringer.castShadow = true;
      stairGroup.add(stringer);

      // Handrail
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.04, diagLen),
        matLib.frameWood
      );
      rail.position.set(side * (el.width / 2 - 0.03), totalRise / 2 + 0.88, 0);
      rail.rotation.x = -slopeAngle;
      stairGroup.add(rail);

      // End posts
      for (const endZ of [-el.depth / 2 + 0.05, el.depth / 2 - 0.05]) {
        const postY = endZ < 0 ? 0.45 : totalRise + 0.45;
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.045, 0.9, 0.045),
          matLib.frameDark
        );
        post.position.set(side * (el.width / 2 - 0.03), postY, endZ);
        stairGroup.add(post);
      }
    }

    tagSelectable(stairGroup, 'element', el.id);
    group.add(stairGroup);
  } else if (el.type === 'balcony') {
    const balcGroup = new THREE.Group();
    balcGroup.position.set(el.x + el.width / 2, baseY, el.z + el.depth / 2);
    balcGroup.rotation.y = THREE.MathUtils.degToRad(-el.rotation);

    // Deck slab
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(el.width, 0.16, el.depth),
      matLib.plinth
    );
    deck.position.y = -0.06;
    deck.castShadow = true;
    deck.receiveShadow = true;
    balcGroup.add(deck);

    // Surface tile on deck
    const topDeck = new THREE.Mesh(
      new THREE.BoxGeometry(el.width - 0.04, 0.03, el.depth - 0.04),
      matLib.floors.tile
    );
    topDeck.position.y = 0.025;
    topDeck.receiveShadow = true;
    balcGroup.add(topDeck);

    // Railing perimeter (front + left + right)
    const railH = 1.0;
    const isGlass = el.railingStyle !== 'metal';

    const addRailingSegment = (rx: number, rz: number, rw: number, rd: number) => {
      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(rw, 0.045, rd),
        matLib.metalTrim
      );
      topRail.position.set(rx, railH, rz);
      balcGroup.add(topRail);

      if (isGlass) {
        const glassPanel = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.02, rw - 0.04), railH - 0.12, Math.max(0.02, rd - 0.04)),
          matLib.glass
        );
        glassPanel.position.set(rx, railH / 2 + 0.02, rz);
        glassPanel.renderOrder = 2;
        balcGroup.add(glassPanel);
      } else {
        const span = Math.max(rw, rd);
        const count = Math.max(2, Math.floor(span / 0.25));
        const alongX = rw > rd;
        for (let i = 0; i <= count; i++) {
          const offset = -span / 2 + (i / count) * span;
          const bar = new THREE.Mesh(
            new THREE.BoxGeometry(0.025, railH - 0.05, 0.025),
            matLib.frameDark
          );
          bar.position.set(
            alongX ? rx + offset : rx,
            railH / 2,
            alongX ? rz : rz + offset
          );
          balcGroup.add(bar);
        }
      }
    };

    // Front (+Z) and side edges
    addRailingSegment(0, el.depth / 2 - 0.04, el.width, 0.045);
    addRailingSegment(-el.width / 2 + 0.04, 0, 0.045, el.depth);
    addRailingSegment(el.width / 2 - 0.04, 0, 0.045, el.depth);

    // Corner stanchions
    for (const sx of [-el.width / 2 + 0.04, el.width / 2 - 0.04]) {
      for (const sz of [-el.depth / 2 + 0.04, el.depth / 2 - 0.04]) {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, railH + 0.04, 0.06),
          matLib.frameDark
        );
        post.position.set(sx, railH / 2, sz);
        balcGroup.add(post);
      }
    }

    tagSelectable(balcGroup, 'element', el.id);
    group.add(balcGroup);
  }

  if (isSelected) {
    const box = new THREE.Box3().setFromObject(group);
    if (!box.isEmpty()) {
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const outline = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x + 0.08, size.y + 0.08, size.z + 0.08)),
        highlightLineMat
      );
      outline.position.copy(center);
      group.add(outline);
    }
  }

  return group;
}

/**
 * Builds the 3D roof geometry over the highest floor footprint.
 */
function buildRoof(
  project: HouseProject,
  matLib: ProceduralMaterialLibrary
): THREE.Group {
  const roofGroup = new THREE.Group();
  const topFloor: 1 | 2 = project.floorsCount === 2 ? 2 : 1;
  const bounds = getFootprintBounds(project, topFloor);
  const fallbackBounds = bounds.hasGeometry ? bounds : getFootprintBounds(project);
  if (!fallbackBounds.hasGeometry) return roofGroup;

  const minX = fallbackBounds.minX;
  const maxX = fallbackBounds.maxX;
  const minZ = fallbackBounds.minZ;
  const maxZ = fallbackBounds.maxZ;
  const w = maxX - minX;
  const d = maxZ - minZ;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;

  const baseY = getFloorElevation(project, topFloor) + getFloorHeight(project, topFloor);
  const overhang = project.roof.overhang;
  const pitch = Math.max(0.2, project.roof.pitchHeight);
  const roofMat = matLib.roofs[project.roof.material];
  const wallMat = matLib.walls[project.exteriorWallMaterial];

  const ow = w + overhang * 2;
  const od = d + overhang * 2;

  if (project.roof.type === 'flat') {
    // Architectural flat roof slab + perimeter parapet
    const slab = new THREE.Mesh(new THREE.BoxGeometry(ow, 0.22, od), roofMat);
    slab.position.set(cx, baseY + 0.11, cz);
    slab.castShadow = true;
    slab.receiveShadow = true;
    roofGroup.add(slab);

    const parapetH = Math.min(0.65, Math.max(0.28, pitch));
    const pt = 0.22;
    const nPar = new THREE.Mesh(new THREE.BoxGeometry(w, parapetH, pt), wallMat);
    nPar.position.set(cx, baseY + 0.22 + parapetH / 2, minZ + pt / 2);
    const sPar = new THREE.Mesh(new THREE.BoxGeometry(w, parapetH, pt), wallMat);
    sPar.position.set(cx, baseY + 0.22 + parapetH / 2, maxZ - pt / 2);
    const ePar = new THREE.Mesh(new THREE.BoxGeometry(pt, parapetH, d), wallMat);
    ePar.position.set(maxX - pt / 2, baseY + 0.22 + parapetH / 2, cz);
    const wPar = new THREE.Mesh(new THREE.BoxGeometry(pt, parapetH, d), wallMat);
    wPar.position.set(minX + pt / 2, baseY + 0.22 + parapetH / 2, cz);
    [nPar, sPar, ePar, wPar].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      roofGroup.add(m);
    });
    return roofGroup;
  }

  if (project.roof.type === 'gable') {
    // Ridge runs along longer axis
    const ridgeAlongX = ow >= od;
    if (ridgeAlongX) {
      // Gable triangular walls on left & right (minX and maxX)
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-d / 2, 0);
      gableShape.lineTo(d / 2, 0);
      gableShape.lineTo(0, pitch);
      gableShape.closePath();

      for (const gx of [minX + 0.125, maxX - 0.125]) {
        const gGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.25, bevelEnabled: false });
        gGeo.translate(0, 0, -0.125);
        gGeo.rotateY(Math.PI / 2);
        const gMesh = new THREE.Mesh(gGeo, wallMat);
        gMesh.position.set(gx, baseY, cz);
        gMesh.castShadow = true;
        roofGroup.add(gMesh);
      }

      const halfRun = od / 2;
      const slopeLen = Math.hypot(halfRun, pitch);
      const slopeAngle = Math.atan2(pitch, halfRun);

      for (const side of [-1, 1]) {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(ow, 0.12, slopeLen),
          roofMat
        );
        panel.position.set(cx, baseY + pitch / 2, cz + side * (halfRun / 2));
        panel.rotation.x = side * slopeAngle;
        panel.castShadow = true;
        panel.receiveShadow = true;
        roofGroup.add(panel);
      }
      // Ridge cap
      const ridge = new THREE.Mesh(
        new THREE.BoxGeometry(ow + 0.06, 0.1, 0.18),
        matLib.metalTrim
      );
      ridge.position.set(cx, baseY + pitch + 0.04, cz);
      roofGroup.add(ridge);
    } else {
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-w / 2, 0);
      gableShape.lineTo(w / 2, 0);
      gableShape.lineTo(0, pitch);
      gableShape.closePath();

      for (const gz of [minZ + 0.125, maxZ - 0.125]) {
        const gGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.25, bevelEnabled: false });
        gGeo.translate(0, 0, -0.125);
        const gMesh = new THREE.Mesh(gGeo, wallMat);
        gMesh.position.set(cx, baseY, gz);
        gMesh.castShadow = true;
        roofGroup.add(gMesh);
      }

      const halfRun = ow / 2;
      const slopeLen = Math.hypot(halfRun, pitch);
      const slopeAngle = Math.atan2(pitch, halfRun);

      for (const side of [-1, 1]) {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(slopeLen, 0.12, od),
          roofMat
        );
        panel.position.set(cx + side * (halfRun / 2), baseY + pitch / 2, cz);
        panel.rotation.z = -side * slopeAngle;
        panel.castShadow = true;
        panel.receiveShadow = true;
        roofGroup.add(panel);
      }
      const ridge = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.1, od + 0.06),
        matLib.metalTrim
      );
      ridge.position.set(cx, baseY + pitch + 0.04, cz);
      roofGroup.add(ridge);
    }
    return roofGroup;
  }

  if (project.roof.type === 'shed') {
    // Mono-pitch roof sloping down from North (minZ) to South (maxZ)
    const sideShape = new THREE.Shape();
    sideShape.moveTo(-d / 2, 0);
    sideShape.lineTo(d / 2, 0);
    sideShape.lineTo(-d / 2, pitch);
    sideShape.closePath();

    for (const gx of [minX + 0.125, maxX - 0.125]) {
      const sGeo = new THREE.ExtrudeGeometry(sideShape, { depth: 0.25, bevelEnabled: false });
      sGeo.translate(0, 0, -0.125);
      sGeo.rotateY(Math.PI / 2);
      const sMesh = new THREE.Mesh(sGeo, wallMat);
      sMesh.position.set(gx, baseY, cz);
      sMesh.castShadow = true;
      roofGroup.add(sMesh);
    }

    // High back wall extension
    const backExt = new THREE.Mesh(
      new THREE.BoxGeometry(w, pitch, 0.25),
      wallMat
    );
    backExt.position.set(cx, baseY + pitch / 2, minZ + 0.125);
    backExt.castShadow = true;
    roofGroup.add(backExt);

    const slopeLen = Math.hypot(od, pitch);
    const slopeAngle = Math.atan2(pitch, d);
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(ow, 0.14, slopeLen),
      roofMat
    );
    panel.position.set(cx, baseY + pitch / 2 + 0.05, cz);
    panel.rotation.x = slopeAngle;
    panel.castShadow = true;
    panel.receiveShadow = true;
    roofGroup.add(panel);
    return roofGroup;
  }

  // Hip roof (To‘rt nishabli) built with exact ridge geometry
  const hw = ow / 2;
  const hd = od / 2;
  const ridgeHalf = Math.max(0, Math.abs(hw - hd));
  const ridgeAlongX = hw >= hd;

  const r1: [number, number, number] = ridgeAlongX
    ? [cx - ridgeHalf, baseY + pitch, cz]
    : [cx, baseY + pitch, cz - ridgeHalf];
  const r2: [number, number, number] = ridgeAlongX
    ? [cx + ridgeHalf, baseY + pitch, cz]
    : [cx, baseY + pitch, cz + ridgeHalf];

  const cNW: [number, number, number] = [cx - hw, baseY, cz - hd];
  const cNE: [number, number, number] = [cx + hw, baseY, cz - hd];
  const cSE: [number, number, number] = [cx + hw, baseY, cz + hd];
  const cSW: [number, number, number] = [cx - hw, baseY, cz + hd];

  const tris: Array<[number, number, number]> = [];
  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    tris.push(a, b, c);
  };

  if (ridgeAlongX) {
    // North face (cNW, cNE, r2) & (cNW, r2, r1)
    pushTri(cNE, cNW, r1);
    pushTri(cNE, r1, r2);
    // South face
    pushTri(cSW, cSE, r2);
    pushTri(cSW, r2, r1);
    // West hip
    pushTri(cNW, cSW, r1);
    // East hip
    pushTri(cSE, cNE, r2);
  } else {
    pushTri(cNW, cSW, r2);
    pushTri(cNW, r2, r1);
    pushTri(cSE, cNE, r1);
    pushTri(cSE, r1, r2);
    pushTri(cNE, cNW, r1);
    pushTri(cSW, cSE, r2);
  }

  const positions = new Float32Array(tris.length * 3);
  const uvs = new Float32Array(tris.length * 2);
  for (let i = 0; i < tris.length; i++) {
    positions[i * 3] = tris[i][0];
    positions[i * 3 + 1] = tris[i][1];
    positions[i * 3 + 2] = tris[i][2];
    uvs[i * 2] = (tris[i][0] - cx) * 0.25;
    uvs[i * 2 + 1] = (tris[i][2] - cz) * 0.25;
  }

  const hipGeo = new THREE.BufferGeometry();
  hipGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  hipGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  hipGeo.computeVertexNormals();

  const hipMesh = new THREE.Mesh(hipGeo, roofMat);
  hipMesh.castShadow = true;
  hipMesh.receiveShadow = true;
  roofGroup.add(hipMesh);

  // Soffit underside slab
  const soffit = new THREE.Mesh(
    new THREE.BoxGeometry(ow, 0.08, od),
    matLib.interiorWall
  );
  soffit.position.set(cx, baseY - 0.02, cz);
  roofGroup.add(soffit);

  return roofGroup;
}

/**
 * Rebuilds the entire 3D house group cleanly from the HouseProject state.
 */
export function buildHouseGroup(
  project: HouseProject,
  matLib: ProceduralMaterialLibrary,
  selected: SelectedObject,
  showRoof: boolean,
  activeFloorFilter: 'all' | 1 | 2
): THREE.Group {
  const root = new THREE.Group();
  const highlightMat = new THREE.LineBasicMaterial({ color: 0x2563eb });
  root.userData.ownedMaterials = [highlightMat];

  // Ground lot grass & perimeter plinth
  const lotGeo = new THREE.PlaneGeometry(project.lotWidth, project.lotDepth);
  const lotMesh = new THREE.Mesh(lotGeo, matLib.lawn);
  lotMesh.rotation.x = -Math.PI / 2;
  lotMesh.position.y = -0.01;
  lotMesh.receiveShadow = true;
  root.add(lotMesh);

  const lotOutline = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(project.lotWidth, 0.02, project.lotDepth)),
    new THREE.LineBasicMaterial({ color: 0x94a3b8 })
  );
  lotOutline.position.y = 0;
  root.add(lotOutline);

  // Foundation plinth under floor 1 footprint
  const f1Bounds = getFootprintBounds(project, 1);
  if (f1Bounds.hasGeometry) {
    const pw = f1Bounds.maxX - f1Bounds.minX + 0.3;
    const pd = f1Bounds.maxZ - f1Bounds.minZ + 0.3;
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(pw, PLINTH_HEIGHT, pd),
      matLib.plinth
    );
    plinth.position.set(
      (f1Bounds.minX + f1Bounds.maxX) / 2,
      PLINTH_HEIGHT / 2,
      (f1Bounds.minZ + f1Bounds.maxZ) / 2
    );
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    root.add(plinth);
  }

  // Inter-floor slab when 2-story house is built
  if (project.floorsCount === 2 && activeFloorFilter !== 1) {
    const f2Bounds = getFootprintBounds(project, 2);
    const b = f2Bounds.hasGeometry ? f2Bounds : f1Bounds;
    if (b.hasGeometry) {
      const sw = b.maxX - b.minX;
      const sd = b.maxZ - b.minZ;
      const slabY = PLINTH_HEIGHT + project.floor1Height + SLAB_THICKNESS / 2;
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(sw, SLAB_THICKNESS, sd),
        matLib.plinth
      );
      slab.position.set((b.minX + b.maxX) / 2, slabY, (b.minZ + b.maxZ) / 2);
      slab.castShadow = true;
      slab.receiveShadow = true;
      root.add(slab);
    }
  }

  const visibleFloors =
    activeFloorFilter === 'all'
      ? project.floorsCount === 2
        ? [1, 2]
        : [1]
      : [activeFloorFilter];

  // Rooms
  for (const room of project.rooms) {
    if (!visibleFloors.includes(room.floor)) continue;
    const baseY = getFloorElevation(project, room.floor);
    const isSel = selected?.kind === 'room' && selected.id === room.id;
    root.add(buildRoomFloor(room, baseY, matLib, isSel, highlightMat));
  }

  // Walls + Openings
  for (const wall of project.walls) {
    if (!visibleFloors.includes(wall.floor)) continue;
    const baseY = getFloorElevation(project, wall.floor);
    const wallOpenings = project.openings.filter((o) => o.wallId === wall.id);
    const isSel = selected?.kind === 'wall' && selected.id === wall.id;
    root.add(buildWallWithOpenings(wall, wallOpenings, baseY, matLib, project, isSel, highlightMat));
  }

  // Architectural elements (stairs, balconies, columns)
  for (const el of project.elements) {
    if (!visibleFloors.includes(el.floor)) continue;
    const isSel = selected?.kind === 'element' && selected.id === el.id;
    root.add(buildArchElement(el, project, matLib, isSel, highlightMat));
  }

  // Roof (when showing all floors or top floor)
  if (showRoof && (activeFloorFilter === 'all' || activeFloorFilter === project.floorsCount)) {
    root.add(buildRoof(project, matLib));
  }

  return root;
}

/**
 * Disposes all child geometries and owned temporary materials inside the house group
 * while keeping shared MaterialLibrary materials alive.
 */
export function disposeHouseGroup(group: THREE.Group, matLib: ProceduralMaterialLibrary) {
  const sharedMats = new Set<THREE.Material>([
    ...Object.values(matLib.walls),
    ...Object.values(matLib.floors),
    ...Object.values(matLib.roofs),
    matLib.interiorWall,
    matLib.plinth,
    matLib.lawn,
    matLib.frameDark,
    matLib.frameWood,
    matLib.doorLeaf,
    matLib.metalTrim,
    matLib.glass,
  ]);

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && !sharedMats.has(m)) {
          m.dispose();
        }
      }
    }
  });

  if (Array.isArray(group.userData.ownedMaterials)) {
    for (const m of group.userData.ownedMaterials as THREE.Material[]) {
      m.dispose();
    }
  }
}
