import * as THREE from 'three';
import { buildCinemaWorld } from './world.js';
import { createAvatarMesh, createNPCManager } from './avatars.js';
import { createPlayerController } from './player.js';
import { createCinemaScreen, extractYouTubeId, fetchYouTubeTitle } from './screen.js';
import { createMultiplayerManager } from './multiplayer.js';
import { createInteractionsManager } from './interactions.js';
import { createAudioEngine } from './audio.js';
import { createMiniGamesManager } from './minigames.js';
import { createUnoManager } from './uno.js';
import { createUIManager } from './ui.js';

// =========================================================================
// 1. RENDERERS & SCENE
// =========================================================================
const css3dLayer = document.getElementById('css3d-layer');
const webglLayer = document.getElementById('webgl-layer');
const shareVideoEl = document.getElementById('screenshare-video');

const webglScene = new THREE.Scene();
webglScene.fog = new THREE.FogExp2(0x100810, 0.012);

function getBaseFov(w, h) {
  const aspect = w / Math.max(1, h);
  return aspect < 1.35 ? 82 : 72;
}

const camera = new THREE.PerspectiveCamera(getBaseFov(window.innerWidth, window.innerHeight), window.innerWidth / window.innerHeight, 0.08, 90);
webglScene.add(camera);

const webglRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
webglRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
webglRenderer.setSize(window.innerWidth, window.innerHeight);
webglRenderer.setClearColor(0x0b060c, 1);
webglRenderer.toneMapping = THREE.ACESFilmicToneMapping;
webglRenderer.toneMappingExposure = 1.1;
webglLayer.appendChild(webglRenderer.domElement);

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  if (!player || !player.isCinemaMode()) {
    camera.fov = getBaseFov(w, h);
  }
  camera.updateProjectionMatrix();
  webglRenderer.setSize(w, h);
});

// =========================================================================
// 2. CORE SYSTEMS INITIALIZATION
// =========================================================================
const audio = createAudioEngine();
const world = buildCinemaWorld(webglScene);
const npcManager = createNPCManager(webglScene, world.seats);
npcManager.setEnabled(true);

let inGame = false;
let localProfile = { name: 'İzleyici', hairStyle: 'short', hairColor: '#1c1619', skinColor: '#e5b899', shirtColor: '#9e2a3b' };
let localAvatar = null;
let manualHallOverride = false;
const remotePlayers = new Map(); // id -> { id, profile, avatar, target, seatId, unoSeatId }
const tmpLaserOrigin = new THREE.Vector3();

let ui, screen, mp, interactions, minigames, uno, player;

// =========================================================================
// 3. CINEMA SCREEN (Exact Homography YouTube + Queue + WebRTC Screen Share)
// =========================================================================
screen = createCinemaScreen(webglScene, css3dLayer, shareVideoEl, {
  onStateChanged: (syncState) => {
    if (ui) ui.updateScreenUI(syncState, mp ? mp.isSharingScreen() : false);
    if (!manualHallOverride) {
      if (syncState.mode !== 'idle') {
        world.setCurtainTarget(1.0);
        world.setDimmerTarget(0.08);
      } else {
        world.setCurtainTarget(0.34);
        world.setDimmerTarget(1.35);
      }
      ui && ui.updateHallToggles(npcManager.isEnabled(), audio.getJukeboxTrack().name, world.getDimmerTarget());
    }
  },
  onAutoplayBlocked: () => {
    ui && ui.showAudioUnlockBtn();
    ui && ui.showToast('Tarayıcı sesi duraklattı — üstteki "🔊 Sesi Aç" butonuna tıkla!', 'default');
  },
  onVideoEnded: (endedTitle) => {
    if (mp.isHost()) {
      const nextState = screen.playNextInQueue();
      mp.send({ type: 'screen_sync', state: nextState });
      mp.send({ type: 'open_rating', title: endedTitle });
    }
    minigames.openRatingFor(endedTitle);
    ui.openModal('rating-modal');
  },
  onToast: (msg, type) => ui && ui.showToast(msg, type),
});

