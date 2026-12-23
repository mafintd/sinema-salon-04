import * as THREE from 'three';
import { UNO_TABLE, UNO_SEATS } from './config.js';

const COLORS = ['red', 'blue', 'green', 'yellow'];
const COLOR_HEX = {
  red: '#e3262e',
  blue: '#0972d3',
  green: '#1da84b',
  yellow: '#f5c118',
  wild: '#141218',
};
const COLOR_GLOW = {
  red: '#ff5258',
  blue: '#3ea4ff',
  green: '#38e37c',
  yellow: '#ffe047',
  wild: '#e7c073',
};
const COLOR_LABEL = {
  red: 'Kırmızı',
  blue: 'Mavi',
  green: 'Yeşil',
  yellow: 'Sarı',
};

const cardTexCache = new Map();
const cardUrlCache = new Map();

// =========================================================================
// AUTHENTIC CLASSIC UNO CARD ARTWORK (Shared by 3D table & 2D hand!)
// =========================================================================
function drawMiniCard(ctx, x, y, w, h, fill, border = '#ffffff') {
  ctx.save();
  ctx.fillStyle = border;
  ctx.beginPath();
  ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.restore();
}

function drawCardCanvas(color, value, isBack = false) {
  const w = 220;
  const h = 330;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Crisp outer white border
  ctx.fillStyle = '#fcfaf5';
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 3;
  ctx.stroke();

  if (isBack) {
    // Classic black card back with crimson tilted oval & bold yellow "UNO"
    ctx.fillStyle = '#141118';
    ctx.beginPath();
    ctx.roundRect(12, 12, w - 24, h - 24, 17);
    ctx.fill();

    // Subtle sheen gradient
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, 'rgba(255,255,255,0.08)');
    bgGrad.addColorStop(0.5, 'rgba(255,255,255,0)');
    bgGrad.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.roundRect(12, 12, w - 24, h - 24, 17);
    ctx.fill();

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.42);
    ctx.fillStyle = '#d91f26';
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 114, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffdf4d';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Bold classic slanted UNO lettering
    ctx.rotate(0.28);
    ctx.font = 'italic 900 66px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 13;
    ctx.strokeStyle = '#120e12';
    ctx.strokeText('UNO', 2, 5);
    ctx.fillStyle = '#ffdf38';
    ctx.fillText('UNO', 0, 0);
    ctx.restore();
    return canvas;
  }

  const baseHex = COLOR_HEX[color] || '#141218';
  ctx.fillStyle = baseHex;
  ctx.beginPath();
  ctx.roundRect(12, 12, w - 24, h - 24, 17);
  ctx.fill();

  // Subtle top-left gloss highlight
  const sheen = ctx.createRadialGradient(w * 0.25, h * 0.2, 10, w * 0.5, h * 0.5, h * 0.65);
  sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
  sheen.addColorStop(0.55, 'rgba(255,255,255,0.03)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.roundRect(12, 12, w - 24, h - 24, 17);
  ctx.fill();

  // Tilted center oval
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-0.42);
  if (color === 'wild') {
    const slices = [COLOR_HEX.red, COLOR_HEX.blue, COLOR_HEX.green, COLOR_HEX.yellow];
    slices.forEach((sc, i) => {
      ctx.fillStyle = sc;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.ellipse(0, 0, 74, 112, 0, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2);
      ctx.closePath();
      ctx.fill();
    });
    ctx.strokeStyle = '#fcfaf5';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 112, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#fcfaf5';
    ctx.beginPath();
    ctx.ellipse(0, 0, 72, 110, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();

  // Center artwork
  ctx.save();
  ctx.translate(w / 2, h / 2);
  if (value === 'skip') {
    ctx.strokeStyle = baseHex;
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-31, 31);
    ctx.lineTo(31, -31);
    ctx.stroke();
  } else if (value === 'rev') {
    ctx.strokeStyle = baseHex;
    ctx.fillStyle = baseHex;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Two diagonal opposing arrows
    ctx.save();
    ctx.rotate(-0.35);
    ctx.beginPath();
    ctx.moveTo(-34, -14); ctx.lineTo(26, -14);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(22, -30); ctx.lineTo(44, -14); ctx.lineTo(22, 2);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(34, 14); ctx.lineTo(-26, 14);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-22, 30); ctx.lineTo(-44, 14); ctx.lineTo(-22, -2);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (value === '+2') {
    drawMiniCard(ctx, -38, -22, 42, 62, baseHex, '#ffffff');
    drawMiniCard(ctx, -4, -44, 42, 62, baseHex, '#ffffff');
  } else if (value === '+4') {
    drawMiniCard(ctx, -48, -14, 34, 52, COLOR_HEX.blue, '#ffffff');
    drawMiniCard(ctx, -22, -36, 34, 52, COLOR_HEX.green, '#ffffff');
    drawMiniCard(ctx, 2, -20, 34, 52, COLOR_HEX.red, '#ffffff');
    drawMiniCard(ctx, 18, -42, 34, 52, COLOR_HEX.yellow, '#ffffff');
  } else if (value === 'wild') {
    // Clean wild oval already shines brightly!
    ctx.fillStyle = 'rgba(20,18,24,0.8)';
    ctx.font = 'italic 900 34px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 6;
    ctx.strokeText('JOKER', 0, 2);
    ctx.fillText('JOKER', 0, 2);
  } else {
    // Bold italic shadowed UNO number
    ctx.font = 'italic 900 132px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#141118';
    ctx.strokeText(value, 4, 9);
    ctx.fillStyle = '#141118';
    ctx.fillText(value, 4, 9);
    ctx.strokeStyle = '#141118';
    ctx.lineWidth = 6;
    ctx.strokeText(value, 0, 4);
    ctx.fillStyle = baseHex;
    ctx.fillText(value, 0, 4);
    if (value === '6' || value === '9') {
      ctx.fillStyle = '#141118';
      ctx.fillRect(-26, 62, 58, 10);
      ctx.fillStyle = baseHex;
      ctx.fillRect(-29, 59, 58, 10);
    }
  }
  ctx.restore();

  // Crisp white corner pips (top-left & bottom-right)
  const pip = value === 'skip' ? '⊘' : value === 'rev' ? '⇄' : value === 'wild' ? '★' : value;
  const drawPip = (px, py, flip = false) => {
    ctx.save();
    ctx.translate(px, py);
    if (flip) ctx.rotate(Math.PI);
    ctx.font = `italic 900 ${pip.length > 1 ? 30 : 36}px "Segoe UI", Arial, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.strokeText(pip, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(pip, 0, 0);
    if (value === '6' || value === '9') {
      ctx.fillRect(2, 37, 22, 4);
    }
    ctx.restore();
  };
  drawPip(22, 18, false);
  drawPip(w - 22, h - 18, true);

  return canvas;
}

function getCardTexture(color, value, isBack = false) {
  const key = isBack ? 'BACK' : `${color}_${value}`;
  if (cardTexCache.has(key)) return cardTexCache.get(key);
  const canvas = drawCardCanvas(color, value, isBack);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cardTexCache.set(key, tex);
  cardUrlCache.set(key, canvas.toDataURL('image/png'));
  return tex;
}

function getCardDataUrl(color, value, isBack = false) {
  const key = isBack ? 'BACK' : `${color}_${value}`;
  if (!cardUrlCache.has(key)) getCardTexture(color, value, isBack);
  return cardUrlCache.get(key);
}

// Rotating curved direction-arrow ring texture on the felt tabletop
function createDirectionRingTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const r = 196;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(255,255,255,0.78)';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';

  for (let i = 0; i < 2; i++) {
    const start = i * Math.PI + 0.35;
    const end = i * Math.PI + Math.PI - 0.55;
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, end);
    ctx.stroke();

    // Arrow head pointing clockwise
    const tipA = end + 0.08;
    const ax = cx + Math.cos(tipA) * r;
    const ay = cy + Math.sin(tipA) * r;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(tipA + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(-18, -26);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-18, 26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildDeck() {
  const deck = [];
  for (const color of COLORS) {
    deck.push({ color, value: '0' });
    for (let n = 1; n <= 9; n++) {
      deck.push({ color, value: String(n) }, { color, value: String(n) });
    }
    for (const sp of ['skip', 'rev', '+2']) {
      deck.push({ color, value: sp }, { color, value: sp });
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ color: 'wild', value: 'wild' });
    deck.push({ color: 'wild', value: '+4' });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function canPlayCard(card, topCard, activeColor) {
  if (!card || !topCard) return false;
  if (card.color === 'wild') return true;
  return card.color === activeColor || card.value === topCard.value;
}

export function createUnoManager(tableAnchor, tableLight, audio, mp, callbacks) {
  // =========================================================================
  // 3D TABLETOP VISUALS (Felt Arrow Ring, Draw Stack, Discard Pile, Sparks)
  // =========================================================================
  const cardGeo = new THREE.BoxGeometry(0.22, 0.008, 0.33);
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xf0eae0, roughness: 0.65 });
  const backMat = new THREE.MeshStandardMaterial({ map: getCardTexture('wild', 'wild', true), roughness: 0.58 });

  function make3DCardMesh(card, faceUp = true) {
    const topMat = faceUp
      ? new THREE.MeshStandardMaterial({ map: getCardTexture(card.color, card.value), roughness: 0.55, metalness: 0.0 })
      : backMat;
    return new THREE.Mesh(cardGeo, [sideMat, sideMat, topMat, backMat, sideMat, sideMat]);
  }

  // Rotating curved direction-arrow ring on green felt (clearly visible above felt!)
  const dirRingMat = new THREE.MeshBasicMaterial({
    map: createDirectionRingTexture(),
    color: 0xffe08a,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const dirRingMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 1.88), dirRingMat);
  dirRingMesh.rotation.x = -Math.PI / 2;
  dirRingMesh.position.y = 0.004;
  tableAnchor.add(dirRingMesh);

  // Subtle active-color ring right around discard pile
  const colorRingMat = new THREE.MeshBasicMaterial({ color: 0xe7c073, transparent: true, opacity: 0.72 });
  const colorRing = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.022, 10, 32), colorRingMat);
  colorRing.rotation.x = Math.PI / 2;
  colorRing.position.set(0.2, 0.01, 0);
  tableAnchor.add(colorRing);

  // 3D Draw deck stack (left of center on table)
  const drawStack = new THREE.Group();
  drawStack.position.set(-0.28, 0.012, 0);
  for (let i = 0; i < 14; i++) {
    const c = make3DCardMesh(null, false);
    c.position.y = i * 0.009;
    c.rotation.y = (Math.random() - 0.5) * 0.06;
    drawStack.add(c);
  }
  tableAnchor.add(drawStack);

  // 3D Discard pile (right of center)
  const discardGroup = new THREE.Group();
  discardGroup.position.set(0.2, 0.012, 0);
  tableAnchor.add(discardGroup);

  // Opponent mini 3D card fans around the table edge
  const seatFans = UNO_SEATS.map((seat) => {
    const relX = (seat.x - UNO_TABLE.x) * 0.62;
    const relZ = (seat.z - UNO_TABLE.z) * 0.62;
    const g = new THREE.Group();
    g.position.set(relX, 0.06, relZ);
    g.rotation.y = seat.yaw;
    tableAnchor.add(g);
    return g;
  });

  // Flying cards & color sparkle bursts on table
  const flyingCards = [];
  const tableSparks = [];
  const sparkGeo = new THREE.OctahedronGeometry(0.032, 0);

  function spawnTableBurst(colorKey) {
    const col = new THREE.Color(COLOR_GLOW[colorKey] || '#e7c073');
    const mat = new THREE.MeshBasicMaterial({ color: col });
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(sparkGeo, mat);
      m.position.set(0.2, 0.14, 0);
      tableAnchor.add(m);
      const a = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
      tableSparks.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(a) * (1.1 + Math.random() * 0.9), 1.4 + Math.random() * 1.4, Math.sin(a) * (1.1 + Math.random() * 0.9)),
        life: 0.55 + Math.random() * 0.25,
      });
    }
  }

  function spawnFlyingThrow(seatIndex, card) {
    const seat = UNO_SEATS[seatIndex] || UNO_SEATS[0];
    const startX = (seat.x - UNO_TABLE.x) * 0.72;
    const startZ = (seat.z - UNO_TABLE.z) * 0.72;
    const mesh = make3DCardMesh(card, true);
    mesh.position.set(startX, 0.3, startZ);
    tableAnchor.add(mesh);

    const targetY = 0.02 + Math.min(discardGroup.children.length, 16) * 0.009;
    flyingCards.push({
      mesh,
      kind: 'throw',
      start: new THREE.Vector3(startX, 0.34, startZ),
      end: new THREE.Vector3(0.2 + (Math.random() - 0.5) * 0.04, targetY, (Math.random() - 0.5) * 0.04),
      t: 0,
      dur: 0.42,
      spinY: (Math.random() - 0.5) * 1.8 + Math.PI * 2,
      endRotY: (Math.random() - 0.5) * 0.5,
      burstColor: card.color,
    });
    audio.playCardThrow();
  }

  function spawnFlyingDraw(seatIndex, count = 1) {
    const seat = UNO_SEATS[seatIndex] || UNO_SEATS[0];
    const endX = (seat.x - UNO_TABLE.x) * 0.72;
    const endZ = (seat.z - UNO_TABLE.z) * 0.72;
    const draws = Math.min(count, 4);
    for (let i = 0; i < draws; i++) {
      setTimeout(() => {
        const mesh = make3DCardMesh(null, false);
        mesh.position.set(-0.28, 0.16, 0);
        tableAnchor.add(mesh);
        flyingCards.push({
          mesh,
          kind: 'draw',
          start: new THREE.Vector3(-0.28, 0.16, 0),
          end: new THREE.Vector3(endX, 0.28, endZ),
          t: 0,
          dur: 0.34,
          spinY: Math.PI,
          endRotY: seat.yaw,
        });
        audio.playCardThrow();
      }, i * 110);
    }
  }

  function rebuildDiscardVisual(discardList) {
    while (discardGroup.children.length > 0) discardGroup.remove(discardGroup.children[0]);
    const show = discardList.slice(-14);
    show.forEach((card, idx) => {
      const m = make3DCardMesh(card, true);
      m.position.set(Math.sin(idx * 2.1) * 0.025, idx * 0.009, Math.cos(idx * 1.7) * 0.025);
      m.rotation.y = Math.sin(idx * 3.3) * 0.42;
      discardGroup.add(m);
    });
  }

  function rebuildSeatFansVisual(players) {
    seatFans.forEach((g) => {
      while (g.children.length > 0) g.remove(g.children[0]);
    });
    if (!players) return;
    players.forEach((p, idx) => {
      if (idx === localSeatIndex) return;
      const fan = seatFans[idx];
      if (!fan) return;
      const count = Math.min(p.hand ? p.hand.length : 0, 10);
      for (let i = 0; i < count; i++) {
        const cm = make3DCardMesh(null, false);
        cm.scale.set(0.76, 0.76, 0.76);
        cm.position.set((i - (count - 1) / 2) * 0.06, 0.08 + i * 0.003, -0.02);
        cm.rotation.x = 0.65;
        cm.rotation.y = -(i - (count - 1) / 2) * 0.1;
        fan.add(cm);
      }
    });
  }

  // =========================================================================
  // GAME STATE (Host-authoritative, Bug-free Turn & Disconnect Handling)
  // =========================================================================
  let game = {
    active: false,
    players: [], // [{ id, name, seatIndex, isBot, shirtColor, calledUno, hand }]
    turnIndex: 0,
    dir: 1,
    activeColor: 'red',
    discard: [],
    deck: [],
    winnerName: '',
    statusText: 'Masaya oturdun — başlamak için Başlat butonuna bas!',
    lastEvent: null, // { text, color }
    hasDrawnThisTurn: false,
  };

  let botTimer = null;
  let localSeatIndex = -1;
  let pendingWildCardIndex = null;
  let calloutTimer = null;

  // DOM Elements
  const hudEl = document.getElementById('uno-hud');
  const seatsOverlayEl = document.getElementById('uno-seats-overlay');
  const calloutEl = document.getElementById('uno-callout');
  const dropZoneEl = document.getElementById('uno-drop-zone');
  const colorWheelEl = document.getElementById('uno-color-wheel');
  const statusEl = document.getElementById('uno-status-text');
  const activeColorDot = document.getElementById('uno-active-color');
  const dirBadge = document.getElementById('uno-dir-badge');
  const handEl = document.getElementById('uno-hand');
  const btnStart = document.getElementById('btn-uno-start');
  const btnDraw = document.getElementById('btn-uno-draw');
  const btnPass = document.getElementById('btn-uno-pass');
  const btnUnoCall = document.getElementById('btn-uno-call');
  const btnStand = document.getElementById('btn-uno-stand');
  const drawDeckImg = document.getElementById('uno-draw-img');
  if (drawDeckImg) drawDeckImg.src = getCardDataUrl('wild', 'wild', true);

  function showCallout(text, colorKey = 'wild') {
    if (!calloutEl || localSeatIndex === -1 || !text) return;
    calloutEl.textContent = text;
    calloutEl.style.borderColor = COLOR_GLOW[colorKey] || '#e7c073';
    calloutEl.style.boxShadow = `0 0 34px ${COLOR_GLOW[colorKey] || '#e7c073'}66`;
    calloutEl.classList.remove('hidden');
    calloutEl.classList.remove('pop');
    void calloutEl.offsetWidth;
    calloutEl.classList.add('pop');
    if (calloutTimer) clearTimeout(calloutTimer);
    calloutTimer = setTimeout(() => calloutEl.classList.add('hidden'), 1550);
  }

  function setLocalSeat(seatObj) {
    localSeatIndex = seatObj ? seatObj.index : -1;
    hudEl.classList.toggle('hidden', localSeatIndex === -1);
    seatsOverlayEl.classList.toggle('hidden', localSeatIndex === -1);
    if (localSeatIndex === -1) {
      colorWheelEl.classList.add('hidden');
      dropZoneEl.classList.add('hidden');
      calloutEl.classList.add('hidden');
      pendingWildCardIndex = null;
    }
    rebuildSeatFansVisual(game.players);
    if (localSeatIndex !== -1) renderHUD();
  }

  function convertPlayerToBot(peerId) {
    if (!mp.isHost() || !game.active) return;
    const p = game.players.find((x) => x.id === peerId);
    if (p && !p.isBot) {
      p.isBot = true;
      p.name = `Bot ${p.name}`;
      game.statusText = `${p.name} devraldı • Sıra: ${game.players[game.turnIndex].name}`;
      broadcastState(null);
      scheduleBotIfNeeded();
    }
  }

  function makeSerializableState() {
    return {
      active: game.active,
      players: game.players.map((p) => ({
        id: p.id,
        name: p.name,
        seatIndex: p.seatIndex,
        isBot: p.isBot,
        shirtColor: p.shirtColor || '#e7c073',
        calledUno: !!p.calledUno,
        hand: p.hand,
      })),
      turnIndex: game.turnIndex,
      dir: game.dir,
      activeColor: game.activeColor,
      discard: game.discard.slice(-16),
      winnerName: game.winnerName,
      statusText: game.statusText,
      lastEvent: game.lastEvent,
      hasDrawnThisTurn: game.hasDrawnThisTurn,
    };
  }

  function applyColorTheme() {
    const glow = COLOR_GLOW[game.activeColor] || '#e7c073';
    colorRingMat.color.set(glow);
    dirRingMat.color.set(glow);
    if (tableLight) tableLight.color.set(glow);
  }

  function broadcastState(fxEvent = null) {
    const snap = makeSerializableState();
    if (fxEvent) {
      if (fxEvent.kind === 'throw') spawnFlyingThrow(fxEvent.seatIndex, fxEvent.card);
      else if (fxEvent.kind === 'draw') spawnFlyingDraw(fxEvent.seatIndex, fxEvent.count || 1);
    } else {
      rebuildDiscardVisual(game.discard);
    }
    rebuildSeatFansVisual(game.players);
    applyColorTheme();
    if (game.lastEvent) showCallout(game.lastEvent.text, game.lastEvent.color);
    renderHUD();
    mp.send({ type: 'uno_state', state: snap, fxEvent });
  }

  function applyRemoteState(snap, fxEvent) {
    if (!snap) return;
    game.active = snap.active;
    game.players = snap.players || [];
    game.turnIndex = snap.turnIndex || 0;
    game.dir = snap.dir || 1;
    game.activeColor = snap.activeColor || 'red';
    game.discard = snap.discard || [];
    game.winnerName = snap.winnerName || '';
    game.statusText = snap.statusText || '';
    game.lastEvent = snap.lastEvent || null;
    game.hasDrawnThisTurn = !!snap.hasDrawnThisTurn;

    if (fxEvent) {
      if (fxEvent.kind === 'throw') spawnFlyingThrow(fxEvent.seatIndex, fxEvent.card);
      else if (fxEvent.kind === 'draw') spawnFlyingDraw(fxEvent.seatIndex, fxEvent.count || 1);
    } else {
      rebuildDiscardVisual(game.discard);
    }
    rebuildSeatFansVisual(game.players);
    applyColorTheme();
    if (game.lastEvent && fxEvent) showCallout(game.lastEvent.text, game.lastEvent.color);
    renderHUD();
  }

  function drawFromDeck(count = 1) {
    const drawn = [];
    for (let i = 0; i < count; i++) {
      if (game.deck.length === 0) {
        if (game.discard.length > 1) {
          const top = game.discard.pop();
          game.deck = game.discard.splice(0, game.discard.length);
          for (let k = game.deck.length - 1; k > 0; k--) {
            const j = Math.floor(Math.random() * (k + 1));
            [game.deck[k], game.deck[j]] = [game.deck[j], game.deck[k]];
          }
          game.discard = [top];
        } else {
          game.deck = buildDeck();
        }
      }
      drawn.push(game.deck.pop());
    }
    return drawn;
  }

  function startNewGameAsHost(localId, localName) {
    if (botTimer) clearTimeout(botTimer);
    game.deck = buildDeck();
    game.players = [];

    const roster = mp.getRoster ? mp.getRoster() : [];
    const botSpecs = [
      { name: 'Bot Ali', shirt: '#3482f2' },
      { name: 'Bot Ece', shirt: '#e04f78' },
      { name: 'Bot Mert', shirt: '#22bf6b' },
      { name: 'Bot Can', shirt: '#f0b62e' },
    ];
    let bIdx = 0;

    UNO_SEATS.forEach((s, idx) => {
      if (s.occupiedBy === 'local') {
        const me = roster.find((r) => r.id === localId);
        game.players.push({
          id: localId,
          name: localName,
          seatIndex: idx,
          isBot: false,
          shirtColor: (me && me.profile && me.profile.shirtColor) || '#e7c073',
          calledUno: false,
          hand: [],
        });
      } else if (s.occupiedBy) {
        const match = roster.find((r) => r.id === s.occupiedBy);
        game.players.push({
          id: s.occupiedBy,
          name: (match && match.profile && match.profile.name) || 'Oyuncu',
          seatIndex: idx,
          isBot: false,
          shirtColor: (match && match.profile && match.profile.shirtColor) || '#e7c073',
          calledUno: false,
          hand: [],
        });
      } else {
        const bs = botSpecs[bIdx++ % botSpecs.length];
        game.players.push({
          id: `bot-${idx}`,
          name: bs.name,
          seatIndex: idx,
          isBot: true,
          shirtColor: bs.shirt,
          calledUno: false,
          hand: [],
        });
      }
    });

    for (const p of game.players) p.hand = drawFromDeck(7);

    let first = drawFromDeck(1)[0];
    while (first.color === 'wild') {
      game.deck.unshift(first);
      first = drawFromDeck(1)[0];
    }
    game.discard = [first];
    game.activeColor = first.color;
    // Start turn on first real player so you immediately feel in control!
    const firstHuman = game.players.findIndex((p) => !p.isBot);
    game.turnIndex = firstHuman >= 0 ? firstHuman : 0;
    game.dir = 1;
    game.winnerName = '';
    game.hasDrawnThisTurn = false;
    game.active = true;
    game.lastEvent = { text: 'OYUN BAŞLADI! 🃏', color: first.color };
    game.statusText = `Sıra: ${game.players[game.turnIndex].name}`;

    broadcastState({ kind: 'throw', seatIndex: game.turnIndex, card: first });
    scheduleBotIfNeeded();
  }

  function advanceTurn(skipOne = false) {
    game.hasDrawnThisTurn = false;
    const step = skipOne ? 2 : 1;
    game.turnIndex = (game.turnIndex + game.dir * step + game.players.length * 4) % game.players.length;
  }

  function hostExecutePlay(playerId, cardIdx, chosenColor = null) {
    if (!game.active) return;
    const p = game.players[game.turnIndex];
    if (!p || p.id !== playerId) return;
    const card = p.hand[cardIdx];
    const top = game.discard[game.discard.length - 1];
    if (!canPlayCard(card, top, game.activeColor)) return;

    p.hand.splice(cardIdx, 1);
    game.discard.push(card);
    if (p.hand.length > 1) p.calledUno = false;

    game.activeColor = card.color === 'wild'
      ? (COLORS.includes(chosenColor) ? chosenColor : 'red')
      : card.color;

    let eventNote = null;

    if (p.hand.length === 0) {
      game.active = false;
      game.winnerName = p.name;
      game.lastEvent = { text: `🏆 ${p.name} KAZANDI!`, color: game.activeColor };
      game.statusText = `🏆 ${p.name} UNO kazandı!`;
      audio.playCardWin();
      callbacks.onUnoWin && callbacks.onUnoWin(p.id, p.name, p.isBot);
      broadcastState({ kind: 'throw', seatIndex: p.seatIndex, card });
      return;
    }

    let skipNext = false;
    if (card.value === 'skip') {
      skipNext = true;
      eventNote = { text: 'SIRA GEÇTİ ⊘', color: game.activeColor };
    } else if (card.value === 'rev') {
      game.dir *= -1;
      if (game.players.length === 2) skipNext = true;
      eventNote = { text: 'YÖN DEĞİŞTİ ⇄', color: game.activeColor };
    } else if (card.value === '+2') {
      const targetIdx = (game.turnIndex + game.dir + game.players.length) % game.players.length;
      game.players[targetIdx].hand.push(...drawFromDeck(2));
      game.players[targetIdx].calledUno = false;
      skipNext = true;
      eventNote = { text: `${game.players[targetIdx].name} +2!`, color: game.activeColor };
      spawnFlyingDraw(targetIdx, 2);
    } else if (card.value === '+4') {
      const targetIdx = (game.turnIndex + game.dir + game.players.length) % game.players.length;
      game.players[targetIdx].hand.push(...drawFromDeck(4));
      game.players[targetIdx].calledUno = false;
      skipNext = true;
      eventNote = { text: `${game.players[targetIdx].name} +4!`, color: game.activeColor };
      spawnFlyingDraw(targetIdx, 4);
    } else if (card.color === 'wild') {
      eventNote = { text: `RENK: ${COLOR_LABEL[game.activeColor].toUpperCase()}`, color: game.activeColor };
    }

    if (p.hand.length === 1) {
      audio.playUnoCall();
      if (p.isBot) p.calledUno = true;
      eventNote = { text: `UNO!! (${p.name})`, color: game.activeColor };
    }

    advanceTurn(skipNext);
    game.lastEvent = eventNote;
    game.statusText = `Sıra: ${game.players[game.turnIndex].name}`;
    broadcastState({ kind: 'throw', seatIndex: p.seatIndex, card });
    scheduleBotIfNeeded();
  }

  function hostExecuteDraw(playerId) {
    if (!game.active || game.hasDrawnThisTurn) return;
    const p = game.players[game.turnIndex];
    if (!p || p.id !== playerId) return;
    const [drawn] = drawFromDeck(1);
    p.hand.push(drawn);
    p.calledUno = false;

    const top = game.discard[game.discard.length - 1];
    if (canPlayCard(drawn, top, game.activeColor) && !p.isBot) {
      // Official UNO: you drew a playable card — you may play it right away or pass!
      game.hasDrawnThisTurn = true;
      game.lastEvent = { text: 'Çektiğin kart oynanabilir!', color: drawn.color };
      game.statusText = `${p.name} kart çekti (Oyna veya Pas Geç)`;
      broadcastState({ kind: 'draw', seatIndex: p.seatIndex, count: 1 });
      return;
    }

    advanceTurn(false);
    game.lastEvent = null;
    game.statusText = `${p.name} kart çekti • Sıra: ${game.players[game.turnIndex].name}`;
    broadcastState({ kind: 'draw', seatIndex: p.seatIndex, count: 1 });
    scheduleBotIfNeeded();
  }

  function hostExecutePass(playerId) {
    if (!game.active || !game.hasDrawnThisTurn) return;
    const p = game.players[game.turnIndex];
    if (!p || p.id !== playerId) return;
    advanceTurn(false);
    game.lastEvent = null;
    game.statusText = `${p.name} pas geçti • Sıra: ${game.players[game.turnIndex].name}`;
    broadcastState(null);
    scheduleBotIfNeeded();
  }

  function scheduleBotIfNeeded() {
    if (botTimer) clearTimeout(botTimer);
    if (!mp.isHost() || !game.active) return;
    const p = game.players[game.turnIndex];
    if (!p || !p.isBot) return;

    botTimer = setTimeout(() => {
      if (!game.active || !p.isBot) return;
      const top = game.discard[game.discard.length - 1];
      const playableIdx = p.hand.findIndex((c) => canPlayCard(c, top, game.activeColor));
      if (playableIdx >= 0) {
        const card = p.hand[playableIdx];
        const chosen = card.color === 'wild' ? pickBestColorForHand(p.hand) : null;
        hostExecutePlay(p.id, playableIdx, chosen);
      } else {
        hostExecuteDraw(p.id);
      }
    }, 1000);
  }

  function pickBestColorForHand(hand) {
    const counts = { red: 0, blue: 0, green: 0, yellow: 0 };
    for (const c of hand) {
      if (counts[c.color] !== undefined) counts[c.color]++;
    }
    return COLORS.reduce((best, cur) => (counts[cur] > counts[best] ? cur : best), 'red');
  }

  function handleNetworkMessage(msg) {
    if (msg.type === 'uno_state') {
      applyRemoteState(msg.state, msg.fxEvent);
    } else if (msg.type === 'uno_action' && mp.isHost()) {
      if (msg.action === 'start') startNewGameAsHost(mp.getMyId(), callbacks.getLocalName());
      else if (msg.action === 'play') hostExecutePlay(msg.senderId, msg.cardIdx, msg.chosenColor);
      else if (msg.action === 'draw') hostExecuteDraw(msg.senderId);
      else if (msg.action === 'pass') hostExecutePass(msg.senderId);
    }
  }

  function triggerPlayCard(idx, chosenColor = null) {
    if (mp.isHost()) hostExecutePlay(mp.getMyId(), idx, chosenColor);
    else mp.send({ type: 'uno_action', action: 'play', cardIdx: idx, chosenColor });
  }

  // Buttons
  btnStart.addEventListener('click', (e) => {
    e.stopPropagation();
    if (mp.isHost()) startNewGameAsHost(mp.getMyId(), callbacks.getLocalName());
    else mp.send({ type: 'uno_action', action: 'start' });
  });

  btnDraw.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!game.active) return;
    if (mp.isHost()) hostExecuteDraw(mp.getMyId());
    else mp.send({ type: 'uno_action', action: 'draw' });
  });

  btnPass.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!game.active) return;
    if (mp.isHost()) hostExecutePass(mp.getMyId());
    else mp.send({ type: 'uno_action', action: 'pass' });
  });

  btnUnoCall.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.playUnoCall();
    showCallout('UNO!!', game.activeColor);
    callbacks.onUnoCall && callbacks.onUnoCall();
  });

  btnStand.addEventListener('click', (e) => {
    e.stopPropagation();
    callbacks.onStandUp && callbacks.onStandUp();
  });

  colorWheelEl.querySelectorAll('.uno-wedge').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const col = btn.dataset.color;
      colorWheelEl.classList.add('hidden');
      if (pendingWildCardIndex === null) return;
      const idx = pendingWildCardIndex;
      pendingWildCardIndex = null;
      triggerPlayCard(idx, col);
    });
  });

  // =========================================================================
  // RENDER CURVED FAN HAND, DRAG-TO-THROW & CORNER PLAYER BADGES
  // =========================================================================
  function renderHUD() {
    if (localSeatIndex === -1) return;
    const myId = mp.getMyId();
    const myTurn = game.active && game.players[game.turnIndex]?.id === myId;
    const topCard = game.discard[game.discard.length - 1];

    statusEl.textContent = game.statusText || 'UNO Masası Hazır';
    activeColorDot.style.background = COLOR_HEX[game.activeColor] || '#e7c073';
    activeColorDot.style.boxShadow = `0 0 12px ${COLOR_GLOW[game.activeColor] || '#e7c073'}`;
    if (dirBadge) dirBadge.textContent = game.dir === 1 ? '↻' : '↺';

    btnDraw.disabled = !myTurn || game.hasDrawnThisTurn;
    btnPass.classList.toggle('hidden', !(myTurn && game.hasDrawnThisTurn));
    btnStart.textContent = game.active ? '🔄 Yeniden Dağıt' : '▶ Başlat';

    // Corner Player Badges (relative to local player's seat!)
    seatsOverlayEl.innerHTML = '';
    if (game.players.length > 0) {
      const slotClasses = ['pos-bottom-left', 'pos-top-left', 'pos-top-right', 'pos-bottom-right'];
      game.players.forEach((p, idx) => {
        const isCurrent = game.active && idx === game.turnIndex;
        const cnt = p.hand ? p.hand.length : 0;
        const badge = document.createElement('div');
        badge.className = `uno-corner-badge ${slotClasses[idx % 4]} ${isCurrent ? 'active-turn' : ''}`;
        badge.innerHTML = `
          <div class="ucb-avatar" style="background:${p.shirtColor || '#e7c073'}">${p.isBot ? '🤖' : '🧑'}</div>
          <div class="ucb-info">
            <div class="ucb-name">${escapeHtml(p.name)}</div>
            <div class="ucb-count">🃏 ${cnt} kart${cnt === 1 ? ' • <b>UNO!</b>' : ''}</div>
          </div>
        `;
        seatsOverlayEl.appendChild(badge);
      });
    }

    // Curved Overlapping Authentic UNO Hand + Drag-and-Drop to Throw!
    handEl.innerHTML = '';
    const me = game.players.find((p) => p.id === myId);
    if (!me || !me.hand) {
      handEl.innerHTML = '<div class="uno-empty-hint">Başlat butonuna bas — boş koltuklara botlar oturur!</div>';
      return;
    }

    btnUnoCall.classList.toggle('pulse-uno', me.hand.length <= 2 && game.active);

    const n = me.hand.length;
    const spreadAngle = Math.min(36, Math.max(8, (n - 1) * 4.8));
    me.hand.forEach((card, idx) => {
      const playable = myTurn && canPlayCard(card, topCard, game.activeColor);
      const t = n === 1 ? 0 : (idx / (n - 1)) * 2 - 1; // -1 .. +1
      const rot = t * (spreadAngle / 2);
      const arcY = t * t * Math.min(20, n * 2.1);

      const el = document.createElement('button');
      el.type = 'button';
      el.className = `uno-real-card ${playable ? 'playable' : ''}`;
      el.style.setProperty('--base-rot', `${rot.toFixed(1)}deg`);
      el.style.setProperty('--base-y', `${arcY.toFixed(1)}px`);
      el.style.zIndex = String(idx + 1);
      el.innerHTML = `<img src="${getCardDataUrl(card.color, card.value)}" alt="${card.color} ${card.value}" draggable="false" />`;

      if (playable) {
        enableCardDragOrClick(el, idx, card);
      } else {
        el.addEventListener('pointerdown', (e) => e.stopPropagation());
      }
      handEl.appendChild(el);
    });
  }

  function enableCardDragOrClick(el, cardIdx, card) {
    let startX = 0;
    let startY = 0;
    let dragging = false;
    let ghost = null;

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      startX = e.clientX;
      startY = e.clientY;
      dragging = true;
      el.setPointerCapture(e.pointerId);

      // Show glowing center drop-zone
      dropZoneEl.classList.remove('hidden');

      ghost = el.cloneNode(true);
      ghost.className = 'uno-drag-ghost';
      ghost.style.left = `${e.clientX}px`;
      ghost.style.top = `${e.clientY}px`;
      document.body.appendChild(ghost);
      el.style.opacity = '0.25';
    });

    el.addEventListener('pointermove', (e) => {
      if (!dragging || !ghost) return;
      e.stopPropagation();
      ghost.style.left = `${e.clientX}px`;
      ghost.style.top = `${e.clientY}px`;
      const overDrop = e.clientY < window.innerHeight * 0.68;
      dropZoneEl.classList.toggle('hot', overDrop);
    });

    const finishDrag = (e) => {
      if (!dragging) return;
      e.stopPropagation();
      dragging = false;
      el.style.opacity = '';
      dropZoneEl.classList.add('hidden');
      dropZoneEl.classList.remove('hot');
      if (ghost) {
        ghost.remove();
        ghost = null;
      }

      const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
      const draggedUp = e.clientY < window.innerHeight * 0.68;
      if (dist < 16 || draggedUp) {
        if (card.color === 'wild') {
          pendingWildCardIndex = cardIdx;
          colorWheelEl.classList.remove('hidden');
        } else {
          triggerPlayCard(cardIdx, null);
        }
      }
    };

    el.addEventListener('pointerup', finishDrag);
    el.addEventListener('pointercancel', finishDrag);
  }

  function update(dt) {
    // Rotate glowing direction arrow ring smoothly on the felt tabletop!
    dirRingMesh.rotation.z -= dt * 0.85 * game.dir;

    // Flying cards (throws & draws)
    for (let i = flyingCards.length - 1; i >= 0; i--) {
      const fc = flyingCards[i];
      fc.t += dt / fc.dur;
      const p = Math.min(1, fc.t);
      const ease = 1 - Math.pow(1 - p, 3);
      fc.mesh.position.lerpVectors(fc.start, fc.end, ease);
      fc.mesh.position.y += Math.sin(p * Math.PI) * 0.56;
      fc.mesh.rotation.y = fc.endRotY + (1 - ease) * fc.spinY;
      fc.mesh.rotation.x = Math.sin(p * Math.PI) * 0.42;
      if (p >= 1) {
        tableAnchor.remove(fc.mesh);
        flyingCards.splice(i, 1);
        if (fc.kind === 'throw') {
          rebuildDiscardVisual(game.discard);
          spawnTableBurst(fc.burstColor || game.activeColor);
        }
      }
    }

    // Color sparkle bursts
    for (let i = tableSparks.length - 1; i >= 0; i--) {
      const sp = tableSparks[i];
      sp.life -= dt;
      sp.vel.y -= 5.8 * dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      sp.mesh.rotation.x += dt * 8;
      sp.mesh.rotation.y += dt * 6;
      sp.mesh.scale.setScalar(Math.max(0.01, sp.life * 1.4));
      if (sp.life <= 0) {
        tableAnchor.remove(sp.mesh);
        tableSparks.splice(i, 1);
      }
    }
  }

  return {
    setLocalSeat,
    convertPlayerToBot,
    handleNetworkMessage,
    getSnapshot: () => makeSerializableState(),
    applySnapshot: (snap) => applyRemoteState(snap, null),
    update,
  };
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
