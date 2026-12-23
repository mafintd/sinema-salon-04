import * as THREE from 'three';
import { WORLD, SEAT_ROWS, UNO_TABLE, UNO_SEATS, buildSeatList } from './config.js';
import {
  createCarpetTexture,
  createExitSignTexture,
  createPlaqueTexture,
  createMarqueeTexture,
  createPosterTexture,
  createPopcornStripeTexture,
  createBasketScoreboardTexture,
  createArcadeAttractTexture,
} from './textures.js';

export function buildCinemaWorld(scene) {
  const interactables = [];
  const colliders = [];
  const raycastSurfaces = [];
  const seats = buildSeatList();

  // Shared PBR-ish stylized materials
  const matCarpetHall = new THREE.MeshStandardMaterial({
    map: createCarpetTexture(9, 11),
    roughness: 0.92,
    metalness: 0.04,
  });
  const matCarpetSide = new THREE.MeshStandardMaterial({
    map: createCarpetTexture(6, 6),
    roughness: 0.88,
    metalness: 0.06,
  });
  const matCarpetUno = new THREE.MeshStandardMaterial({
    color: 0x16382b,
    roughness: 0.9,
    metalness: 0.05,
  });
  const matWallDark = new THREE.MeshStandardMaterial({
    color: 0x1a111a,
    roughness: 0.86,
    metalness: 0.08,
  });
  const matWallWood = new THREE.MeshStandardMaterial({
    color: 0x2a181e,
    roughness: 0.78,
    metalness: 0.1,
  });
  const matGold = new THREE.MeshStandardMaterial({
    color: 0xd9af5e,
    roughness: 0.36,
    metalness: 0.78,
  });
  const matVelvet = new THREE.MeshStandardMaterial({
    color: 0x7c1524,
    roughness: 0.84,
    metalness: 0.06,
  });
  const matVelvetDark = new THREE.MeshStandardMaterial({
    color: 0x520d17,
    roughness: 0.88,
    metalness: 0.05,
  });
  const matSeatCushion = new THREE.MeshStandardMaterial({
    color: 0x911d2d,
    roughness: 0.8,
    metalness: 0.05,
  });
  const matSpeaker = new THREE.MeshStandardMaterial({
    color: 0x141318,
    roughness: 0.65,
    metalness: 0.2,
  });
  const matSconceGlow = new THREE.MeshStandardMaterial({
    color: 0xffc67c,
    emissive: 0xff9a3d,
    emissiveIntensity: 1.5,
    roughness: 0.3,
  });
  const matStepLed = new THREE.MeshStandardMaterial({
    color: 0xffd58a,
    emissive: 0xffa742,
    emissiveIntensity: 1.1,
    roughness: 0.3,
  });
  const matCeiling = new THREE.MeshStandardMaterial({
    color: 0x110b12,
    roughness: 0.94,
  });
  const matHitInvis = new THREE.MeshBasicMaterial({ visible: false });

  // =========================================================================
  // LIGHTING (Dynamic Movie Dimmer in Hall + Cozy Lights in Both Side Rooms)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0xffddb8, 0x261224, 0.72);
  scene.add(hemiLight);

  const hallLights = [];
  const sconceGlowMats = [matSconceGlow];

  const hallLightPositions = [
    [-7.8, 3.3, 4.5], [7.8, 3.3, 4.5],
    [-7.8, 2.5, -1.5], [7.8, 2.5, -1.5],
    [-7.8, 1.8, -7.2], [7.8, 1.8, -7.2],
    [0, 4.7, 1.5],
    [0, 5.5, -2.5], [0, 5.5, 4.5],
  ];
  for (const [lx, ly, lz] of hallLightPositions) {
    const isOverhead = lx === 0 && ly > 5.0;
    const pt = new THREE.PointLight(0xffbe76, isOverhead ? 13 : 11, isOverhead ? 22 : 16, isOverhead ? 1.35 : 1.55);
    pt.position.set(lx, ly, lz);
    scene.add(pt);
    hallLights.push({ light: pt, baseIntensity: isOverhead ? 13.0 : (lx === 0 ? 8.5 : 11.0) });
  }

  // Dynamic bounce light from the cinema screen onto the audience
  const screenBounceLight = new THREE.PointLight(0x9ec5ff, 3.0, 22, 1.3);
  screenBounceLight.position.set(0, 1.6, -9.2);
  scene.add(screenBounceLight);

  // Left Side Room (Büfe & Atari) warm lights
  for (const [lx, ly, lz] of [[-14.2, 3.2, 4.6], [-16.8, 3.1, 2.6], [-16.8, 3.1, 6.8]]) {
    const pt = new THREE.PointLight(0xffbe76, 13, 14, 1.5);
    pt.position.set(lx, ly, lz);
    scene.add(pt);
  }

  // Right Side Room (UNO Lounge) balanced warm card-table lighting
  const unoSpot = new THREE.PointLight(0xffe6ba, 8.8, 12, 1.5);
  unoSpot.position.set(UNO_TABLE.x, 2.25, UNO_TABLE.z);
  scene.add(unoSpot);
  const unoAmbient = new THREE.PointLight(0x3be8a4, 4.2, 13, 1.6);
  unoAmbient.position.set(UNO_TABLE.x, 3.2, UNO_TABLE.z);
  scene.add(unoAmbient);
  // Subtle dynamic active-color wash directly above UNO felt table
  const unoTableLight = new THREE.PointLight(0xe7c073, 1.6, 5.2, 1.8);
  unoTableLight.position.set(UNO_TABLE.x, 1.45, UNO_TABLE.z);
  scene.add(unoTableLight);

  // =========================================================================
  // 1. CINEMA HALL (SALON 04) ARCHITECTURE
  // =========================================================================
  const hallGroup = new THREE.Group();
  scene.add(hallGroup);

  const hallW = WORLD.HALL_HALF_W * 2;
  const hallLen = WORLD.HALL_Z_MAX - WORLD.HALL_Z_MIN;
  const hallMidZ = (WORLD.HALL_Z_MAX + WORLD.HALL_Z_MIN) / 2;
  const hallWallH = WORLD.HALL_CEIL_Y + 2.4;
  const hallWallMidY = (WORLD.HALL_CEIL_Y - 2.4) / 2;

  const portalZMin = WORLD.SIDE_PORTAL_Z_MIN;
  const portalZMax = WORLD.SIDE_PORTAL_Z_MAX;
  const portalW = portalZMax - portalZMin;
  const portalMidZ = (portalZMin + portalZMax) / 2;
  const portalTopY = WORLD.SIDE_ROOM_Y + 2.95; // 2.55

  // Build split side walls (leaving wide walkable doorways Z ∈ [3.2, 6.4] on both Left & Right!)
  function buildSplitSideWall(side) {
    const wx = side * (WORLD.HALL_HALF_W + 0.2);

    // Front segment: Z_MIN -> portalZMin
    const frontLen = portalZMin - WORLD.HALL_Z_MIN;
    const frontSeg = new THREE.Mesh(new THREE.BoxGeometry(0.4, hallWallH, frontLen), matWallDark);
    frontSeg.position.set(wx, hallWallMidY, WORLD.HALL_Z_MIN + frontLen / 2);
    hallGroup.add(frontSeg);
    raycastSurfaces.push(frontSeg);

    // Back segment: portalZMax -> HALL_Z_MAX
    const backLen = WORLD.HALL_Z_MAX - portalZMax;
    const backSeg = new THREE.Mesh(new THREE.BoxGeometry(0.4, hallWallH, backLen), matWallDark);
    backSeg.position.set(wx, hallWallMidY, portalZMax + backLen / 2);
    hallGroup.add(backSeg);
    raycastSurfaces.push(backSeg);

    // Header above portal
    const headerH = WORLD.HALL_CEIL_Y - portalTopY + 0.4;
    const headerSeg = new THREE.Mesh(new THREE.BoxGeometry(0.4, headerH, portalW + 0.2), matWallDark);
    headerSeg.position.set(wx, portalTopY + headerH / 2, portalMidZ);
    hallGroup.add(headerSeg);
    raycastSurfaces.push(headerSeg);

    // Wall colliders (leaving Z ∈ [3.2, 6.4] completely open to walk into side rooms!)
    const xMin = side === -1 ? -WORLD.HALL_HALF_W - 0.3 : WORLD.HALL_HALF_W - 0.08;
    const xMax = side === -1 ? -WORLD.HALL_HALF_W + 0.08 : WORLD.HALL_HALF_W + 0.3;
    colliders.push({ minX: xMin, maxX: xMax, minZ: WORLD.HALL_Z_MIN, maxZ: portalZMin + 0.1 });
    colliders.push({ minX: xMin, maxX: xMax, minZ: portalZMax - 0.1, maxZ: WORLD.HALL_Z_MAX });
  }
  buildSplitSideWall(-1);
  buildSplitSideWall(1);

  // Front wall behind screen
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(hallW + 0.8, hallWallH, 0.5), matWallDark);
  frontWall.position.set(0, hallWallMidY, WORLD.HALL_Z_MIN - 0.25);
  hallGroup.add(frontWall);
  raycastSurfaces.push(frontWall);

  // Closed ornate Art Deco BACK WALL (replaces old back foyer!)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(hallW + 0.8, hallWallH, 0.5), matWallWood);
  backWall.position.set(0, hallWallMidY, WORLD.HALL_Z_MAX + 0.25);
  hallGroup.add(backWall);
  raycastSurfaces.push(backWall);

  // Art Deco gold ribs & sconces on Back Wall
  for (const bx of [-7.0, -3.5, 3.5, 7.0]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.42, hallWallH, 0.2), matWallDark);
    pil.position.set(bx, hallWallMidY, WORLD.HALL_Z_MAX - 0.06);
    hallGroup.add(pil);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(0.06, hallWallH, 0.08), matGold);
    gl.position.set(bx, hallWallMidY, WORLD.HALL_Z_MAX - 0.17);
    hallGroup.add(gl);
    if (Math.abs(bx) > 2) {
      const sb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.15, 0.14), matGold);
      sb.position.set(bx, 2.7, WORLD.HALL_Z_MAX - 0.22);
      hallGroup.add(sb);
      const tb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.08), matSconceGlow);
      tb.position.set(bx, 2.7, WORLD.HALL_Z_MAX - 0.28);
      hallGroup.add(tb);
    }
  }

  // Ceiling with Art Deco ribs
  const hallCeiling = new THREE.Mesh(new THREE.BoxGeometry(hallW + 0.8, 0.4, hallLen + 0.4), matCeiling);
  hallCeiling.position.set(0, WORLD.HALL_CEIL_Y + 0.2, hallMidZ);
  hallGroup.add(hallCeiling);

  for (let z = -10; z <= 9.5; z += 3.6) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(hallW, 0.28, 0.35), matWallWood);
    beam.position.set(0, WORLD.HALL_CEIL_Y - 0.14, z);
    hallGroup.add(beam);
    const goldStrip = new THREE.Mesh(new THREE.BoxGeometry(hallW - 0.4, 0.05, 0.08), matGold);
    goldStrip.position.set(0, WORLD.HALL_CEIL_Y - 0.3, z);
    hallGroup.add(goldStrip);
  }

  // Ribbed Art Deco side pillars, sconces & surround speakers (skipping portal zone Z ∈ [2.6, 6.8])
  const pillarZs = [-9.2, -6.2, -3.2, -0.2, 2.2, 7.2, 9.2];
  for (const side of [-1, 1]) {
    const wx = side * (WORLD.HALL_HALF_W - 0.08);
    for (let i = 0; i < pillarZs.length; i++) {
      const pz = pillarZs[i];
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.24, hallWallH, 0.45), matWallWood);
      pilaster.position.set(wx, hallWallMidY, pz);
      hallGroup.add(pilaster);

      const goldLine = new THREE.Mesh(new THREE.BoxGeometry(0.06, hallWallH, 0.07), matGold);
      goldLine.position.set(wx - side * 0.12, hallWallMidY, pz);
      hallGroup.add(goldLine);

      // Sconces & surround speakers cleanly outside portal openings
      if (i === 1 || i === 2 || i === 3 || i === 5) {
        const sy = pz > 5 ? 3.0 : pz > 0 ? 2.6 : pz > -4 ? 2.2 : 1.75;
        const offsetZ = i === 5 ? 0.85 : 0.65;
        const sconceBase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.3, 0.28), matGold);
        sconceBase.position.set(wx - side * 0.14, sy, pz + offsetZ);
        hallGroup.add(sconceBase);

        for (const dz of [-0.07, 0.07]) {
          const tube = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.16, 0.07), matSconceGlow);
          tube.position.set(wx - side * 0.2, sy, pz + offsetZ + dz);
          hallGroup.add(tube);
        }

        const spk = new THREE.Group();
        const spkBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.88, 0.48), matSpeaker);
        spk.add(spkBox);
        const coneGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.06, 10);
        const coneMat = new THREE.MeshStandardMaterial({ color: 0x26242c, roughness: 0.5 });
        for (const cy of [-0.2, 0.2]) {
          const cone = new THREE.Mesh(coneGeo, coneMat);
          cone.rotation.z = Math.PI / 2;
          cone.position.set(-side * 0.21, cy, 0);
          spk.add(cone);
        }
        spk.position.set(wx - side * 0.28, sy - 0.15, pz + offsetZ + 0.72);
        spk.rotation.y = side * 0.25;
        hallGroup.add(spk);
      }
    }
  }

  // Helper: Glowing Green Exit Sign Box
  function makeExitSignMesh(label, w = 2.0, h = 0.62) {
    const signTex = createExitSignTexture(label);
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0x18a36c,
      emissiveMap: signTex,
      emissiveIntensity: 0.65,
      roughness: 0.3,
    });
    return new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), signMat);
  }

  // Front decorative Exit Doors (ÇIKIŞ 01 & ÇIKIŞ 05)
  function addDecorativeExitDoor(side, z, signText, numText, floorY) {
    const x = side * (WORLD.HALL_HALF_W - 0.06);
    const doorGroup = new THREE.Group();
    doorGroup.position.set(x, floorY, z);
    doorGroup.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.55, 0.18), matWallWood);
    frame.position.set(0, 1.28, 0);
    doorGroup.add(frame);

    const doorPanel = new THREE.Mesh(
      new THREE.BoxGeometry(1.48, 2.38, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x231b24, roughness: 0.75 })
    );
    doorPanel.position.set(0, 1.2, 0.04);
    doorGroup.add(doorPanel);

    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.85, 0.42),
      new THREE.MeshStandardMaterial({ map: createPlaqueTexture(numText), roughness: 0.6 })
    );
    plaque.position.set(0, 1.65, 0.12);
    doorGroup.add(plaque);

    const sign = makeExitSignMesh(signText, 1.68, 0.56);
    sign.position.set(0, 2.95, 0.12);
    doorGroup.add(sign);

    const glowBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.05, 0.16),
      new THREE.MeshBasicMaterial({ color: 0x7bffcc })
    );
    glowBar.position.set(0, 2.63, 0.14);
    doorGroup.add(glowBar);

    const exitPt = new THREE.PointLight(0x28e8a2, 2.2, 5.5, 1.8);
    exitPt.position.set(0, 2.9, 0.65);
    doorGroup.add(exitPt);

    hallGroup.add(doorGroup);
  }

  addDecorativeExitDoor(-1, -4.6, 'ÇIKIŞ 01', '01', -2.25);
  addDecorativeExitDoor( 1, -4.6, 'ÇIKIŞ 05', '05', -2.25);

  // Enterable Side-Room Portals (ÇIKIŞ 02 Left: Büfe/Atari, ÇIKIŞ 06 Right: UNO Salonu)
  function buildSidePortalArch(side, signText, subLabel) {
    const g = new THREE.Group();
    const wx = side * WORLD.HALL_HALF_W;
    g.position.set(wx, WORLD.SIDE_ROOM_Y, portalMidZ);
    g.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;

    // Gold archway trim
    for (const px of [-portalW / 2, portalW / 2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.05, 0.68), matGold);
      post.position.set(px, 1.52, 0);
      g.add(post);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(portalW + 0.48, 0.24, 0.72), matGold);
    lintel.position.set(0, 3.02, 0);
    g.add(lintel);

    // Big readable Exit Sign + Room Name Plaque
    const sign = makeExitSignMesh(signText, 2.35, 0.62);
    sign.position.set(0, 3.65, 0.24);
    g.add(sign);

    const subTex = createPlaqueTexture(subLabel, '#180e16', '#f2cf84');
    const subPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 0.46),
      new THREE.MeshStandardMaterial({ map: subTex, emissive: 0xffe4b2, emissiveMap: subTex, emissiveIntensity: 0.25 })
    );
    subPlaque.position.set(0, 3.16, 0.37);
    g.add(subPlaque);

    const glowPt = new THREE.PointLight(0x28e8a2, 3.2, 6.5, 1.6);
    glowPt.position.set(0, 3.3, 0.85);
    g.add(glowPt);

    // Twin swinging red leather doors
    const leafW = portalW / 2 - 0.04;
    function makeLeaf(dir) {
      const pivot = new THREE.Group();
      pivot.position.set(dir * (portalW / 2 - 0.05), 0, 0);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, 2.86, 0.12), matVelvet);
      leaf.position.set(-dir * leafW / 2, 1.44, 0);
      pivot.add(leaf);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.65, 0.09, 0.17), matGold);
      bar.position.set(-dir * leafW / 2, 1.12, 0);
      pivot.add(bar);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 8, 16), matGold);
      ring.position.set(-dir * leafW / 2, 1.9, 0.07);
      pivot.add(ring);
      const ringB = ring.clone();
      ringB.position.z = -0.07;
      pivot.add(ringB);
      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 0.13, 14),
        new THREE.MeshBasicMaterial({ color: 0xffdca8, transparent: true, opacity: 0.38 })
      );
      glass.rotation.x = Math.PI / 2;
      glass.position.set(-dir * leafW / 2, 1.9, 0);
      pivot.add(glass);
      g.add(pivot);
      return pivot;
    }

    const leftLeaf = makeLeaf(-1);
    const rightLeaf = makeLeaf(1);
    scene.add(g);
    return { leftLeaf, rightLeaf, doorX: wx, doorZ: portalMidZ, amount: 0 };
  }

  const leftPortalDoors = buildSidePortalArch(-1, 'ÇIKIŞ 02', 'BÜFE • ATARİ');
  const rightPortalDoors = buildSidePortalArch(1, 'ÇIKIŞ 06', 'UNO SALONU');

  // =========================================================================
  // UNIFIED CENTER SEATING TIERS, SIDE WALKING AISLES & STAGE
  // =========================================================================
  // Back gallery floor (Z = 6.8 to 10.5, Y = 0)
  const backWalkway = new THREE.Mesh(new THREE.BoxGeometry(hallW, 0.4, 3.8), matCarpetHall);
  backWalkway.position.set(0, -0.2, 8.65);
  hallGroup.add(backWalkway);
  raycastSurfaces.push(backWalkway);

  // Subtle brass safety rail behind Row E (leaving wide side aisles open!)
  const backRail = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.07, 0.07), matGold);
  backRail.position.set(0, 0.72, 6.72);
  hallGroup.add(backRail);
  for (const rx of [-4.75, -1.6, 1.6, 4.75]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.74, 8), matGold);
    post.position.set(rx, 0.36, 6.72);
    hallGroup.add(post);
  }

  // Front pit floor (Z = -12.2 to -4.1, Y = -2.25)
  const frontPit = new THREE.Mesh(new THREE.BoxGeometry(hallW, 0.4, 8.2), matCarpetHall);
  frontPit.position.set(0, -2.45, -8.15);
  hallGroup.add(frontPit);
  raycastSurfaces.push(frontPit);

  // Sloped Side Walking Aisles (LEFT: X = -9.5..-5.05, RIGHT: X = +5.05..+9.5)
  const rampRun = 6.8 - (-4.1);
  const rampDrop = 2.25;
  const rampHyp = Math.hypot(rampRun, rampDrop);
  const rampAngle = Math.atan2(rampDrop, rampRun);
  const rampMidZ = (6.8 + (-4.1)) / 2;
  const rampMidY = -rampDrop / 2;

  for (const cx of [-7.28, 7.28]) {
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(4.46, 0.3, rampHyp), matCarpetHall);
    ramp.position.set(cx, rampMidY - 0.15, rampMidZ);
    ramp.rotation.x = -rampAngle;
    hallGroup.add(ramp);
    raycastSurfaces.push(ramp);
  }

  // Warm golden LED strips framing the unified center block along BOTH side aisles!
  for (const sx of [-5.1, 5.1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, rampHyp), matStepLed);
    strip.position.set(sx, rampMidY + 0.03, rampMidZ);
    strip.rotation.x = -rampAngle;
    hallGroup.add(strip);
  }

  // Unified Center Seating Tier Platforms (single wide block per row!)
  for (const row of SEAT_ROWS) {
    const platH = row.floorY + 2.45;
    const plat = new THREE.Mesh(new THREE.BoxGeometry(10.16, platH, 2.12), matCarpetHall);
    plat.position.set(0, row.floorY - platH / 2, row.z);
    hallGroup.add(plat);
    raycastSurfaces.push(plat);

    const lip = new THREE.Mesh(new THREE.BoxGeometry(10.16, 0.04, 0.05), matStepLed);
    lip.position.set(0, row.floorY + 0.015, row.z - 1.04);
    hallGroup.add(lip);
  }

  // Stage platform under the screen
  const stageMesh = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.52, 2.8), matVelvetDark);
  stageMesh.position.set(0, -2.0, -10.8);
  hallGroup.add(stageMesh);
  raycastSurfaces.push(stageMesh);

  const stageTrim = new THREE.Mesh(new THREE.BoxGeometry(14.9, 0.07, 0.08), matGold);
  stageTrim.position.set(0, -1.73, -9.4);
  hallGroup.add(stageTrim);

  // 3 low carpeted stage steps along the front edge so stepping up looks natural
  for (const sx of [-5.2, 0, 5.2]) {
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 0.42), matVelvetDark);
    stepMesh.position.set(sx, -2.125, -9.22);
    hallGroup.add(stepMesh);
    raycastSurfaces.push(stepMesh);
    const stepLip = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.035, 0.04), matGold);
    stepLip.position.set(sx, -1.995, -9.01);
    hallGroup.add(stepLip);
  }

  for (let fx = -5.4; fx <= 5.41; fx += 1.8) {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.2), matGold);
    hood.position.set(fx, -1.69, -9.55);
    hallGroup.add(hood);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.06), matSconceGlow);
    bulb.position.set(fx, -1.68, -9.66);
    hallGroup.add(bulb);
  }

  // =========================================================================
  // 40 UNIFIED PLUSH VELVET SEATS
  // =========================================================================
  const seatBackGeo = new THREE.BoxGeometry(0.96, 0.88, 0.22);
  const seatTopGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.94, 8);
  const seatBaseGeo = new THREE.BoxGeometry(0.92, 0.42, 0.62);
  const seatArmGeo = new THREE.BoxGeometry(0.14, 0.34, 0.66);
  const seatPlateGeo = new THREE.BoxGeometry(0.26, 0.1, 0.03);
  const seatHitGeo = new THREE.BoxGeometry(1.06, 1.15, 0.88);

  for (const seat of seats) {
    const g = new THREE.Group();
    g.position.set(seat.x, seat.y, seat.z);

    const base = new THREE.Mesh(seatBaseGeo, matVelvetDark);
    base.position.set(0, 0.22, -0.02);
    g.add(base);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.56), matSeatCushion);
    pad.position.set(0, 0.46, -0.02);
    g.add(pad);

    const back = new THREE.Mesh(seatBackGeo, matVelvet);
    back.position.set(0, 0.78, 0.25);
    back.rotation.x = 0.12;
    g.add(back);

    const bolster = new THREE.Mesh(seatTopGeo, matSeatCushion);
    bolster.rotation.z = Math.PI / 2;
    bolster.position.set(0, 1.22, 0.29);
    g.add(bolster);

    const plate = new THREE.Mesh(seatPlateGeo, matGold);
    plate.position.set(0, 0.96, 0.37);
    g.add(plate);

    for (const ax of [-0.5, 0.5]) {
      const arm = new THREE.Mesh(seatArmGeo, matVelvetDark);
      arm.position.set(ax, 0.55, 0.02);
      g.add(arm);
      const armCap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.64), matSeatCushion);
      armCap.position.set(ax, 0.73, 0.02);
      g.add(armCap);
    }

    const hitbox = new THREE.Mesh(seatHitGeo, matHitInvis);
    hitbox.position.set(0, 0.62, 0.04);
    hitbox.userData = { interactType: 'seat', seat, label: `Koltuğa Otur (${seat.id})` };
    g.add(hitbox);
    interactables.push(hitbox);

    hallGroup.add(g);
  }

  // =========================================================================
  // 4-SIDED SCREEN FRAME & RED VELVET CURTAINS
  // =========================================================================
  const frameDepth = 0.42;
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0b070c, roughness: 0.9 });
  const borderTop = new THREE.Mesh(new THREE.BoxGeometry(WORLD.SCREEN_W + 1.5, 0.62, frameDepth), frameMat);
  borderTop.position.set(0, WORLD.SCREEN_Y + WORLD.SCREEN_H / 2 + 0.31, WORLD.SCREEN_Z - 0.05);
  hallGroup.add(borderTop);

  const borderBot = new THREE.Mesh(new THREE.BoxGeometry(WORLD.SCREEN_W + 1.5, 0.52, frameDepth), frameMat);
  borderBot.position.set(0, WORLD.SCREEN_Y - WORLD.SCREEN_H / 2 - 0.26, WORLD.SCREEN_Z - 0.05);
  hallGroup.add(borderBot);

  for (const side of [-1, 1]) {
    const borderSide = new THREE.Mesh(new THREE.BoxGeometry(0.55, WORLD.SCREEN_H + 1.2, frameDepth), frameMat);
    borderSide.position.set(side * (WORLD.SCREEN_W / 2 + 0.26), WORLD.SCREEN_Y, WORLD.SCREEN_Z - 0.05);
    hallGroup.add(borderSide);
  }

  const valanceGroup = new THREE.Group();
  const valanceBeam = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.95, 0.7), matVelvet);
  valanceBeam.position.set(0, 5.05, -10.95);
  valanceGroup.add(valanceBeam);
  for (let vx = -6.8; vx <= 6.81; vx += 0.55) {
    const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.96, 7), matVelvetDark);
    fold.position.set(vx, 5.02, -10.65);
    valanceGroup.add(fold);
  }
  const valanceTrim = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.08, 0.1), matGold);
  valanceTrim.position.set(0, 4.55, -10.56);
  valanceGroup.add(valanceTrim);
  hallGroup.add(valanceGroup);

  function buildCurtainHalf() {
    const group = new THREE.Group();
    const curtainW = 6.2;
    const curtainH = 6.65;
    const folds = 10;
    const foldW = curtainW / folds;
    for (let i = 0; i < folds; i++) {
      const fx = -curtainW / 2 + foldW * (i + 0.5);
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(foldW * 0.62, foldW * 0.68, curtainH, 8),
        i % 2 === 0 ? matVelvet : matVelvetDark
      );
      cyl.scale.z = 0.58;
      cyl.position.set(fx, 0, Math.sin(i * 1.1) * 0.06);
      group.add(cyl);
    }
    const hem = new THREE.Mesh(new THREE.BoxGeometry(curtainW, 0.12, 0.28), matGold);
    hem.position.set(0, -curtainH / 2 + 0.06, 0.14);
    group.add(hem);
    return group;
  }

  const leftCurtain = buildCurtainHalf();
  const rightCurtain = buildCurtainHalf();
  leftCurtain.position.set(-3.1, 1.55, -11.06);
  rightCurtain.position.set(3.1, 1.55, -11.06);
  hallGroup.add(leftCurtain, rightCurtain);

  // =========================================================================
  // VINTAGE 35mm FILM PROJECTOR & SPINNING REELS (Back Wall Gallery)
  // =========================================================================
  const projectorGroup = new THREE.Group();
  projectorGroup.position.set(0, 3.35, 9.55);
  hallGroup.add(projectorGroup);

  // Brass wall pedestal shelf
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 1.35), matWallDark);
  shelf.position.set(0, -0.36, 0.28);
  projectorGroup.add(shelf);
  const shelfTrim = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 1.4), matGold);
  shelfTrim.position.set(0, -0.43, 0.28);
  projectorGroup.add(shelfTrim);

  // Gunmetal projector body
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x262630, roughness: 0.42, metalness: 0.72 });
  const projBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 0.78), metalMat);
  projectorGroup.add(projBody);

  // Brass side trim plate
  const projSide = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.56), matGold);
  projSide.position.set(0, 0.02, 0);
  projectorGroup.add(projSide);

  // Brass projection lens pointing toward screen center
  const lensBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.48, 12), matGold);
  lensBarrel.rotation.x = Math.PI / 2;
  lensBarrel.position.set(0, 0.06, -0.54);
  projectorGroup.add(lensBarrel);

  const lensGlassMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8 });
  const lensGlass = new THREE.Mesh(new THREE.CircleGeometry(0.095, 14), lensGlassMat);
  lensGlass.position.set(0, 0.06, -0.785);
  lensGlass.rotation.y = Math.PI;
  projectorGroup.add(lensGlass);

  // Spoked 35mm film reels (spin live in update()!)
  function buildFilmReel() {
    const rg = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 8, 18), matGold);
    rim.rotation.y = Math.PI / 2;
    rg.add(rim);
    const filmRoll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.07, 16),
      new THREE.MeshStandardMaterial({ color: 0x161216, roughness: 0.65 })
    );
    filmRoll.rotation.z = Math.PI / 2;
    rg.add(filmRoll);
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.6, 0.045), matGold);
      spoke.rotation.x = (i / 4) * Math.PI;
      rg.add(spoke);
    }
    return rg;
  }
  const topReel = buildFilmReel();
  topReel.position.set(0, 0.62, -0.22);
  const rearReel = buildFilmReel();
  rearReel.position.set(0, 0.56, 0.42);
  projectorGroup.add(topReel, rearReel);

  // Tiny glowing amber lamp inside projector booth
  const projLamp = new THREE.PointLight(0xffe0aa, 3.0, 6.0, 1.5);
  projLamp.position.set(0, 0.25, -0.85);
  projectorGroup.add(projLamp);

  // Volumetric projector light cone streaming straight from the lens to the cinema screen!
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffecd0,
    transparent: true,
    opacity: 0.038,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beamGeo = new THREE.ConeGeometry(4.4, 20.6, 18, 1, true);
  beamGeo.translate(0, -10.3, 0);
  beamGeo.rotateX(Math.PI / 2);
  const projBeam = new THREE.Mesh(beamGeo, beamMat);
  projBeam.position.set(0, 3.41, 8.76);
  projBeam.lookAt(0, WORLD.SCREEN_Y, WORLD.SCREEN_Z);
  hallGroup.add(projBeam);

  // Soft circular floating dust motes
  const dustCount = 260;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustPhases = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 17.5;
    dustPositions[i * 3 + 1] = -1.4 + Math.random() * 6.8;
    dustPositions[i * 3 + 2] = -9.8 + Math.random() * 19.2;
    dustPhases[i] = Math.random() * Math.PI * 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dotCanvas = document.createElement('canvas');
  dotCanvas.width = 32;
  dotCanvas.height = 32;
  const dctx = dotCanvas.getContext('2d');
  const dgrad = dctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  dgrad.addColorStop(0, 'rgba(255, 240, 205, 1)');
  dgrad.addColorStop(0.5, 'rgba(255, 224, 175, 0.45)');
  dgrad.addColorStop(1, 'rgba(255, 224, 175, 0)');
  dctx.fillStyle = dgrad;
  dctx.fillRect(0, 0, 32, 32);
  const dustTex = new THREE.CanvasTexture(dotCanvas);
  const dustMat = new THREE.PointsMaterial({
    color: 0xffe8c2,
    map: dustTex,
    size: 0.085,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  hallGroup.add(new THREE.Points(dustGeo, dustMat));

  // Thin collider right at the back screen/curtains so the entire stage & front wings are walkable!
  colliders.push({ minX: -WORLD.HALL_HALF_W, maxX: WORLD.HALL_HALF_W, minZ: -12.5, maxZ: -10.95 });

  // =========================================================================
  // 2. LEFT SIDE ROOM (ÇIKIŞ 02): BÜFE, ATARİ, JUKEBOX & MISIR BASKETİ
  //    X ∈ [-19.5, -9.5], Z ∈ [0.0, 9.2], Y = -0.40
  // =========================================================================
  const leftRoom = new THREE.Group();
  scene.add(leftRoom);

  const srY = WORLD.SIDE_ROOM_Y;
  const srZMin = WORLD.SIDE_ROOM_Z_MIN;
  const srZMax = WORLD.SIDE_ROOM_Z_MAX;
  const srLen = srZMax - srZMin; // 9.2
  const srMidZ = (srZMin + srZMax) / 2; // 4.6
  const srD = WORLD.SIDE_ROOM_DEPTH; // 10.0
  const srH = WORLD.SIDE_ROOM_CEIL_Y;

  function buildSideRoomShell(parent, side, floorMat) {
    const cx = side * (WORLD.HALL_HALF_W + srD / 2);
    const farX = side * (WORLD.HALL_HALF_W + srD + 0.2);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(srD + 0.4, 0.4, srLen + 0.4), floorMat);
    floor.position.set(cx, srY - 0.2, srMidZ);
    parent.add(floor);
    raycastSurfaces.push(floor);

    const ceil = new THREE.Mesh(new THREE.BoxGeometry(srD + 0.6, 0.4, srLen + 0.6), matCeiling);
    ceil.position.set(cx, srY + srH + 0.2, srMidZ);
    parent.add(ceil);

    const farWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, srH + 0.4, srLen + 0.6), matWallWood);
    farWall.position.set(farX, srY + srH / 2, srMidZ);
    parent.add(farWall);
    raycastSurfaces.push(farWall);

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(srD + 0.6, srH + 0.4, 0.4), matWallWood);
    northWall.position.set(cx, srY + srH / 2, srZMin - 0.2);
    parent.add(northWall);
    raycastSurfaces.push(northWall);

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(srD + 0.6, srH + 0.4, 0.4), matWallWood);
    southWall.position.set(cx, srY + srH / 2, srZMax + 0.2);
    parent.add(southWall);
    raycastSurfaces.push(southWall);

    // Warm chandelier ring in side room
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), matGold);
    rod.position.set(cx, srY + srH - 0.3, srMidZ);
    parent.add(rod);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 8, 18), matGold);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(cx, srY + srH - 0.62, srMidZ);
    parent.add(ring);

    // Perimeter AABB colliders for this side room
    const xOuter = side === -1 ? -WORLD.HALL_HALF_W - srD : WORLD.HALL_HALF_W + srD;
    const minRx = Math.min(xOuter, side * WORLD.HALL_HALF_W);
    const maxRx = Math.max(xOuter, side * WORLD.HALL_HALF_W);
    colliders.push({ minX: minRx, maxX: maxRx, minZ: srZMin - 0.4, maxZ: srZMin + 0.1 });
    colliders.push({ minX: minRx, maxX: maxRx, minZ: srZMax - 0.1, maxZ: srZMax + 0.4 });
    if (side === -1) {
      colliders.push({ minX: xOuter - 0.4, maxX: xOuter + 0.1, minZ: srZMin, maxZ: srZMax });
    } else {
      colliders.push({ minX: xOuter - 0.1, maxX: xOuter + 0.4, minZ: srZMin, maxZ: srZMax });
    }
  }

  buildSideRoomShell(leftRoom, -1, matCarpetSide);

  // Retro Parody Movie Posters in Left Room
  const posterSpecs = [
    { x: -16.8, y: srY + 2.15, z: 0.25, rotY: 0, title: 'SON\nSEANS', tag: 'SALON 04 KLASİĞİ', pal: ['#291438', '#0d091a', '#e8ba62'] },
    { x: -17.2, y: srY + 2.15, z: 8.95, rotY: Math.PI, title: 'GECE YARISI\nMISIRI', tag: 'BOL TEREYAĞLI MACERA', pal: ['#4a1520', '#16080d', '#f29f4b'] },
    { x: -11.4, y: srY + 2.15, z: 8.95, rotY: Math.PI, title: 'BİR AVUÇ\nKADİFE', tag: 'UNUTULMAZ FİNAL', pal: ['#143038', '#081217', '#35d9a5'] },
  ];
  for (const p of posterSpecs) {
    const pg = new THREE.Group();
    pg.position.set(p.x, p.y, p.z);
    pg.rotation.y = p.rotY;
    pg.add(new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.18, 0.1), matGold));
    const pTex = createPosterTexture(p.title, p.tag, p.pal);
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(1.34, 2.02),
      new THREE.MeshStandardMaterial({ map: pTex, emissive: 0xffe8c2, emissiveMap: pTex, emissiveIntensity: 0.25 })
    );
    art.position.z = 0.06;
    pg.add(art);
    leftRoom.add(pg);
  }

  // BÜFE / POPCORN COUNTER (against far left wall X = -17.9, Z = 4.6)
  const bufeGroup = new THREE.Group();
  bufeGroup.position.set(-17.9, srY, 4.6);
  leftRoom.add(bufeGroup);

  const counterBase = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.08, 5.2), matVelvet);
  counterBase.position.set(0, 0.54, 0);
  bufeGroup.add(counterBase);
  const counterTrim = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.08, 5.26), matGold);
  counterTrim.position.set(0, 0.56, 0);
  bufeGroup.add(counterTrim);
  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.12, 5.45),
    new THREE.MeshStandardMaterial({ color: 0xf2e4cf, roughness: 0.35, metalness: 0.08 })
  );
  counterTop.position.set(0.12, 1.14, 0);
  bufeGroup.add(counterTop);

  const bufeSignTex = createMarqueeTexture('BÜFE', 'TAZE PATLAMIŞ MISIR & SOĞUK KOLA');
  const bufeSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.88, 4.2),
    new THREE.MeshStandardMaterial({ map: bufeSignTex, emissive: 0xffd280, emissiveMap: bufeSignTex, emissiveIntensity: 0.65 })
  );
  bufeSign.position.set(0.85, 3.05, 0);
  bufeGroup.add(bufeSign);

  // Bouncing Popcorn Machine
  const popMachine = new THREE.Group();
  popMachine.position.set(0.32, 1.2, -1.1);
  const pmBottom = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.32, 1.0), matVelvet);
  pmBottom.position.y = 0.16;
  popMachine.add(pmBottom);
  const pmTop = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.22, 1.08), matVelvet);
  pmTop.position.y = 1.44;
  popMachine.add(pmTop);
  const pmGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.94, 1.0, 0.94),
    new THREE.MeshStandardMaterial({ color: 0xfff0c4, transparent: true, opacity: 0.28, roughness: 0.15 })
  );
  pmGlass.position.y = 0.82;
  popMachine.add(pmGlass);
  for (const px of [-0.46, 0.46]) {
    for (const pz of [-0.46, 0.46]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.02, 0.06), matGold);
      post.position.set(px, 0.82, pz);
      popMachine.add(post);
    }
  }
  const machineKernels = [];
  const kGeo = new THREE.IcosahedronGeometry(0.06, 0);
  const kMat = new THREE.MeshStandardMaterial({ color: 0xffe27a, roughness: 0.6 });
  for (let i = 0; i < 20; i++) {
    const k = new THREE.Mesh(kGeo, kMat);
    k.position.set((Math.random() - 0.5) * 0.68, 0.42 + Math.random() * 0.25, (Math.random() - 0.5) * 0.68);
    k.userData = { baseY: 0.4, phase: Math.random() * Math.PI * 2, speed: 2.2 + Math.random() * 3.5, amp: 0.08 + Math.random() * 0.36 };
    popMachine.add(k);
    machineKernels.push(k);
  }
  const pmLight = new THREE.PointLight(0xffcf63, 3.2, 4.0);
  pmLight.position.set(0, 1.1, 0);
  popMachine.add(pmLight);
  bufeGroup.add(popMachine);

  // Decorative buckets & soda dispenser
  const stripeTex = createPopcornStripeTexture();
  const bucketMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.6 });
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.34, 10), bucketMat);
    b.position.set(0.72, 1.37, 0.4 + i * 0.45);
    bufeGroup.add(b);
  }
  const sodaBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 0.9, 1.05),
    new THREE.MeshStandardMaterial({ color: 0x222633, roughness: 0.35, metalness: 0.5 })
  );
  sodaBox.position.set(0.22, 1.65, 1.65);
  bufeGroup.add(sodaBox);

  const bufeHit = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.4, 5.5), matHitInvis);
  bufeHit.position.set(0.25, 1.2, 0);
  bufeHit.userData = { interactType: 'popcorn_refill', label: 'Taze Patlamış Mısır Doldur (+20 🍿)' };
  bufeGroup.add(bufeHit);
  interactables.push(bufeHit);
  colliders.push({ minX: -19.5, maxX: -16.45, minZ: 1.8, maxZ: 7.4 });

  // RETRO ATARİ CABINET (North wall of Left Room: X = -14.2, Z = 1.15)
  const arcadeAttract = createArcadeAttractTexture();
  const arcadeGroup = new THREE.Group();
  arcadeGroup.position.set(-14.2, srY, 1.15);
  leftRoom.add(arcadeGroup);

  const arcBodyMat = new THREE.MeshStandardMaterial({ color: 0x1c152b, roughness: 0.55, metalness: 0.15 });
  const arcTrimMat = new THREE.MeshStandardMaterial({ color: 0x2ee8a5, emissive: 0x1fc488, emissiveIntensity: 0.9 });
  const arcBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.25, 1.05), arcBodyMat);
  arcBase.position.y = 1.125;
  arcadeGroup.add(arcBase);
  for (const ax of [-0.56, 0.56]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.15, 0.06), arcTrimMat);
    strip.position.set(ax, 1.12, 0.52);
    arcadeGroup.add(strip);
  }
  const arcScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.64),
    new THREE.MeshBasicMaterial({ map: arcadeAttract.texture })
  );
  arcScreen.position.set(0, 1.48, 0.54);
  arcScreen.rotation.x = -0.14;
  arcadeGroup.add(arcScreen);

  const arcMarqueeTex = createMarqueeTexture('ATARİ', 'YILAN • PONG');
  const arcHeader = new THREE.Mesh(
    new THREE.BoxGeometry(1.06, 0.36, 0.12),
    new THREE.MeshStandardMaterial({ map: arcMarqueeTex, emissive: 0xffe09c, emissiveMap: arcMarqueeTex, emissiveIntensity: 0.85 })
  );
  arcHeader.position.set(0, 2.08, 0.56);
  arcadeGroup.add(arcHeader);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.14, 0.45), arcBodyMat);
  deck.position.set(0, 1.02, 0.68);
  deck.rotation.x = 0.18;
  arcadeGroup.add(deck);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 6), matGold);
  stick.position.set(-0.26, 1.15, 0.72);
  arcadeGroup.add(stick);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshStandardMaterial({ color: 0xe83b4a }));
  knob.position.set(-0.26, 1.24, 0.72);
  arcadeGroup.add(knob);
  for (let bi = 0; bi < 3; bi++) {
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.03, 8),
      new THREE.MeshBasicMaterial({ color: [0xffd15c, 0x2ee8a5, 0xff5a6e][bi] })
    );
    btn.position.set(0.08 + bi * 0.12, 1.1, 0.72);
    arcadeGroup.add(btn);
  }

  const arcadeHit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 1.6), matHitInvis);
  arcadeHit.position.set(0, 1.2, 0.35);
  arcadeHit.userData = { interactType: 'arcade', label: 'Retro Atari Oyna (Yılan / Pong)' };
  arcadeGroup.add(arcadeHit);
  interactables.push(arcadeHit);
  colliders.push({ minX: -14.95, maxX: -13.45, minZ: 0.4, maxZ: 1.9 });

  // İNTERAKTİF JUKEBOX (North wall of Left Room: X = -11.4, Z = 1.15)
  const jukeboxGroup = new THREE.Group();
  jukeboxGroup.position.set(-11.4, srY, 1.15);
  leftRoom.add(jukeboxGroup);

  const jbBody = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.55, 0.85), matWallWood);
  jbBody.position.y = 0.78;
  jukeboxGroup.add(jbBody);
  const jbArch = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.85, 14, 1, false, 0, Math.PI), matWallWood);
  jbArch.rotation.z = Math.PI / 2;
  jbArch.rotation.y = Math.PI / 2;
  jbArch.position.set(0, 1.55, 0);
  jukeboxGroup.add(jbArch);

  const jbNeonMat = new THREE.MeshStandardMaterial({ color: 0xffb85c, emissive: 0xff8a3d, emissiveIntensity: 1.4 });
  const jbNeonArch = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.055, 8, 18, Math.PI), jbNeonMat);
  jbNeonArch.position.set(0, 1.55, 0.44);
  jukeboxGroup.add(jbNeonArch);

  const vinylDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.03, 16),
    new THREE.MeshStandardMaterial({ color: 0x111116, roughness: 0.25, metalness: 0.6 })
  );
  vinylDisc.rotation.x = Math.PI / 2;
  vinylDisc.position.set(0, 1.52, 0.43);
  const vinylLabel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12), new THREE.MeshBasicMaterial({ color: 0xe7c073 }));
  vinylDisc.add(vinylLabel);
  jukeboxGroup.add(vinylDisc);

  for (let gy = 0.25; gy <= 1.05; gy += 0.16) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.05, 0.05), matGold);
    bar.position.set(0, gy, 0.44);
    jukeboxGroup.add(bar);
  }

  const jukeboxHit = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.3, 1.5), matHitInvis);
  jukeboxHit.position.set(0, 1.15, 0.25);
  jukeboxHit.userData = { interactType: 'jukebox', label: 'Jukebox — Müziği Değiştir 🎵' };
  jukeboxGroup.add(jukeboxHit);
  interactables.push(jukeboxHit);
  colliders.push({ minX: -12.15, maxX: -10.65, minZ: 0.4, maxZ: 1.8 });

  // MISIR BASKETİ STAND (South wall of Left Room: X = -14.0, Z = 8.15)
  const basketBoard = createBasketScoreboardTexture();
  const basketGroup = new THREE.Group();
  basketGroup.position.set(-14.0, srY, 8.15);
  basketGroup.rotation.y = Math.PI;
  leftRoom.add(basketGroup);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 8), matGold);
  pole.position.set(0, 1.4, -0.35);
  basketGroup.add(pole);

  const boardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 0.78, 0.12),
    new THREE.MeshStandardMaterial({ map: basketBoard.texture, emissive: 0xffffff, emissiveMap: basketBoard.texture, emissiveIntensity: 0.45 })
  );
  boardMesh.position.set(0, 2.58, -0.25);
  basketGroup.add(boardMesh);

  const hoopMat = new THREE.MeshStandardMaterial({ color: 0xff6b2c, emissive: 0xff4c12, emissiveIntensity: 0.85 });
  const hoopRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 8, 18), hoopMat);
  hoopRing.rotation.x = Math.PI / 2;
  hoopRing.position.set(0, 1.98, 0.28);
  basketGroup.add(hoopRing);

  const catchBin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.28, 0.72, 12, 1, true), bucketMat);
  catchBin.material.side = THREE.DoubleSide;
  catchBin.position.set(0, 0.36, 0.28);
  basketGroup.add(catchBin);

  const throwLine = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.1),
    new THREE.MeshBasicMaterial({ color: 0xe7c073, transparent: true, opacity: 0.7 })
  );
  throwLine.rotation.x = -Math.PI / 2;
  throwLine.position.set(-14.0, srY + 0.02, 5.2);
  leftRoom.add(throwLine);

  colliders.push({ minX: -14.8, maxX: -13.2, minZ: 7.45, maxZ: 9.0 });

  const basketHoop = {
    x: -14.0,
    y: srY + 1.98, // 1.58
    z: 7.87,
    radius: 0.45,
  };

  // =========================================================================
  // 3. RIGHT SIDE ROOM (ÇIKIŞ 06): UNO KART OYUNU SALONU
  //    X ∈ [+9.5, +19.5], Z ∈ [0.0, 9.2], Y = -0.40
  // =========================================================================
  const rightRoom = new THREE.Group();
  scene.add(rightRoom);

  buildSideRoomShell(rightRoom, 1, matCarpetUno);

  // Decorative "UNO SALONU" marquee plaque on the far east wall
  const unoMarqueeTex = createMarqueeTexture('UNO SALONU', 'MASAYA OTUR • KARTLARI ORTAYA AT');
  const unoMarquee = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.96, 4.4),
    new THREE.MeshStandardMaterial({ map: unoMarqueeTex, emissive: 0xffe09c, emissiveMap: unoMarqueeTex, emissiveIntensity: 0.65 })
  );
  unoMarquee.position.set(19.28, srY + 2.55, 4.6);
  rightRoom.add(unoMarquee);

  // Hanging Emerald Card-Table Lamp above the center UNO table
  const lampGroup = new THREE.Group();
  lampGroup.position.set(UNO_TABLE.x, srY + 2.55, UNO_TABLE.z);
  const lampCord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6), matGold);
  lampCord.position.y = 0.85;
  lampGroup.add(lampCord);
  const lampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.75, 0.42, 16, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x1a8f63, roughness: 0.45, metalness: 0.25, side: THREE.DoubleSide })
  );
  lampGroup.add(lampShade);
  const lampBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff1c9 })
  );
  lampBulb.position.y = -0.1;
  lampGroup.add(lampBulb);
  rightRoom.add(lampGroup);

  // Round 3D Felt Card Table at (14.5, -0.40, 4.6)
  const tableGroup = new THREE.Group();
  tableGroup.position.set(UNO_TABLE.x, srY, UNO_TABLE.z);
  rightRoom.add(tableGroup);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b1f22, roughness: 0.6, metalness: 0.12 });
  const feltMat = new THREE.MeshStandardMaterial({ color: 0x136a48, roughness: 0.92, metalness: 0.04 });

  // Pedestal base
  const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 0.12, 16), woodMat);
  pedBase.position.y = 0.06;
  tableGroup.add(pedBase);
  const pedCol = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.72, 12), woodMat);
  pedCol.position.y = 0.42;
  tableGroup.add(pedCol);

  // Mahogany outer rim + brass inlay ring + green baize tabletop (top at local Y = 0.82 -> world Y = 0.42)
  const tableRim = new THREE.Mesh(new THREE.CylinderGeometry(UNO_TABLE.radius + 0.14, UNO_TABLE.radius + 0.1, 0.12, 28), woodMat);
  tableRim.position.y = 0.76;
  tableGroup.add(tableRim);
  const tableGoldRing = new THREE.Mesh(new THREE.TorusGeometry(UNO_TABLE.radius + 0.04, 0.03, 8, 32), matGold);
  tableGoldRing.rotation.x = Math.PI / 2;
  tableGoldRing.position.y = 0.825;
  tableGroup.add(tableGoldRing);
  const tableFelt = new THREE.Mesh(new THREE.CylinderGeometry(UNO_TABLE.radius, UNO_TABLE.radius, 0.04, 28), feltMat);
  tableFelt.position.y = 0.81;
  tableGroup.add(tableFelt);
  raycastSurfaces.push(tableFelt);

  // Table center collider
  colliders.push({
    minX: UNO_TABLE.x - 1.15,
    maxX: UNO_TABLE.x + 1.15,
    minZ: UNO_TABLE.z - 1.15,
    maxZ: UNO_TABLE.z + 1.15,
  });

  // Dedicated anchor sitting strictly flush ABOVE tableFelt top surface (world Y = 0.435)!
  const unoTableAnchor = new THREE.Group();
  unoTableAnchor.position.set(UNO_TABLE.x, UNO_TABLE.topY + 0.015, UNO_TABLE.z);
  scene.add(unoTableAnchor);

  // 4 Plush Lounge Chairs around the UNO Table
  for (const us of UNO_SEATS) {
    const cg = new THREE.Group();
    cg.position.set(us.x, us.y, us.z);
    cg.rotation.y = us.yaw;

    const cLegGeo = new THREE.CylinderGeometry(0.03, 0.025, 0.44, 6);
    for (const lx of [-0.24, 0.24]) {
      for (const lz of [-0.22, 0.22]) {
        const leg = new THREE.Mesh(cLegGeo, matGold);
        leg.position.set(lx, 0.22, lz);
        cg.add(leg);
      }
    }
    const cPad = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 0.62), matSeatCushion);
    cPad.position.set(0, 0.47, 0);
    cg.add(cPad);

    const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.62, 0.16), matVelvet);
    cBack.position.set(0, 0.82, 0.26);
    cBack.rotation.x = 0.1;
    cg.add(cBack);

    const cHit = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, 0.95), matHitInvis);
    cHit.position.set(0, 0.65, 0);
    cHit.userData = { interactType: 'uno_seat', unoSeat: us, label: `UNO Masasına Otur (${us.id})` };
    cg.add(cHit);
    interactables.push(cHit);

    rightRoom.add(cg);
  }

  // =========================================================================
  // ANIMATED WORLD STATE UPDATER
  // =========================================================================
  let targetCurtain = 0.34;
  let currentCurtain = 0.34;
  let targetDimmer = 1.35;
  let currentDimmer = 1.35;
  let arcadeFrameAccum = 0;

  function setCurtainTarget(val) {
    targetCurtain = Math.max(0, Math.min(1, val));
  }
  function setDimmerTarget(val) {
    targetDimmer = Math.max(0.04, Math.min(1.5, val));
  }

  function updateSwingPortal(portal, playerPositions, dt, side) {
    let near = false;
    for (const pos of playerPositions) {
      if (Math.hypot(pos.x - portal.doorX, pos.z - portal.doorZ) < 2.65) {
        near = true;
        break;
      }
    }
    const target = near ? 1.0 : 0.0;
    portal.amount += (target - portal.amount) * Math.min(1, dt * 5.2);
    // Swing cleanly away from doorway
    portal.leftLeaf.rotation.y = portal.amount * 1.38 * -side;
    portal.rightLeaf.rotation.y = -portal.amount * 1.38 * -side;
  }

  function update(dt, elapsed, playerPositions, isMoviePlaying, jukeboxActive) {
    // 1. Velvet curtains
    currentCurtain += (targetCurtain - currentCurtain) * Math.min(1, dt * 2.2);
    const scaleX = 1.0 - currentCurtain * 0.76;
    const halfSpan = 3.1 * scaleX;
    const outerEdge = 6.2 + currentCurtain * 0.85;
    leftCurtain.scale.x = scaleX;
    rightCurtain.scale.x = scaleX;
    leftCurtain.position.x = -(outerEdge - halfSpan);
    rightCurtain.position.x = +(outerEdge - halfSpan);

    // 2. Smooth house lights dimmer (wide dark-cinema vs bright-hall contrast!)
    currentDimmer += (targetDimmer - currentDimmer) * Math.min(1, dt * 1.9);
    hemiLight.intensity = 0.06 + currentDimmer * 0.82;
    for (const hl of hallLights) {
      hl.light.intensity = hl.baseIntensity * currentDimmer;
    }
    for (const m of sconceGlowMats) {
      m.emissiveIntensity = 0.08 + currentDimmer * 1.45;
    }

    // 3. Vintage 35mm Projector Reels + Beam Glow
    const reelSpeed = isMoviePlaying ? 2.4 : 0.48;
    topReel.rotation.x -= dt * reelSpeed;
    rearReel.rotation.x -= dt * (reelSpeed * 0.92);

    if (isMoviePlaying) {
      const flicker = 0.88 + Math.sin(elapsed * 4.3) * 0.08 + Math.sin(elapsed * 11.7) * 0.04;
      screenBounceLight.intensity = 6.5 * flicker;
      screenBounceLight.color.setHSL((elapsed * 0.025) % 1, 0.25, 0.72);
      beamMat.opacity = 0.105 * flicker;
      projLamp.intensity = 5.4 * flicker;
    } else {
      screenBounceLight.intensity = 2.4;
      screenBounceLight.color.setHex(0xffd79b);
      beamMat.opacity = 0.058;
      projLamp.intensity = 2.6;
    }

    // 4. Both Side-Room Swinging Doors
    updateSwingPortal(leftPortalDoors, playerPositions, dt, -1);
    updateSwingPortal(rightPortalDoors, playerPositions, dt, 1);

    // 5. Floating dust motes
    const posAttr = dustGeo.attributes.position;
    for (let i = 0; i < dustCount; i++) {
      let y = posAttr.getY(i) + Math.sin(elapsed * 0.5 + dustPhases[i]) * dt * 0.08;
      let x = posAttr.getX(i) + Math.cos(elapsed * 0.35 + dustPhases[i]) * dt * 0.05;
      if (y > 5.8) y = -1.5;
      if (x > 8.8) x = -8.8;
      if (x < -8.8) x = 8.8;
      posAttr.setXY(i, x, y);
    }
    posAttr.needsUpdate = true;

    // 6. Bouncing popcorn kernels in Büfe room
    for (const k of machineKernels) {
      const u = k.userData;
      k.position.y = u.baseY + Math.abs(Math.sin(elapsed * u.speed + u.phase)) * u.amp;
      k.rotation.x += dt * 2.2;
      k.rotation.y += dt * 1.7;
    }

    // 7. Jukebox vinyl & neon
    if (jukeboxActive) {
      vinylDisc.rotation.z -= dt * 2.8;
      jbNeonMat.emissive.setHSL((elapsed * 0.14) % 1, 0.85, 0.55);
      jbNeonMat.emissiveIntensity = 1.45 + Math.sin(elapsed * 5.0) * 0.3;
    } else {
      jbNeonMat.emissive.setHex(0x885225);
      jbNeonMat.emissiveIntensity = 0.4;
    }

    // 8. 3D Arcade CRT attract screen (~12fps)
    arcadeFrameAccum += dt;
    if (arcadeFrameAccum > 0.08) {
      arcadeFrameAccum = 0;
      arcadeAttract.update(elapsed);
    }
  }

  return {
    seats,
    unoSeats: UNO_SEATS,
    unoTableAnchor,
    unoTableLight,
    interactables,
    colliders,
    raycastSurfaces,
    basketHoop,
    basketBoard,
    setCurtainTarget,
    setDimmerTarget,
    getCurtainTarget: () => targetCurtain,
    getDimmerTarget: () => targetDimmer,
    update,
  };
}