// =========================================================================
// 4. INTERACTIONS (Popcorn, Tomatoes, Full 3D Laser Beams, Action Sync)
// =========================================================================
interactions = createInteractionsManager(webglScene, camera, world, screen, audio, {
  onAmmoChange: (n) => ui && ui.setPopcornCount(n),
  onToast: (msg, type) => ui && ui.showToast(msg, type),
  onLaserSync: (active, point) => {
    mp.send({ type: 'laser', active, point });
  },
  onLocalAction: (action) => {
    if (localAvatar) localAvatar.triggerAction(action);
    mp.send({ type: 'action', action });
  },
  onBasketScored: (throwerId, throwerName) => {
    if (throwerId === mp.getMyId()) {
      minigames.recordScore(throwerId, throwerName, 'baskets', 1, false);
      mp.send({ type: 'score_event', field: 'baskets', value: 1, isMax: false, name: throwerName });
      ui.showToast('🏀 HARİKA MISIR BASKETİ! (+1)', 'emerald');
      ui.addChatMessage('', `🏀 ${throwerName} şık bir mısır basketi attı!`, '#2ee8a5', true);
    }
  },
  onHeadHit: (throwerId, throwerName, targetId, targetName) => {
    if (throwerId === mp.getMyId()) {
      minigames.recordScore(throwerId, throwerName, 'hits', 1, false);
      mp.send({ type: 'score_event', field: 'hits', value: 1, isMax: false, name: throwerName });
      ui.showToast(`🍿 Tam isabet! (${targetName})`, 'default');
    } else if (targetId === mp.getMyId()) {
      ui.showToast(`🍿 ${throwerName} kafana patlamış mısır attı!`, 'default');
    }
  },
});

// =========================================================================
// 5. MINI-GAMES (Arcade, Scoreboard, Movie Rating)
// =========================================================================
minigames = createMiniGamesManager(audio, world, {
  onArcadeScore: (field, value, isMax) => {
    minigames.recordScore(mp.getMyId(), localProfile.name, field, value, isMax);
    mp.send({ type: 'score_event', field, value, isMax, name: localProfile.name });
  },
  onPongMessage: (payload) => {
    mp.send({ type: 'pong_msg', payload, name: localProfile.name });
  },
  onLocalRatingVote: (stars) => {
    minigames.applyRatingVote(mp.getMyId(), localProfile.name, stars);
    mp.send({ type: 'rating_vote', stars, name: localProfile.name });
  },
  onLocalShower: (kind) => {
    interactions.triggerScreenShower(kind);
    if (kind === 'star') npcManager.reactAll('clap');
    mp.send({ type: 'screen_shower', kind, name: localProfile.name });
    ui.addChatMessage('', kind === 'tomato' ? `🍅 ${localProfile.name} perdeye domates yağdırdı!` : `👏 ${localProfile.name} ayakta alkışladı!`, '#e7c073', true);
  },
  onRatingAverageUpdate: (title, avg, count) => {
    screen.showRatingBannerOnScreen(title, avg, count);
  },
  onToast: (msg, type) => ui && ui.showToast(msg, type),
});

// =========================================================================
// 6. REMOTE PLAYERS HELPERS
// =========================================================================
function addRemotePlayer(id, profile, initialSeatId = null) {
  if (remotePlayers.has(id)) return;
  const avatar = createAvatarMesh(profile, id);
  avatar.root.position.set(0, 0, 8.2);
  webglScene.add(avatar.root);
  const rp = {
    id,
    profile,
    avatar,
    seatId: initialSeatId,
    unoSeatId: null,
    target: { x: 0, y: 0, z: 8.2, yaw: 0, pitch: 0, moving: false, inAir: false, activeSlot: 1, laserActive: false, seatedSeatId: initialSeatId, seatedUnoSeatId: null },
  };
  remotePlayers.set(id, rp);
  minigames.ensureScore(id, profile.name);
  if (initialSeatId) assignRemoteSeat(rp, initialSeatId);
}

function removeRemotePlayer(id, profile) {
  const rp = remotePlayers.get(id);
  if (!rp) return;
  if (rp.seatId) {
    const seat = world.seats.find((s) => s.id === rp.seatId);
    if (seat && seat.occupiedBy === id) seat.occupiedBy = null;
  }
  if (rp.unoSeatId) {
    const us = world.unoSeats.find((s) => s.id === rp.unoSeatId);
    if (us && us.occupiedBy === id) us.occupiedBy = null;
    if (uno) uno.convertPlayerToBot(id);
  }
  webglScene.remove(rp.avatar.root);
  remotePlayers.delete(id);
  if (profile && profile.name) {
    ui.addChatMessage('', `👋 ${profile.name} salondan ayrıldı.`, '#b9a4a9', true);
  }
}

