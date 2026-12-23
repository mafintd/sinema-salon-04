import * as THREE from 'three';
import { NPC_PRESETS } from './config.js';
import { createPopcornStripeTexture } from './textures.js';

let sharedPopcornTex = null;
function getPopcornTex() {
  if (!sharedPopcornTex) sharedPopcornTex = createPopcornStripeTexture();
  return sharedPopcornTex;
}

function createTextSprite(text, opts = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = opts.width || 512;
  canvas.height = opts.height || 128;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(opts.scaleX || 1.35, opts.scaleY || 0.34, 1);

  function setText(str, bgColor = opts.bg || 'rgba(18, 8, 14, 0.78)', borderColor = opts.border || 'rgba(231, 192, 115, 0.55)') {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!str) {
      sprite.visible = false;
      return;
    }
    sprite.visible = true;
    const pad = 16;
    const r = 24;
    const w = canvas.width - pad * 2;
    const h = canvas.height - pad * 2;

    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(pad, pad, w, h, r);
    ctx.fill();

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = opts.color || '#fff6e8';
    ctx.font = opts.font || 'bold 42px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const clipped = str.length > 30 ? str.slice(0, 29) + '…' : str;
    ctx.fillText(clipped, canvas.width / 2, canvas.height / 2 + 2);
    tex.needsUpdate = true;
  }

  setText(text);
  return { sprite, setText };
}

