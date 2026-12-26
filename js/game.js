// Print Shop Panic! — Complete 1:1 Android v6.14 Web Canvas Controller
(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const splashVideo = document.getElementById('splashVideo');
  const splashSkip = document.getElementById('splashSkip');

  const DESIGN_H = 540;
  let viewW = 960;
  let dpr = 1;

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(320, rect.width || window.innerWidth);
    const ch = Math.max(200, rect.height || window.innerHeight);
    viewW = Math.max(960, Math.min(1280, Math.round(DESIGN_H * (cw / ch))));
    dpr = Math.min(2.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(DESIGN_H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // ---- Assets ---------------------------------------------------------
  const imgNames = [
    'game_logo', 'shop_bg', 'ups_store_bg', 'mg_dock_bay_bg', 'mg_cutting_mat_bg',
    'sprite_msc_logo', 'sprite_operator', 'sprite_operator_xmas', 'sprite_marcus', 'sprite_marcus_xmas',
    'sprite_portrait', 'sprite_portrait_xmas', 'sprite_marcus_portrait', 'sprite_marcus_portrait_xmas',
    'sprite_leonard', 'sprite_leonard_xmas', 'sprite_receiving_dock', 'sprite_rip_desk',
    'sprite_ink_cabinet', 'sprite_media_rack', 'sprite_vg3', 'sprite_seal62', 'sprite_graphtec',
    'sprite_weed_table', 'sprite_pack_bench', 'sprite_dog_chocolate', 'sprite_dog_black',
    'sprite_tundra_rear', 'sprite_tundra_side', 'sprite_ups_van', 'sprite_car_police',
    'sprite_car_coupe', 'sprite_car_suv', 'sprite_discount_tire', 'sprite_prairie_house',
    'mg_pallet_jack', 'mg_box_ink', 'mg_box_vinyl', 'mg_box_hazard', 'mg_grommet_press', 'mg_grommet_good'
  ];
  const imgs = {};
  for (const n of imgNames) {
    const im = new Image();
    im.src = `./assets/img/${n}.png`;
    imgs[n] = im;
  }

  // ---- Audio & Persistence -------------------------------------------
  const audio = window.PspAudio ? new window.PspAudio() : null;
  function playSfx(name) { try { audio && audio.playSfx(name); } catch (_) {} }

  let bestScore = Number(localStorage.getItem('psp_best_score') || '0');
  let christmasTheme = localStorage.getItem('psp_xmas') === '1';
  let initials = (localStorage.getItem('psp_initials') || 'MAT').toUpperCase().slice(0, 3).padEnd(3, 'A').split('');
  let scoresList = (() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('psp_high_scores') || 'null');
      if (Array.isArray(parsed) && parsed.length) return parsed;
    } catch (_) {}
    return [
      { initials: 'MSC', score: 1250, day: 3, character: 'MATT' },
      { initials: 'MAT', score: 840, day: 2, character: 'MATT' },
      { initials: 'MRC', score: 620, day: 2, character: 'MARCUS' }
    ];
  })();
  const mgBest = JSON.parse(localStorage.getItem('psp_mg_best') || '{}');

  function saveScoreEntry(initStr, sc, day, charName) {
    scoresList.push({ initials: initStr, score: sc, day, character: charName });
    scoresList.sort((a, b) => b.score - a.score);
    scoresList = scoresList.slice(0, 12);
    localStorage.setItem('psp_high_scores', JSON.stringify(scoresList));
    if (sc > bestScore) { bestScore = sc; localStorage.setItem('psp_best_score', String(bestScore)); }
  }

  // ---- Engines & Screen State ----------------------------------------
  const engine = new ShopEngine();
  const ups = new UpsRunEngine();
  const mg = new MiniGameEngine();

  let screenMode = 'TITLE'; // TITLE | MODE_SELECT | CHARACTER_SELECT | PLAYING | UPS_RUN | MINI_GAME_HUB | MINI_GAME_PLAY | HIGH_SCORES
  let uiTime = 0;
  let cameraX = 0;
  let ripModalOpen = false;
  let inkModalOpen = false;
  let mediaModalOpen = false;
  let settingsModalOpen = false;
  let selectedTicketId = -1;
  let pendingScore = 0;
  let mgFromShift = false;

  // Optional splash video on first tap
  let splashPlayed = false;
  function trySplash() {
    if (splashPlayed || !splashVideo) return;
    splashPlayed = true;
    splashVideo.style.display = 'block';
    splashSkip.style.display = 'block';
    const done = () => { splashVideo.style.display = 'none'; splashSkip.style.display = 'none'; };
    splashVideo.onended = done;
    splashSkip.onclick = () => { splashVideo.pause(); done(); };
    splashVideo.play().catch(done);
  }

  // ---- Drawing Helpers ------------------------------------------------
  const DARK_PANEL = 'rgba(11, 18, 28, 0.92)';
  const GOLD = '#FFD447';
  const CYAN = '#33D1FF';
  const GREEN = '#35D77A';
  const RED = '#FF3B4E';
  const CREAM = '#F7F2E7';

  function roundPath(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }
  function fillRound(x, y, w, h, r, col) {
    ctx.fillStyle = col;
    roundPath(x, y, w, h, r);
    ctx.fill();
  }
  function strokeRound(x, y, w, h, r, col, lw = 2) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    roundPath(x, y, w, h, r);
    ctx.stroke();
  }
  function celButton(x, y, w, h, topCol, botCol, accentCol, label, fontSize = 13, textCol = '#FFFFFF', r = 11) {
    fillRound(x + 2.5, y + 4.5, w, h, r, 'rgba(6,10,16,0.72)');
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, topCol); g.addColorStop(1, botCol);
    fillRound(x, y, w, h, r, g);
    fillRound(x + 4, y + 3, w - 8, h * 0.4, Math.max(3, r - 3), 'rgba(255,255,255,0.16)');
    strokeRound(x, y, w, h, r, '#0E131A', 4);
    strokeRound(x + 2.5, y + 2.5, w - 5, h - 5, Math.max(4, r - 2), accentCol, 1.9);
    ctx.font = `900 ${fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(8,12,18,0.7)';
    ctx.fillText(label, x + w / 2 + 1, y + h / 2 + 1.2);
    ctx.fillStyle = textCol;
    ctx.fillText(label, x + w / 2, y + h / 2);
  }
  function drawTxt(text, x, y, size, col, align = 'center', bold = true) {
    ctx.font = `${bold ? '900' : '700'} ${size}px sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = col;
    ctx.fillText(text, x, y);
  }
  function hit(r, x, y) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }

  // ---- Layout Rects ---------------------------------------------------
  function getLayout() {
    const cx = viewW / 2;
    return {
      playBtn: { x: cx - 172, y: 366, w: 344, h: 58 },
      mgBtn:   { x: cx - 172, y: 434, w: 166, h: 40 },
      hsBtn:   { x: cx + 6,   y: 434, w: 166, h: 40 },
      setBtn:  { x: viewW - 248, y: DESIGN_H - 54, w: 232, h: 40 },
      // Mode & Char
      modeBack: { x: 18, y: 18, w: 100, h: 36 },
      arcCard:  { x: cx - 340, y: 106, w: 328, h: 318 },
      carCard:  { x: cx + 12,  y: 106, w: 328, h: 318 },
      mattCard: { x: cx - 340, y: 102, w: 328, h: 310 },
      marcCard: { x: cx + 12,  y: 102, w: 328, h: 310 },
      confirmChar: { x: cx - 178, y: 434, w: 356, h: 64 },
      // Shop controls
      leftPad:  { x: 18, y: DESIGN_H - 110, w: 88, h: 88 },
      rightPad: { x: 120, y: DESIGN_H - 110, w: 88, h: 88 },
      actBtn:   { x: viewW - 236, y: DESIGN_H - 106, w: 216, h: 84 },
      subBtn:   { x: viewW - 236, y: DESIGN_H - 152, w: 216, h: 38 },
      // High scores
      hsBack:    { x: 18, y: 16, w: 118, h: 36 },
      hsSubmit:  { x: viewW * 0.24 - 98, y: 344, w: 196, h: 52 },
      // Mini-game Hub (5 cards: 3 top, 2 bottom)
      mgBack: { x: 16, y: 14, w: 146, h: 38 },
      mgPlayBack: { x: 16, y: 12, w: 124, h: 36 }
    };
  }

  function activeCharSheet(key) {
    if (key === 'MARCUS') return christmasTheme ? imgs.sprite_marcus_xmas : imgs.sprite_marcus;
    return christmasTheme ? imgs.sprite_operator_xmas : imgs.sprite_operator;
  }

  // ---- Input Handling -------------------------------------------------
  function toDesignCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / viewW, rect.height / DESIGN_H);
    const drawW = viewW * scale;
    const drawH = DESIGN_H * scale;
    const ox = rect.left + (rect.width - drawW) / 2;
    const oy = rect.top + (rect.height - drawH) / 2;
    return { x: (clientX - ox) / scale, y: (clientY - oy) / scale };
  }

  const activePointers = new Map();
  function syncMovePads() {
    const L = getLayout();
    let l = false, r = false;
    for (const pt of activePointers.values()) {
      if (hit(L.leftPad, pt.x, pt.y)) l = true;
      if (hit(L.rightPad, pt.x, pt.y)) r = true;
    }
    engine.left = l; engine.right = r;
    ups.left = l; ups.right = r;
    ups.steerLeft = l; ups.steerRight = r;
    mg.moveLeft = l; mg.moveRight = r;
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    trySplash();
    audio && audio.unlock();
    const pt = toDesignCoords(e.clientX, e.clientY);
    activePointers.set(e.pointerId, pt);
    syncMovePads();
    handleTap(pt.x, pt.y);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!activePointers.has(e.pointerId)) return;
    const pt = toDesignCoords(e.clientX, e.clientY);
    activePointers.set(e.pointerId, pt);
    syncMovePads();
    if (screenMode === 'MINI_GAME_PLAY') {
      const stageOff = (viewW - 960) / 2;
      mg.onPointerMove(pt.x - stageOff, pt.y);
    }
  });
  const clearPtr = (e) => {
    activePointers.delete(e.pointerId);
    syncMovePads();
    if (screenMode === 'MINI_GAME_PLAY') mg.onPointerUp();
    if (screenMode === 'UPS_RUN') { ups.boostHeld = false; ups.brakeHeld = false; }
  };
  canvas.addEventListener('pointerup', clearPtr);
  canvas.addEventListener('pointercancel', clearPtr);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a') { engine.left = true; ups.steerLeft = true; ups.left = true; mg.moveLeft = true; }
    if (e.key === 'ArrowRight' || e.key === 'd') { engine.right = true; ups.steerRight = true; ups.right = true; mg.moveRight = true; }
    if (e.key === ' ' || e.key === 'Enter') {
      if (screenMode === 'PLAYING') engine.interactAtCurrentStation();
      else if (screenMode === 'UPS_RUN') ups.interactUpsStore();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a') { engine.left = false; ups.steerLeft = false; ups.left = false; mg.moveLeft = false; }
    if (e.key === 'ArrowRight' || e.key === 'd') { engine.right = false; ups.steerRight = false; ups.right = false; mg.moveRight = false; }
  });

  function handleTap(x, y) {
    const L = getLayout();
    const cx = viewW / 2;

    if (settingsModalOpen) {
      if (x > cx + 180 && y < 170) { settingsModalOpen = false; playSfx('click'); return; }
      if (y > 190 && y < 340) {
        christmasTheme = x < cx;
        localStorage.setItem('psp_xmas', christmasTheme ? '1' : '0');
        playSfx('click');
        return;
      }
      settingsModalOpen = false;
      return;
    }

    if (screenMode === 'TITLE') {
      if (hit(L.playBtn, x, y)) { screenMode = 'MODE_SELECT'; playSfx('click'); return; }
      if (hit(L.mgBtn, x, y)) { screenMode = 'MINI_GAME_HUB'; playSfx('click'); return; }
      if (hit(L.hsBtn, x, y)) { pendingScore = 0; screenMode = 'HIGH_SCORES'; playSfx('click'); return; }
      if (hit(L.setBtn, x, y)) { settingsModalOpen = true; playSfx('click'); return; }
      return;
    }

    if (screenMode === 'MODE_SELECT') {
      if (hit(L.modeBack, x, y)) { screenMode = 'TITLE'; playSfx('click'); return; }
      if (hit(L.arcCard, x, y)) { engine.gameMode = 'ARCADE'; screenMode = 'CHARACTER_SELECT'; playSfx('click'); return; }
      if (hit(L.carCard, x, y)) { engine.gameMode = 'CAREER'; screenMode = 'CHARACTER_SELECT'; playSfx('click'); return; }
      return;
    }

    if (screenMode === 'CHARACTER_SELECT') {
      if (hit(L.modeBack, x, y)) { screenMode = 'MODE_SELECT'; playSfx('click'); return; }
      if (hit(L.mattCard, x, y)) { engine.selectedChar = 'MATT'; playSfx('click'); return; }
      if (hit(L.marcCard, x, y)) { engine.selectedChar = 'MARCUS'; playSfx('click'); return; }
      if (hit(L.confirmChar, x, y)) {
        engine.start(1, false);
        cameraX = Math.max(0, Math.min(engine.SHOP_WIDTH - viewW, engine.operator.x - viewW * 0.4));
        screenMode = 'PLAYING';
        playSfx('stomp');
      }
      return;
    }

    if (screenMode === 'HIGH_SCORES') {
      if (hit(L.hsBack, x, y)) { screenMode = 'TITLE'; playSfx('click'); return; }
      const entryCx = viewW * 0.24;
      for (let i = 0; i < 3; i++) {
        const lx = entryCx - 76 + i * 56;
        if (hit({ x: lx, y: 186, w: 44, h: 34 }, x, y)) {
          initials[i] = initials[i] >= 'Z' ? 'A' : String.fromCharCode(initials[i].charCodeAt(0) + 1);
          localStorage.setItem('psp_initials', initials.join(''));
          playSfx('click'); return;
        }
        if (hit({ x: lx, y: 286, w: 44, h: 34 }, x, y)) {
          initials[i] = initials[i] <= 'A' ? 'Z' : String.fromCharCode(initials[i].charCodeAt(0) - 1);
          localStorage.setItem('psp_initials', initials.join(''));
          playSfx('click'); return;
        }
      }
      if (pendingScore > 0 && hit(L.hsSubmit, x, y)) {
        saveScoreEntry(initials.join(''), pendingScore, engine.day, engine.selectedChar);
        pendingScore = 0;
        playSfx('stomp');
      }
      return;
    }

    if (screenMode === 'MINI_GAME_HUB') {
      if (hit(L.mgBack, x, y)) { screenMode = 'TITLE'; playSfx('click'); return; }
      const cards = getMgHubCards();
      for (let i = 0; i < MiniGameId.length; i++) {
        if (hit(cards[i], x, y)) {
          mgFromShift = false;
          mg.start(MiniGameId[i].id);
          screenMode = 'MINI_GAME_PLAY';
          playSfx('click');
          return;
        }
      }
      return;
    }

    if (screenMode === 'MINI_GAME_PLAY') {
      if (hit(L.mgPlayBack, x, y)) {
        screenMode = mgFromShift ? 'PLAYING' : 'MINI_GAME_HUB';
        mgFromShift = false;
        playSfx('click'); return;
      }
      if (mg.phase === 'RESULT') {
        if (mgFromShift) {
          if (!mg.failedRun && (mg.activeId === 'WEEDING_PRECISION' || mg.activeId === 'TRANSFER_SQUEEGEE')) {
            engine.completeWeedFromMiniGame(55);
          }
          mgFromShift = false;
          screenMode = 'PLAYING';
          playSfx('click');
        } else {
          if (hit({ x: cx - 210, y: 348, w: 200, h: 60 }, x, y)) { mg.start(mg.activeId); playSfx('click'); }
          else if (hit({ x: cx + 10, y: 348, w: 200, h: 60 }, x, y)) { screenMode = 'MINI_GAME_HUB'; playSfx('click'); }
        }
        return;
      }
      const stageOff = (viewW - 960) / 2;
      mg.onPointerDown(x - stageOff, y);
      return;
    }

    if (screenMode === 'UPS_RUN') {
      if (ups.phase === 'DONE') {
        engine.start(engine.day + 1, true);
        screenMode = 'PLAYING';
        playSfx('stomp'); return;
      }
      if (ups.phase === 'FAILED') {
        ups.startRun(engine.day, Math.max(1, engine.dayJobsBoxed), engine.selectedChar, engine.weather.tag);
        playSfx('click'); return;
      }
      if (ups.phase === 'DRIVING') {
        if (hit(L.actBtn, x, y)) ups.boostHeld = true;
        else if (hit(L.subBtn, x, y)) ups.brakeHeld = true;
      } else if (ups.phase === 'UPS_STORE' && hit(L.actBtn, x, y)) {
        ups.interactUpsStore();
      }
      return;
    }

    // PLAYING
    if (engine.state === 'GAME_OVER') {
      if (engine.score > 0 && hit({ x: cx - 154, y: 376, w: 308, h: 48 }, x, y)) {
        pendingScore = engine.score;
        screenMode = 'HIGH_SCORES';
        playSfx('click'); return;
      }
      engine.start(1, false);
      return;
    }
    if (engine.state === 'DAY_COMPLETE') {
      if (hit({ x: cx - 160, y: 390, w: 320, h: 64 }, x, y)) {
        ups.startRun(engine.day, Math.max(1, engine.dayJobsBoxed), engine.selectedChar, engine.weather.tag);
        screenMode = 'UPS_RUN';
        playSfx('stomp');
      }
      return;
    }

    if (ripModalOpen) { handleRipModalTap(x, y); return; }
    if (inkModalOpen) { handleInkModalTap(x, y); return; }
    if (mediaModalOpen) { handleMediaModalTap(x, y); return; }

    // Pet Labradors on tap
    for (const dog of engine.shopDogs) {
      const sx = dog.x - cameraX;
      if (Math.abs(x - sx) < 55 && y > engine.FLOOR_Y - 50 && y < engine.FLOOR_Y + 55) {
        if (engine.petDog(dog)) return;
      }
    }

    const near = engine.nearbyStation();
    if (near.station === 'WEED_TABLE' && engine.weedingSheet && hit(L.subBtn, x, y)) {
      mgFromShift = true;
      mg.start(engine.weedingSheet.stage === 'WEEDED_DECAL' ? 'TRANSFER_SQUEEGEE' : 'WEEDING_PRECISION');
      screenMode = 'MINI_GAME_PLAY';
      playSfx('click'); return;
    }
    if (hit(L.actBtn, x, y)) {
      if (near.station === 'RIP_COMPUTER') {
        selectedTicketId = engine.ticketQueue[0]?.id ?? -1;
        ripModalOpen = true; playSfx('click'); return;
      }
      if (near.station === 'INK_CRATE') { inkModalOpen = true; playSfx('click'); return; }
      if (near.station === 'MEDIA_RACK') { mediaModalOpen = true; playSfx('click'); return; }
      engine.interactAtCurrentStation();
    }
  }

  function handleRipModalTap(x, y) {
    const cx = viewW / 2;
    const ml = cx - 390;
    if (x > ml + 684 && y < 95) { ripModalOpen = false; playSfx('click'); return; }
    for (let i = 0; i < Math.min(4, engine.ticketQueue.length); i++) {
      const ty = 126 + i * 74;
      if (hit({ x: ml + 16, y: ty, w: 350, h: 66 }, x, y)) {
        selectedTicketId = engine.ticketQueue[i].id;
        playSfx('click'); return;
      }
    }
    const rightL = ml + 382;
    const selT = engine.ticketQueue.find(t => t.id === selectedTicketId);
    for (let i = 0; i < 3; i++) {
      const py = 126 + i * 98;
      if (hit({ x: rightL, y: py, w: 382, h: 88 }, x, y)) {
        if (selT && selT.isCutDecal) {
          if (i < 2 && engine.sendDecalToPlotter(selT.id, i)) {
            selectedTicketId = engine.ticketQueue[0]?.id ?? -1;
            if (!engine.ticketQueue.length) ripModalOpen = false;
          }
          return;
        }
        if (selectedTicketId >= 0 && engine.sendTicketToPrinter(selectedTicketId, i)) {
          selectedTicketId = engine.ticketQueue[0]?.id ?? -1;
          if (!engine.ticketQueue.length) ripModalOpen = false;
        }
        return;
      }
    }
    if (hit({ x: ml + 16, y: 438, w: 220, h: 46 }, x, y)) { engine.orderInk(); return; }
    if (hit({ x: ml + 248, y: 438, w: 220, h: 46 }, x, y)) { engine.orderMedia(); return; }
  }

  function handleInkModalTap(x, y) {
    const cx = viewW / 2;
    const ml = cx - 320;
    if (x > ml + 540 && y < 160) { inkModalOpen = false; return; }
    for (let i = 0; i < 4; i++) {
      const ix = ml + 22 + i * 150;
      if (hit({ x: ix, y: 170, w: 138, h: 210 }, x, y)) {
        engine.pickUpInk(INK_LIST[i].code);
        if (engine.inventory.length >= engine.maxInventory) inkModalOpen = false;
        return;
      }
    }
  }

  function handleMediaModalTap(x, y) {
    const cx = viewW / 2;
    const ml = cx - 340;
    if (x > ml + 580 && y < 150) { mediaModalOpen = false; return; }
    for (let i = 0; i < 3; i++) {
      const mx = ml + 18 + i * 218;
      if (hit({ x: mx, y: 148, w: 204, h: 206 }, x, y)) {
        engine.pickUpMedia(MEDIA_LIST[i].key);
        if (engine.inventory.length >= engine.maxInventory) mediaModalOpen = false;
        return;
      }
    }
    for (let i = 0; i < DECAL_COLORS.length; i++) {
      const dx = ml + 18 + i * 130;
      if (hit({ x: dx, y: 368, w: 120, h: 38 }, x, y)) {
        engine.pickUpDecalVinyl(DECAL_COLORS[i]);
        if (engine.inventory.length >= engine.maxInventory) mediaModalOpen = false;
        return;
      }
    }
  }

  function getMgHubCards() {
    const cx = viewW / 2;
    const gapX = 18, gapY = 16;
    const cardW = Math.min(286, (viewW - 64 - gapX * 2) / 3);
    const topY = 86;
    const cardH = (DESIGN_H - topY - 18 - gapY) / 2;
    const row1L = cx - (cardW * 3 + gapX * 2) / 2;
    const row2L = cx - (cardW * 2 + gapX) / 2;
    return [
      { x: row1L, y: topY, w: cardW, h: cardH },
      { x: row1L + cardW + gapX, y: topY, w: cardW, h: cardH },
      { x: row1L + (cardW + gapX) * 2, y: topY, w: cardW, h: cardH },
      { x: row2L, y: topY + cardH + gapY, w: cardW, h: cardH },
      { x: row2L + cardW + gapX, y: topY + cardH + gapY, w: cardW, h: cardH }
    ];
  }

  // ---- Main Render Loop -----------------------------------------------
  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    uiTime += dt;

    if (screenMode === 'PLAYING' && !ripModalOpen && !inkModalOpen && !mediaModalOpen) {
      engine.update(dt);
      while (engine.events.length) playSfx(engine.events.shift());
      const targetCam = engine.operator.x + 22 - viewW * 0.44;
      const maxCam = Math.max(0, engine.SHOP_WIDTH - viewW);
      cameraX += (Math.max(0, Math.min(maxCam, targetCam)) - cameraX) * Math.min(1, dt * 8);
      if (engine.score > bestScore) { bestScore = engine.score; localStorage.setItem('psp_best_score', String(bestScore)); }
    } else if (screenMode === 'UPS_RUN') {
      ups.update(dt);
      while (ups.events.length) playSfx(ups.events.shift());
    } else if (screenMode === 'MINI_GAME_PLAY') {
      mg.update(dt);
      while (mg.events.length) playSfx(mg.events.shift());
      if (mg.phase === 'RESULT') {
        mgBest[mg.activeId] = Math.max(mgBest[mg.activeId] || 0, mg.score);
        localStorage.setItem('psp_mg_best', JSON.stringify(mgBest));
      }
    }

    render();
    requestAnimationFrame(frame);
  }

  function render() {
    ctx.clearRect(0, 0, viewW, DESIGN_H);
    if (screenMode === 'TITLE') drawTitle();
    else if (screenMode === 'MODE_SELECT') drawModeSelect();
    else if (screenMode === 'CHARACTER_SELECT') drawCharSelect();
    else if (screenMode === 'HIGH_SCORES') drawHighScores();
    else if (screenMode === 'MINI_GAME_HUB') drawMiniGameHub();
    else if (screenMode === 'MINI_GAME_PLAY') drawMiniGamePlay();
    else if (screenMode === 'UPS_RUN') drawUpsRun();
    else drawShopScreen();

    if (settingsModalOpen) drawSettingsModal();
  }

  function drawTitle() {
    const g = ctx.createLinearGradient(0, 0, 0, DESIGN_H);
    g.addColorStop(0, '#071224'); g.addColorStop(0.55, '#0E2140'); g.addColorStop(1, '#060B14');
    ctx.fillStyle = g; ctx.fillRect(0, 0, viewW, DESIGN_H);

    // 6-frame Matt & Marcus standing on Title Screen
    const matt = activeCharSheet('MATT');
    if (matt.complete && matt.width > 0) {
      const fw = matt.width / 6, ch = 220, dw = ch * (fw / matt.height);
      ctx.drawImage(matt, 0, 0, fw, matt.height, 54, DESIGN_H - 64 - ch, dw, ch);
    }
    const marc = activeCharSheet('MARCUS');
    if (marc.complete && marc.width > 0) {
      const fw = marc.width / 6, ch = 220, dw = ch * (fw / marc.height);
      ctx.save(); ctx.translate(viewW - 54, DESIGN_H - 64); ctx.scale(-1, 1);
      ctx.drawImage(marc, 0, 0, fw, marc.height, 0, -ch, dw, ch);
      ctx.restore();
    }

    const cx = viewW / 2;
    if (imgs.game_logo.complete && imgs.game_logo.width > 0) {
      const lw = Math.min(540, viewW - 72);
      const lh = lw * (imgs.game_logo.height / imgs.game_logo.width);
      ctx.drawImage(imgs.game_logo, cx - lw / 2, 26 + Math.sin(uiTime * 2.2) * 3.5, lw, lh);
    }

    const L = getLayout();
    celButton(L.playBtn.x, L.playBtn.y, L.playBtn.w, L.playBtn.h, '#E53935', '#7F0000', GOLD, 'PRESS START', 22, '#FFF2A6', 14);
    celButton(L.mgBtn.x, L.mgBtn.y, L.mgBtn.w, L.mgBtn.h, '#15568E', '#0A2E52', CYAN, 'MINI-GAMES (5)', 11.5, CREAM, 11);
    celButton(L.hsBtn.x, L.hsBtn.y, L.hsBtn.w, L.hsBtn.h, '#754A00', '#3B2200', GOLD, 'HIGH SCORES', 11.5, GOLD, 11);
    drawTxt(`BEST SCORE: $${bestScore}`, cx, 504, 13, GOLD);
    celButton(L.setBtn.x, L.setBtn.y, L.setBtn.w, L.setBtn.h, '#1E3145', '#101B28', christmasTheme ? GREEN : CYAN, christmasTheme ? 'SETTINGS · XMAS ON' : 'SETTINGS · ORIGINAL', 10, GOLD, 11);
  }

  function drawModeSelect() {
    ctx.fillStyle = '#091322'; ctx.fillRect(0, 0, viewW, DESIGN_H);
    const L = getLayout();
    celButton(L.modeBack.x, L.modeBack.y, L.modeBack.w, L.modeBack.h, '#1F3B5C', '#122338', GOLD, '< TITLE', 11, GOLD, 9);
    drawTxt('SELECT GAME MODE', viewW / 2, 66, 26, GOLD);
    celButton(L.arcCard.x, L.arcCard.y, L.arcCard.w, L.arcCard.h, '#1A3452', '#0D1C2E', CYAN, 'ARCADE MODE · HIGH SCORE RUN', 16, CREAM, 16);
    celButton(L.carCard.x, L.carCard.y, L.carCard.w, L.carCard.h, '#1B4332', '#0B241A', GOLD, 'CAREER MODE · GROW SHOP', 16, GOLD, 16);
  }

  function drawCharSelect() {
    ctx.fillStyle = '#091322'; ctx.fillRect(0, 0, viewW, DESIGN_H);
    const L = getLayout();
    celButton(L.modeBack.x, L.modeBack.y, L.modeBack.w, L.modeBack.h, '#1F3B5C', '#122338', GOLD, '< MODE', 11, GOLD, 9);
    drawTxt('CHOOSE OPERATOR', viewW / 2, 64, 26, GOLD);
    const drawOpCard = (r, name, desc, key) => {
      const sel = engine.selectedChar === key;
      fillRound(r.x, r.y, r.w, r.h, 14, sel ? '#16304A' : '#0E1928');
      strokeRound(r.x, r.y, r.w, r.h, 14, sel ? GOLD : '#455A64', sel ? 3.5 : 2);
      const port = key === 'MARCUS' ? imgs.sprite_marcus_portrait : imgs.sprite_portrait;
      if (port.complete) ctx.drawImage(port, r.x + 20, r.y + 64, 108, 108);
      const sh = activeCharSheet(key);
      if (sh.complete && sh.width > 0) {
        const fw = sh.width / 6;
        const pf = sel ? [1, 2, 3, 4, 5, 2][Math.floor(uiTime * 8) % 6] : 0;
        ctx.drawImage(sh, pf * fw, 0, fw, sh.height, r.x + 170, r.y + 58, 110 * (fw / sh.height), 110);
      }
      drawTxt(name, r.x + r.w / 2, r.y + 38, 20, sel ? GOLD : CREAM);
      drawTxt(desc, r.x + r.w / 2, r.y + 240, 11, CYAN);
    };
    drawOpCard(L.mattCard, 'MATT', 'FAST RUN & TRUCK · 2 CARRY · 2/TAP WEED', 'MATT');
    drawOpCard(L.marcCard, 'MARCUS', '5 HEARTS · 3 CARRY · SAFE CRUISER', 'MARCUS');
    celButton(L.confirmChar.x, L.confirmChar.y, L.confirmChar.w, L.confirmChar.h, '#2E7D32', '#144A18', GOLD, `START SHIFT AS ${engine.selectedChar}`, 16, CREAM, 14);
  }

  function drawHighScores() {
    ctx.fillStyle = '#071022'; ctx.fillRect(0, 0, viewW, DESIGN_H);
    const L = getLayout();
    celButton(L.hsBack.x, L.hsBack.y, L.hsBack.w, L.hsBack.h, '#1F3B5C', '#122338', GOLD, '< TITLE', 11.5, GOLD, 8);
    drawTxt('HIGH SCORES', viewW / 2, 46, 28, GOLD);
    const entryCx = viewW * 0.24;
    fillRound(24, 88, viewW * 0.42, DESIGN_H - 122, 14, '#0D1826');
    strokeRound(24, 88, viewW * 0.42, DESIGN_H - 122, 14, CYAN, 2.2);
    drawTxt('PLAYER INITIALS', entryCx, 122, 14, GOLD);
    drawTxt(pendingScore > 0 ? `NEW SCORE: $${pendingScore}` : 'TAP ARROWS TO SET TAG', entryCx, 148, 10, pendingScore > 0 ? GREEN : '#B0BEC5');
    for (let i = 0; i < 3; i++) {
      const lx = entryCx - 76 + i * 56;
      celButton(lx, 186, 44, 34, '#213C5E', '#13253B', GOLD, '▲', 13, GOLD, 7);
      fillRound(lx, 228, 44, 50, 8, '#08101A'); strokeRound(lx, 228, 44, 50, 8, CYAN, 2);
      drawTxt(initials[i], lx + 22, 263, 28, '#FFFFFF');
      celButton(lx, 286, 44, 34, '#213C5E', '#13253B', GOLD, '▼', 13, GOLD, 7);
    }
    if (pendingScore > 0) {
      celButton(L.hsSubmit.x, L.hsSubmit.y, L.hsSubmit.w, L.hsSubmit.h, '#2E7D32', '#144A18', GOLD, 'SUBMIT SCORE', 13.5, GOLD, 10);
    } else {
      drawTxt(`SAVED TAG: ${initials.join('')}`, entryCx, 375, 13, CREAM);
    }

    const bx = viewW * 0.48, bw = viewW - 24 - bx;
    fillRound(bx, 88, bw, DESIGN_H - 122, 14, '#0C1624');
    strokeRound(bx, 88, bw, DESIGN_H - 122, 14, GOLD, 2.2);
    drawTxt('RANK', bx + 26, 118, 10, CYAN, 'left');
    drawTxt('NAME', bx + 94, 118, 10, CYAN, 'left');
    drawTxt('CREW', bx + 174, 118, 10, CYAN, 'left');
    drawTxt('SCORE', bx + bw - 26, 118, 10, GOLD, 'right');
    scoresList.slice(0, 10).forEach((s, idx) => {
      const ry = 154 + idx * 32;
      const col = idx === 0 ? GOLD : (idx === 1 ? '#E0E0E0' : (idx === 2 ? '#FFAB40' : CREAM));
      drawTxt(`#${idx + 1}`, bx + 26, ry, 12, col, 'left');
      drawTxt(s.initials, bx + 94, ry, 12.5, col, 'left');
      drawTxt(s.character, bx + 174, ry, 10, '#B0BEC5', 'left');
      drawTxt(`$${s.score}`, bx + bw - 26, ry, 12, col, 'right');
    });
  }

  function drawShopScreen() {
    ctx.save();
    ctx.translate(-cameraX, 0);

    // Tiled 2D Cel-Shaded shop backdrop
    const bg = imgs.shop_bg;
    if (bg.complete && bg.width > 0) {
      const tileW = DESIGN_H * (bg.width / bg.height);
      for (let tx = 0; tx < engine.SHOP_WIDTH; tx += tileW) {
        ctx.drawImage(bg, tx, 0, tileW, DESIGN_H);
      }
    }

    // Wall details: MSC logo directly on wall, American Flag, 3 Shop Wall TVs, Clocks
    if (imgs.sprite_msc_logo.complete && imgs.sprite_msc_logo.width > 0) {
      const asp = imgs.sprite_msc_logo.width / imgs.sprite_msc_logo.height;
      const dw = 246, dh = dw / asp;
      ctx.drawImage(imgs.sprite_msc_logo, 748 - dw / 2, 136 - dh / 2, dw, dh);
    }
    drawShopAmericanFlag(248, 136);
    drawShopWallTv(480, 152, 0);
    drawShopWallTv(1700, 152, 1);
    drawShopWallTv(2930, 152, 2);

    // Stations left-to-right matching Android v6.14
    drawDock();
    engine.printers.forEach(drawPrinter);
    drawBreakerAndHvac();
    drawSpriteStation(engine.INK_CRATE_X, imgs.sprite_ink_cabinet, 120, 'TR2 INK');
    drawSpriteStation(engine.RIP_PC_X, imgs.sprite_rip_desk, 152, `RIP PC (${engine.ticketQueue.length})`);
    drawSpriteStation(engine.MEDIA_RACK_X, imgs.sprite_media_rack, 146, 'VINYL & LAM');
    engine.laminators.forEach(drawLaminator);
    engine.plotters.forEach(drawPlotter);
    drawDrinkCooler();
    drawWeedTable();
    drawSpriteStation(engine.PACK_BENCH_X, imgs.sprite_pack_bench, 148, `BOXED ${engine.dayJobsBoxed}/${engine.dayQuota}`);

    // Adult Labradors
    for (const dog of engine.shopDogs) {
      const sh = dog.isBlack ? imgs.sprite_dog_black : imgs.sprite_dog_chocolate;
      if (!sh.complete || sh.width === 0) continue;
      const cw = sh.width / 4, ch = sh.height;
      const sitting = dog.state === 'SITTING' || dog.state === 'HAPPY';
      const fr = sitting ? 3 : [0, 1, 2, 1][Math.floor(dog.phase * 0.9) % 4];
      const dh = 86, dw = dh * (cw / ch);
      ctx.save();
      ctx.translate(dog.x, engine.FLOOR_Y + 38);
      if (dog.facing < 0) ctx.scale(-1, 1);
      ctx.drawImage(sh, fr * cw, 0, cw, ch, -dw / 2, -dh, dw, dh);
      ctx.restore();
      if (dog.state === 'HAPPY') drawTxt('WOOF! +$35', dog.x, engine.FLOOR_Y - 54, 11, GOLD);
    }

    // Operator (6-frame head-aligned smooth walk cycle!)
    drawOperator();

    for (const n of engine.notices) {
      drawTxt(n.text, n.x, n.y, 12, n.warning ? RED : GOLD);
    }
    ctx.restore();

    // HUD + Controls
    drawShopHud();
    if (ripModalOpen) drawRipModal();
    if (inkModalOpen) drawInkModal();
    if (mediaModalOpen) drawMediaModal();
    if (engine.state === 'DAY_COMPLETE') drawDayComplete();
    if (engine.state === 'GAME_OVER') drawGameOver();
  }

  function drawShopAmericanFlag(cx, cy) {
    const w = 104, h = 60, l = cx - w / 2, t = cy - h / 2, sh = h / 13;
    for (let i = 0; i < 13; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#C62828' : '#F5F7FA';
      ctx.fillRect(l, t + i * sh, w, sh);
    }
    ctx.fillStyle = '#153E7E';
    ctx.fillRect(l, t, w * 0.42, sh * 7);
    ctx.strokeStyle = '#0A0E14'; ctx.lineWidth = 3; ctx.strokeRect(l, t, w, h);
  }

  function drawShopWallTv(cx, cy, idx) {
    const w = 132, h = 76;
    fillRound(cx - w / 2, cy - h / 2, w, h, 8, '#161E28');
    strokeRound(cx - w / 2, cy - h / 2, w, h, 8, '#080C12', 3);
    const sx = cx - w / 2 + 7, sy = cy - h / 2 + 7, sw = w - 14, sh = h - 17;
    const alert = engine.breakerTripped ? '240V BREAKER TRIP!'
      : engine.roofLeakActive ? 'ROOF LEAK IN BAY!'
      : engine.printers.some(p => p.status === 'OUT_OF_INK') ? 'VG3 OUT OF INK!'
      : (engine.leonardInkWaiting || engine.leonardMediaWaiting) ? 'LEONARD AT DOCK!' : null;
    if (alert) {
      const flash = Math.sin(uiTime * 11) > 0;
      fillRound(sx, sy, sw, sh, 4, flash ? '#B71C1C' : '#3E0E12');
      drawTxt('! SHOP ALERT !', cx, sy + 20, 9, GOLD);
      drawTxt(alert, cx, sy + 40, 8.5, '#FFFFFF');
    } else {
      const ch = Math.floor(uiTime / 7.5 + idx * 1.7) % 4;
      fillRound(sx, sy, sw, sh, 4, '#0A2438');
      const labels = ['CH 4 · 74°F CLEAR', 'US-380 · 12 MIN', `QUEUE: ${engine.ticketQueue.length}`, 'DAL 28 · HOU 21'];
      drawTxt(labels[ch], cx, sy + 32, 8.8, CYAN);
    }
  }

  function drawSpriteStation(cx, bmp, drawW, label) {
    if (!bmp.complete || bmp.width === 0) return;
    const drawH = drawW * (bmp.height / bmp.width);
    const top = engine.FLOOR_Y + 24 - drawH;
    ctx.drawImage(bmp, cx - drawW / 2, top, drawW, drawH);
    fillRound(cx - 58, top - 30, 116, 24, 5, DARK_PANEL);
    strokeRound(cx - 58, top - 30, 116, 24, 5, CYAN, 1.8);
    drawTxt(label, cx, top - 14, 9, '#FFFFFF');
  }

  function drawDock() {
    const cx = engine.RECEIVING_DOCK_X, fy = engine.FLOOR_Y + 26;
    const bmp = imgs.sprite_receiving_dock;
    const leo = christmasTheme ? imgs.sprite_leonard_xmas : imgs.sprite_leonard;
    if (engine.leonardInkWaiting || engine.leonardMediaWaiting) {
      if (bmp.complete && bmp.width > 0) {
        const dh = 224 * (bmp.height / bmp.width);
        ctx.drawImage(bmp, cx - 112, fy - dh, 224, dh);
      }
      if (leo.complete && leo.width > 0) {
        const cw = leo.width / 2, fr = Math.floor(uiTime * 2.2) % 2;
        const dh = 182, dw = dh * (cw / leo.height);
        ctx.drawImage(leo, fr * cw, 0, cw, leo.height, cx + 34 - dw * 0.48, fy + 6 - dh, dw, dh);
      }
      drawTxt('LEONARD READY!', cx, fy - 220, 10, GOLD);
    } else {
      fillRound(cx - 96, fy - 180, 192, 176, 5, '#28323C');
      strokeRound(cx - 96, fy - 180, 192, 176, 5, '#141A20', 3);
      drawTxt('GRIMCO DOCK', cx, fy - 110, 10, CREAM);
    }
  }

  function drawBreakerAndHvac() {
    fillRound(engine.BREAKER_BOX_X - 24, 272, 48, 64, 5, '#263238');
    strokeRound(engine.BREAKER_BOX_X - 24, 272, 48, 64, 5, engine.breakerTripped ? RED : GOLD, 2);
    drawTxt(engine.breakerTripped ? 'TRIP!' : '240V', engine.BREAKER_BOX_X, 308, 10, engine.breakerTripped ? RED : GREEN);
    fillRound(engine.HVAC_PANEL_X - 24, 272, 48, 64, 5, '#182430');
    strokeRound(engine.HVAC_PANEL_X - 24, 272, 48, 64, 5, CYAN, 2);
    drawTxt(`${Math.round(engine.shopTempF)}°F`, engine.HVAC_PANEL_X, 308, 10, CYAN);
  }

  function drawPrinter(p) {
    const bmp = imgs.sprite_vg3;
    if (!bmp.complete || bmp.width === 0) return;
    const dw = 236, dh = dw * (bmp.height / bmp.width), left = p.centerX - dw / 2, top = engine.FLOOR_Y + 26 - dh;
    ctx.drawImage(bmp, left, top, dw, dh);
    // Print media feeding BEHIND the chrome tension bar (drawn over the upper platen, then bar over bottom)
    if (p.job && p.jobProgress > 0.02) {
      const sl = left + dw * 0.24, sr = left + dw * 0.76, py = top + dh * 0.402, mh = dh * 0.36 * p.jobProgress;
      ctx.fillStyle = MediaGrade[p.jobPrintedMedia].roll;
      ctx.fillRect(sl, py, sr - sl, mh);
      ctx.fillStyle = '#CFD8DC';
      ctx.fillRect(left + dw * 0.20, top + dh * 0.68, dw * 0.60, 5);
    }
    fillRound(p.centerX - 66, top - 30, 132, 24, 5, DARK_PANEL);
    strokeRound(p.centerX - 66, top - 30, 132, 24, 5, p.status === 'OUT_OF_INK' ? RED : CYAN, 1.8);
    drawTxt(`${p.name} · ${p.status}`, p.centerX, top - 14, 8.2, '#FFFFFF');
  }

  function drawLaminator(lam) {
    const bmp = imgs.sprite_seal62;
    if (!bmp.complete || bmp.width === 0) return;
    const dw = 186, dh = dw * (bmp.height / bmp.width), top = engine.FLOOR_Y + 26 - dh;
    ctx.drawImage(bmp, lam.centerX - dw / 2, top, dw, dh);
    drawTxt(`${lam.name} · ${lam.status}`, lam.centerX, top - 12, 8.5, CYAN);
  }

  function drawPlotter(cut) {
    const bmp = imgs.sprite_graphtec;
    if (!bmp.complete || bmp.width === 0) return;
    const dw = 198, dh = dw * (bmp.height / bmp.width), top = engine.FLOOR_Y + 26 - dh;
    ctx.drawImage(bmp, cut.centerX - dw / 2, top, dw, dh);
    const lbl = cut.loadedDecalColor ? `${cut.name} [${cut.loadedDecalColor.label}]` : `${cut.name} · ${cut.status}`;
    drawTxt(lbl, cut.centerX, top - 12, 8.5, GOLD);
  }

  function drawDrinkCooler() {
    const x = engine.DRINK_COOLER_X, fy = engine.FLOOR_Y + 24;
    fillRound(x - 24, fy - 76, 48, 76, 6, '#0277BD');
    strokeRound(x - 24, fy - 76, 48, 76, 6, '#0A1016', 2.5);
    drawTxt('DRINK', x, fy - 38, 9, GOLD);
  }

  function drawWeedTable() {
    drawSpriteStation(engine.WEED_TABLE_X, imgs.sprite_weed_table, 166,
      engine.weedingSheet?.stage === 'WEEDED_DECAL' ? `TAPE ${engine.weedingClicks}/3` : 'WEED / PREP');
  }

  function drawOperator() {
    const op = engine.operator, cx = op.x + op.width / 2, fy = engine.FLOOR_Y + 34;
    const moving = Math.abs(op.vx) > 25;
    const sh = activeCharSheet(engine.selectedChar);
    if (!sh.complete || sh.width === 0) return;
    const cw = sh.width / 6, ch = sh.height;
    const fr = !moving ? 0 : [1, 2, 3, 4, 5, 2][Math.floor(op.runPhase * 0.30) % 6];
    const bodyH = engine.selectedChar === 'MARCUS' ? 188 : 184;
    const drawW = bodyH * (cw / ch);
    const bob = moving ? Math.abs(Math.sin(op.runPhase * 0.47)) * 2.8 : 0;
    ctx.save();
    ctx.translate(cx, fy - bob);
    if (op.facing < 0) ctx.scale(-1, 1);
    if (moving && Math.abs(op.vx) > 260) ctx.rotate(0.035);
    ctx.drawImage(sh, fr * cw, 0, cw, ch, -drawW / 2, -bodyH, drawW, bodyH);
    ctx.restore();
  }

  function drawShopHud() {
    fillRound(12, 10, 290, 58, 12, DARK_PANEL);
    strokeRound(12, 10, 290, 58, 12, GOLD, 2);
    drawTxt(`${engine.selectedChar} · ${engine.dayLabel()} · ${engine.formattedWorkClock()}`, 156, 30, 10, GOLD);
    drawTxt(`BOXED ${engine.dayJobsBoxed}/${engine.dayQuota} · $${engine.score} · CARRY ${engine.inventory.length}/${engine.maxInventory}`, 156, 52, 9.5, CREAM);

    const L = getLayout();
    celButton(L.leftPad.x, L.leftPad.y, L.leftPad.w, L.leftPad.h, '#285878', '#142B3D', GOLD, '<', 26, CREAM, 44);
    celButton(L.rightPad.x, L.rightPad.y, L.rightPad.w, L.rightPad.h, '#285878', '#142B3D', GOLD, '>', 26, CREAM, 44);

    const near = engine.nearbyStation();
    const actLbl = near.station === 'NONE' ? 'WALK TO STATION' : near.station.replace('_', ' ');
    celButton(L.actBtn.x, L.actBtn.y, L.actBtn.w, L.actBtn.h, '#1E7042', '#0D3B20', GOLD, actLbl, 13, '#FFFFFF', 14);
    if (near.station === 'WEED_TABLE' && engine.weedingSheet) {
      const mgLbl = engine.weedingSheet.stage === 'WEEDED_DECAL' ? 'SQUEEGEE GAME' : 'WEED MINIGAME';
      celButton(L.subBtn.x, L.subBtn.y, L.subBtn.w, L.subBtn.h, '#8E24AA', '#4A148C', GOLD, mgLbl, 11, CREAM, 10);
    }
  }

  function drawRipModal() {
    const cx = viewW / 2, ml = cx - 390;
    fillRound(ml, 48, 780, 450, 14, 'rgba(14,22,32,0.96)');
    strokeRound(ml, 48, 780, 450, 14, CYAN, 2.5);
    drawTxt('VERSAWORKS RIP · DISPATCH', ml + 20, 82, 15, CREAM, 'left');
    celButton(ml + 684, 58, 82, 34, '#B71C1C', '#7F0000', GOLD, 'CLOSE X', 10, '#FFFFFF', 8);

    engine.ticketQueue.slice(0, 4).forEach((t, i) => {
      const ty = 126 + i * 74, sel = t.id === selectedTicketId;
      fillRound(ml + 16, ty, 350, 66, 8, sel ? '#1B3348' : '#141E28');
      strokeRound(ml + 16, ty, 350, 66, 8, sel ? GOLD : '#546E7A', sel ? 2.6 : 1.5);
      drawTxt(`#${t.id} ${t.title} ($${t.payout})`, ml + 26, ty + 24, 11, '#FFFFFF', 'left');
      drawTxt(t.isCutDecal ? `${t.decalColor.label} DECAL -> PLOTTER` : `${t.requiredMedia} + ${t.requiredLaminate} LAM`, ml + 26, ty + 48, 9.5, GOLD, 'left');
    });

    const rightL = ml + 382;
    const selT = engine.ticketQueue.find(t => t.id === selectedTicketId);
    if (selT && selT.isCutDecal) {
      engine.plotters.forEach((c, i) => {
        const py = 126 + i * 98;
        fillRound(rightL, py, 382, 88, 10, '#14281E');
        strokeRound(rightL, py, 382, 88, 10, c.loadedDecalColor?.key === selT.decalColor.key ? GREEN : GOLD, 2.2);
        drawTxt(`${c.name} · ${c.loadedDecalColor ? c.loadedDecalColor.label + ' LOADED' : 'NO DECAL LOADED'}`, rightL + 16, py + 48, 11.5, CREAM, 'left');
      });
    } else {
      engine.printers.forEach((p, i) => {
        const py = 126 + i * 98;
        fillRound(rightL, py, 382, 88, 10, '#14281E');
        strokeRound(rightL, py, 382, 88, 10, p.status === 'IDLE' ? GREEN : '#546E7A', 2);
        drawTxt(`${p.name} · ${p.status} · ${p.mediaGrade}`, rightL + 16, py + 48, 11.5, CREAM, 'left');
      });
    }
    celButton(ml + 16, 438, 220, 46, '#0277BD', '#01496B', CYAN, 'ORDER TR2 INK', 11.5, '#FFFFFF', 9);
    celButton(ml + 248, 438, 220, 46, '#8D5B00', '#543600', GOLD, 'ORDER BRITELINE', 11.5, '#FFFFFF', 9);
  }

  function drawInkModal() {
    const cx = viewW / 2, ml = cx - 320;
    fillRound(ml, 90, 640, 340, 14, 'rgba(14,22,32,0.96)');
    strokeRound(ml, 90, 640, 340, 14, CYAN, 2.5);
    drawTxt('TR2 INK CABINET', ml + 22, 128, 15, CREAM, 'left');
    celButton(ml + 540, 102, 82, 34, '#B71C1C', '#7F0000', GOLD, 'CLOSE X', 10, '#FFFFFF', 8);
    INK_LIST.forEach((ic, i) => {
      const ix = ml + 22 + i * 150;
      celButton(ix, 170, 138, 210, '#16283B', '#0D1824', ic.color, `${ic.full} (${engine.inkStock[ic.code]})`, 12, ic.color, 12);
    });
  }

  function drawMediaModal() {
    const cx = viewW / 2, ml = cx - 340;
    fillRound(ml, 86, 680, 350, 14, 'rgba(14,22,32,0.96)');
    strokeRound(ml, 86, 680, 350, 14, GOLD, 2.5);
    drawTxt('MEDIA & CUT-VINYL RACK', ml + 22, 122, 15, CREAM, 'left');
    celButton(ml + 580, 96, 82, 34, '#B71C1C', '#7F0000', GOLD, 'CLOSE X', 10, '#FFFFFF', 8);
    MEDIA_LIST.forEach((m, i) => {
      const mx = ml + 18 + i * 218;
      celButton(mx, 148, 204, 206, '#14212E', '#0B131C', m.badge, `${m.short} (${engine.mediaStock[m.key]})`, 11.5, m.badge, 12);
    });
    DECAL_COLORS.forEach((dc, i) => {
      const dx = ml + 18 + i * 130;
      celButton(dx, 368, 120, 38, dc.rollColor, dc.rollColor, dc.borderColor, dc.label, 10, dc.darkText ? '#0A1016' : '#FFFFFF', 8);
    });
  }

  function drawMiniGameHub() {
    ctx.fillStyle = '#09162B'; ctx.fillRect(0, 0, viewW, DESIGN_H);
    const L = getLayout();
    celButton(L.mgBack.x, L.mgBack.y, L.mgBack.w, L.mgBack.h, '#1F3B5C', '#122338', GOLD, '< TITLE', 12, GOLD, 10);
    drawTxt('MINI-GAMES ARCADE', viewW / 2, 46, 26, GOLD);
    const cards = getMgHubCards();
    MiniGameId.forEach((m, i) => {
      const r = cards[i];
      fillRound(r.x, r.y, r.w, r.h, 14, '#0E1B2B');
      strokeRound(r.x, r.y, r.w, r.h, 14, m.accent, 2.5);
      drawTxt(m.title, r.x + r.w / 2, r.y + r.h * 0.45, 14, CREAM);
      drawTxt(m.subtitle, r.x + r.w / 2, r.y + r.h * 0.62, 8.5, '#90CAF9');
      celButton(r.x + 12, r.y + r.h - 42, r.w - 24, 30, '#047FB8', '#01496B', GOLD, mgBest[m.id] ? `BEST: ${mgBest[m.id]}` : 'TAP TO PLAY', 10.5, '#FFFFFF', 9);
    });
  }

  function drawMiniGamePlay() {
    ctx.fillStyle = '#081018'; ctx.fillRect(0, 0, viewW, DESIGN_H);
    const stageOff = (viewW - 960) / 2;
    ctx.save(); ctx.translate(stageOff, 0);
    const bg = mg.activeId === 'GRIMCO_DOCK_STACK' || mg.activeId === 'BOX_TETRIS_PACK' ? imgs.mg_dock_bay_bg : imgs.mg_cutting_mat_bg;
    if (bg.complete && bg.width > 0) ctx.drawImage(bg, 0, 0, 960, 540);

    if (mg.activeId === 'GRIMCO_DOCK_STACK') {
      const sh = activeCharSheet(engine.selectedChar);
      if (sh.complete && sh.width > 0) {
        const cw = sh.width / 6, fr = Math.abs(mg.jackVx) > 25 ? [1, 2, 3, 4, 5, 2][Math.floor(uiTime * 8) % 6] : 0;
        ctx.drawImage(sh, fr * cw, 0, cw, sh.height, mg.jackX - 90, 330, 140 * (cw / sh.height), 140);
      }
      if (imgs.mg_pallet_jack.complete) ctx.drawImage(imgs.mg_pallet_jack, mg.jackX - 55, 395, 110, 82);
      for (const p of mg.parcels) {
        const b = p.kind === 3 ? imgs.mg_box_hazard : (p.kind === 0 ? imgs.mg_box_ink : imgs.mg_box_vinyl);
        if (b.complete) ctx.drawImage(b, p.x - 24, p.y - 24, 48, 48);
      }
    } else if (mg.activeId === 'BRASS_GROMMET_PRESS') {
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = mg.grommetDone[i] ? (mg.grommetResult[i] > 0 ? GOLD : RED) : (i === mg.activeGrommet ? CYAN : '#455A64');
        ctx.beginPath(); ctx.arc(mg.grommetX[i], mg.grommetY[i], 22, 0, Math.PI * 2); ctx.fill();
      }
      fillRound(260, 260, 440, 28, 8, '#101C28');
      fillRound(450, 262, 60, 24, 6, GOLD);
      fillRound(260 + mg.pressNeedle * 426, 252, 14, 44, 4, RED);
    } else if (mg.activeId === 'TRANSFER_SQUEEGEE') {
      fillRound(176, 134, 608, 280, 12, '#1565C0');
      for (const b of mg.bubbles) if (!b.popped) {
        ctx.fillStyle = 'rgba(128,222,234,0.75)'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      }
      fillRound(mg.squeegeeX - 42, mg.squeegeeY - 20, 84, 40, 8, GOLD);
    } else if (mg.activeId === 'WEEDING_PRECISION') {
      fillRound(176, 134, 608, 280, 12, '#263238');
      for (const c of mg.cavities) if (!c.picked || c.safe) {
        ctx.fillStyle = c.safe ? RED : GREEN;
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
        drawTxt(c.safe ? 'KEEP' : 'PICK', c.x, c.y + 4, 9.5, '#FFFFFF');
      }
    } else {
      fillRound(232, 152, 496, 336, 12, '#5D4037');
      for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
        const v = mg.packGrid[r][c];
        fillRound(243 + c * 80, 163 + r * 80, 74, 74, 6, v === 0 ? 'rgba(38,50,56,0.45)' : (v === 1 ? CYAN : GOLD));
      }
    }
    ctx.restore();

    fillRound(0, 0, viewW, 56, 0, DARK_PANEL);
    const L = getLayout();
    celButton(L.mgPlayBack.x, L.mgPlayBack.y, L.mgPlayBack.w, L.mgPlayBack.h, '#213C5E', '#13253B', GOLD, mgFromShift ? 'SKIP >>' : '< ARCADE', 11, GOLD, 10);
    drawTxt(`SCORE: ${mg.score} · ${Math.ceil(mg.timeRemaining)}s`, viewW / 2, 34, 15, GOLD);

    if (mg.countdownTimer > 0) {
      ctx.fillStyle = 'rgba(4,8,16,0.55)'; ctx.fillRect(0, 56, viewW, DESIGN_H - 56);
      drawTxt(String(Math.ceil(mg.countdownTimer)), viewW / 2, 240, 72, GOLD);
      drawTxt('GET READY!', viewW / 2, 340, 16, CREAM);
    }
    if (mg.phase === 'RESULT') {
      ctx.fillStyle = 'rgba(4,8,16,0.78)'; ctx.fillRect(0, 0, viewW, DESIGN_H);
      drawTxt(mg.failedRun ? 'WIPED OUT!' : 'STAGE CLEAR!', viewW / 2, 180, 32, mg.failedRun ? RED : GOLD);
      drawTxt(mg.summaryLine, viewW / 2, 240, 14, CREAM);
      if (mgFromShift) {
        celButton(viewW / 2 - 170, 348, 340, 60, '#2E7D32', '#144A18', GOLD, 'BACK TO SHOP >>', 14, CREAM, 13);
      } else {
        celButton(viewW / 2 - 210, 348, 200, 60, '#2E7D32', '#144A18', GOLD, 'PLAY AGAIN', 14, CREAM, 13);
        celButton(viewW / 2 + 10, 348, 200, 60, '#15568E', '#0A2E52', CYAN, 'ARCADE MENU', 13.5, CREAM, 13);
      }
    }
  }

  function drawUpsRun() {
    if (ups.phase === 'DRIVING') {
      ctx.fillStyle = '#182A44'; ctx.fillRect(0, 0, viewW, 200);
      ctx.fillStyle = '#33483A'; ctx.fillRect(0, 200, viewW, 340);
      // Road + connected US-377/380 bridge
      const cx = viewW / 2;
      ctx.fillStyle = '#37474F';
      ctx.beginPath(); ctx.moveTo(cx - 60, 200); ctx.lineTo(cx + 60, 200); ctx.lineTo(cx + 380, DESIGN_H); ctx.lineTo(cx - 380, DESIGN_H); ctx.closePath(); ctx.fill();
      for (const c of ups.traffic) {
        const sc = 1.15 - c.z * 0.85, tx = cx + c.laneX * 260 * sc, ty = 200 + (1 - c.z) * 280;
        const bmp = c.kind === 'POLICE' ? imgs.sprite_car_police : (c.kind === 'SUV' ? imgs.sprite_car_suv : imgs.sprite_car_coupe);
        if (bmp.complete) ctx.drawImage(bmp, tx - 65 * sc, ty - 50 * sc, 130 * sc, 96 * sc);
      }
      if (imgs.sprite_tundra_rear.complete) ctx.drawImage(imgs.sprite_tundra_rear, cx + ups.playerLaneX * 220 - 85, DESIGN_H - 180, 170, 155);
      const L = getLayout();
      celButton(L.leftPad.x, L.leftPad.y, L.leftPad.w, L.leftPad.h, '#285878', '#142B3D', GOLD, '<', 26, CREAM, 44);
      celButton(L.rightPad.x, L.rightPad.y, L.rightPad.w, L.rightPad.h, '#285878', '#142B3D', GOLD, '>', 26, CREAM, 44);
      celButton(L.actBtn.x, L.actBtn.y, L.actBtn.w, L.actBtn.h, '#E53935', '#7F0000', GOLD, 'GAS / BOOST', 14, '#FFFFFF', 14);
      drawTxt(`US-380 TO UPS · ${Math.round(ups.speedMph)} MPH · ${Math.ceil(ups.closeTimer)}s LEFT`, viewW / 2, 34, 14, GOLD);
    } else if (ups.phase === 'UPS_STORE') {
      if (imgs.ups_store_bg.complete) ctx.drawImage(imgs.ups_store_bg, 0, 0, viewW, DESIGN_H);
      if (imgs.sprite_tundra_side.complete) ctx.drawImage(imgs.sprite_tundra_side, 120, 340, 360, 130);
      const sh = activeCharSheet(ups.character);
      if (sh.complete && sh.width > 0) {
        const cw = sh.width / 6, fr = Math.abs(ups.opVx) > 22 ? [1, 2, 3, 4, 5, 2][Math.floor(ups.opRunPhase * 0.3) % 6] : 0;
        ctx.drawImage(sh, fr * cw, 0, cw, sh.height, ups.opX - 65, 310, 180 * (cw / sh.height), 180);
      }
      const L = getLayout();
      celButton(L.leftPad.x, L.leftPad.y, L.leftPad.w, L.leftPad.h, '#285878', '#142B3D', GOLD, '<', 26, CREAM, 44);
      celButton(L.rightPad.x, L.rightPad.y, L.rightPad.w, L.rightPad.h, '#285878', '#142B3D', GOLD, '>', 26, CREAM, 44);
      celButton(L.actBtn.x, L.actBtn.y, L.actBtn.w, L.actBtn.h, '#2E7D32', '#144A18', GOLD, ups.carriedBoxes > 0 ? 'SCAN BOXES' : 'GRAB BOXES', 14, '#FFFFFF', 14);
      drawTxt(`SCANNED: ${ups.boxesScanned}/${ups.totalBoxes} · ${Math.ceil(ups.closeTimer)}s LEFT`, viewW / 2, 34, 14, GOLD);
    } else {
      ctx.fillStyle = 'rgba(5,10,16,0.88)'; ctx.fillRect(0, 0, viewW, DESIGN_H);
      drawTxt(ups.phase === 'DONE' ? 'UPS DELIVERY COMPLETE!' : 'UPS STORE CLOSED!', viewW / 2, 220, 32, ups.phase === 'DONE' ? GREEN : RED);
      celButton(viewW / 2 - 150, 300, 300, 60, '#2E7D32', '#144A18', GOLD, ups.phase === 'DONE' ? 'NEXT SHIFT >>' : 'RETRY RUN', 16, '#FFFFFF', 14);
    }
  }

  function drawDayComplete() {
    ctx.fillStyle = 'rgba(5,10,16,0.84)'; ctx.fillRect(0, 0, viewW, DESIGN_H);
    drawTxt(`DAY ${engine.day} COMPLETE!`, viewW / 2, 180, 34, GOLD);
    drawTxt(`BOXED ${engine.dayJobsBoxed} PACKAGES · SCORE $${engine.score}`, viewW / 2, 240, 15, CREAM);
    celButton(viewW / 2 - 160, 390, 320, 64, '#E53935', '#7F0000', GOLD, 'DRIVE TO UPS STORE >>', 16, '#FFFFFF', 14);
  }

  function drawGameOver() {
    ctx.fillStyle = 'rgba(13,7,8,0.88)'; ctx.fillRect(0, 0, viewW, DESIGN_H);
    drawTxt('OUT OF INK!', viewW / 2, 170, 42, RED);
    drawTxt(`DAY ${engine.day} · FINAL SCORE: $${engine.score}`, viewW / 2, 230, 16, GOLD);
    if (engine.score > 0) {
      celButton(viewW / 2 - 154, 376, 308, 48, '#1565C0', '#0A2E52', GOLD, 'ENTER INITIALS & SAVE', 14, GOLD, 12);
    }
    celButton(viewW / 2 - 148, 436, 296, 56, '#FF7A1A', '#B74100', CREAM, 'RETRY DAY 1', 18, '#280B04', 14);
  }

  function drawSettingsModal() {
    const cx = viewW / 2;
    fillRound(cx - 260, 110, 520, 280, 14, 'rgba(14,22,32,0.97)');
    strokeRound(cx - 260, 110, 520, 280, 14, GOLD, 2.5);
    drawTxt('THEME & SETTINGS', cx, 150, 18, GOLD);
    celButton(cx - 230, 195, 210, 120, '#13442C', '#0A2618', christmasTheme ? GOLD : '#455A64', 'CHRISTMAS THEME', 13, CREAM, 12);
    celButton(cx + 20, 195, 210, 120, '#182635', '#0D151F', !christmasTheme ? GOLD : '#455A64', 'ORIGINAL THEME', 13, CREAM, 12);
  }

  requestAnimationFrame(frame);
})();