function assignRemoteSeat(rp, newSeatId) {
  if (rp.seatId === newSeatId) return;
  if (rp.seatId) {
    const oldSeat = world.seats.find((s) => s.id === rp.seatId);
    if (oldSeat && oldSeat.occupiedBy === rp.id) oldSeat.occupiedBy = null;
  }
  rp.seatId = newSeatId;
  if (newSeatId) {
    const seat = world.seats.find((s) => s.id === newSeatId);
    if (seat) seat.occupiedBy = rp.id;
  }
}

function assignRemoteUnoSeat(rp, newUnoSeatId) {
  if (rp.unoSeatId === newUnoSeatId) return;
  if (rp.unoSeatId) {
    const oldSeat = world.unoSeats.find((s) => s.id === rp.unoSeatId);
    if (oldSeat && oldSeat.occupiedBy === rp.id) oldSeat.occupiedBy = null;
    if (!newUnoSeatId && uno) uno.convertPlayerToBot(rp.id);
  }
  rp.unoSeatId = newUnoSeatId;
  if (newUnoSeatId) {
    const us = world.unoSeats.find((s) => s.id === newUnoSeatId);
    if (us) us.occupiedBy = rp.id;
  }
}

// =========================================================================
// 7. MULTIPLAYER (PeerJS WebRTC)
// =========================================================================
mp = createMultiplayerManager({
  getRoomSnapshot: () => ({
    screen: screen.getSyncState(),
    hall: {
      curtain: world.getCurtainTarget(),
      dimmer: world.getDimmerTarget(),
      npcs: npcManager.isEnabled(),
      jukeboxTrack: audio.getJukeboxTrack().id,
    },
    scores: minigames.getScoresSnapshot(),
    uno: uno ? uno.getSnapshot() : null,
  }),
  onRoomSnapshot: (snap) => {
    if (snap.screen) screen.applySyncState(snap.screen);
    if (snap.hall) {
      world.setCurtainTarget(snap.hall.curtain);
      world.setDimmerTarget(snap.hall.dimmer);
      npcManager.setEnabled(snap.hall.npcs);
      const track = audio.setJukeboxTrack(snap.hall.jukeboxTrack ?? 0);
      ui.updateHallToggles(npcManager.isEnabled(), track.name, world.getDimmerTarget());
    }
    if (snap.scores) minigames.applyScoresSnapshot(snap.scores);
    if (snap.uno && uno) uno.applySnapshot(snap.uno);
  },
  onPlayerJoin: (id, profile, seatId) => {
    addRemotePlayer(id, profile, seatId);
    ui.addChatMessage('', `🎟️ ${profile.name} salona katıldı!`, '#2ee8a5', true);
    ui.showToast(`🎟️ ${profile.name} salona geldi!`, 'emerald');
  },
  onPlayerLeave: (id, profile) => {
    removeRemotePlayer(id, profile);
  },
  onRosterChange: (roster) => {
    if (ui) ui.updateRoomInfo(mp.getMode(), mp.getRoomCode(), mp.getInviteUrl(), roster);
  },
  onRemoteScreenStream: (stream, sharerName, sharerId) => {
    screen.attachScreenShareStream(stream, sharerName, sharerId, false);
    audio.playCurtain();
    ui.showToast(`🖥️ ${sharerName} ekranını perdeye yansıttı!`, 'emerald');
  },
  onLocalScreenStopped: () => {
    const st = screen.stopPlayback();
    mp.send({ type: 'screen_sync', state: st });
    ui.showToast('Ekran paylaşımı sonlandırıldı.', 'default');
  },
  onDisconnected: (reason) => {
    ui.showToast(reason, 'default');
    ui.addChatMessage('', `⚠️ ${reason}`, '#ffb4b4', true);
  },
  onMessage: (msg) => {
    const rp = remotePlayers.get(msg.senderId);
    switch (msg.type) {
      case 'state':
        if (rp) {
          rp.target = msg;
          assignRemoteSeat(rp, msg.seatedSeatId || null);
          assignRemoteUnoSeat(rp, msg.seatedUnoSeatId || null);
          // Sync visible held item (popcorn / laser / empty / cards)!
          const slot = msg.seatedUnoSeatId ? 'cards' : (msg.activeSlot || 1);
          rp.avatar.setHeldSlot(slot);
        }
        break;
      case 'action':
        if (rp) rp.avatar.triggerAction(msg.action);
        break;
      case 'chat':
        ui.addChatMessage(msg.author, msg.text, msg.color || '#e7c073');
        if (rp) rp.avatar.showSpeech(msg.text);
        break;
      case 'emote':
        handleRemoteEmote(rp, msg.author, msg.emote);
        break;
      case 'projectile':
        interactions.spawnProjectile(msg.kind, msg.origin, msg.velocity, msg.senderId, msg.author);
        break;
      case 'laser':
        if (rp) {
          rp.avatar.getLaserTipWorldPos(tmpLaserOrigin);
          interactions.setRemoteLaser(msg.senderId, msg.active, msg.point, tmpLaserOrigin);
        } else {
          interactions.setRemoteLaser(msg.senderId, msg.active, msg.point, null);
        }
        break;
      case 'screen_sync':
        manualHallOverride = false;
        screen.applySyncState(msg.state);
        break;
      case 'screenshare_stop':
        screen.stopPlayback();
        break;
      case 'hall_state':
        manualHallOverride = true;
        if (typeof msg.curtain === 'number') {
          world.setCurtainTarget(msg.curtain);
          audio.playCurtain();
        }
        if (typeof msg.dimmer === 'number') world.setDimmerTarget(msg.dimmer);
        if (typeof msg.npcs === 'boolean') npcManager.setEnabled(msg.npcs);
        if (typeof msg.jukeboxTrack === 'number') audio.setJukeboxTrack(msg.jukeboxTrack);
        ui.updateHallToggles(npcManager.isEnabled(), audio.getJukeboxTrack().name, world.getDimmerTarget());
        break;
      case 'score_event':
        minigames.recordScore(msg.senderId, msg.name, msg.field, msg.value, msg.isMax);
        if (msg.field === 'baskets') {
          ui.addChatMessage('', `🏀 ${msg.name} mısır basketi attı!`, '#2ee8a5', true);
        } else if (msg.field === 'unoWins') {
          ui.addChatMessage('', `🃏 ${msg.name} UNO kazandı!`, '#ffd15c', true);
        }
        break;
      case 'open_rating':
        minigames.openRatingFor(msg.title);
        ui.openModal('rating-modal');
        break;
      case 'rating_vote':
        minigames.applyRatingVote(msg.senderId, msg.name, msg.stars);
        break;
      case 'screen_shower':
        interactions.triggerScreenShower(msg.kind);
        if (msg.kind === 'star') npcManager.reactAll('clap');
        ui.addChatMessage('', msg.kind === 'tomato' ? `🍅 ${msg.name} domates yağdırdı!` : `👏 ${msg.name} ayakta alkışladı!`, '#e7c073', true);
        break;
      case 'pong_msg':
        minigames.handleIncomingPongMessage(msg.payload, msg.name);
        break;
      case 'uno_state':
      case 'uno_action':
        if (uno) uno.handleNetworkMessage(msg);
        break;
    }
  },
});