export function createAvatarMesh(profile = {}, id = 'player', opts = {}) {
  const firstPersonLocal = !!opts.firstPersonLocal;
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({
    color: profile.skinColor || '#e5b899',
    roughness: 0.68,
    flatShading: true,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: profile.hairColor || '#241a1d',
    roughness: 0.82,
    flatShading: true,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: profile.shirtColor || '#9e2a3b',
    roughness: 0.78,
    flatShading: true,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x262b3d,
    roughness: 0.85,
    flatShading: true,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0xeae1d8,
    roughness: 0.6,
    flatShading: true,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0x231d22,
    roughness: 0.85,
  });

  // Body pivot shifts cleanly for sitting, jumping & dancing
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // =========================================================================
  // SCULPTED ROUNDED LEGS & SNEAKERS
  // =========================================================================
  function buildLeg(xPos) {
    const pivot = new THREE.Group();
    pivot.position.set(xPos, 0.58, 0);

    const legCapsule = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.34, 4, 8), pantsMat);
    legCapsule.position.y = -0.24;
    pivot.add(legCapsule);

    // Cute rounded sneaker facing -Z
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 6), shoeMat);
    shoe.scale.set(0.95, 0.62, 1.38);
    shoe.position.set(0, -0.5, -0.05);
    pivot.add(shoe);

    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.04, 8), soleMat);
    sole.scale.set(0.95, 1, 1.32);
    sole.position.set(0, -0.555, -0.05);
    pivot.add(sole);

    return pivot;
  }

  const leftLeg = buildLeg(-0.145);
  const rightLeg = buildLeg(0.145);
  bodyGroup.add(leftLeg, rightLeg);

  // =========================================================================
  // SCULPTED HOODIE TORSO & COLLAR (no boxy rectangles!)
  // =========================================================================
  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.275, 10, 8), pantsMat);
  hips.scale.set(1.02, 0.56, 0.72);
  hips.position.set(0, 0.59, 0);
  bodyGroup.add(hips);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.295, 0.54, 10), shirtMat);
  torso.scale.set(1.05, 1.0, 0.74);
  torso.position.set(0, 0.88, 0);
  bodyGroup.add(torso);

  // Rounded shoulder yoke
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), shirtMat);
  shoulders.scale.set(1.12, 0.45, 0.72);
  shoulders.position.set(0, 1.13, 0);
  bodyGroup.add(shoulders);

  // Cozy hoodie collar ring + neck
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.055, 6, 12), shirtMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.18, 0);
  bodyGroup.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.14, 8), skinMat);
  neck.position.set(0, 1.24, 0);
  if (firstPersonLocal) neck.visible = false;
  bodyGroup.add(neck);

  // =========================================================================
  // SCULPTED CAPSULE ARMS & HANDS (+X rotation swings FORWARD toward -Z!)
  // =========================================================================
  function buildArm(xPos) {
    const pivot = new THREE.Group();
    pivot.position.set(xPos, 1.12, 0);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), shirtMat);
    pivot.add(shoulderCap);

    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.29, 4, 8), shirtMat);
    sleeve.position.set(0, -0.21, 0);
    pivot.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), skinMat);
    hand.position.set(0, -0.44, 0);
    pivot.add(hand);

    return { pivot, hand };
  }

  const leftArmObj = buildArm(-0.34);
  const rightArmObj = buildArm(0.34);
  const leftArm = leftArmObj.pivot;
  const rightArm = rightArmObj.pivot;
  bodyGroup.add(leftArm, rightArm);

  // =========================================================================
  // HELD 3D PROPS ON RIGHT HAND (Visible to all other players!)
  // =========================================================================
  const propAnchor = new THREE.Group();
  propAnchor.position.set(0, -0.46, -0.05);
  rightArm.add(propAnchor);

  // Prop 1: Mini striped popcorn bucket
  const popcornProp = new THREE.Group();
  const ppBucket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.08, 0.21, 10),
    new THREE.MeshStandardMaterial({ map: getPopcornTex(), roughness: 0.6 })
  );
  popcornProp.add(ppBucket);
  const ppKernelGeo = new THREE.IcosahedronGeometry(0.036, 0);
  const ppKernelMat = new THREE.MeshStandardMaterial({ color: 0xffe484, flatShading: true });
  for (let i = 0; i < 6; i++) {
    const k = new THREE.Mesh(ppKernelGeo, ppKernelMat);
    const a = (i / 6) * Math.PI * 2;
    k.position.set(Math.cos(a) * 0.048, 0.11 + (i % 2) * 0.02, Math.sin(a) * 0.048);
    popcornProp.add(k);
  }
  popcornProp.position.set(0, -0.04, -0.08);
  popcornProp.rotation.x = -0.35;
  propAnchor.add(popcornProp);

  // Prop 2: 3D Laser pointer pen
  const laserProp = new THREE.Group();
  const penBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.02, 0.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x201e26, roughness: 0.3, metalness: 0.75 })
  );
  penBody.rotation.x = Math.PI / 2;
  laserProp.add(penBody);
  const laserTipMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.025, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x3bf5b0 })
  );
  laserTipMesh.position.set(0, 0, -0.115);
  laserProp.add(laserTipMesh);
  laserProp.position.set(0, -0.02, -0.1);
  laserProp.visible = false;
  propAnchor.add(laserProp);

  // Prop 'cards': Mini fan of 4 colorful UNO cards
  const cardsProp = new THREE.Group();
  const cardColors = [0xe83b3b, 0x3482f2, 0x22bf6b, 0xf2c92e];
  cardColors.forEach((c, i) => {
    const card = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.135, 0.008),
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 })
    );
    card.position.set((i - 1.5) * 0.032, 0, -0.06 - i * 0.004);
    card.rotation.z = -(i - 1.5) * 0.18;
    cardsProp.add(card);
  });
  cardsProp.rotation.x = -0.3;
  cardsProp.visible = false;
  propAnchor.add(cardsProp);

  let currentHeldSlot = 1;
  let rightPropVisible = true;
  function applyPropVisibility() {
    popcornProp.visible = rightPropVisible && currentHeldSlot === 1;
    laserProp.visible = rightPropVisible && currentHeldSlot === 2;
    cardsProp.visible = rightPropVisible && currentHeldSlot === 'cards';
  }
  function setHeldSlot(slot) {
    currentHeldSlot = slot;
    applyPropVisibility();
  }
  function setRightPropVisible(v) {
    rightPropVisible = !!v;
    applyPropVisibility();
  }
  setHeldSlot(1);

  function getLaserTipWorldPos(outVec) {
    laserTipMesh.getWorldPosition(outVec);
    return outVec;
  }

  // =========================================================================
  // SCULPTED HEAD (Expressive Eyes + Blink, Nose, Rosy Cheeks, Ears, Hair)
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.48, 0);
  if (firstPersonLocal) headGroup.visible = false;
  bodyGroup.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.265, 1), skinMat);
  headMesh.scale.set(1.0, 1.05, 0.96);
  headMesh.userData = firstPersonLocal ? {} : { hitTargetId: id, hitTargetName: profile.name || 'İzleyici' };
  headGroup.add(headMesh);

  // Cute ears
  const earGeo = new THREE.SphereGeometry(0.068, 7, 6);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.scale.set(0.65, 1, 0.9);
  leftEar.position.set(-0.26, -0.01, 0.02);
  const rightEar = leftEar.clone();
  rightEar.position.x = 0.26;
  headGroup.add(leftEar, rightEar);

  // Tiny sculpted nose facing -Z
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 7, 6), skinMat);
  nose.position.set(0, -0.035, -0.255);
  headGroup.add(nose);

  // Glossy eyes with white catchlights & periodic blinking
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x161116 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyeGeo = new THREE.SphereGeometry(0.036, 7, 6);
  const glintGeo = new THREE.SphereGeometry(0.013, 5, 5);
  const leftEye = new THREE.Group();
  leftEye.position.set(-0.095, 0.025, -0.228);
  leftEye.add(new THREE.Mesh(eyeGeo, eyeMat));
  const lg = new THREE.Mesh(glintGeo, glintMat);
  lg.position.set(-0.012, 0.014, -0.028);
  leftEye.add(lg);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.095;
  headGroup.add(leftEye, rightEye);

  // Subtle rosy cheeks
  const cheekMat = new THREE.MeshBasicMaterial({ color: 0xe68484, transparent: true, opacity: 0.42 });
  const cheekGeo = new THREE.CircleGeometry(0.044, 8);
  const lCheek = new THREE.Mesh(cheekGeo, cheekMat);
  lCheek.rotation.y = Math.PI;
  lCheek.position.set(-0.145, -0.055, -0.215);
  const rCheek = lCheek.clone();
  rCheek.position.x = 0.145;
  headGroup.add(lCheek, rCheek);

  // Stylized Hair Styles
  const style = profile.hairStyle || 'short';
  const hairGroup = new THREE.Group();
  if (style === 'short') {
    const cap = new THREE.Mesh(new THREE.IcosahedronGeometry(0.285, 1), hairMat);
    cap.scale.set(1.04, 0.88, 1.06);
    cap.position.set(0, 0.09, 0.04);
    hairGroup.add(cap);
  } else if (style === 'parted') {
    const leftLock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), hairMat);
    leftLock.scale.set(0.95, 0.95, 1.15);
    leftLock.position.set(-0.11, 0.12, 0.04);
    const rightLock = leftLock.clone();
    rightLock.position.x = 0.11;
    const backHair = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 1), hairMat);
    backHair.position.set(0, 0.04, 0.12);
    hairGroup.add(leftLock, rightLock, backHair);
  } else if (style === 'curly') {
    const offsets = [
      [0, 0.24, 0.02], [-0.18, 0.16, 0.04], [0.18, 0.16, 0.04],
      [-0.14, 0.18, 0.16], [0.14, 0.18, 0.16], [0, 0.12, 0.2],
      [-0.2, 0.05, 0.12], [0.2, 0.05, 0.12],
    ];
    for (const [ox, oy, oz] of offsets) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.145, 0), hairMat);
      puff.position.set(ox, oy, oz);
      hairGroup.add(puff);
    }
  } else if (style === 'bun') {
    const cap = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), hairMat);
    cap.scale.set(1.02, 0.86, 1.02);
    cap.position.set(0, 0.08, 0.04);
    const bun = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), hairMat);
    bun.position.set(0, 0.26, 0.2);
    hairGroup.add(cap, bun);
  } else if (style === 'beanie') {
    const beanieMat = new THREE.MeshStandardMaterial({
      color: profile.hairColor || '#a8342a',
      roughness: 0.92,
      flatShading: true,
    });
    const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(0.285, 1), beanieMat);
    dome.scale.set(1.02, 0.92, 1.02);
    dome.position.set(0, 0.12, 0.02);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.06, 6, 12), beanieMat);
    brim.rotation.x = Math.PI / 2;
    brim.position.set(0, 0.09, 0.02);
    const pom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), new THREE.MeshStandardMaterial({ color: 0xf7ebd2, flatShading: true }));
    pom.position.set(0, 0.38, 0.04);
    hairGroup.add(dome, brim, pom);
  }
  headGroup.add(hairGroup);

  // Nameplate & Speech/Emote Sprites
  const nameTag = createTextSprite(profile.name || 'İzleyici', {
    width: 384, height: 86, scaleX: 1.0, scaleY: 0.23,
    font: 'bold 34px "Segoe UI", sans-serif',
  });
  nameTag.sprite.position.set(0, 2.04, 0);
  if (firstPersonLocal) nameTag.sprite.visible = false;
  bodyGroup.add(nameTag.sprite);

  const speechBubble = createTextSprite('', {
    width: 640, height: 120, scaleX: 1.85, scaleY: 0.36,
    bg: 'rgba(252, 244, 232, 0.94)', border: '#e7c073', color: '#1c0c12',
    font: 'bold 32px "Segoe UI", sans-serif',
  });
  speechBubble.sprite.position.set(0, 2.44, 0);
  speechBubble.sprite.visible = false;
  bodyGroup.add(speechBubble.sprite);

  const emoteBubble = createTextSprite('', {
    width: 220, height: 140, scaleX: 0.72, scaleY: 0.48,
    bg: 'rgba(20, 9, 15, 0.84)', border: '#e7c073', color: '#ffffff',
    font: 'bold 64px "Segoe UI Emoji", "Segoe UI", sans-serif',
  });
  emoteBubble.sprite.position.set(0, 2.4, 0);
  emoteBubble.sprite.visible = false;
  bodyGroup.add(emoteBubble.sprite);

  // Animation state
  let speechTimer = 0;
  let emoteTimer = 0;
  let activeEmote = null;
  let actionTimer = 0;
  let activeAction = null;
  let walkPhase = 0;
  let blinkTimer = 1.5 + Math.random() * 3.5;

  function showSpeech(msg) {
    if (firstPersonLocal) return;
    speechBubble.setText(msg);
    speechTimer = 4.8;
  }

  function triggerEmote(type) {
    activeEmote = type;
    emoteTimer = type === 'dance' ? 4.0 : type === 'wave' ? 2.8 : 2.4;
    if (!firstPersonLocal) {
      const iconMap = {
        clap: '👏', laugh: '😂', shhh: '🤫', tomato: '🍅',
        star: '⭐', wave: '👋', dance: '💃', uno: '🃏',
      };
      emoteBubble.setText(iconMap[type] || '✨');
    }
  }

  function triggerAction(type) {
    activeAction = type;
    actionTimer = type === 'eat' ? 0.65 : 0.45;
  }

  // NOTE: Avatar faces -Z, so POSITIVE rotation.x swings arms & legs FORWARD!
  function updatePose(dt, elapsed, state) {
    const seated = !!state.seated;
    const inAir = !!state.inAir && !seated;
    const moving = !!state.moving && !seated && !inAir;
    const laserActive = !!state.laserActive;

    // Blinking eyes
    blinkTimer -= dt;
    const blinking = blinkTimer < 0.12;
    const eyeScaleY = blinking ? 0.12 : 1.0;
    leftEye.scale.y = eyeScaleY;
    rightEye.scale.y = eyeScaleY;
    if (blinkTimer <= 0) blinkTimer = 2.4 + Math.random() * 3.6;

    // Base body sway & breathing
    let bodyY = seated ? -0.34 : Math.sin(elapsed * 2.1) * 0.014;
    let bodyTiltZ = 0;
    let bodyRotY = 0;

    // Legs pose
    if (seated) {
      leftLeg.rotation.x = Math.PI * 0.48; // Knees forward toward -Z!
      rightLeg.rotation.x = Math.PI * 0.48;
    } else if (inAir) {
      leftLeg.rotation.x = 0.42;
      rightLeg.rotation.x = -0.32;
    } else if (moving) {
      walkPhase += dt * 10.0;
      const swing = Math.sin(walkPhase) * 0.58;
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      bodyY += Math.abs(Math.sin(walkPhase)) * 0.04;
      bodyTiltZ = Math.sin(walkPhase) * 0.035;
    } else {
      leftLeg.rotation.x *= 0.82;
      rightLeg.rotation.x *= 0.82;
    }

    // Default arms pose
    let lArmX = seated ? 0.52 : 0.04;
    let lArmZ = seated ? 0.14 : 0.1;
    let rArmX = seated ? 0.52 : (currentHeldSlot === 1 ? 0.46 : currentHeldSlot === 'cards' ? 0.68 : 0.04);
    let rArmZ = seated ? -0.14 : -0.1;
    let headPitchAdd = 0;

    if (moving && !seated) {
      const aSwing = Math.sin(walkPhase) * 0.52;
      lArmX = -aSwing;
      if (currentHeldSlot !== 1 && currentHeldSlot !== 'cards') {
        rArmX = aSwing;
      } else {
        rArmX = 0.45 + aSwing * 0.18;
      }
    }

    if (inAir) {
      lArmX = 0.55;
      lArmZ = 0.48;
      rArmX = 0.55;
      rArmZ = -0.48;
    }

    // Laser aiming overrides right arm forward cleanly along pitch!
    if (laserActive && currentHeldSlot === 2) {
      rArmX = Math.PI / 2 + THREE.MathUtils.clamp(state.headPitch || 0, -0.55, 0.55);
      rArmZ = -0.06;
    }

    // Short action animations (eat popcorn / throw popcorn)
    if (actionTimer > 0) {
      actionTimer -= dt;
      if (activeAction === 'eat') {
        const p = Math.sin((1 - actionTimer / 0.65) * Math.PI);
        rArmX = 0.5 + p * 1.45;
        rArmZ = -0.12 - p * 0.34;
        headPitchAdd -= p * 0.12;
      } else if (activeAction === 'throw') {
        const p = Math.sin((1 - actionTimer / 0.45) * Math.PI);
        rArmX = 0.6 + p * 1.3;
        rArmZ = -0.08;
      }
      if (actionTimer <= 0) activeAction = null;
    }

    // Full expressive FRONT-FACING Emotes!
    if (emoteTimer > 0) {
      emoteTimer -= dt;
      if (activeEmote === 'clap') {
        // Both arms forward in front of chest clapping together!
        const c = Math.abs(Math.sin(elapsed * 15));
        lArmX = 1.28;
        rArmX = 1.28;
        lArmZ = -0.34 - c * 0.28;
        rArmZ = 0.34 + c * 0.28;
      } else if (activeEmote === 'laugh') {
        // Happy bouncing holding belly in front!
        bodyY += Math.abs(Math.sin(elapsed * 14)) * 0.065;
        headPitchAdd += 0.14;
        lArmX = 0.85;
        rArmX = 0.85;
        lArmZ = -0.35;
        rArmZ = 0.35;
      } else if (activeEmote === 'shhh') {
        // Right index up directly in front of mouth!
        rArmX = 1.88;
        rArmZ = 0.34;
      } else if (activeEmote === 'wave') {
        // High cheerful wave side-to-side!
        rArmX = 2.55;
        rArmZ = -0.45 + Math.sin(elapsed * 12) * 0.35;
      } else if (activeEmote === 'dance') {
        // Joyful groove!
        const groove = Math.sin(elapsed * 10);
        bodyY += Math.abs(groove) * 0.08;
        bodyTiltZ = groove * 0.12;
        bodyRotY = Math.sin(elapsed * 5) * 0.25;
        lArmX = 1.15 + groove * 0.85;
        rArmX = 1.15 - groove * 0.85;
        lArmZ = 0.35;
        rArmZ = -0.35;
      } else if (activeEmote === 'tomato') {
        rArmX = 1.65;
      }
      emoteBubble.sprite.position.y = 2.38 + Math.sin(elapsed * 6) * 0.06;
      if (emoteTimer <= 0) {
        emoteBubble.sprite.visible = false;
        activeEmote = null;
      }
    }

    // Apply smoothly
    const smooth = Math.min(1, dt * 16);
    leftArm.rotation.x += (lArmX - leftArm.rotation.x) * smooth;
    leftArm.rotation.z += (lArmZ - leftArm.rotation.z) * smooth;
    rightArm.rotation.x += (rArmX - rightArm.rotation.x) * smooth;
    rightArm.rotation.z += (rArmZ - rightArm.rotation.z) * smooth;

    // On first-person self-body, bring shoulders slightly up & forward during emotes so hands are clearly visible!
    if (firstPersonLocal) {
      const liftArms = emoteTimer > 0 && activeEmote !== 'tomato';
      const targetArmY = liftArms ? 1.28 : 1.12;
      const targetArmZ = liftArms ? -0.22 : 0;
      leftArm.position.y += (targetArmY - leftArm.position.y) * smooth;
      rightArm.position.y += (targetArmY - rightArm.position.y) * smooth;
      leftArm.position.z += (targetArmZ - leftArm.position.z) * smooth;
      rightArm.position.z += (targetArmZ - rightArm.position.z) * smooth;
    }

    bodyGroup.position.y = bodyY;
    bodyGroup.rotation.z += (bodyTiltZ - bodyGroup.rotation.z) * smooth;
    bodyGroup.rotation.y += (bodyRotY - bodyGroup.rotation.y) * smooth;

    headGroup.rotation.x = THREE.MathUtils.clamp((state.headPitch || 0) + headPitchAdd, -0.65, 0.65);
    headGroup.rotation.y = THREE.MathUtils.clamp(state.headYawOffset || 0, -1.35, 1.35);

    if (speechTimer > 0) {
      speechTimer -= dt;
      if (speechTimer <= 0) speechBubble.sprite.visible = false;
    }
  }

  function setCinemaModeVisibility(inCinemaMode) {
    if (firstPersonLocal) return;
    nameTag.sprite.visible = !inCinemaMode;
  }

  return {
    root,
    headMesh,
    showSpeech,
    triggerEmote,
    triggerAction,
    setHeldSlot,
    setRightPropVisible,
    isEmoting: () => emoteTimer > 0,
    getLaserTipWorldPos,
    updatePose,
    setCinemaModeVisibility,
  };
}

