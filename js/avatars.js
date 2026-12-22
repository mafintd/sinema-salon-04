import * as THREE from 'three';
import { NPC_PRESETS } from './config.js';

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

export function createAvatarMesh(profile = {}, id = 'player') {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({
    color: profile.skinColor || '#e5b899',
    roughness: 0.72,
    flatShading: true,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: profile.hairColor || '#241a1d',
    roughness: 0.85,
    flatShading: true,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: profile.shirtColor || '#9e2a3b',
    roughness: 0.82,
    flatShading: true,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x242838,
    roughness: 0.88,
    flatShading: true,
  });

  // Body pivot shifts down cleanly when sitting
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Legs
  const legGeo = new THREE.BoxGeometry(0.19, 0.56, 0.2);
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 0.58, 0);
  const leftLegMesh = new THREE.Mesh(legGeo, pantsMat);
  leftLegMesh.position.y = -0.28;
  leftLeg.add(leftLegMesh);
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, 0.58, 0);
  const rightLegMesh = new THREE.Mesh(legGeo, pantsMat);
  rightLegMesh.position.y = -0.28;
  rightLeg.add(rightLegMesh);
  bodyGroup.add(rightLeg);

  // Torso (cozy sweater)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.34), shirtMat);
  torso.position.set(0, 0.9, 0);
  bodyGroup.add(torso);

  // Arms
  const armGeo = new THREE.BoxGeometry(0.16, 0.5, 0.16);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.37, 1.15, 0);
  const laMesh = new THREE.Mesh(armGeo, shirtMat);
  laMesh.position.y = -0.22;
  leftArm.add(laMesh);
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.37, 1.15, 0);
  const raMesh = new THREE.Mesh(armGeo, shirtMat);
  raMesh.position.y = -0.22;
  rightArm.add(raMesh);
  bodyGroup.add(rightArm);

  // Head Group (matches the charming faceted low-poly heads in reference screenshot!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.46, 0);
  bodyGroup.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.27, 1), skinMat);
  headMesh.scale.set(1.0, 1.06, 0.96);
  headMesh.userData = { hitTargetId: id, hitTargetName: profile.name || 'İzleyici' };
  headGroup.add(headMesh);

  // Cute low-poly ears on both sides (very prominent from behind in theater seats!)
  const earGeo = new THREE.IcosahedronGeometry(0.08, 0);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.position.set(-0.26, -0.02, 0.02);
  headGroup.add(leftEar);
  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.position.set(0.26, -0.02, 0.02);
  headGroup.add(rightEar);

  // Expressive eyes (on -Z front face since avatar faces -Z toward screen!)
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x161116 });
  const eyeGeo = new THREE.SphereGeometry(0.032, 6, 6);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.09, 0.03, -0.23);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.09, 0.03, -0.23);
  headGroup.add(leftEye, rightEye);

  // Stylized low-poly Hair Styles
  const style = profile.hairStyle || 'short';
  const hairGroup = new THREE.Group();
  if (style === 'short') {
    const cap = new THREE.Mesh(new THREE.IcosahedronGeometry(0.295, 1), hairMat);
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
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 0), hairMat);
      puff.position.set(ox, oy, oz);
      hairGroup.add(puff);
    }
  } else if (style === 'bun') {
    const cap = new THREE.Mesh(new THREE.IcosahedronGeometry(0.285, 1), hairMat);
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
    const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(0.29, 1), beanieMat);
    dome.scale.set(1.02, 0.92, 1.02);
    dome.position.set(0, 0.12, 0.02);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.06, 6, 12), beanieMat);
    brim.rotation.x = Math.PI / 2;
    brim.position.set(0, 0.09, 0.02);
    const pom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), new THREE.MeshStandardMaterial({ color: 0xf7ebd2, flatShading: true }));
    pom.position.set(0, 0.38, 0.04);
    hairGroup.add(dome, brim, pom);
  }
  headGroup.add(hairGroup);

  // Nameplate & Speech/Emote Sprites
  const nameTag = createTextSprite(profile.name || 'İzleyici', {
    width: 384,
    height: 86,
    scaleX: 1.0,
    scaleY: 0.23,
    font: 'bold 34px "Segoe UI", sans-serif',
  });
  nameTag.sprite.position.set(0, 2.02, 0);
  bodyGroup.add(nameTag.sprite);

  const speechBubble = createTextSprite('', {
    width: 640,
    height: 120,
    scaleX: 1.85,
    scaleY: 0.36,
    bg: 'rgba(252, 244, 232, 0.94)',
    border: '#e7c073',
    color: '#1c0c12',
    font: 'bold 32px "Segoe UI", sans-serif',
  });
  speechBubble.sprite.position.set(0, 2.42, 0);
  speechBubble.sprite.visible = false;
  bodyGroup.add(speechBubble.sprite);

  const emoteBubble = createTextSprite('', {
    width: 220,
    height: 140,
    scaleX: 0.72,
    scaleY: 0.48,
    bg: 'rgba(20, 9, 15, 0.84)',
    border: '#e7c073',
    color: '#ffffff',
    font: 'bold 64px "Segoe UI Emoji", "Segoe UI", sans-serif',
  });
  emoteBubble.sprite.position.set(0, 2.38, 0);
  emoteBubble.sprite.visible = false;
  bodyGroup.add(emoteBubble.sprite);

  let speechTimer = 0;
  let emoteTimer = 0;
  let activeEmote = null;
  let walkPhase = 0;

  function showSpeech(msg) {
    speechBubble.setText(msg);
    speechTimer = 4.8;
  }

  function triggerEmote(type) {
    activeEmote = type;
    emoteTimer = 2.4;
    const iconMap = { clap: '👏', laugh: '😂', shhh: '🤫', tomato: '🍅', star: '⭐' };
    emoteBubble.setText(iconMap[type] || '✨');
  }

  function updatePose(dt, elapsed, state) {
    const seated = !!state.seated;
    const moving = !!state.moving && !seated;

    // Seated vs standing posture
    if (seated) {
      bodyGroup.position.y = -0.34;
      leftLeg.rotation.x = -Math.PI * 0.48;
      rightLeg.rotation.x = -Math.PI * 0.48;
    } else {
      bodyGroup.position.y = 0;
      if (moving) {
        walkPhase += dt * 9.5;
        leftLeg.rotation.x = Math.sin(walkPhase) * 0.55;
        rightLeg.rotation.x = -Math.sin(walkPhase) * 0.55;
      } else {
        leftLeg.rotation.x *= 0.85;
        rightLeg.rotation.x *= 0.85;
      }
    }

    // Head look pitch + slight yaw offset
    headGroup.rotation.x = THREE.MathUtils.clamp(state.headPitch || 0, -0.6, 0.6);
    headGroup.rotation.y = THREE.MathUtils.clamp(state.headYawOffset || 0, -1.3, 1.3);

    // Arm animation (emoting vs walking vs idle)
    if (emoteTimer > 0) {
      emoteTimer -= dt;
      if (activeEmote === 'clap') {
        const c = Math.abs(Math.sin(elapsed * 16));
        leftArm.rotation.x = -1.1;
        rightArm.rotation.x = -1.1;
        leftArm.rotation.z = -0.25 - c * 0.35;
        rightArm.rotation.z = 0.25 + c * 0.35;
      } else if (activeEmote === 'laugh') {
        bodyGroup.position.y += Math.abs(Math.sin(elapsed * 14)) * 0.06;
        leftArm.rotation.x = -0.4;
        rightArm.rotation.x = -0.4;
      } else if (activeEmote === 'shhh') {
        rightArm.rotation.x = -1.45;
        rightArm.rotation.z = 0.25;
      } else {
        rightArm.rotation.x = -1.2 + Math.sin(elapsed * 10) * 0.3;
      }
      emoteBubble.sprite.position.y = 2.34 + Math.sin(elapsed * 6) * 0.07;
      if (emoteTimer <= 0) {
        emoteBubble.sprite.visible = false;
        activeEmote = null;
      }
    } else if (moving) {
      leftArm.rotation.x = -Math.sin(walkPhase) * 0.48;
      rightArm.rotation.x = Math.sin(walkPhase) * 0.48;
      leftArm.rotation.z = 0;
      rightArm.rotation.z = 0;
    } else {
      leftArm.rotation.x = seated ? -0.55 : 0;
      rightArm.rotation.x = seated ? -0.55 : 0;
      leftArm.rotation.z = 0;
      rightArm.rotation.z = 0;
    }

    // Speech bubble countdown
    if (speechTimer > 0) {
      speechTimer -= dt;
      if (speechTimer <= 0) speechBubble.sprite.visible = false;
    }
  }

  function setCinemaModeVisibility(inCinemaMode) {
    nameTag.sprite.visible = !inCinemaMode;
  }

  return {
    root,
    headMesh,
    showSpeech,
    triggerEmote,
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
      avatar.root.position.set(seat.x, seat.y + 0.06, seat.z - 0.02);
      avatar.root.rotation.y = 0; // Face -Z toward screen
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
      if (npc.seat.occupiedBy === npc.id) {
        npc.seat.occupiedBy = null;
      }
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
    for (const npc of npcs) {
      npc.avatar.setCinemaModeVisibility(inCinemaMode);
    }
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

  // Soft stage spotlight glow
  const glow = ctx.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.45, 95);
  glow.addColorStop(0, 'rgba(231, 192, 115, 0.28)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h * 0.46;

  // Shoulders / Sweater
  ctx.fillStyle = profile.shirtColor;
  ctx.beginPath();
  ctx.roundRect(cx - 56, cy + 44, 112, 68, 28);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(cx - 18, cy + 44, 36, 12);

  // Neck
  ctx.fillStyle = profile.skinColor;
  ctx.fillRect(cx - 14, cy + 28, 28, 22);

  // Ears
  ctx.beginPath();
  ctx.arc(cx - 42, cy + 2, 12, 0, Math.PI * 2);
  ctx.arc(cx + 42, cy + 2, 12, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fill();

  // Hair styles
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

  // Cute Eyes & Smile
  ctx.fillStyle = '#181116';
  ctx.beginPath();
  ctx.arc(cx - 14, cy + 2, 4.5, 0, Math.PI * 2);
  ctx.arc(cx + 14, cy + 2, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#6d3d35';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy + 12, 10, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}
