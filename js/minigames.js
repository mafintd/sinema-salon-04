// Foyer Retro Arcade (Snake + Solo/2P Pong), Popcorn Basket & Hit Scoreboard, Movie Rating

export function createMiniGamesManager(audio, world, callbacks) {
  // =========================================================================
  // 1. ROOM LEADERBOARD (Popcorn Baskets, Head Hits, Snake Best, Pong Wins)
  // =========================================================================
  const scores = new Map(); // playerId -> { name, baskets, hits, snake, pongWins }

  function ensureScore(id, name) {
    if (!scores.has(id)) {
      scores.set(id, { name: name || 'İzleyici', baskets: 0, hits: 0, snake: 0, pongWins: 0, unoWins: 0 });
    } else if (name) {
      scores.get(id).name = name;
    }
    return scores.get(id);
  }

  function recordScore(id, name, field, value, isMax = false) {
    const entry = ensureScore(id, name);
    if (isMax) {
      if (value > entry[field]) entry[field] = value;
    } else {
      entry[field] += value;
    }
    refreshBasketBoard();
    renderScoreboard();
  }

  function getScoresSnapshot() {
    return Array.from(scores.entries());
  }

  function applyScoresSnapshot(entries) {
    if (!Array.isArray(entries)) return;
    scores.clear();
    for (const [id, data] of entries) {
      scores.set(id, { ...data });
    }
    refreshBasketBoard();
    renderScoreboard();
  }

  function refreshBasketBoard() {
    let topName = '';
    let topScore = 0;
    let total = 0;
    for (const entry of scores.values()) {
      total += entry.baskets;
      if (entry.baskets > topScore) {
        topScore = entry.baskets;
        topName = entry.name;
      }
    }
    world.basketBoard.update(topName, topScore, total);
  }

  function renderScoreboard() {
    const container = document.getElementById('scoreboard-body');
    if (!container) return;
    const rows = Array.from(scores.values()).sort(
      (a, b) => (b.baskets * 3 + b.hits + b.snake + b.pongWins * 5 + (b.unoWins || 0) * 6) - (a.baskets * 3 + a.hits + a.snake + a.pongWins * 5 + (a.unoWins || 0) * 6)
    );
    if (rows.length === 0) {
      container.innerHTML = '<div class="queue-empty">Henüz skor yok — yan odalarda mısır basketi, atari veya UNO oyna!</div>';
      return;
    }
    container.innerHTML = `
      <table class="score-table">
        <thead>
          <tr>
            <th>Oyuncu</th>
            <th>🏀 Basket</th>
            <th>🍿 İsabet</th>
            <th>🐍 Yılan</th>
            <th>🏓 Pong</th>
            <th>🃏 UNO</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((r) => `
            <tr>
              <td><b>${escapeHtml(r.name)}</b></td>
              <td>${r.baskets}</td>
              <td>${r.hits}</td>
              <td>${r.snake}</td>
              <td>${r.pongWins}</td>
              <td>${r.unoWins || 0}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  // =========================================================================
  // 2. RETRO ARCADE CABINET (SNAKE + SOLO / 2P PONG)
  // =========================================================================
  const canvas = document.getElementById('arcade-canvas');
  const ctx = canvas.getContext('2d');
  const statusEl = document.getElementById('arcade-status-text');
  const scorePillEl = document.getElementById('arcade-score-pill');
  const btnStart = document.getElementById('btn-arcade-start');
  const btnPongMp = document.getElementById('btn-pong-mp');
  const tabBtns = document.querySelectorAll('.arcade-tab');

  let arcadeOpen = false;
  let activeGame = 'snake'; // 'snake' | 'pong'
  let animId = null;

  // Snake state
  const COLS = 24;
  const ROWS = 16;
  const CELL = 20;
  let snake = [];
  let snakeDir = { x: 1, y: 0 };
  let snakeNextDir = { x: 1, y: 0 };
  let snakeFood = { x: 15, y: 8 };
  let snakeScore = 0;
  let snakeRunning = false;
  let snakeAccum = 0;

  // Pong state
  let pongRunning = false;
  let pongMode = 'bot'; // 'bot' | 'mp_host' | 'mp_guest'
  let p1Y = 125;
  let p2Y = 125;
  let p1Score = 0;
  let p2Score = 0;
  let ball = { x: 240, y: 160, vx: 210, vy: 120 };
  const pongKeys = new Set();
  let lastPongSync = 0;
  let mpOpponentName = '';

  function resetSnake() {
    snake = [{ x: 8, y: 8 }, { x: 7, y: 8 }, { x: 6, y: 8 }];
    snakeDir = { x: 1, y: 0 };
    snakeNextDir = { x: 1, y: 0 };
    snakeScore = 0;
    placeFood();
    snakeRunning = true;
    snakeAccum = 0;
    statusEl.textContent = 'WASD / Yön tuşlarıyla mısırları topla!';
    scorePillEl.textContent = 'Skor: 0';
  }

  function placeFood() {
    for (let tries = 0; tries < 80; tries++) {
      const fx = Math.floor(Math.random() * COLS);
      const fy = Math.floor(Math.random() * ROWS);
      if (!snake.some((s) => s.x === fx && s.y === fy)) {
        snakeFood = { x: fx, y: fy };
        return;
      }
    }
  }

  function stepSnake() {
    snakeDir = snakeNextDir;
    const head = { x: snake[0].x + snakeDir.x, y: snake[0].y + snakeDir.y };
    if (
      head.x < 0 || head.x >= COLS ||
      head.y < 0 || head.y >= ROWS ||
      snake.some((s) => s.x === head.x && s.y === head.y)
    ) {
      snakeRunning = false;
      audio.playArcadeBlip(160, 0.25);
      statusEl.textContent = `Oyun Bitti! Skorun: ${snakeScore} — Tekrar için Başlat'a bas.`;
      if (snakeScore > 0) {
        callbacks.onArcadeScore && callbacks.onArcadeScore('snake', snakeScore, true);
      }
      return;
    }

    snake.unshift(head);
    if (head.x === snakeFood.x && head.y === snakeFood.y) {
      snakeScore += 10;
      scorePillEl.textContent = `Skor: ${snakeScore}`;
      audio.playArcadeBlip(660, 0.07);
      placeFood();
    } else {
      snake.pop();
    }
  }

  function drawSnake() {
    ctx.fillStyle = '#07140d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle CRT grid
    ctx.strokeStyle = 'rgba(46, 232, 165, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath(); ctx.moveTo(x * CELL, 0); ctx.lineTo(x * CELL, canvas.height); ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath(); ctx.moveTo(0, y * CELL); ctx.lineTo(canvas.width, y * CELL); ctx.stroke();
    }

    // Golden Popcorn food
    ctx.fillStyle = '#ffd55c';
    ctx.beginPath();
    ctx.arc(snakeFood.x * CELL + CELL / 2, snakeFood.y * CELL + CELL / 2, 7, 0, Math.PI * 2);
    ctx.fill();

    // Snake body
    snake.forEach((seg, idx) => {
      ctx.fillStyle = idx === 0 ? '#5bffc2' : '#23b883';
      ctx.fillRect(seg.x * CELL + 2, seg.y * CELL + 2, CELL - 4, CELL - 4);
    });

    if (!snakeRunning && snake.length === 0) {
      ctx.fillStyle = '#e7c073';
      ctx.font = 'bold 24px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('🍿 MISIR YILANI', 240, 145);
      ctx.fillStyle = '#2ee8a5';
      ctx.font = '15px monospace';
      ctx.fillText('Başlamak için aşağıdaki butona bas!', 240, 180);
    }
  }

  function resetPong(mode = 'bot') {
    pongMode = mode;
    p1Y = 125;
    p2Y = 125;
    p1Score = 0;
    p2Score = 0;
    ball = { x: 240, y: 160, vx: (Math.random() < 0.5 ? 1 : -1) * 230, vy: (Math.random() - 0.5) * 180 };
    pongRunning = true;
    scorePillEl.textContent = '0 — 0';
    statusEl.textContent =
      mode === 'bot'
        ? 'W/S veya ↑/↓ ile oyna! İlk 7 yapan kazanır.'
        : mode === 'mp_host'
          ? `2P Pong (Sol Raket) — Rakip: ${mpOpponentName || 'Bekleniyor...'}`
          : `2P Pong (Sağ Raket) — Rakip: ${mpOpponentName || 'Kurucu'}`;
  }

  function stepPong(dt) {
    if (!pongRunning) return;
    const paddleSpeed = 270;
    const up = pongKeys.has('KeyW') || pongKeys.has('ArrowUp');
    const down = pongKeys.has('KeyS') || pongKeys.has('ArrowDown');

    if (pongMode === 'mp_guest') {
      // Guest moves right paddle & sends Y to host
      if (up) p2Y -= paddleSpeed * dt;
      if (down) p2Y += paddleSpeed * dt;
      p2Y = Math.max(8, Math.min(canvas.height - 78, p2Y));
      const now = performance.now();
      if (now - lastPongSync > 40) {
        lastPongSync = now;
        callbacks.onPongMessage && callbacks.onPongMessage({ action: 'p2_move', y: p2Y });
      }
      return;
    }

    // Host or Bot mode controls P1 (left paddle) and ball physics
    if (up) p1Y -= paddleSpeed * dt;
    if (down) p1Y += paddleSpeed * dt;
    p1Y = Math.max(8, Math.min(canvas.height - 78, p1Y));

    if (pongMode === 'bot') {
      const target = ball.y - 35;
      const diff = target - p2Y;
      p2Y += Math.sign(diff) * Math.min(Math.abs(diff), 195 * dt);
      p2Y = Math.max(8, Math.min(canvas.height - 78, p2Y));
    }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    if (ball.y <= 8 || ball.y >= canvas.height - 8) {
      ball.vy *= -1;
      ball.y = Math.max(8, Math.min(canvas.height - 8, ball.y));
      audio.playArcadeBlip(400, 0.04);
    }

    // Left paddle collision
    if (ball.x <= 30 && ball.x >= 16 && ball.y >= p1Y - 6 && ball.y <= p1Y + 76 && ball.vx < 0) {
      ball.vx = Math.min(420, Math.abs(ball.vx) * 1.06);
      ball.vy += ((ball.y - (p1Y + 35)) / 35) * 140;
      audio.playArcadeBlip(560, 0.05);
    }
    // Right paddle collision
    if (ball.x >= 450 && ball.x <= 464 && ball.y >= p2Y - 6 && ball.y <= p2Y + 76 && ball.vx > 0) {
      ball.vx = -Math.min(420, Math.abs(ball.vx) * 1.06);
      ball.vy += ((ball.y - (p2Y + 35)) / 35) * 140;
      audio.playArcadeBlip(520, 0.05);
    }

    // Scoring
    if (ball.x < 0) {
      p2Score++;
      audio.playArcadeBlip(220, 0.14);
      ball = { x: 240, y: 160, vx: 220, vy: (Math.random() - 0.5) * 160 };
    } else if (ball.x > canvas.width) {
      p1Score++;
      audio.playArcadeBlip(720, 0.14);
      ball = { x: 240, y: 160, vx: -220, vy: (Math.random() - 0.5) * 160 };
    }

    scorePillEl.textContent = `${p1Score} — ${p2Score}`;

    if (p1Score >= 7 || p2Score >= 7) {
      pongRunning = false;
      const p1Won = p1Score >= 7;
      statusEl.textContent = p1Won ? '🏆 Kazandın! Harika maç!' : '🤖 Rakip kazandı — Rövanşa ne dersin?';
      if (p1Won) callbacks.onArcadeScore && callbacks.onArcadeScore('pongWins', 1, false);
    }

    if (pongMode === 'mp_host') {
      const now = performance.now();
      if (now - lastPongSync > 40) {
        lastPongSync = now;
        callbacks.onPongMessage && callbacks.onPongMessage({
          action: 'state',
          p1Y,
          ball,
          p1Score,
          p2Score,
          running: pongRunning,
        });
      }
    }
  }

  function drawPong() {
    ctx.fillStyle = '#07140d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = 'rgba(46, 232, 165, 0.28)';
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(240, 10);
    ctx.lineTo(240, 310);
    ctx.stroke();
    ctx.setLineDash([]);

    // Paddles
    ctx.fillStyle = '#2ee8a5';
    ctx.fillRect(18, p1Y, 10, 70);
    ctx.fillStyle = '#e7c073';
    ctx.fillRect(452, p2Y, 10, 70);

    // Ball
    ctx.fillStyle = '#fff5d6';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 7, 0, Math.PI * 2);
    ctx.fill();

    // Score watermark
    ctx.fillStyle = 'rgba(231, 192, 115, 0.35)';
    ctx.font = 'bold 36px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${p1Score}   ${p2Score}`, 240, 44);
  }

  let lastFrame = 0;
  function arcadeLoop(ts) {
    if (!arcadeOpen) return;
    const dt = Math.min(0.05, (ts - lastFrame) / 1000 || 0.016);
    lastFrame = ts;

    if (activeGame === 'snake') {
      if (snakeRunning) {
        snakeAccum += dt;
        const stepRate = Math.max(0.068, 0.125 - snakeScore * 0.0005);
        if (snakeAccum >= stepRate) {
          snakeAccum = 0;
          stepSnake();
        }
      }
      drawSnake();
    } else {
      stepPong(dt);
      drawPong();
    }
    animId = requestAnimationFrame(arcadeLoop);
  }

  window.addEventListener('keydown', (e) => {
    if (!arcadeOpen) return;
    pongKeys.add(e.code);
    if (activeGame === 'snake' && snakeRunning) {
      if ((e.code === 'ArrowUp' || e.code === 'KeyW') && snakeDir.y !== 1) snakeNextDir = { x: 0, y: -1 };
      if ((e.code === 'ArrowDown' || e.code === 'KeyS') && snakeDir.y !== -1) snakeNextDir = { x: 0, y: 1 };
      if ((e.code === 'ArrowLeft' || e.code === 'KeyA') && snakeDir.x !== 1) snakeNextDir = { x: -1, y: 0 };
      if ((e.code === 'ArrowRight' || e.code === 'KeyD') && snakeDir.x !== -1) snakeNextDir = { x: 1, y: 0 };
    }
  });
  window.addEventListener('keyup', (e) => pongKeys.delete(e.code));

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      tabBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeGame = btn.dataset.game;
      btnPongMp.classList.toggle('hidden', activeGame !== 'pong');
      if (activeGame === 'snake') {
        pongRunning = false;
        statusEl.textContent = 'Mısır Yılanı — Başlat tuşuna bas!';
        scorePillEl.textContent = `Skor: ${snakeScore}`;
      } else {
        snakeRunning = false;
        statusEl.textContent = 'Retro Pong — Bota karşı veya 2 kişi oyna!';
        scorePillEl.textContent = `${p1Score} — ${p2Score}`;
      }
    });
  });

  btnStart.addEventListener('click', () => {
    if (activeGame === 'snake') resetSnake();
    else resetPong('bot');
  });

  let pendingMpHost = null;
  btnPongMp.addEventListener('click', () => {
    if (pendingMpHost) {
      // Join existing invite as P2!
      mpOpponentName = pendingMpHost.name;
      pendingMpHost = null;
      btnPongMp.textContent = '👥 Odada 2P Pong Başlat';
      resetPong('mp_guest');
      callbacks.onPongMessage && callbacks.onPongMessage({ action: 'join' });
    } else {
      resetPong('mp_host');
      callbacks.onPongMessage && callbacks.onPongMessage({ action: 'invite' });
    }
  });

  function handleIncomingPongMessage(msg, senderName) {
    if (!msg) return;
    if (msg.action === 'invite') {
      pendingMpHost = { name: senderName };
      btnPongMp.textContent = `⚡ ${senderName} ile 2P Pong'a Katıl!`;
      callbacks.onToast && callbacks.onToast(`🏓 ${senderName} ataride 2 kişilik Pong açtı! Fuayeden katılabilirsin.`, 'emerald');
    } else if (msg.action === 'join' && pongMode === 'mp_host') {
      mpOpponentName = senderName;
      resetPong('mp_host');
      callbacks.onToast && callbacks.onToast(`🏓 ${senderName} Pong maçına katıldı!`, 'emerald');
    } else if (msg.action === 'p2_move' && pongMode === 'mp_host') {
      p2Y = msg.y;
    } else if (msg.action === 'state' && pongMode === 'mp_guest') {
      p1Y = msg.p1Y;
      ball = msg.ball;
      p1Score = msg.p1Score;
      p2Score = msg.p2Score;
      scorePillEl.textContent = `${p1Score} — ${p2Score}`;
      if (!msg.running && pongRunning) {
        pongRunning = false;
        const p2Won = p2Score >= 7;
        statusEl.textContent = p2Won ? '🏆 Kazandın!' : `Maç bitti (${p1Score} — ${p2Score})`;
        if (p2Won) callbacks.onArcadeScore && callbacks.onArcadeScore('pongWins', 1, false);
      }
    }
  }

  function openArcade() {
    arcadeOpen = true;
    lastFrame = performance.now();
    if (activeGame === 'snake' && !snakeRunning) resetSnake();
    animId = requestAnimationFrame(arcadeLoop);
  }

  function closeArcade() {
    arcadeOpen = false;
    pongKeys.clear();
    if (animId) cancelAnimationFrame(animId);
  }

  // =========================================================================
  // 3. MOVIE RATING & TOMATO / STAR SHOWER
  // =========================================================================
  const ratingTitleEl = document.getElementById('rating-movie-title');
  const ratingSummaryEl = document.getElementById('rating-summary');
  const starBtns = document.querySelectorAll('#stars-picker .star-btn');
  const btnRateTomato = document.getElementById('btn-rate-tomato');
  const btnRateApplause = document.getElementById('btn-rate-applause');

  let currentRatingMovie = 'Salon 04 Gösterimi';
  const votes = new Map(); // playerId -> stars (1..5)

  function openRatingFor(movieTitle) {
    currentRatingMovie = movieTitle || 'Salon 04 Gösterimi';
    ratingTitleEl.textContent = currentRatingMovie;
    votes.clear();
    starBtns.forEach((b) => b.classList.remove('lit'));
    ratingSummaryEl.textContent = 'Yıldız vererek salondaki ortalama puanı belirle!';
  }

  function applyRatingVote(voterId, voterName, stars) {
    votes.set(voterId, stars);
    let sum = 0;
    for (const v of votes.values()) sum += v;
    const avg = sum / votes.size;
    ratingSummaryEl.textContent = `Salon Ortalaması: ★ ${avg.toFixed(1)} / 5 (${votes.size} oy)`;
    callbacks.onRatingAverageUpdate && callbacks.onRatingAverageUpdate(currentRatingMovie, avg, votes.size);
    callbacks.onToast && callbacks.onToast(`⭐ ${voterName} bu gösterime ${stars} yıldız verdi!`, 'default');
  }

  starBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const stars = Number(btn.dataset.star);
      starBtns.forEach((b) => b.classList.toggle('lit', Number(b.dataset.star) <= stars));
      audio.playBasketSwish();
      callbacks.onLocalRatingVote && callbacks.onLocalRatingVote(stars);
    });
  });

  btnRateTomato.addEventListener('click', () => {
    callbacks.onLocalShower && callbacks.onLocalShower('tomato');
  });

  btnRateApplause.addEventListener('click', () => {
    callbacks.onLocalShower && callbacks.onLocalShower('star');
  });

  return {
    ensureScore,
    recordScore,
    getScoresSnapshot,
    applyScoresSnapshot,
    renderScoreboard,
    openArcade,
    closeArcade,
    handleIncomingPongMessage,
    openRatingFor,
    applyRatingVote,
  };
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