// =========================================================================
// COZY OPTIONAL NPC VIEWERS MANAGER
// =========================================================================
export function createNPCManager(scene, seats) {
  const npcs = [];
  let enabled = true;

  function spawnNPCs() {
    clearNPCs();
    for (let i = 0; i < NPC_PRESETS.length; i++) {
      const preset = NPC_PRESETS[i];
      const seat = seats.find((s) => s.id === preset.seatId && !s.occupiedBy);
      if (!seat) continue;

      const npcId = `npc-${i}`;
      seat.occupiedBy = npcId;
      const avatar = createAvatarMesh(preset, npcId);
      avatar.setHeldSlot(i % 2 === 0 ? 1 : 3);
      avatar.root.position.set(seat.x, seat.y + 0.06, seat.z - 0.02);
      avatar.root.rotation.y = 0;
      scene.add(avatar.root);

      npcs.push({
        id: npcId,
        name: preset.name,
        seat,
        avatar,
        glancePhase: Math.random() * Math.PI * 2,
        glanceSpeed: 0.4 + Math.random() * 0.45,
      });
    }
  }

  function clearNPCs() {
    for (const npc of npcs) {
      if (npc.seat.occupiedBy === npc.id) npc.seat.occupiedBy = null;
      scene.remove(npc.avatar.root);
    }
    npcs.length = 0;
  }

  function setEnabled(val) {
    enabled = !!val;
    if (enabled) spawnNPCs();
    else clearNPCs();
  }

  function reactAll(emoteType) {
    for (const npc of npcs) {
      if (Math.random() < 0.72) {
        setTimeout(() => npc.avatar.triggerEmote(emoteType), Math.random() * 650);
      }
    }
  }

  function getHitTargets() {
    return npcs.map((n) => n.avatar.headMesh);
  }

  function setCinemaMode(inCinemaMode) {
    for (const npc of npcs) npc.avatar.setCinemaModeVisibility(inCinemaMode);
  }

  function update(dt, elapsed) {
    for (const npc of npcs) {
      const yawOff = Math.sin(elapsed * npc.glanceSpeed + npc.glancePhase) * 0.22;
      const pitch = 0.08 + Math.sin(elapsed * 0.7 + npc.glancePhase) * 0.05;
      npc.avatar.updatePose(dt, elapsed, {
        seated: true,
        moving: false,
        headYawOffset: yawOff,
        headPitch: pitch,
      });
    }
  }

  return {
    setEnabled,
    isEnabled: () => enabled,
    reactAll,
    getHitTargets,
    setCinemaMode,
    update,
  };
}