// =========================================================================
// 8. 3D MULTIPLAYER UNO MANAGER (Right Side Room — ÇIKIŞ 06)
// =========================================================================
uno = createUnoManager(world.unoTableAnchor, world.unoTableLight, audio, mp, {
  getLocalName: () => localProfile.name,
  onStandUp: () => player.standUp(),
  onUnoCall: () => {
    ui.showSubtitle(localProfile.name, 'UNO! 🃏');
    mp.send({ type: 'emote', emote: 'uno', author: localProfile.name });
  },
  onUnoWin: (winnerId, winnerName, isBot) => {
    ui.showToast(`🃏 ${winnerName} UNO oyununu kazandı!`, 'emerald');
    ui.addChatMessage('', `🃏 ${winnerName} UNO masasını kazandı!`, '#ffd15c', true);
    if (!isBot) {
      minigames.recordScore(winnerId, winnerName, 'unoWins', 1, false);
      mp.send({ type: 'score_event', field: 'unoWins', value: 1, isMax: false, name: winnerName });
    }
  },
});

function handleRemoteEmote(rp, author, emote) {
  if (rp) rp.avatar.triggerEmote(emote);
  if (emote === 'clap') {
    audio.playApplause();
    npcManager.reactAll('clap');
  } else if (emote === 'laugh') {
    audio.playLaugh();
    npcManager.reactAll('laugh');
  } else if (emote === 'shhh') {
    audio.playShhh();
    ui.showSubtitle(author, 'Şşşt! Film başlıyor 🤫');
  } else if (emote === 'uno') {
    audio.playUnoCall();
    ui.showSubtitle(author, 'UNO! 🃏');
  }
}

