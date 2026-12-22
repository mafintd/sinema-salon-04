import * as THREE from 'three';
import { WORLD, SEAT_ROWS, buildSeatList } from './config.js';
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
  const seats = buildSeatList();

  // Shared PBR-ish stylized materials
  const matCarpetHall = new THREE.MeshStandardMaterial({
    map: createCarpetTexture(9, 11),
    roughness: 0.92,
    metalness: 0.04,
  });
  const matCarpetFoyer = new THREE.MeshStandardMaterial({
    map: createCarpetTexture(9, 6),
    roughness: 0.88,
    metalness: 0.06,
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

  // =========================================================================
  // LIGHTING (with dynamic movie dimmer!)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0xffddb8, 0x261224, 0.72);
  scene.add(hemiLight);

  const hallLights = [];
  const sconceGlowMats = [matSconceGlow];

  // Warm sconce point lights in Salon 04
  const hallLightPositions = [
    [-7.8, 3.3, 4.5], [7.8, 3.3, 4.5],
    [-7.8, 2.5, -1.5], [7.8, 2.5, -1.5],
    [-7.8, 1.8, -7.2], [7.8, 1.8, -7.2],
    [0, 4.5, 1.0],
  ];
  for (const [lx, ly, lz] of hallLightPositions) {
    const pt = new THREE.PointLight(0xffa652, 11, 16, 1.6);
    pt.position.set(lx, ly, lz);
    scene.add(pt);
    hallLights.push({ light: pt, baseIntensity: lx === 0 ? 7.5 : 10.5 });
  }

  // Dynamic bounce light from the cinema screen onto the audience
  const screenBounceLight = new THREE.PointLight(0x9ec5ff, 3.0, 22, 1.3);
  screenBounceLight.position.set(0, 1.6, -9.2);
  scene.add(screenBounceLight);

  // Cozy Foyer ceiling lights (always warm & bright!)
  const foyerLightPositions = [
    [0, 4.3, 14.5],
    [-5.8, 4.0, 15.5],
    [6.0, 4.0, 15.8],
    [0, 4.2, 19.2],
  ];
  for (const [lx, ly, lz] of foyerLightPositions) {
    const pt = new THREE.PointLight(0xffbe76, 14, 15, 1.5);
    pt.position.set(lx, ly, lz);
    scene.add(pt);
  }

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

  // Side walls & front wall behind screen
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, hallWallH, hallLen), matWallDark);
  leftWall.position.set(-WORLD.HALL_HALF_W - 0.2, hallWallMidY, hallMidZ);
  hallGroup.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, hallWallH, hallLen), matWallDark);
  rightWall.position.set(WORLD.HALL_HALF_W + 0.2, hallWallMidY, hallMidZ);
  hallGroup.add(rightWall);

  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(hallW + 0.8, hallWallH, 0.5), matWallDark);
  frontWall.position.set(0, hallWallMidY, WORLD.HALL_Z_MIN - 0.25);
  hallGroup.add(frontWall);

  // Ceiling with Art Deco ribs
  const hallCeiling = new THREE.Mesh(new THREE.BoxGeometry(hallW + 0.8, 0.4, hallLen + 0.4), matCeiling);
  hallCeiling.position.set(0, WORLD.HALL_CEIL_Y + 0.2, hallMidZ);
  hallGroup.add(hallCeiling);

  for (let z = -10; z <= 8; z += 3.6) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(hallW, 0.28, 0.35), matWallWood);
    beam.position.set(0, WORLD.HALL_CEIL_Y - 0.14, z);
    hallGroup.add(beam);
    const goldStrip = new THREE.Mesh(new THREE.BoxGeometry(hallW - 0.4, 0.05, 0.08), matGold);
    goldStrip.position.set(0, WORLD.HALL_CEIL_Y - 0.3, z);
    hallGroup.add(goldStrip);
  }

  // Ribbed Art Deco side pillars, vertical amber sconces & surround speakers
  const pillarZs = [-9.2, -6.2, -3.2, -0.2, 2.8, 5.8, 8.6];
  for (const side of [-1, 1]) {
    const wx = side * (WORLD.HALL_HALF_W - 0.08);
    for (let i = 0; i < pillarZs.length; i++) {
      const pz = pillarZs[i];
      // Wood slat pilaster
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.24, hallWallH, 0.45), matWallWood);
      pilaster.position.set(wx, hallWallMidY, pz);
      hallGroup.add(pilaster);

      // Gold vertical accent line
      const goldLine = new THREE.Mesh(new THREE.BoxGeometry(0.06, hallWallH, 0.07), matGold);
      goldLine.position.set(wx - side * 0.12, hallWallMidY, pz);
      hallGroup.add(goldLine);

      // Warm Art Deco dual-bar wall sconce on alternating pillars
      if (i >= 1 && i <= 5) {
        const sy = 2.6 - (5 - i) * 0.28;
        const sconceBase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.3, 0.28), matGold);
        sconceBase.position.set(wx - side * 0.14, sy, pz + 0.65);
        hallGroup.add(sconceBase);

        for (const dz of [-0.07, 0.07]) {
          const tube = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.16, 0.07), matSconceGlow);
          tube.position.set(wx - side * 0.2, sy, pz + 0.65 + dz);
          hallGroup.add(tube);
        }

        // Surround speaker mounted right next to sconce (just like screenshot!)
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
        spk.position.set(wx - side * 0.28, sy - 0.15, pz + 1.35);
        spk.rotation.y = side * 0.25;
        hallGroup.add(spk);
      }
    }
  }

  // Iconic Glowing Green Turkish Exit Signs ("ÇIKIŞ 01", "ÇIKIŞ 02", "ÇIKIŞ 06")
  function addExitDoor(side, z, signText, numText, floorY) {
    const x = side * (WORLD.HALL_HALF_W - 0.06);
    const doorGroup = new THREE.Group();
    doorGroup.position.set(x, floorY, z);
    doorGroup.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;

    // Dark recessed exit door frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.55, 0.18), matWallWood);
    frame.position.set(0, 1.28, 0);
    doorGroup.add(frame);

    const doorPanel = new THREE.Mesh(
      new THREE.BoxGeometry(1.48, 2.38, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x231b24, roughness: 0.75 })
    );
    doorPanel.position.set(0, 1.2, 0.04);
    doorGroup.add(doorPanel);

    // Number plaque ("02", "01", "06")
    const plaqueMat = new THREE.MeshStandardMaterial({
      map: createPlaqueTexture(numText),
      roughness: 0.6,
    });
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.42), plaqueMat);
    plaque.position.set(0, 1.65, 0.12);
    doorGroup.add(plaque);

    // Glowing emerald green ÇIKIŞ sign box above door (crisp readable lettering)
    const signTex = createExitSignTexture(signText);
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0x18a36c,
      emissiveMap: signTex,
      emissiveIntensity: 0.62,
      roughness: 0.3,
    });
    const signMesh = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.56, 0.14), signMat);
    signMesh.position.set(0, 2.95, 0.12);
    doorGroup.add(signMesh);

    // Subtle green glow bar underneath sign
    const glowBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.05, 0.16),
      new THREE.MeshBasicMaterial({ color: 0x7bffcc })
    );
    glowBar.position.set(0, 2.63, 0.14);
    doorGroup.add(glowBar);

    // Tiny emerald accent light
    const exitPt = new THREE.PointLight(0x28e8a2, 2.2, 5.5, 1.8);
    exitPt.position.set(0, 2.9, 0.65);
    doorGroup.add(exitPt);

    hallGroup.add(doorGroup);
  }

  addExitDoor(-1, 3.6,  'ÇIKIŞ 02', '02', -0.75);
  addExitDoor(-1, -4.6, 'ÇIKIŞ 01', '01', -2.25);
  addExitDoor( 1, 1.4,  'ÇIKIŞ 06', '06', -1.15);
  addExitDoor( 1, -4.6, 'ÇIKIŞ 05', '05', -2.25);

  // =========================================================================
  // TIERED FLOOR, RAMPS, STAGE & SEAT ROWS
  // =========================================================================
  // Back walkway (Z = 6.8 to 10.0, Y = 0)
  const backWalkway = new THREE.Mesh(new THREE.BoxGeometry(hallW, 0.4, 3.2), matCarpetHall);
  backWalkway.position.set(0, -0.2, 8.4);
  hallGroup.add(backWalkway);

  // Front pit (Z = -12.2 to -4.1, Y = -2.25)
  const frontPit = new THREE.Mesh(new THREE.BoxGeometry(hallW, 0.4, 8.2), matCarpetHall);
  frontPit.position.set(0, -2.45, -8.15);
  hallGroup.add(frontPit);

  // Sloped aisle ramps (center + left + right) from Z = 6.8 (Y=0) to Z = -4.1 (Y=-2.25)
  const rampRun = 6.8 - (-4.1); // 10.9m
  const rampDrop = 2.25;
  const rampHyp = Math.hypot(rampRun, rampDrop);
  const rampAngle = Math.atan2(rampDrop, rampRun);
  const rampMidZ = (6.8 + (-4.1)) / 2;
  const rampMidY = -rampDrop / 2;

  function addAisleRamp(centerX, width) {
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(width, 0.3, rampHyp), matCarpetHall);
    ramp.position.set(centerX, rampMidY - 0.15, rampMidZ);
    ramp.rotation.x = -rampAngle;
    hallGroup.add(ramp);
  }
  addAisleRamp(0, 2.64);
  addAisleRamp(-7.9, 3.2);
  addAisleRamp(7.9, 3.2);

  // Warm golden LED guide strips along the center aisle edges
  for (const sx of [-1.28, 1.28]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, rampHyp), matStepLed);
    strip.position.set(sx, rampMidY + 0.02, rampMidZ);
    strip.rotation.x = -rampAngle;
    hallGroup.add(strip);
  }

  // Seating Tier Platforms (5 rows x Left/Right blocks)
  for (const row of SEAT_ROWS) {
    for (const bx of [-3.82, 3.82]) {
      const platH = row.floorY + 2.45;
      const plat = new THREE.Mesh(new THREE.BoxGeometry(5.05, platH, 2.12), matCarpetHall);
      plat.position.set(bx, row.floorY - platH / 2, row.z);
      hallGroup.add(plat);

      // Subtle gold stair nosing strip on front lip of each tier
      const lip = new THREE.Mesh(new THREE.BoxGeometry(5.04, 0.04, 0.05), matStepLed);
      lip.position.set(bx, row.floorY + 0.01, row.z - 1.04);
      hallGroup.add(lip);
    }
  }

  // Raised Stage Platform under the screen
  const stageMesh = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.52, 2.8), matVelvetDark);
  stageMesh.position.set(0, -2.0, -10.8);
  hallGroup.add(stageMesh);

  const stageTrim = new THREE.Mesh(new THREE.BoxGeometry(14.9, 0.07, 0.08), matGold);
  stageTrim.position.set(0, -1.73, -9.4);
  hallGroup.add(stageTrim);

  // Stage footlights
  for (let fx = -5.4; fx <= 5.41; fx += 1.8) {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.2), matGold);
    hood.position.set(fx, -1.69, -9.55);
    hallGroup.add(hood);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.06), matSconceGlow);
    bulb.position.set(fx, -1.68, -9.66);
    hallGroup.add(bulb);
  }

  // =========================================================================
  // 40 STYLIZED PLUSH VELVET SEATS (with brass plates on back!)
  // =========================================================================
  const seatBackGeo = new THREE.BoxGeometry(0.96, 0.88, 0.22);
  const seatTopGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.94, 8);
  const seatBaseGeo = new THREE.BoxGeometry(0.92, 0.42, 0.62);
  const seatArmGeo = new THREE.BoxGeometry(0.14, 0.34, 0.66);
  const seatPlateGeo = new THREE.BoxGeometry(0.26, 0.1, 0.03);
  const seatHitGeo = new THREE.BoxGeometry(1.06, 1.15, 0.88);
  const matHitInvis = new THREE.MeshBasicMaterial({ visible: false });

  for (const seat of seats) {
    const g = new THREE.Group();
    g.position.set(seat.x, seat.y, seat.z);

    // Base cushion
    const base = new THREE.Mesh(seatBaseGeo, matVelvetDark);
    base.position.set(0, 0.22, -0.02);
    g.add(base);

    // Seat cushion pad
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.56), matSeatCushion);
    pad.position.set(0, 0.46, -0.02);
    g.add(pad);

    // Slightly tilted backrest (facing -Z toward screen!)
    const back = new THREE.Mesh(seatBackGeo, matVelvet);
    back.position.set(0, 0.78, 0.25);
    back.rotation.x = 0.12;
    g.add(back);

    // Rounded velvet headrest bolster
    const bolster = new THREE.Mesh(seatTopGeo, matSeatCushion);
    bolster.rotation.z = Math.PI / 2;
    bolster.position.set(0, 1.22, 0.29);
    g.add(bolster);

    // Brass nameplate on the rear of the backrest (signature detail from screenshot!)
    const plate = new THREE.Mesh(seatPlateGeo, matGold);
    plate.position.set(0, 0.96, 0.37);
    g.add(plate);

    // Armrests
    for (const ax of [-0.5, 0.5]) {
      const arm = new THREE.Mesh(seatArmGeo, matVelvetDark);
      arm.position.set(ax, 0.55, 0.02);
      g.add(arm);
      const armCap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.64), matSeatCushion);
      armCap.position.set(ax, 0.73, 0.02);
      g.add(armCap);
    }

    // Raycast hitbox for effortless [E] sitting
    const hitbox = new THREE.Mesh(seatHitGeo, matHitInvis);
    hitbox.position.set(0, 0.62, 0.04);
    hitbox.userData = {
      interactType: 'seat',
      seat,
      label: `Koltuğa Otur (${seat.id})`,
    };
    g.add(hitbox);
    interactables.push(hitbox);

    hallGroup.add(g);
  }

  // =========================================================================
  // RED VELVET CURTAINS & SCREEN FRAME (at Z = -11.12, IN FRONT of Screen Z=-11.4)
  // =========================================================================
  // Ornate dark screen border housing
  const frameDepth = 0.35;
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0d090f, roughness: 0.9 });
  const screenBorderTop = new THREE.Mesh(new THREE.BoxGeometry(WORLD.SCREEN_W + 1.4, 0.6, frameDepth), frameMat);
  screenBorderTop.position.set(0, WORLD.SCREEN_Y + WORLD.SCREEN_H / 2 + 0.3, WORLD.SCREEN_Z - 0.08);
  hallGroup.add(screenBorderTop);

  const screenBorderBot = new THREE.Mesh(new THREE.BoxGeometry(WORLD.SCREEN_W + 1.4, 0.5, frameDepth), frameMat);
  screenBorderBot.position.set(0, WORLD.SCREEN_Y - WORLD.SCREEN_H / 2 - 0.25, WORLD.SCREEN_Z - 0.08);
  hallGroup.add(screenBorderBot);

  // Velvet top valance beam with scalloped folds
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

  // Animated Left & Right pleated velvet curtains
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
    // Gold fringe along bottom hem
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
  // PROJECTION BOOTH WINDOW & VOLUMETRIC BEAM + FLOATING DUST MOTES
  // =========================================================================
  const projFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.95, 0.25), matGold);
  projFrame.position.set(0, 4.75, 9.85);
  hallGroup.add(projFrame);

  const projGlassMat = new THREE.MeshBasicMaterial({ color: 0xffe4b5 });
  const projGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 0.7), projGlassMat);
  projGlass.position.set(0, 4.75, 9.7);
  projGlass.rotation.y = Math.PI;
  hallGroup.add(projGlass);

  // Subtle volumetric projector light cone
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffecd0,
    transparent: true,
    opacity: 0.035,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beamGeo = new THREE.ConeGeometry(4.6, 20.5, 16, 1, true);
  beamGeo.translate(0, -10.25, 0);
  beamGeo.rotateX(Math.PI / 2);
  const projBeam = new THREE.Mesh(beamGeo, beamMat);
  projBeam.position.set(0, 4.7, 9.5);
  projBeam.lookAt(0, WORLD.SCREEN_Y, WORLD.SCREEN_Z);
  hallGroup.add(projBeam);

  // Floating dust motes across Salon 04 with soft circular glow sprite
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
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  hallGroup.add(dustPoints);

  // =========================================================================
  // 2. DIVIDING WALL & SWINGING ENTRANCE DOORS (Z = 10.0)
  // =========================================================================
  const doorHalfW = WORLD.DOOR_HALF_W;
  const sideSegW = WORLD.HALL_HALF_W - doorHalfW;

  // Left & Right dividing wall segments
  const divLeft = new THREE.Mesh(new THREE.BoxGeometry(sideSegW, hallWallH, 0.55), matWallWood);
  divLeft.position.set(-doorHalfW - sideSegW / 2, hallWallMidY, WORLD.DOOR_Z);
  scene.add(divLeft);

  const divRight = new THREE.Mesh(new THREE.BoxGeometry(sideSegW, hallWallH, 0.55), matWallWood);
  divRight.position.set(doorHalfW + sideSegW / 2, hallWallMidY, WORLD.DOOR_Z);
  scene.add(divRight);

  // Header above doorway
  const divTop = new THREE.Mesh(new THREE.BoxGeometry(doorHalfW * 2 + 0.4, 3.3, 0.55), matWallWood);
  divTop.position.set(0, 2.95 + 1.65, WORLD.DOOR_Z);
  scene.add(divTop);

  // Gold archway trim
  for (const dx of [-doorHalfW, doorHalfW]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.05, 0.72), matGold);
    post.position.set(dx, 1.52, WORLD.DOOR_Z);
    scene.add(post);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorHalfW * 2 + 0.44, 0.24, 0.74), matGold);
  lintel.position.set(0, 3.05, WORLD.DOOR_Z);
  scene.add(lintel);

  // Glowing "SALON 04" marquee above entrance (visible from foyer!)
  const salonMarqueeTex = createMarqueeTexture('SALON 04', 'KADİFE SİNEMA • İYİ SEYİRLER');
  const salonMarqueeMat = new THREE.MeshStandardMaterial({
    map: salonMarqueeTex,
    emissive: 0xffd282,
    emissiveMap: salonMarqueeTex,
    emissiveIntensity: 0.75,
    roughness: 0.35,
  });
  const salonMarquee = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.1, 0.18), salonMarqueeMat);
  salonMarquee.position.set(0, 3.85, WORLD.DOOR_Z + 0.32);
  scene.add(salonMarquee);

  // Twin red leather swinging doors hinged at ±(doorHalfW - 0.06), meeting flush at X=0
  function buildSwingDoor(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * (doorHalfW - 0.06), 0, WORLD.DOOR_Z);
    const leafW = doorHalfW - 0.05;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, 2.94, 0.14), matVelvet);
    leaf.position.set(-side * leafW / 2, 1.47, 0);
    pivot.add(leaf);

    // Brass push bar
    const bar = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.65, 0.1, 0.18), matGold);
    bar.position.set(-side * leafW / 2, 1.15, 0);
    pivot.add(bar);

    // Circular brass porthole window
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 8, 16), matGold);
    ring.position.set(-side * leafW / 2, 1.95, 0.06);
    pivot.add(ring);
    const ringBack = ring.clone();
    ringBack.position.z = -0.06;
    pivot.add(ringBack);
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.14, 14),
      new THREE.MeshBasicMaterial({ color: 0xffdca8, transparent: true, opacity: 0.38 })
    );
    glass.rotation.x = Math.PI / 2;
    glass.position.set(-side * leafW / 2, 1.95, 0);
    pivot.add(glass);

    scene.add(pivot);
    return pivot;
  }
  const doorLeftPivot = buildSwingDoor(-1);
  const doorRightPivot = buildSwingDoor(1);

  // Dividing wall colliders (leaving the center doorway wide open)
  colliders.push({ minX: -WORLD.HALL_HALF_W, maxX: -doorHalfW + 0.15, minZ: 9.6, maxZ: 10.4 });
  colliders.push({ minX: doorHalfW - 0.15, maxX: WORLD.HALL_HALF_W, minZ: 9.6, maxZ: 10.4 });
  // Stage collider so you don't clip into the screen
  colliders.push({ minX: -WORLD.HALL_HALF_W, maxX: WORLD.HALL_HALF_W, minZ: -12.5, maxZ: -8.9 });

  // =========================================================================
  // 3. COZY RETRO FOYER & BÜFE (Z = 10.0 to 21.5)
  // =========================================================================
  const foyerGroup = new THREE.Group();
  scene.add(foyerGroup);

  const foyerLen = WORLD.FOYER_Z_MAX - WORLD.FOYER_Z_MIN;
  const foyerMidZ = (WORLD.FOYER_Z_MAX + WORLD.FOYER_Z_MIN) / 2;
  const foyerW = WORLD.FOYER_HALF_W * 2;

  const foyerFloor = new THREE.Mesh(new THREE.BoxGeometry(foyerW, 0.4, foyerLen), matCarpetFoyer);
  foyerFloor.position.set(0, -0.2, foyerMidZ);
  foyerGroup.add(foyerFloor);

  const foyerCeil = new THREE.Mesh(new THREE.BoxGeometry(foyerW + 0.6, 0.4, foyerLen + 0.4), matCeiling);
  foyerCeil.position.set(0, WORLD.FOYER_CEIL_Y + 0.2, foyerMidZ);
  foyerGroup.add(foyerCeil);

  // Foyer perimeter walls
  const fLeftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, WORLD.FOYER_CEIL_Y + 0.4, foyerLen), matWallWood);
  fLeftWall.position.set(-WORLD.FOYER_HALF_W - 0.2, WORLD.FOYER_CEIL_Y / 2, foyerMidZ);
  foyerGroup.add(fLeftWall);

  const fRightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, WORLD.FOYER_CEIL_Y + 0.4, foyerLen), matWallWood);
  fRightWall.position.set(WORLD.FOYER_HALF_W + 0.2, WORLD.FOYER_CEIL_Y / 2, foyerMidZ);
  foyerGroup.add(fRightWall);

  const fBackWall = new THREE.Mesh(new THREE.BoxGeometry(foyerW + 0.8, WORLD.FOYER_CEIL_Y + 0.4, 0.4), matWallWood);
  fBackWall.position.set(0, WORLD.FOYER_CEIL_Y / 2, WORLD.FOYER_Z_MAX + 0.2);
  foyerGroup.add(fBackWall);

  // Decorative foyer chandelier pendants
  for (const [cx, cz] of [[0, 14.5], [0, 18.8]]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 6), matGold);
    rod.position.set(cx, WORLD.FOYER_CEIL_Y - 0.42, cz);
    foyerGroup.add(rod);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 18), matGold);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(cx, WORLD.FOYER_CEIL_Y - 0.85, cz);
    foyerGroup.add(ring);
    const orb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.28, 1),
      new THREE.MeshBasicMaterial({ color: 0xffe4b2 })
    );
    orb.position.set(cx, WORLD.FOYER_CEIL_Y - 0.88, cz);
    foyerGroup.add(orb);
  }

  // 4 Retro Parody Movie Posters in Glowing Gold Frames
  const posterSpecs = [
    { x: -5.2, z: 10.35, rotY: 0, title: 'SON\nSEANS', tag: 'SALON 04 KLASİĞİ', pal: ['#291438', '#0d091a', '#e8ba62'] },
    { x:  5.2, z: 10.35, rotY: 0, title: 'GECE YARISI\nMISIRI', tag: 'BOL TEREYAĞLI MACERA', pal: ['#4a1520', '#16080d', '#f29f4b'] },
    { x: -4.2, z: 21.25, rotY: Math.PI, title: 'BİR AVUÇ\nKADİFE', tag: 'UNUTULMAZ FİNAL', pal: ['#143038', '#081217', '#35d9a5'] },
    { x: -0.6, z: 21.25, rotY: Math.PI, title: 'SALON 04\nSIRRI', tag: 'ŞŞŞT! PERDE AÇILIYOR', pal: ['#361b2e', '#110710', '#d9718c'] },
  ];
  for (const p of posterSpecs) {
    const pg = new THREE.Group();
    pg.position.set(p.x, 2.35, p.z);
    pg.rotation.y = p.rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.26, 0.1), matGold);
    pg.add(frame);
    const pTex = createPosterTexture(p.title, p.tag, p.pal);
    const pMat = new THREE.MeshStandardMaterial({
      map: pTex,
      emissive: 0xffe8c2,
      emissiveMap: pTex,
      emissiveIntensity: 0.25,
      roughness: 0.4,
    });
    const art = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.1), pMat);
    art.position.z = 0.06;
    pg.add(art);
    foyerGroup.add(pg);
  }

  // -------------------------------------------------------------------------
  // BÜFE / MISIR TEZGÂHI (Left side of Foyer: X = -8.9..-5.8, Z = 13.0..18.5)
  // -------------------------------------------------------------------------
  const bufeGroup = new THREE.Group();
  bufeGroup.position.set(-7.5, 0, 15.6);
  foyerGroup.add(bufeGroup);

  // Counter body & marble top
  const counterBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.08, 5.2), matVelvet);
  counterBase.position.set(0, 0.54, 0);
  bufeGroup.add(counterBase);

  const counterTrim = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.08, 5.26), matGold);
  counterTrim.position.set(0, 0.56, 0);
  bufeGroup.add(counterTrim);

  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(2.9, 0.12, 5.45),
    new THREE.MeshStandardMaterial({ color: 0xf2e4cf, roughness: 0.35, metalness: 0.08 })
  );
  counterTop.position.set(0.1, 1.14, 0);
  bufeGroup.add(counterTop);

  // Overhead Büfe Marquee Sign
  const bufeSignTex = createMarqueeTexture('BÜFE', 'TAZE PATLAMIŞ MISIR & SOĞUK KOLA');
  const bufeSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.92, 4.4),
    new THREE.MeshStandardMaterial({
      map: bufeSignTex,
      emissive: 0xffd280,
      emissiveMap: bufeSignTex,
      emissiveIntensity: 0.65,
    })
  );
  bufeSign.position.set(0.8, 3.2, 0);
  bufeGroup.add(bufeSign);

  // Glowing Glass Popcorn Machine on the counter!
  const popMachine = new THREE.Group();
  popMachine.position.set(0.35, 1.2, -1.1);
  const pmBottom = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.32, 1.05), matVelvet);
  pmBottom.position.y = 0.16;
  popMachine.add(pmBottom);
  const pmTop = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.24, 1.12), matVelvet);
  pmTop.position.y = 1.48;
  popMachine.add(pmTop);
  const pmGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 1.04, 0.98),
    new THREE.MeshStandardMaterial({
      color: 0xfff0c4,
      transparent: true,
      opacity: 0.28,
      roughness: 0.15,
    })
  );
  pmGlass.position.y = 0.84;
  popMachine.add(pmGlass);

  // Corner gold posts of popcorn machine
  for (const px of [-0.48, 0.48]) {
    for (const pz of [-0.48, 0.48]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.06, 0.06), matGold);
      post.position.set(px, 0.84, pz);
      popMachine.add(post);
    }
  }

  // Animated bouncing golden popcorn kernels inside machine
  const machineKernels = [];
  const kGeo = new THREE.IcosahedronGeometry(0.06, 0);
  const kMat = new THREE.MeshStandardMaterial({ color: 0xffe27a, roughness: 0.6 });
  for (let i = 0; i < 22; i++) {
    const k = new THREE.Mesh(kGeo, kMat);
    const bx = (Math.random() - 0.5) * 0.72;
    const bz = (Math.random() - 0.5) * 0.72;
    k.position.set(bx, 0.42 + Math.random() * 0.25, bz);
    k.userData = { baseY: 0.4, phase: Math.random() * Math.PI * 2, speed: 2.2 + Math.random() * 3.5, amp: 0.08 + Math.random() * 0.38 };
    popMachine.add(k);
    machineKernels.push(k);
  }
  const pmLight = new THREE.PointLight(0xffcf63, 3.5, 4.0);
  pmLight.position.set(0, 1.1, 0);
  popMachine.add(pmLight);
  bufeGroup.add(popMachine);

  // Decorative striped popcorn buckets & soda cups on counter
  const stripeTex = createPopcornStripeTexture();
  const bucketMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.6 });
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.34, 10), bucketMat);
    b.position.set(0.75, 1.37, 0.45 + i * 0.45);
    bufeGroup.add(b);
  }

  // Soda dispenser
  const sodaBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.92, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x222633, roughness: 0.35, metalness: 0.5 })
  );
  sodaBox.position.set(0.25, 1.66, 1.7);
  bufeGroup.add(sodaBox);
  const sodaGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.3),
    new THREE.MeshBasicMaterial({ color: 0x45e8b2 })
  );
  sodaGlow.rotation.y = Math.PI / 2;
  sodaGlow.position.set(0.68, 1.94, 1.7);
  bufeGroup.add(sodaGlow);

  // Interactable hitbox for Büfe popcorn refill
  const bufeHit = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 5.5), matHitInvis);
  bufeHit.position.set(0.2, 1.2, 0);
  bufeHit.userData = {
    interactType: 'popcorn_refill',
    label: 'Taze Patlamış Mısır Doldur (+15 🍿)',
  };
  bufeGroup.add(bufeHit);
  interactables.push(bufeHit);

  colliders.push({ minX: -9.5, maxX: -5.85, minZ: 12.7, maxZ: 18.5 });

  // -------------------------------------------------------------------------
  // RETRO ATARİ / ARCADE CABINET (Right side of Foyer: X = 7.9, Z = 13.8)
  // -------------------------------------------------------------------------
  const arcadeAttract = createArcadeAttractTexture();
  const arcadeGroup = new THREE.Group();
  arcadeGroup.position.set(7.9, 0, 13.8);
  arcadeGroup.rotation.y = -Math.PI * 0.62;
  foyerGroup.add(arcadeGroup);

  const arcBodyMat = new THREE.MeshStandardMaterial({ color: 0x1c152b, roughness: 0.55, metalness: 0.15 });
  const arcTrimMat = new THREE.MeshStandardMaterial({
    color: 0x2ee8a5,
    emissive: 0x1fc488,
    emissiveIntensity: 0.9,
  });

  const arcBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.25, 1.05), arcBodyMat);
  arcBase.position.y = 1.125;
  arcadeGroup.add(arcBase);

  // Glowing neon side strips
  for (const ax of [-0.56, 0.56]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.15, 0.06), arcTrimMat);
    strip.position.set(ax, 1.12, 0.52);
    arcadeGroup.add(strip);
  }

  // CRT Screen displaying live attract animation!
  const arcScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.64),
    new THREE.MeshBasicMaterial({ map: arcadeAttract.texture })
  );
  arcScreen.position.set(0, 1.48, 0.54);
  arcScreen.rotation.x = -0.14;
  arcadeGroup.add(arcScreen);

  // Top marquee header
  const arcMarqueeTex = createMarqueeTexture('ATARİ', 'YILAN • PONG');
  const arcHeader = new THREE.Mesh(
    new THREE.BoxGeometry(1.06, 0.36, 0.12),
    new THREE.MeshStandardMaterial({
      map: arcMarqueeTex,
      emissive: 0xffe09c,
      emissiveMap: arcMarqueeTex,
      emissiveIntensity: 0.85,
    })
  );
  arcHeader.position.set(0, 2.08, 0.56);
  arcadeGroup.add(arcHeader);

  // Control deck with joystick + colorful buttons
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

  const arcadeHit = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 1.5), matHitInvis);
  arcadeHit.position.set(0, 1.2, 0.3);
  arcadeHit.userData = {
    interactType: 'arcade',
    label: 'Retro Atari Oyna (Yılan / Pong)',
  };
  arcadeGroup.add(arcadeHit);
  interactables.push(arcadeHit);
  colliders.push({ minX: 7.0, maxX: 9.2, minZ: 12.9, maxZ: 14.7 });

  // -------------------------------------------------------------------------
  // İNTERAKTİF JUKEBOX (Right side of Foyer: X = 7.9, Z = 17.6)
  // -------------------------------------------------------------------------
  const jukeboxGroup = new THREE.Group();
  jukeboxGroup.position.set(7.9, 0, 17.6);
  jukeboxGroup.rotation.y = -Math.PI * 0.44;
  foyerGroup.add(jukeboxGroup);

  const jbBody = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.55, 0.85), matWallWood);
  jbBody.position.y = 0.78;
  jukeboxGroup.add(jbBody);

  const jbArch = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.85, 14, 1, false, 0, Math.PI), matWallWood);
  jbArch.rotation.z = Math.PI / 2;
  jbArch.rotation.y = Math.PI / 2;
  jbArch.position.set(0, 1.55, 0);
  jukeboxGroup.add(jbArch);

  const jbNeonMat = new THREE.MeshStandardMaterial({
    color: 0xffb85c,
    emissive: 0xff8a3d,
    emissiveIntensity: 1.4,
  });
  const jbNeonArch = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.055, 8, 18, Math.PI), jbNeonMat);
  jbNeonArch.position.set(0, 1.55, 0.44);
  jukeboxGroup.add(jbNeonArch);

  // Spinning vinyl disc visible inside Jukebox
  const vinylDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.03, 16),
    new THREE.MeshStandardMaterial({ color: 0x111116, roughness: 0.25, metalness: 0.6 })
  );
  vinylDisc.rotation.x = Math.PI / 2;
  vinylDisc.position.set(0, 1.52, 0.43);
  const vinylLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12),
    new THREE.MeshBasicMaterial({ color: 0xe7c073 })
  );
  vinylDisc.add(vinylLabel);
  jukeboxGroup.add(vinylDisc);

  // Brass speaker grille bars
  for (let gy = 0.25; gy <= 1.05; gy += 0.16) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.05, 0.05), matGold);
    bar.position.set(0, gy, 0.44);
    jukeboxGroup.add(bar);
  }

  const jukeboxHit = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.3, 1.4), matHitInvis);
  jukeboxHit.position.set(0, 1.15, 0.2);
  jukeboxHit.userData = {
    interactType: 'jukebox',
    label: 'Jukebox — Müziği Değiştir 🎵',
  };
  jukeboxGroup.add(jukeboxHit);
  interactables.push(jukeboxHit);
  colliders.push({ minX: 7.0, maxX: 9.2, minZ: 16.8, maxZ: 18.5 });

  // -------------------------------------------------------------------------
  // MISIR BASKETİ STANDI (Popcorn Basket Challenge in Foyer: X = 3.8, Z = 20.1)
  // -------------------------------------------------------------------------
  const basketBoard = createBasketScoreboardTexture();
  const basketGroup = new THREE.Group();
  basketGroup.position.set(3.8, 0, 20.1);
  basketGroup.rotation.y = Math.PI;
  foyerGroup.add(basketGroup);

  // Stand poles
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 8), matGold);
  pole.position.set(0, 1.4, -0.35);
  basketGroup.add(pole);

  // LED Scoreboard Backboard
  const boardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 0.78, 0.12),
    new THREE.MeshStandardMaterial({ map: basketBoard.texture, emissive: 0xffffff, emissiveMap: basketBoard.texture, emissiveIntensity: 0.45 })
  );
  boardMesh.position.set(0, 2.58, -0.25);
  basketGroup.add(boardMesh);

  // Glowing Orange Hoop Ring (world position: (3.8, 1.98, 19.82))
  const hoopMat = new THREE.MeshStandardMaterial({
    color: 0xff6b2c,
    emissive: 0xff4c12,
    emissiveIntensity: 0.85,
  });
  const hoopRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 8, 18), hoopMat);
  hoopRing.rotation.x = Math.PI / 2;
  hoopRing.position.set(0, 1.98, 0.28);
  basketGroup.add(hoopRing);

  // Striped catch bin directly below the hoop
  const catchBin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.28, 0.72, 12, 1, true), bucketMat);
  catchBin.material.side = THREE.DoubleSide;
  catchBin.position.set(0, 0.36, 0.28);
  basketGroup.add(catchBin);

  // Painted golden throw-line on the carpet 3.2m in front of the hoop
  const throwLine = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.1),
    new THREE.MeshBasicMaterial({ color: 0xe7c073, transparent: true, opacity: 0.7 })
  );
  throwLine.rotation.x = -Math.PI / 2;
  throwLine.position.set(3.8, 0.015, 16.6);
  foyerGroup.add(throwLine);

  colliders.push({ minX: 2.9, maxX: 4.7, minZ: 19.4, maxZ: 21.0 });

  // World coordinates of the popcorn basket hoop opening
  const basketHoop = {
    x: 3.8,
    y: 1.98,
    z: 19.82,
    radius: 0.44,
  };

  // =========================================================================
  // ANIMATED WORLD STATE UPDATER (Curtains, Dimmer, Doors, Dust, Popcorn, Arcade)
  // =========================================================================
  let targetCurtain = 0.34; // 0 = closed, 0.34 = dramatic framed idle, 1.0 = wide open
  let currentCurtain = 0.34;
  let targetDimmer = 1.0;   // 1.0 = bright warm house lights, 0.18 = movie mode
  let currentDimmer = 1.0;
  let doorOpenAmount = 0.0;
  let arcadeFrameAccum = 0;

  function setCurtainTarget(val) {
    targetCurtain = Math.max(0, Math.min(1, val));
  }
  function setDimmerTarget(val) {
    targetDimmer = Math.max(0.14, Math.min(1, val));
  }

  function update(dt, elapsed, playerPositions, isMoviePlaying, jukeboxActive) {
    // 1. Smoothly slide & gather velvet curtains
    currentCurtain += (targetCurtain - currentCurtain) * Math.min(1, dt * 2.2);
    // When closed (0): scaleX = 1.0, x = ±3.1 (meets at 0)
    // When open (1): scaleX = 0.24, x = ±6.35 (tucked neatly at sides of screen!)
    const scaleX = 1.0 - currentCurtain * 0.76;
    const halfSpan = 3.1 * scaleX;
    const outerEdge = 6.2 + currentCurtain * 0.85;
    leftCurtain.scale.x = scaleX;
    rightCurtain.scale.x = scaleX;
    leftCurtain.position.x = -(outerEdge - halfSpan);
    rightCurtain.position.x = +(outerEdge - halfSpan);

    // 2. Smooth house lights dimmer (keeps rich warm cinema glow visible!)
    currentDimmer += (targetDimmer - currentDimmer) * Math.min(1, dt * 1.8);
    hemiLight.intensity = 0.34 + currentDimmer * 0.48;
    for (const hl of hallLights) {
      hl.light.intensity = hl.baseIntensity * currentDimmer;
    }
    for (const m of sconceGlowMats) {
      m.emissiveIntensity = 0.48 + currentDimmer * 1.05;
    }

    // Screen bounce glow & projector beam breathe gently when a movie plays
    if (isMoviePlaying) {
      const flicker = 0.88 + Math.sin(elapsed * 4.3) * 0.08 + Math.sin(elapsed * 11.7) * 0.04;
      screenBounceLight.intensity = 6.5 * flicker;
      screenBounceLight.color.setHSL((elapsed * 0.025) % 1, 0.25, 0.72);
      beamMat.opacity = 0.06 * flicker;
    } else {
      screenBounceLight.intensity = 2.4;
      screenBounceLight.color.setHex(0xffd79b);
      beamMat.opacity = 0.026;
    }

    // 3. Swinging Salon 04 entrance doors open automatically when anyone approaches Z=10
    let someoneNearDoor = false;
    for (const pos of playerPositions) {
      const dist = Math.hypot(pos.x, pos.z - WORLD.DOOR_Z);
      if (dist < 2.75) {
        someoneNearDoor = true;
        break;
      }
    }
    const targetDoor = someoneNearDoor ? 1.0 : 0.0;
    doorOpenAmount += (targetDoor - doorOpenAmount) * Math.min(1, dt * 5.0);
    // Swing inward toward the cinema hall (-Z)
    doorLeftPivot.rotation.y = doorOpenAmount * 1.38;
    doorRightPivot.rotation.y = -doorOpenAmount * 1.38;

    // 4. Gently drift floating dust motes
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

    // 5. Bouncing kernels inside Büfe popcorn machine
    for (const k of machineKernels) {
      const u = k.userData;
      k.position.y = u.baseY + Math.abs(Math.sin(elapsed * u.speed + u.phase)) * u.amp;
      k.rotation.x += dt * 2.2;
      k.rotation.y += dt * 1.7;
    }

    // 6. Jukebox spinning vinyl & neon pulse
    if (jukeboxActive) {
      vinylDisc.rotation.z -= dt * 2.8;
      jbNeonMat.emissive.setHSL((elapsed * 0.14) % 1, 0.85, 0.55);
      jbNeonMat.emissiveIntensity = 1.45 + Math.sin(elapsed * 5.0) * 0.3;
    } else {
      jbNeonMat.emissive.setHex(0x885225);
      jbNeonMat.emissiveIntensity = 0.4;
    }

    // 7. Update 3D Arcade CRT attract screen (~12fps for zero CPU waste)
    arcadeFrameAccum += dt;
    if (arcadeFrameAccum > 0.08) {
      arcadeFrameAccum = 0;
      arcadeAttract.update(elapsed);
    }
  }

  return {
    seats,
    interactables,
    colliders,
    basketHoop,
    basketBoard,
    setCurtainTarget,
    setDimmerTarget,
    getCurtainTarget: () => targetCurtain,
    getDimmerTarget: () => targetDimmer,
    update,
  };
}