// =========================================================================
// LIVE 2D STYLIZED AVATAR PREVIEW FOR LOBBY CREATOR
// =========================================================================
export function drawAvatarPreview2D(canvas, profile) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.45, 95);
  glow.addColorStop(0, 'rgba(231, 192, 115, 0.28)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h * 0.46;

  ctx.fillStyle = profile.shirtColor;
  ctx.beginPath();
  ctx.roundRect(cx - 56, cy + 44, 112, 68, 28);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(cx - 18, cy + 44, 36, 12);

  ctx.fillStyle = profile.skinColor;
  ctx.fillRect(cx - 14, cy + 28, 28, 22);

  ctx.beginPath();
  ctx.arc(cx - 42, cy + 2, 12, 0, Math.PI * 2);
  ctx.arc(cx + 42, cy + 2, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = profile.hairColor;
  if (profile.hairStyle === 'short') {
    ctx.beginPath();
    ctx.arc(cx, cy - 10, 44, Math.PI, Math.PI * 2);
    ctx.lineTo(cx + 44, cy - 2);
    ctx.quadraticCurveTo(cx, cy - 20, cx - 44, cy - 2);
    ctx.closePath();
    ctx.fill();
  } else if (profile.hairStyle === 'parted') {
    ctx.beginPath();
    ctx.arc(cx - 16, cy - 16, 30, Math.PI * 0.9, Math.PI * 2);
    ctx.arc(cx + 16, cy - 16, 30, Math.PI, Math.PI * 2.1);
    ctx.fill();
  } else if (profile.hairStyle === 'curly') {
    for (const [dx, dy, r] of [[-32, -16, 18], [-16, -34, 20], [0, -38, 21], [18, -34, 20], [32, -16, 18]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (profile.hairStyle === 'bun') {
    ctx.beginPath();
    ctx.arc(cx, cy - 52, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy - 10, 43, Math.PI, Math.PI * 2);
    ctx.fill();
  } else if (profile.hairStyle === 'beanie') {
    ctx.beginPath();
    ctx.arc(cx, cy - 14, 44, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - 46, cy - 20, 92, 16);
    ctx.fillStyle = '#f7ebd2';
    ctx.beginPath();
    ctx.arc(cx, cy - 60, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#181116';
  ctx.beginPath();
  ctx.arc(cx - 14, cy + 2, 4.5, 0, Math.PI * 2);
  ctx.arc(cx + 14, cy + 2, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - 15.5, cy + 0.5, 1.5, 0, Math.PI * 2);
  ctx.arc(cx + 12.5, cy + 0.5, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(230, 132, 132, 0.35)';
  ctx.beginPath();
  ctx.arc(cx - 22, cy + 12, 6, 0, Math.PI * 2);
  ctx.arc(cx + 22, cy + 12, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#6d3d35';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy + 12, 10, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}