function triggerLocalEmote(emote) {
  if (emote === 'tomato') {
    const data = interactions.throwLocalTomato(mp.getMyId(), localProfile.name);
    if (data) mp.send({ type: 'projectile', ...data, author: localProfile.name });
    return;
  }
  if (localAvatar) localAvatar.triggerEmote(emote);
  if (emote === 'clap') {
    audio.playApplause();
    npcManager.reactAll('clap');
    ui.showToast('👏 Alkışladın!', 'default');
  } else if (emote === 'laugh') {
    audio.playLaugh();
    npcManager.reactAll('laugh');
    ui.showToast('😂 Güldün!', 'default');
  } else if (emote === 'shhh') {
    audio.playShhh();
    ui.showSubtitle(localProfile.name, 'Şşşt! 🤫');
  } else if (emote === 'wave') {
    ui.showToast('👋 El salladın!', 'default');
  } else if (emote === 'dance') {
    ui.showToast('💃 Dans ediyorsun!', 'emerald');
  }
  mp.send({ type: 'emote', emote, author: localProfile.name });
}

// =========================================================================
// 9. FIRST-PERSON PLAYER CONTROLLER
// =========================================================================
player = createPlayerController(camera, webglRenderer.domElement, world, {
  isModalOpen: () => !inGame || ui.isModalOpen(),
  onLockChange: (locked) => ui.updateLockUI(locked),
  onFootstep: () => audio.playFootstep(),
  onJump: () => audio.playJump(),
  onZoneChange: (zone) => {
    audio.playDoor();
    if (zone === 'bufe') {
      ui.showToast('🍿 Büfe, Atari & Mısır Basketi Odası (ÇIKIŞ 02)', 'emerald');
    } else if (zone === 'uno') {
      ui.showToast('🃏 UNO Salonu (ÇIKIŞ 06) — Masaya E ile otur!', 'emerald');
    } else {
      ui.showToast('🎬 SALON 04', 'default');
    }
  },
  onSeatChange: (seat) => {
    audio.playSit();
    ui.updateSeatUI(seat);
    if (seat) {
      ui.showToast(`Koltuk ${seat.id} — [C] Sinema Modu • [Space/E] Kalk`, 'emerald');
    }
  },
  onUnoSeatChange: (unoSeat) => {
    audio.playSit();
    uno.setLocalSeat(unoSeat);
    ui.updateUnoSeatUI(unoSeat);
    if (localAvatar) localAvatar.setHeldSlot(unoSeat ? 'cards' : interactions.getActiveSlot());
    if (unoSeat) {
      ui.showToast(`🃏 UNO Masası (${unoSeat.id}) — Kartı sürükleyip at veya tıkla!`, 'emerald');
    } else if (mp.isHost()) {
      uno.convertPlayerToBot(mp.getMyId());
    }
  },
  onCinemaModeChange: (inMode) => {
    ui.updateCinemaModeUI(inMode);
    interactions.setCinemaMode(inMode);
    npcManager.setCinemaMode(inMode);
    for (const rp of remotePlayers.values()) {
      rp.avatar.setCinemaModeVisibility(inMode);
    }
  },
  onInteractHover: (hitData, seatedSeat) => {
    ui.updateInteractPrompt(hitData, seatedSeat);
  },
  onInteractObject: (hitData) => {
    if (hitData.interactType === 'popcorn_refill') {
      interactions.refillPopcorn();
      ui.showToast('🍿 Sıcacık patlamış mısır kovan doldu! (20 adet)', 'emerald');
    } else if (hitData.interactType === 'arcade') {
      ui.openModal('arcade-modal');
    } else if (hitData.interactType === 'jukebox') {
      const nextIdx = audio.getJukeboxTrack().id + 1;
      const track = audio.setJukeboxTrack(nextIdx);
      ui.updateHallToggles(npcManager.isEnabled(), track.name);
      ui.showToast(`🎵 Jukebox: ${track.name}`, 'emerald');
      mp.send({ type: 'hall_state', jukeboxTrack: track.id });
    }
  },
  onPrimaryDown: () => {
    audio.ensureContext();
    const slot = interactions.getActiveSlot();
    if (slot === 1) {
      const data = interactions.throwLocalPopcorn(mp.getMyId(), localProfile.name);
      if (data) mp.send({ type: 'projectile', ...data, author: localProfile.name });
    } else if (slot === 2) {
      interactions.setHoldingPrimary(true);
    }
  },
  onPrimaryUp: () => {
    interactions.setHoldingPrimary(false);
  },
  onSecondaryDown: () => {
    if (interactions.getActiveSlot() === 1) {
      interactions.eatLocalPopcorn();
    }
  },
  onToast: (msg, type) => ui.showToast(msg, type),
});

