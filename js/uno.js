import * as THREE from 'three';
import { UNO_TABLE, UNO_SEATS } from './config.js';

const COLORS = ['red', 'blue', 'green', 'yellow'];
const COLOR_HEX = {
  red: '#e03939',
  blue: '#2d7ae5',
  green: '#20a862',
  yellow: '#e8b923',
  wild: '#221c2a',
};
const COLOR_LABEL = {
  red: 'Kırmızı',
  blue: 'Mavi',
  green: 'Yeşil',
  yellow: 'Sarı',
};
const VALUE_SYMBOL = {
  skip: '⊘',
  rev: '⇄',
  '+2': '+2',
  wild: '★',
  '+4': '+4',
};

const cardTexCache = new Map();

function getCardTexture(color, value, isBack = false) {
  const key = isBack ? 'BACK' : `${color}_${value}`;
  if (cardTexCache.has(key)) return cardTexCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');

  // Rounded card frame
  ctx.fillStyle = '#faf5eb';
  ctx.beginPath();
  ctx.roundRect(0, 0, 160, 240, 18);
  ctx.fill();

  if (isBack) {
    ctx.fillStyle = '#1b111c';
    ctx.beginPath();
    ctx.roundRect(9, 9, 142, 222, 13);
    ctx.fill();

    ctx.strokeStyle = '#e7c073';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 124, 204);

    ctx.save();
    ctx.translate(80, 120);
    ctx.rotate(-0.35);
    ctx.fillStyle = '#a82235';
    ctx.beginPath();
    ctx.ellipse(0, 0, 52, 74, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e7c073';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffe59c';
    ctx.font = 'bold 42px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('UNO', 0, 2);
    ctx.restore();
  } else {
    ctx.fillStyle = COLOR_HEX[color] || '#221c2a';
    ctx.beginPath();
    ctx.roundRect(9, 9, 142, 222, 13);
    ctx.fill();

    // Tilted white center oval
    ctx.save();
    ctx.translate(80, 120);
    ctx.rotate(-0.35);
    if (color === 'wild') {
      const slices = ['#e03939', '#2d7ae5', '#20a862', '#e8b923'];
      slices.forEach((c, idx) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 62, (idx * Math.PI) / 2, ((idx + 1) * Math.PI) / 2);
        ctx.closePath();
        ctx.fill();
      });
    } else {
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.ellipse(0, 0, 50, 74, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const sym = VALUE_SYMBOL[value] || value;
    ctx.fillStyle = color === 'wild' ? '#fffaf0' : COLOR_HEX[color];
    ctx.font = `bold ${sym.length > 1 ? 56 : 72}px "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (color === 'wild') {
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 10;
    }
    ctx.fillText(sym, 80, 124);
    ctx.shadowBlur = 0;

    // Corner pips
    ctx.fillStyle = '#fffaf0';
    ctx.font = 'bold 26px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(sym, 18, 34);
    ctx.textAlign = 'right';
    ctx.fillText(sym, 142, 212);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cardTexCache.set(key, tex);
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
  // Fisher-Yates shuffle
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

export function createUnoManager(tableAnchor, audio, mp, callbacks) {
  // =========================================================================
  // 3D TABLETOP VISUALS (Draw Stack, Discard Pile, Active Color Ring, Flying Cards)
  // =========================================================================
  const cardGeo = new THREE.BoxGeometry(0.18, 0.008, 0.27);
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.6 });
  const backMat = new THREE.MeshStandardMaterial({ map: getCardTexture('wild', 'wild', true), roughness: 0.45 });

  function make3DCardMesh(card, faceUp = true) {
    const topMat = faceUp
      ? new THREE.MeshStandardMaterial({ map: getCardTexture(card.color, card.value), roughness: 0.4 })
      : backMat;
    const mats = [sideMat, sideMat, topMat, backMat, sideMat, sideMat];
    return new THREE.Mesh(cardGeo, mats);
  }

  // Draw deck stack (left of center on table)
  const drawStack = new THREE.Group();
  drawStack.position.set(-0.24, 0.01, 0);
  for (let i = 0; i < 12; i++) {
    const c = make3DCardMesh(null, false);
    c.position.y = i * 0.009;
    c.rotation.y = (Math.random() - 0.5) * 0.08;
    drawStack.add(c);
  }
  tableAnchor.add(drawStack);

  // Active-color glowing felt halo around discard pile
  const colorRingMat = new THREE.MeshBasicMaterial({
    color: 0xe7c073,
    transparent: true,
    opacity: 0.55,
  });
  const colorRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.018, 8, 28), colorRingMat);
  colorRing.rotation.x = Math.PI / 2;
  colorRing.position.set(0.22, 0.008, 0);
  tableAnchor.add(colorRing);

  // Discard pile (right of center)
  const discardGroup = new THREE.Group();
  discardGroup.position.set(0.22, 0.01, 0);
  tableAnchor.add(discardGroup);

  // Seat mini card-fans showing how many cards each seat holds
  const seatFans = UNO_SEATS.map((seat) => {
    const relX = (seat.x - UNO_TABLE.x) * 0.62;
    const relZ = (seat.z - UNO_TABLE.z) * 0.62;
    const g = new THREE.Group();
    g.position.set(relX, 0.06, relZ);
    g.rotation.y = seat.yaw;
    tableAnchor.add(g);
    return g;
  });

  // Flying thrown cards array
  const flyingCards = [];

  function spawnFlyingCard(seatIndex, card, faceUp = true) {
    const seat = UNO_SEATS[seatIndex] || UNO_SEATS[0];
    const startX = (seat.x - UNO_TABLE.x) * 0.72;
    const startZ = (seat.z - UNO_TABLE.z) * 0.72;
    const mesh = make3DCardMesh(card, faceUp);
    mesh.position.set(startX, 0.28, startZ);
    tableAnchor.add(mesh);

    const targetY = 0.015 + Math.min(discardGroup.children.length, 16) * 0.009;
    flyingCards.push({
      mesh,
      start: new THREE.Vector3(startX, 0.34, startZ),
      end: new THREE.Vector3(0.22 + (Math.random() - 0.5) * 0.04, targetY, (Math.random() - 0.5) * 0.04),
      t: 0,
      dur: 0.38,
      spinY: (Math.random() - 0.5) * Math.PI * 2 + Math.PI * 2,
      endRotY: (Math.random() - 0.5) * 0.5,
      card,
    });
    audio.playCardThrow();
  }

  function rebuildDiscardVisual(discardList) {
    while (discardGroup.children.length > 0) discardGroup.remove(discardGroup.children[0]);
    const show = discardList.slice(-14);
    show.forEach((card, idx) => {
      const m = make3DCardMesh(card, true);
      m.position.set(Math.sin(idx * 2.1) * 0.018, idx * 0.009, Math.cos(idx * 1.7) * 0.018);
      m.rotation.y = Math.sin(idx * 3.3) * 0.32;
      discardGroup.add(m);
    });
  }

  function rebuildSeatFansVisual(players) {
    seatFans.forEach((g) => {
      while (g.children.length > 0) g.remove(g.children[0]);
    });
    if (!players) return;
    players.forEach((p, idx) => {
      // Hide local player's own 3D mini fan so it never obscures the center discard pile!
      if (idx === localSeatIndex) return;
      const fan = seatFans[idx];
      if (!fan) return;
      const count = Math.min(p.handCount ?? (p.hand ? p.hand.length : 0), 8);
      for (let i = 0; i < count; i++) {
        const cm = make3DCardMesh(null, false);
        cm.scale.set(0.75, 0.75, 0.75);
        cm.position.set((i - (count - 1) / 2) * 0.055, 0.05 + i * 0.003, -0.02);
        cm.rotation.x = 0.52;
        cm.rotation.y = -(i - (count - 1) / 2) * 0.11;
        fan.add(cm);
      }
    });
  }

  // =========================================================================
  // GAME STATE (Host-authoritative in MP, Local in Solo)
  // =========================================================================
  let game = {
    active: false,
    players: [], // [{ id, name, seatIndex, isBot, hand: [{color,value}] }]
    turnIndex: 0,
    dir: 1,
    activeColor: 'red',
    discard: [],
    deck: [],
    pendingWildIdx: null,
    winnerName: '',
    statusText: 'Başlamak için "Başlat" butonuna bas!',
  };

  let botTimer = null;
  let localSeatIndex = -1;
  let pendingWildCardIndex = null;

  // DOM References
  const hudEl = document.getElementById('uno-hud');
  const statusEl = document.getElementById('uno-status-text');
  const playersEl = document.getElementById('uno-players-strip');
  const handEl = document.getElementById('uno-hand');
  const btnStart = document.getElementById('btn-uno-start');
  const btnDraw = document.getElementById('btn-uno-draw');
  const btnUnoCall = document.getElementById('btn-uno-call');
  const btnStand = document.getElementById('btn-uno-stand');
  const colorPickerEl = document.getElementById('uno-color-picker');
  const activeColorDot = document.getElementById('uno-active-color');

  function setLocalSeat(seatObj) {
    localSeatIndex = seatObj ? seatObj.index : -1;
    hudEl.classList.toggle('hidden', localSeatIndex === -1);
    colorPickerEl.classList.add('hidden');
    pendingWildCardIndex = null;
    rebuildSeatFansVisual(game.players);
    if (localSeatIndex !== -1) renderHUD();
  }

  function makeSerializableState() {
    return {
      active: game.active,
      players: game.players.map((p) => ({
        id: p.id,
        name: p.name,
        seatIndex: p.seatIndex,
        isBot: p.isBot,
        hand: p.hand,
      })),
      turnIndex: game.turnIndex,
      dir: game.dir,
      activeColor: game.activeColor,
      discard: game.discard.slice(-16),
      winnerName: game.winnerName,
      statusText: game.statusText,
    };
  }

  function broadcastState(throwEvent = null) {
    const snap = makeSerializableState();
    if (throwEvent) {
      spawnFlyingCard(throwEvent.seatIndex, throwEvent.card, true);
    } else {
      rebuildDiscardVisual(game.discard);
    }
    rebuildSeatFansVisual(game.players);
    colorRingMat.color.set(COLOR_HEX[game.activeColor] || '#e7c073');
    renderHUD();
    mp.send({ type: 'uno_state', state: snap, throwEvent });
  }

  function applyRemoteState(snap, throwEvent) {
    if (!snap) return;
    game.active = snap.active;
    game.players = snap.players || [];
    game.turnIndex = snap.turnIndex || 0;
    game.dir = snap.dir || 1;
    game.activeColor = snap.activeColor || 'red';
    game.discard = snap.discard || [];
    game.winnerName = snap.winnerName || '';
    game.statusText = snap.statusText || '';

    if (throwEvent) {
      spawnFlyingCard(throwEvent.seatIndex, throwEvent.card, true);
    } else {
      rebuildDiscardVisual(game.discard);
    }
    rebuildSeatFansVisual(game.players);
    colorRingMat.color.set(COLOR_HEX[game.activeColor] || '#e7c073');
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

    // Seat any real players currently sitting at UNO seats!
    const roster = mp.getRoster ? mp.getRoster() : [];
    const seatedReal = [];
    UNO_SEATS.forEach((s, idx) => {
      if (s.occupiedBy === 'local') {
        seatedReal.push({ id: localId, name: localName, seatIndex: idx, isBot: false, hand: [] });
      } else if (s.occupiedBy) {
        const match = roster.find((r) => r.id === s.occupiedBy);
        seatedReal.push({
          id: s.occupiedBy,
          name: (match && match.profile && match.profile.name) || 'Oyuncu',
          seatIndex: idx,
          isBot: false,
          hand: [],
        });
      }
    });

    const botNames = ['Bot Ali', 'Bot Ece', 'Bot Mert', 'Bot Can'];
    let bIdx = 0;
    for (let idx = 0; idx < 4; idx++) {
      const real = seatedReal.find((r) => r.seatIndex === idx);
      if (real) {
        game.players.push(real);
      } else {
        game.players.push({
          id: `bot-${idx}`,
          name: botNames[bIdx++ % botNames.length],
          seatIndex: idx,
          isBot: true,
          hand: [],
        });
      }
    }

    // Deal 7 cards to each player
    for (const p of game.players) {
      p.hand = drawFromDeck(7);
    }

    // Flip first non-wild card onto center table
    let first = drawFromDeck(1)[0];
    while (first.color === 'wild') {
      game.deck.unshift(first);
      first = drawFromDeck(1)[0];
    }
    game.discard = [first];
    game.activeColor = first.color;
    game.turnIndex = 0;
    game.dir = 1;
    game.winnerName = '';
    game.active = true;
    game.statusText = `Sıra: ${game.players[0].name}`;

    broadcastState({ seatIndex: 0, card: first });
    scheduleBotIfNeeded();
  }

  function advanceTurn(skipOne = false) {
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

    if (card.color === 'wild') {
      game.activeColor = COLORS.includes(chosenColor) ? chosenColor : 'red';
    } else {
      game.activeColor = card.color;
    }

    let extraNote = '';
    if (p.hand.length === 1) {
      audio.playUnoCall();
      extraNote = ` — UNO! (${p.name})`;
    }

    if (p.hand.length === 0) {
      game.active = false;
      game.winnerName = p.name;
      game.statusText = `🏆 ${p.name} KAZANDI!`;
      audio.playCardWin();
      callbacks.onUnoWin && callbacks.onUnoWin(p.id, p.name, p.isBot);
      broadcastState({ seatIndex: p.seatIndex, card });
      return;
    }

    let skipNext = false;
    if (card.value === 'skip') {
      skipNext = true;
    } else if (card.value === 'rev') {
      game.dir *= -1;
    } else if (card.value === '+2') {
      const targetIdx = (game.turnIndex + game.dir + game.players.length) % game.players.length;
      game.players[targetIdx].hand.push(...drawFromDeck(2));
      skipNext = true;
      extraNote = ` (${game.players[targetIdx].name} +2 çekti)`;
    } else if (card.value === '+4') {
      const targetIdx = (game.turnIndex + game.dir + game.players.length) % game.players.length;
      game.players[targetIdx].hand.push(...drawFromDeck(4));
      skipNext = true;
      extraNote = ` (${game.players[targetIdx].name} +4 çekti!)`;
    }

    advanceTurn(skipNext);
    game.statusText = `Sıra: ${game.players[game.turnIndex].name}${extraNote}`;
    broadcastState({ seatIndex: p.seatIndex, card });
    scheduleBotIfNeeded();
  }

  function hostExecuteDraw(playerId) {
    if (!game.active) return;
    const p = game.players[game.turnIndex];
    if (!p || p.id !== playerId) return;
    p.hand.push(...drawFromDeck(1));
    audio.playCardThrow();
    advanceTurn(false);
    game.statusText = `${p.name} kart çekti • Sıra: ${game.players[game.turnIndex].name}`;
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
        const chosen = card.color === 'wild'
          ? COLORS[Math.floor(Math.random() * COLORS.length)]
          : null;
        hostExecutePlay(p.id, playableIdx, chosen);
      } else {
        hostExecuteDraw(p.id);
      }
    }, 1050);
  }

  // Handle incoming network UNO messages
  function handleNetworkMessage(msg) {
    if (msg.type === 'uno_state') {
      applyRemoteState(msg.state, msg.throwEvent);
    } else if (msg.type === 'uno_action' && mp.isHost()) {
      if (msg.action === 'start') {
        startNewGameAsHost(mp.getMyId(), callbacks.getLocalName());
      } else if (msg.action === 'play') {
        hostExecutePlay(msg.senderId, msg.cardIdx, msg.chosenColor);
      } else if (msg.action === 'draw') {
        hostExecuteDraw(msg.senderId);
      }
    }
  }

  // Local UI button bindings
  btnStart.addEventListener('click', () => {
    if (mp.isHost()) {
      startNewGameAsHost(mp.getMyId(), callbacks.getLocalName());
    } else {
      mp.send({ type: 'uno_action', action: 'start' });
    }
  });

  btnDraw.addEventListener('click', () => {
    if (!game.active) return;
    if (mp.isHost()) {
      hostExecuteDraw(mp.getMyId());
    } else {
      mp.send({ type: 'uno_action', action: 'draw' });
    }
  });

  btnUnoCall.addEventListener('click', () => {
    audio.playUnoCall();
    callbacks.onUnoCall && callbacks.onUnoCall();
  });

  btnStand.addEventListener('click', () => {
    callbacks.onStandUp && callbacks.onStandUp();
  });

  colorPickerEl.querySelectorAll('.uno-color-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const col = btn.dataset.color;
      colorPickerEl.classList.add('hidden');
      if (pendingWildCardIndex === null) return;
      const idx = pendingWildCardIndex;
      pendingWildCardIndex = null;
      if (mp.isHost()) {
        hostExecutePlay(mp.getMyId(), idx, col);
      } else {
        mp.send({ type: 'uno_action', action: 'play', cardIdx: idx, chosenColor: col });
      }
    });
  });

  function renderHUD() {
    if (localSeatIndex === -1) return;
    statusEl.textContent = game.statusText || 'UNO Masası Hazır';
    activeColorDot.style.background = COLOR_HEX[game.activeColor] || '#e7c073';
    activeColorDot.title = `Aktif Renk: ${COLOR_LABEL[game.activeColor] || ''}`;

    const myId = mp.getMyId();
    const myTurn = game.active && game.players[game.turnIndex]?.id === myId;
    const topCard = game.discard[game.discard.length - 1];

    btnDraw.disabled = !myTurn;
    btnStart.textContent = game.active ? '🔄 Yeniden Dağıt' : '▶ Başlat (Botlarla / Oyuncularla)';

    // Opponent count pills
    playersEl.innerHTML = game.players
      .map((p, idx) => {
        const isCurrent = game.active && idx === game.turnIndex;
        const cnt = p.hand ? p.hand.length : 0;
        return `<span class="uno-pchip ${isCurrent ? 'turn' : ''}">${p.isBot ? '🤖 ' : ''}${escapeHtml(p.name)}: <b>${cnt}</b></span>`;
      })
      .join('');

    // My hand cards
    handEl.innerHTML = '';
    const me = game.players.find((p) => p.id === myId);
    if (!me || !me.hand) {
      handEl.innerHTML = '<div class="uno-empty-hint">Başlat butonuna bas — eksik koltuklara botlar otomatik oturur!</div>';
      return;
    }

    btnUnoCall.classList.toggle('pulse-uno', me.hand.length === 1);

    me.hand.forEach((card, idx) => {
      const playable = myTurn && canPlayCard(card, topCard, game.activeColor);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `uno-card ${card.color} ${playable ? 'playable' : ''}`;
      btn.innerHTML = `<span class="uc-sym">${VALUE_SYMBOL[card.value] || card.value}</span>`;
      btn.disabled = !playable;
      btn.addEventListener('click', () => {
        if (!playable) return;
        if (card.color === 'wild') {
          pendingWildCardIndex = idx;
          colorPickerEl.classList.remove('hidden');
        } else if (mp.isHost()) {
          hostExecutePlay(myId, idx, null);
        } else {
          mp.send({ type: 'uno_action', action: 'play', cardIdx: idx });
        }
      });
      handEl.appendChild(btn);
    });
  }

  function update(dt) {
    // Animate flying thrown cards onto the center discard pile!
    for (let i = flyingCards.length - 1; i >= 0; i--) {
      const fc = flyingCards[i];
      fc.t += dt / fc.dur;
      const p = Math.min(1, fc.t);
      const ease = 1 - Math.pow(1 - p, 3);
      fc.mesh.position.lerpVectors(fc.start, fc.end, ease);
      fc.mesh.position.y += Math.sin(p * Math.PI) * 0.48; // Crisp card arc!
      fc.mesh.rotation.y = fc.endRotY + (1 - ease) * fc.spinY;
      fc.mesh.rotation.x = Math.sin(p * Math.PI) * 0.45;
      if (p >= 1) {
        tableAnchor.remove(fc.mesh);
        flyingCards.splice(i, 1);
        rebuildDiscardVisual(game.discard);
      }
    }
  }

  return {
    setLocalSeat,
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