// =========================================================================
// 10. UI MANAGER WIRING
// =========================================================================
ui = createUIManager({
  onEnterCinema: async ({ mode, roomCode, profile, enableNpcs }) => {
    audio.ensureContext();
    localProfile = profile;
    if (mode === 'solo') {
      mp.startSolo(profile);
      npcManager.setEnabled(enableNpcs);
    } else if (mode === 'host') {
      await mp.startHost(roomCode, profile);
      npcManager.setEnabled(enableNpcs);
    } else if (mode === 'join') {
      await mp.startGuest(roomCode, profile);
    }

    minigames.ensureScore(mp.getMyId(), profile.name);
    minigames.renderScoreboard();
    if (localAvatar) webglScene.remove(localAvatar.root);
    localAvatar = createAvatarMesh(profile, 'local', { firstPersonLocal: true });
    localAvatar.setHeldSlot(interactions.getActiveSlot());
    webglScene.add(localAvatar.root);
    const track = audio.setJukeboxTrack(0);
    ui.updateHallToggles(npcManager.isEnabled(), track.name, world.getDimmerTarget());
    ui.updateRoomInfo(mp.getMode(), mp.getRoomCode(), mp.getInviteUrl(), mp.getRoster());
    inGame = true;
    ui.addChatMessage('', '🎬 SALON 04\'e hoş geldin! Sol ÇIKIŞ 02: Büfe & Atari • Sağ ÇIKIŞ 06: UNO Salonu • M: Kumanda • Space: Zıpla', '#2ee8a5', true);
  },
  onModalOpen: (id) => {
    player.releaseLock();
    if (id === 'arcade-modal') minigames.openArcade();
    if (id === 'scores-modal') minigames.renderScoreboard();
  },
  onModalClose: (id) => {
    if (id === 'arcade-modal') minigames.closeArcade();
  },
  onSendChat: (text) => {
    ui.addChatMessage(localProfile.name, text, localProfile.shirtColor || '#e7c073');
    mp.send({ type: 'chat', author: localProfile.name, text, color: localProfile.shirtColor });
  },
  onSelectSlot: (slot) => {
    interactions.setActiveSlot(slot);
    if (localAvatar && !player.getSeatedUnoSeat()) localAvatar.setHeldSlot(slot);
  },
  onEatPopcorn: () => interactions.eatLocalPopcorn(),
  onTriggerEmote: (emote) => triggerLocalEmote(emote),
  onToggleCinemaMode: () => player.toggleCinemaMode(),
  onUnlockAudio: () => {
    audio.ensureContext();
    screen.unlockAudio();
  },
  getInviteUrl: () => mp.getInviteUrl(),
  onPlayYouTubeNow: async (rawInput, presetTitle) => {
    const id = extractYouTubeId(rawInput);
    if (!id) {
      ui.showToast('Geçerli bir YouTube linki veya video ID yapıştır!', 'default');
      return;
    }
    if (mp.isSharingScreen()) mp.stopScreenShare();
    manualHallOverride = false;
    const title = presetTitle || (await fetchYouTubeTitle(id));
    const st = screen.playYouTube(id, title);
    audio.playCurtain();
    mp.send({ type: 'screen_sync', state: st });
    ui.addChatMessage('', `🎬 ${localProfile.name} açtı: ${title}`, '#e7c073', true);
    ui.closeAllModals();
  },
  onEnqueueYouTube: async (rawInput) => {
    const id = extractYouTubeId(rawInput);
    if (!id) {
      ui.showToast('Geçerli bir YouTube linki veya video ID yapıştır!', 'default');
      return;
    }
    const title = await fetchYouTubeTitle(id);
    const st = screen.enqueue({ id, title, addedBy: localProfile.name });
    mp.send({ type: 'screen_sync', state: st });
    ui.showToast(`➕ Sıraya eklendi: ${title}`, 'emerald');
  },
  onPlayQueueItem: (idx) => {
    const q = screen.getSyncState().queue;
    if (!q[idx]) return;
    const item = q[idx];
    screen.removeFromQueue(idx);
    manualHallOverride = false;
    const st = screen.playYouTube(item.id, item.title);
    audio.playCurtain();
    mp.send({ type: 'screen_sync', state: st });
  },
  onRemoveQueueItem: (idx) => {
    const st = screen.removeFromQueue(idx);
    mp.send({ type: 'screen_sync', state: st });
  },
  onTogglePlayPause: () => {
    const st = screen.togglePlayPause();
    if (st) mp.send({ type: 'screen_sync', state: st });
  },
  onPlayNextQueue: () => {
    const st = screen.playNextInQueue();
    mp.send({ type: 'screen_sync', state: st });
  },
  onStopPlayback: () => {
    if (mp.isSharingScreen()) {
      mp.stopScreenShare();
      return;
    }
    manualHallOverride = false;
    const st = screen.stopPlayback();
    audio.playCurtain();
    mp.send({ type: 'screen_sync', state: st });
  },
  onSeek: (sec) => {
    const st = screen.seekTo(sec);
    if (st) mp.send({ type: 'screen_sync', state: st });
  },
  onVolumeChange: (v) => screen.setVolume(v),
  onManualOpenRating: () => {
    const title = screen.getSyncState().title || 'Salon 04 Gösterimi';
    minigames.openRatingFor(title);
    ui.openModal('rating-modal');
    mp.send({ type: 'open_rating', title });
  },
  onStartScreenShare: async () => {
    try {
      const stream = await mp.startScreenShare();
      manualHallOverride = false;
      screen.attachScreenShareStream(stream, localProfile.name, mp.getMyId(), true);
      audio.playCurtain();
      ui.showToast('🖥️ Ekranın 3D perdeye yansıtılıyor!', 'emerald');
      ui.closeAllModals();
    } catch (err) {
      ui.showToast(err.message || 'Ekran paylaşımı iptal edildi.', 'default');
    }
  },
  onStopScreenShare: () => mp.stopScreenShare(),
  onToggleCurtains: () => {
    manualHallOverride = true;
    const next = world.getCurtainTarget() > 0.6 ? 0.0 : 1.0;
    world.setCurtainTarget(next);
    audio.playCurtain();
    mp.send({ type: 'hall_state', curtain: next });
  },
  onToggleLights: () => {
    manualHallOverride = true;
    const next = world.getDimmerTarget() > 0.45 ? 0.08 : 1.35;
    world.setDimmerTarget(next);
    ui.updateHallToggles(npcManager.isEnabled(), audio.getJukeboxTrack().name, next);
    mp.send({ type: 'hall_state', dimmer: next });
  },
  onToggleNpcs: () => {
    const next = !npcManager.isEnabled();
    npcManager.setEnabled(next);
    ui.updateHallToggles(next, audio.getJukeboxTrack().name, world.getDimmerTarget());
    mp.send({ type: 'hall_state', npcs: next });
  },
  onCycleJukebox: () => {
    const nextIdx = audio.getJukeboxTrack().id + 1;
    const track = audio.setJukeboxTrack(nextIdx);
    ui.updateHallToggles(npcManager.isEnabled(), track.name, world.getDimmerTarget());
    mp.send({ type: 'hall_state', jukeboxTrack: track.id });
    ui.showToast(`🎵 Jukebox: ${track.name}`, 'emerald');
  },
});

// =========================================================================
// 11. MAIN 60FPS ANIMATION LOOP
// =========================================================================
let lastTime = performance.now();
let lastStateNetSend = 0;
let lastTimeBarUpdate = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const elapsed = now * 0.001;

  const allPlayerPositions = [];

  if (!inGame) {
    camera.position.set(Math.sin(elapsed * 0.22) * 2.2, 0.92, 5.25);
    camera.lookAt(0, 1.35, -11.4);
  } else {
    const pState = player.update(dt);
    allPlayerPositions.push(player.getPosition());

    // Sync local player transform, jump state, held item & laser aiming (~16Hz)
    if (now - lastStateNetSend > 60) {
      lastStateNetSend = now;
      mp.send({
        type: 'state',
        x: Number(pState.x.toFixed(3)),
        y: Number(pState.y.toFixed(3)),
        z: Number(pState.z.toFixed(3)),
        yaw: Number(pState.yaw.toFixed(3)),
        pitch: Number(pState.pitch.toFixed(3)),
        moving: pState.moving,
        inAir: pState.inAir,
        activeSlot: interactions.getActiveSlot(),
        laserActive: interactions.isHoldingLaser(),
        seatedSeatId: pState.seatedSeatId,
        seatedUnoSeatId: pState.seatedUnoSeatId,
      });
    }

    const headTargets = npcManager.getHitTargets();
    for (const rp of remotePlayers.values()) {
      headTargets.push(rp.avatar.headMesh);
    }

    interactions.update(dt, elapsed, pState.moving, headTargets);
    audio.updateSpatial(pState.x, screen.isMovieActive());

    // Update first-person self body (legs, sneakers, hoodie & visible emote hands!)
    if (localAvatar) {
      const showSelf = !pState.cinemaMode;
      localAvatar.root.visible = showSelf;

      const isSeatedAny = !!(pState.seatedSeatId || pState.seatedUnoSeatId);
      const isEmotingNow = localAvatar.isEmoting();
      // Hide camera viewmodel during emotes or UNO seating so your own real 3D hands show cleanly!
      interactions.setViewmodelSuppressed(isEmotingNow || !!pState.seatedUnoSeatId);
      // Avoid double popcorn bucket when camera viewmodel is visible in normal standing/walking view
      localAvatar.setRightPropVisible(isEmotingNow || !!pState.seatedUnoSeatId);

      let targetBodyYaw = pState.yaw;
      if (pState.seatedSeatId) targetBodyYaw = 0;
      else if (pState.seatedUnoSeatId) {
        const us = world.unoSeats.find((s) => s.id === pState.seatedUnoSeatId);
        if (us) targetBodyYaw = us.yaw;
      }

      if (isSeatedAny) {
        localAvatar.root.position.set(pState.x, pState.y, pState.z);
      } else {
        // Shift torso slightly behind the eye so downward pitch shows legs/shoes cleanly without clipping
        const backOffset = 0.19;
        localAvatar.root.position.set(
          pState.x + Math.sin(pState.yaw) * backOffset,
          pState.y,
          pState.z + Math.cos(pState.yaw) * backOffset
        );
      }
      localAvatar.root.rotation.y = targetBodyYaw;
      localAvatar.updatePose(dt, elapsed, {
        seated: isSeatedAny,
        moving: pState.moving,
        inAir: pState.inAir,
        laserActive: interactions.isHoldingLaser(),
        headPitch: pState.pitch,
        headYawOffset: 0,
      });
    }

    if (now - lastTimeBarUpdate > 250) {
      lastTimeBarUpdate = now;
      ui.updateTimeBar(screen.getEstimatedTime(), screen.getDuration());
    }
  }

  // Smoothly interpolate all remote players (including jumping, UNO seats, held items & poses!)
  for (const rp of remotePlayers.values()) {
    const t = rp.target;
    rp.avatar.root.position.x += (t.x - rp.avatar.root.position.x) * Math.min(1, dt * 11);
    rp.avatar.root.position.y += (t.y - rp.avatar.root.position.y) * Math.min(1, dt * 12);
    rp.avatar.root.position.z += (t.z - rp.avatar.root.position.z) * Math.min(1, dt * 11);

    let targetBodyYaw = t.yaw;
    if (t.seatedSeatId) targetBodyYaw = 0;
    else if (t.seatedUnoSeatId) {
      const us = world.unoSeats.find((s) => s.id === t.seatedUnoSeatId);
      if (us) targetBodyYaw = us.yaw;
    }

    let diff = targetBodyYaw - rp.avatar.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rp.avatar.root.rotation.y += diff * Math.min(1, dt * 11);

    const headYawOffset = (t.seatedSeatId || t.seatedUnoSeatId) ? (t.yaw - targetBodyYaw) : 0;
    rp.avatar.updatePose(dt, elapsed, {
      seated: !!(t.seatedSeatId || t.seatedUnoSeatId),
      moving: !!t.moving,
      inAir: !!t.inAir,
      laserActive: !!t.laserActive,
      headPitch: t.pitch,
      headYawOffset,
    });
    allPlayerPositions.push(rp.avatar.root.position);
  }

  npcManager.update(dt, elapsed);
  uno.update(dt);
  world.update(dt, elapsed, allPlayerPositions, screen.isMovieActive(), audio.isJukeboxActive());

  // Update exact 8-DOF homography projection of YouTube player behind WebGL cutout!
  camera.updateMatrixWorld();
  screen.updateProjection(camera);
  webglRenderer.render(webglScene, camera);
}

requestAnimationFrame(animate);
