// Print Shop Panic! — Shop Floor Simulation Engine (1:1 Android v6.14 Parity)
const InkColor = {
  CYAN:    { code: 'C', full: 'CYAN',    color: '#00B8F4' },
  MAGENTA: { code: 'M', full: 'MAGENTA', color: '#E5006D' },
  YELLOW:  { code: 'Y', full: 'YELLOW',  color: '#FFD447' },
  BLACK:   { code: 'K', full: 'BLACK',   color: '#455A64' }
};
const INK_LIST = [InkColor.CYAN, InkColor.MAGENTA, InkColor.YELLOW, InkColor.BLACK];

const MediaGrade = {
  STANDARD:  { key: 'STANDARD',  code: 'ECON', short: 'ECON VINYL', lamShort: 'ECON LAM', badge: '#00B0FF', roll: '#29B6F6', cap: '#01579B', bonus: 0 },
  HIGH_PERF: { key: 'HIGH_PERF', code: 'PREM', short: 'PREM CAST',  lamShort: 'PREM LAM', badge: '#FFAB00', roll: '#FFCA28', cap: '#4E342E', bonus: 95 },
  SPECIALTY: { key: 'SPECIALTY', code: 'SPEC', short: 'SPEC WRAP',  lamShort: 'PREM LAM', badge: '#E040FB', roll: '#E1BEE7', cap: '#4A148C', bonus: 185 }
};
const MEDIA_LIST = [MediaGrade.STANDARD, MediaGrade.HIGH_PERF, MediaGrade.SPECIALTY];

const CutVinylColor = {
  WHITE: { key: 'WHITE', label: 'WHITE', rollColor: '#F5F7FA', borderColor: '#B0BEC5', darkText: true },
  BLACK: { key: 'BLACK', label: 'BLACK', rollColor: '#21262D', borderColor: '#607D8B', darkText: false },
  RED:   { key: 'RED',   label: 'RED',   rollColor: '#E53935', borderColor: '#FF8A80', darkText: false },
  BLUE:  { key: 'BLUE',  label: 'BLUE',  rollColor: '#1E88E5', borderColor: '#82B1FF', darkText: false },
  GOLD:  { key: 'GOLD',  label: 'GOLD',  rollColor: '#FFCA28', borderColor: '#FFF59D', darkText: true }
};
const DECAL_COLORS = [CutVinylColor.WHITE, CutVinylColor.BLACK, CutVinylColor.RED, CutVinylColor.BLUE, CutVinylColor.GOLD];

const ShopWeather = {
  CLEAR:       { tag: 'CLEAR · 72°F',       label: 'CLEAR TEXAS SKY',  temp: 72 },
  RAIN_STORM:  { tag: 'STORM · LEAK RISK',  label: 'RAIN & LIGHTNING', temp: 66 },
  FREEZE:      { tag: 'FREEZE · 30°F',      label: 'WINTER FREEZE',    temp: 30 },
  SUMMER_HEAT: { tag: 'HEAT · 110°F',       label: '110°F HEATWAVE',   temp: 94 },
  HIGH_WIND:   { tag: 'WIND · DUST/LIMB',   label: 'HIGH WIND & DUST', temp: 74 }
};

class ShopEngine {
  constructor() {
    // Exact Android v6.14 coordinates
    this.SHOP_WIDTH = 3520;
    this.FLOOR_Y = 442;
    this.RECEIVING_DOCK_X = 148;
    this.PRINTER_X = [380, 640, 900];
    this.BREAKER_BOX_X = 1280;
    this.HVAC_PANEL_X = 1355;
    this.INK_CRATE_X = 1480;
    this.RIP_PC_X = 1700;
    this.MEDIA_RACK_X = 1920;
    this.LAMINATOR_X = [2120, 2345];
    this.PLOTTER_X = [2575, 2805];
    this.DRINK_COOLER_X = 3025;
    this.WEED_TABLE_X = 3180;
    this.PACK_BENCH_X = 3375;

    this.STATION_RANGE = 104;
    this.MACHINE_RANGE = 118;
    this.WEED_CLICKS_REQUIRED = 8;
    this.TRANSFER_TAPE_CLICKS = 3;

    this.gameMode = 'ARCADE';
    this.selectedChar = 'MATT';
    this.state = 'RUNNING';
    this.day = 1;
    this.score = 0;
    this.totalJobsBoxed = 0;
    this.shopRating = 4.2;
    this.streak = 0;

    this.left = false;
    this.right = false;
    this.operator = { x: 1680, vx: 0, facing: 1, runPhase: 0, width: 44 };
    this.inventory = [];
    this.maxInventory = 2;
    this.stagedItems = [];

    this.hearts = 4;
    this.maxHearts = 4;
    this.dayDurationSeconds = 180;
    this.dayTimeRemaining = 180;
    this.dayJobsBoxed = 0;
    this.dayQuota = 4;

    this.weather = ShopWeather.CLEAR;
    this.shopTempF = 72;
    this.hvacHeaterOn = false;
    this.hvacAcOn = false;
    this.drinkBoostTimer = 0;
    this.roofLeakActive = false;
    this.roofLeakX = 640;
    this.roofLeakTimer = 0;
    this.dustGustFlashTimer = 0;
    this.breakerTripped = false;
    this.breakerTimer = 0;
    this.stormTimer = 26;

    this.inkStock = { C: 2, M: 2, Y: 2, K: 2 };
    this.mediaStock = { STANDARD: 2, HIGH_PERF: 2, SPECIALTY: 2 };
    this.inkOrderPending = false;
    this.mediaOrderPending = false;
    this.inkDeliveryTimer = 0;
    this.mediaDeliveryTimer = 0;
    this.leonardInkWaiting = false;
    this.leonardMediaWaiting = false;

    this.phoneRinging = false;
    this.phoneTimer = 18;
    this.ticketQueue = [];
    this.nextTicketId = 101;
    this.weedingSheet = null;
    this.weedingClicks = 0;
    this.packReadyTickets = [];

    this.printers = this.PRINTER_X.map((x, i) => this.makePrinter(i, `VG3-0${i + 1}`, x));
    this.laminators = this.LAMINATOR_X.map((x, i) => this.makeLam(i, `LAM-0${i + 1}`, x, i === 0 ? 'STANDARD' : 'HIGH_PERF'));
    this.plotters = this.PLOTTER_X.map((x, i) => this.makePlotter(i, `CUT-0${i + 1}`, x));

    this.shopDogs = [
      { index: 0, name: 'CHOC LAB', isBlack: false, x: 2560, facing: 1, state: 'TROTTING', phase: 0, timer: 4, petCooldown: 0 },
      { index: 1, name: 'BLACK LAB', isBlack: true, x: 2740, facing: -1, state: 'SITTING', phase: 0, timer: 6, petCooldown: 0 }
    ];

    this.notices = [];
    this.events = [];
  }

  get workClockHours() {
    const p = 1 - Math.max(0, Math.min(1, this.dayTimeRemaining / this.dayDurationSeconds));
    return 8 + p * 8;
  }

  formattedWorkClock() {
    const p = 1 - Math.max(0, Math.min(1, this.dayTimeRemaining / this.dayDurationSeconds));
    const totalMin = Math.floor(p * 480);
    const h24 = 8 + Math.floor(totalMin / 60);
    const m = totalMin % 60;
    const suf = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 > 12 ? h24 - 12 : h24;
    return `${h12}:${String(m).padStart(2, '0')} ${suf}`;
  }

  dayLabel() {
    const names = ['MON', 'TUE', 'WED', 'THU', 'FRI'];
    return `DAY ${this.day} · ${names[(this.day - 1) % 5]}`;
  }

  get activeAlarmCount() {
    let n = 0;
    if (this.breakerTripped) n++;
    if (this.roofLeakActive) n++;
    for (const p of this.printers) {
      if (p.status === 'OUT_OF_INK' || p.status === 'NEED_MEDIA' || p.status === 'JAMMED') n++;
    }
    return n;
  }

  makePrinter(index, name, x) {
    return {
      index, name, x, width: 216, centerX: x + 108,
      status: 'IDLE', job: null, jobProgress: 0, jobPrintedMedia: 'STANDARD',
      mediaGrade: index === 0 ? 'STANDARD' : 'HIGH_PERF', mediaLevel: 0.85,
      ink: { C: 1, M: 1, Y: 1, K: 1 }, emptyInkColor: null,
      jamClicks: 0, nextJamCheck: 11, carriagePhase: 0, printScroll: 0
    };
  }

  makeLam(index, name, x, lamGrade) {
    return { index, name, x, width: 176, centerX: x + 88, status: 'IDLE', job: null, jobPrintedMedia: 'STANDARD', progress: 0, lamGrade, lamLevel: 1, rollerPhase: 0 };
  }

  makePlotter(index, name, x) {
    return { index, name, x, width: 190, centerX: x + 95, status: 'IDLE', job: null, jobPrintedMedia: 'STANDARD', jobLaminatedMedia: 'STANDARD', progress: 0, headPhase: 0, regMarkError: false, regMarkClicks: 0, loadedDecalColor: null };
  }

  charCfg() {
    return this.selectedChar === 'MARCUS'
      ? { speed: 0.84, carry: 3, weedPerTap: 1, hearts: 5, rushBonus: 60 }
      : { speed: 1.18, carry: 2, weedPerTap: 2, hearts: 4, rushBonus: 0 };
  }

  start(day = 1, keepScore = false) {
    const cfg = this.charCfg();
    this.day = day;
    if (!keepScore) {
      this.score = 0;
      this.totalJobsBoxed = 0;
      this.hearts = cfg.hearts;
      this.streak = 0;
    }
    this.maxHearts = cfg.hearts;
    this.maxInventory = cfg.carry;
    this.state = 'RUNNING';
    this.dayDurationSeconds = Math.max(145, 185 - (day - 1) * 6);
    this.dayTimeRemaining = this.dayDurationSeconds;
    this.dayJobsBoxed = 0;
    this.dayQuota = Math.min(8, 3 + day);
    this.operator = { x: this.RIP_PC_X - 20, vx: 0, facing: 1, runPhase: 0, width: 44 };
    this.inventory = [];
    this.stagedItems = [];
    this.weedingSheet = null;
    this.weedingClicks = 0;
    this.packReadyTickets = [];
    this.breakerTripped = false;
    this.roofLeakActive = false;
    this.phoneRinging = false;
    this.hvacHeaterOn = false;
    this.hvacAcOn = false;
    this.drinkBoostTimer = 0;
    this.inkOrderPending = false;
    this.mediaOrderPending = false;
    this.leonardInkWaiting = false;
    this.leonardMediaWaiting = false;

    const weathers = [ShopWeather.CLEAR, ShopWeather.RAIN_STORM, ShopWeather.SUMMER_HEAT, ShopWeather.FREEZE, ShopWeather.HIGH_WIND];
    this.weather = day === 1 ? ShopWeather.CLEAR : weathers[(day - 1) % weathers.length];
    this.shopTempF = this.weather.temp;

    this.printers = this.PRINTER_X.map((x, i) => this.makePrinter(i, `VG3-0${i + 1}`, x));
    this.laminators = this.LAMINATOR_X.map((x, i) => this.makeLam(i, `LAM-0${i + 1}`, x, i === 0 ? 'STANDARD' : 'HIGH_PERF'));
    this.plotters = this.PLOTTER_X.map((x, i) => this.makePlotter(i, `CUT-0${i + 1}`, x));

    this.ticketQueue = [];
    for (let i = 0; i < this.dayQuota; i++) {
      if (i === 2 || (i > 2 && day >= 2 && Math.random() < 0.28)) {
        this.ticketQueue.push(this.generateDecalTicket(i === this.dayQuota - 1));
      } else {
        const grade = i === 0 ? 'STANDARD' : (day >= 3 && i === 3 ? 'SPECIALTY' : 'HIGH_PERF');
        this.ticketQueue.push(this.generateTicket(grade, i === this.dayQuota - 1));
      }
    }
  }

  generateTicket(gradeKey, isRush) {
    const titles = gradeKey === 'STANDARD'
      ? ['PROMO STICKERS', 'LOGO DECALS', 'EVENT LABELS', 'BOX LABELS']
      : ['FLEET STICKERS', 'HEAVY EQUIP DECALS', 'SAFETY WARNINGS', 'MARINE DECALS'];
    const title = titles[Math.floor(Math.random() * titles.length)];
    const primary = INK_LIST[Math.floor(Math.random() * INK_LIST.length)];
    const base = gradeKey === 'SPECIALTY' ? 385 : (gradeKey === 'HIGH_PERF' ? 295 : 200);
    return {
      id: this.nextTicketId++, title, requiredMedia: gradeKey,
      requiredLaminate: gradeKey === 'STANDARD' ? 'STANDARD' : 'HIGH_PERF',
      primaryColor: primary, isRush, isCutDecal: false, decalColor: null,
      printDuration: gradeKey === 'STANDARD' ? 7.5 : 14.0,
      lamDuration: gradeKey === 'STANDARD' ? 5.0 : 7.0,
      cutDuration: gradeKey === 'STANDARD' ? 5.0 : 6.5,
      payout: isRush ? base * 2 : base,
      customerName: ['DENTON MOTORS', '380 FLEET SVC', 'LAKE RAY MARINA', 'PRAIRIE SMOKE'][Math.floor(Math.random() * 4)]
    };
  }

  generateDecalTicket(isRush) {
    const color = DECAL_COLORS[Math.floor(Math.random() * DECAL_COLORS.length)];
    const titles = ['TRUCK LETTERING', 'BOAT REG #S', 'DOOR HOURS', 'TRAILER LOGO', 'DOT NUMBERS'];
    const base = 245;
    return {
      id: this.nextTicketId++,
      title: titles[Math.floor(Math.random() * titles.length)],
      requiredMedia: 'HIGH_PERF',
      requiredLaminate: 'HIGH_PERF',
      primaryColor: InkColor.BLACK,
      isRush,
      isCutDecal: true,
      decalColor: color,
      printDuration: 0, lamDuration: 0, cutDuration: 7.0,
      payout: isRush ? base * 2 : base,
      customerName: ['KRUGERVILLE TOW', 'LONE STAR HVAC', 'TRINITY RANCH'][Math.floor(Math.random() * 3)]
    };
  }

  notice(text, x, warning = false) {
    this.notices.push({ text, x, y: this.FLOOR_Y - 125, life: 1.9, warning });
    if (this.notices.length > 8) this.notices.shift();
  }

  update(dt) {
    if (this.state !== 'RUNNING') return;
    this.dayTimeRemaining = Math.max(0, this.dayTimeRemaining - dt);
    if (this.dayTimeRemaining <= 0) {
      if (this.dayJobsBoxed <= 0) {
        this.state = 'GAME_OVER';
        return;
      }
      this.state = 'DAY_COMPLETE';
      return;
    }

    // Operator movement
    const cfg = this.charCfg();
    const dir = (this.right ? 1 : 0) - (this.left ? 1 : 0);
    const boost = this.drinkBoostTimer > 0 ? 1.26 : 1.0;
    const topSpeed = 520 * cfg.speed * boost;
    if (dir !== 0) {
      this.operator.vx = Math.max(-topSpeed, Math.min(topSpeed, this.operator.vx + dir * 3800 * dt));
      this.operator.facing = dir;
    } else {
      const drop = 3400 * dt;
      this.operator.vx = Math.abs(this.operator.vx) <= drop ? 0 : this.operator.vx - Math.sign(this.operator.vx) * drop;
    }
    this.operator.x = Math.max(36, Math.min(this.SHOP_WIDTH - 80, this.operator.x + this.operator.vx * dt));
    if (Math.abs(this.operator.vx) > 20) {
      this.operator.runPhase += Math.abs(this.operator.vx) * dt * 0.055;
    }
    if (this.drinkBoostTimer > 0) this.drinkBoostTimer = Math.max(0, this.drinkBoostTimer - dt);

    // Deliveries
    if (this.inkDeliveryTimer > 0) {
      this.inkDeliveryTimer = Math.max(0, this.inkDeliveryTimer - dt);
      if (this.inkDeliveryTimer === 0) {
        this.leonardInkWaiting = true;
        this.events.push('leonard');
        this.notice('LEONARD AT DOCK WITH INK!', this.RECEIVING_DOCK_X);
      }
    }
    if (this.mediaDeliveryTimer > 0) {
      this.mediaDeliveryTimer = Math.max(0, this.mediaDeliveryTimer - dt);
      if (this.mediaDeliveryTimer === 0) {
        this.leonardMediaWaiting = true;
        this.events.push('leonard');
        this.notice('LEONARD AT DOCK WITH ROLLS!', this.RECEIVING_DOCK_X);
      }
    }

    // Shop Dogs
    for (const dog of this.shopDogs) {
      if (dog.petCooldown > 0) dog.petCooldown = Math.max(0, dog.petCooldown - dt);
      dog.timer -= dt;
      if (dog.state === 'TROTTING') {
        dog.x += dog.facing * 72 * dt;
        dog.phase += dt * 7;
        if (dog.x < 320 || dog.x > this.SHOP_WIDTH - 200) dog.facing *= -1;
        if (dog.timer <= 0) { dog.state = 'SITTING'; dog.timer = 4 + Math.random() * 4; }
      } else if (dog.state === 'HAPPY') {
        dog.phase += dt * 10;
        if (dog.timer <= 0) { dog.state = 'TROTTING'; dog.timer = 6 + Math.random() * 5; }
      } else {
        if (dog.timer <= 0) { dog.state = 'TROTTING'; dog.timer = 6 + Math.random() * 6; }
      }
    }

    // Weather & Breaker
    if (this.weather === ShopWeather.RAIN_STORM) {
      this.stormTimer -= dt;
      if (this.stormTimer <= 0 && !this.breakerTripped) {
        this.stormTimer = 28 + Math.random() * 14;
        if (Math.random() < 0.55) {
          this.breakerTripped = true;
          this.breakerTimer = 24;
          this.events.push('alarm');
          this.notice('240V BREAKER TRIPPED!', this.BREAKER_BOX_X, true);
        } else if (!this.roofLeakActive) {
          this.roofLeakActive = true;
          this.roofLeakX = this.PRINTER_X[1] + 40;
          this.events.push('alarm');
          this.notice('ROOF LEAK IN PRINT BAY!', this.roofLeakX, true);
        }
      }
    }
    if (this.breakerTripped) {
      this.breakerTimer = Math.max(0, this.breakerTimer - dt);
      if (this.breakerTimer === 0) this.breakerTripped = false;
    }

    // Printers
    if (!this.breakerTripped) {
      for (const p of this.printers) {
        if (p.status === 'PRINTING' && p.job) {
          p.carriagePhase += dt * 14;
          p.printScroll += dt * 28;
          p.jobProgress += dt / p.job.printDuration;
          p.mediaLevel = Math.max(0, p.mediaLevel - dt * 0.009);
          for (const ic of INK_LIST) {
            const mult = p.job.primaryColor.code === ic.code ? 1.55 : 0.75;
            p.ink[ic.code] = Math.max(0, p.ink[ic.code] - dt * 0.011 * mult);
            if (p.ink[ic.code] <= 0.001) {
              p.status = 'OUT_OF_INK';
              p.emptyInkColor = ic;
              this.events.push('alarm');
              this.notice(`${p.name} OUT OF ${ic.full}!`, p.centerX, true);
              break;
            }
          }
          if (p.status === 'PRINTING' && p.jobProgress >= 1) {
            p.jobProgress = 1;
            p.status = 'DONE_WAITING';
            this.events.push('done');
            this.notice(`${p.name} PRINT READY!`, p.centerX);
          }
        }
      }
      for (const lam of this.laminators) {
        if (lam.status === 'WORKING' && lam.job) {
          lam.rollerPhase += dt * 8;
          lam.progress += dt / lam.job.lamDuration;
          if (lam.progress >= 1) {
            lam.progress = 1;
            lam.status = 'DONE_WAITING';
            this.events.push('done');
            this.notice(`${lam.name} LAM READY!`, lam.centerX);
          }
        }
      }
      for (const cut of this.plotters) {
        if (cut.status === 'WORKING' && cut.job) {
          cut.headPhase += dt * 12;
          cut.progress += dt / cut.job.cutDuration;
          if (cut.progress >= 1) {
            cut.progress = 1;
            cut.status = 'DONE_WAITING';
            this.events.push('done');
            this.notice(`${cut.name} CUT READY!`, cut.centerX);
          }
        }
      }
    }

    for (let i = this.notices.length - 1; i >= 0; i--) {
      this.notices[i].life -= dt;
      this.notices[i].y -= dt * 18;
      if (this.notices[i].life <= 0) this.notices.splice(i, 1);
    }
  }

  nearbyStation() {
    const cx = this.operator.x + this.operator.width / 2;
    if (this.roofLeakActive && Math.abs(cx - this.roofLeakX) <= this.STATION_RANGE) return { station: 'ROOF_LEAK' };
    if (Math.abs(cx - this.RECEIVING_DOCK_X) <= this.STATION_RANGE) return { station: 'RECEIVING_DOCK' };
    if (Math.abs(cx - this.BREAKER_BOX_X) <= this.STATION_RANGE) return { station: 'BREAKER_BOX' };
    if (Math.abs(cx - this.HVAC_PANEL_X) <= this.STATION_RANGE) return { station: 'HVAC_PANEL' };
    if (Math.abs(cx - this.INK_CRATE_X) <= this.STATION_RANGE) return { station: 'INK_CRATE' };
    if (Math.abs(cx - this.RIP_PC_X) <= this.STATION_RANGE) return { station: 'RIP_COMPUTER' };
    if (Math.abs(cx - this.MEDIA_RACK_X) <= this.STATION_RANGE) return { station: 'MEDIA_RACK' };
    if (Math.abs(cx - this.DRINK_COOLER_X) <= this.STATION_RANGE) return { station: 'DRINK_COOLER' };
    if (Math.abs(cx - this.WEED_TABLE_X) <= this.STATION_RANGE) return { station: 'WEED_TABLE' };
    if (Math.abs(cx - this.PACK_BENCH_X) <= this.STATION_RANGE) return { station: 'PACK_BENCH' };
    for (const p of this.printers) if (Math.abs(cx - p.centerX) <= this.MACHINE_RANGE) return { station: 'VG3_PRINTER', printer: p };
    for (const l of this.laminators) if (Math.abs(cx - l.centerX) <= this.MACHINE_RANGE) return { station: 'LAMINATOR', laminator: l };
    for (const c of this.plotters) if (Math.abs(cx - c.centerX) <= this.MACHINE_RANGE) return { station: 'PLOTTER', plotter: c };
    return { station: 'NONE' };
  }

  sendTicketToPrinter(ticketId, printerIndex) {
    const idx = this.ticketQueue.findIndex(t => t.id === ticketId);
    if (idx < 0) return false;
    const t = this.ticketQueue[idx];
    if (t.isCutDecal) return this.sendDecalToPlotter(ticketId);
    const p = this.printers[printerIndex];
    if (!p || p.status !== 'IDLE') { this.notice('PRINTER BUSY!', this.RIP_PC_X, true); return false; }
    this.ticketQueue.splice(idx, 1);
    p.job = t; p.jobProgress = 0;
    if (!p.mediaGrade || p.mediaLevel <= 0.05) {
      p.status = 'NEED_MEDIA';
      this.notice(`${p.name} NEEDS ${MediaGrade[t.requiredMedia].short}!`, p.centerX, true);
    } else if (p.mediaGrade !== t.requiredMedia) {
      p.jobPrintedMedia = t.requiredMedia;
      p.status = 'SWAP_MEDIA';
      this.notice(`SWAP ${p.name} TO ${MediaGrade[t.requiredMedia].short}!`, p.centerX);
    } else {
      p.jobPrintedMedia = p.mediaGrade;
      p.status = 'PRINTING';
      this.events.push('click');
      this.notice(`SENT #${t.id} -> ${p.name}`, p.centerX);
    }
    return true;
  }

  sendDecalToPlotter(ticketId, preferredPlotterIdx = null) {
    const idx = this.ticketQueue.findIndex(t => t.id === ticketId);
    if (idx < 0) return false;
    const t = this.ticketQueue[idx];
    if (!t.isCutDecal) return false;
    const req = t.decalColor;
    const pref = preferredPlotterIdx !== null ? this.plotters[preferredPlotterIdx] : null;
    const target = (pref && pref.status === 'IDLE' && pref.loadedDecalColor && pref.loadedDecalColor.key === req.key)
      ? pref
      : this.plotters.find(c => c.status === 'IDLE' && c.loadedDecalColor && c.loadedDecalColor.key === req.key);
    if (!target) {
      this.notice(`LOAD ${req.label} VINYL ON PLOTTER FIRST!`, this.RIP_PC_X, true);
      return false;
    }
    this.ticketQueue.splice(idx, 1);
    target.job = t;
    target.jobPrintedMedia = t.requiredMedia;
    target.jobLaminatedMedia = t.requiredLaminate;
    target.progress = 0;
    target.status = 'WORKING';
    this.events.push('click');
    this.notice(`${req.label} DECAL -> ${target.name}!`, target.centerX);
    return true;
  }

  pickUpInk(code) {
    if (this.inventory.length >= this.maxInventory) { this.notice('HANDS FULL!', this.INK_CRATE_X, true); return false; }
    if ((this.inkStock[code] || 0) <= 0) { this.notice('OUT OF INK! ORDER AT PC', this.INK_CRATE_X, true); return false; }
    this.inkStock[code]--;
    this.inventory.push({ kind: 'INK', color: INK_LIST.find(c => c.code === code) });
    this.events.push('pouch');
    return true;
  }

  pickUpMedia(gradeKey) {
    if (this.inventory.length >= this.maxInventory) { this.notice('HANDS FULL!', this.MEDIA_RACK_X, true); return false; }
    if ((this.mediaStock[gradeKey] || 0) <= 0) { this.notice('OUT OF ROLLS! ORDER AT PC', this.MEDIA_RACK_X, true); return false; }
    this.mediaStock[gradeKey]--;
    this.inventory.push({ kind: 'MEDIA', grade: gradeKey });
    this.events.push('pouch');
    return true;
  }

  pickUpDecalVinyl(colorObj) {
    if (this.inventory.length >= this.maxInventory) { this.notice('HANDS FULL!', this.MEDIA_RACK_X, true); return false; }
    this.inventory.push({ kind: 'DECAL_VINYL', color: colorObj });
    this.events.push('pouch');
    this.notice(`${colorObj.label} VINYL IN HAND`, this.MEDIA_RACK_X);
    return true;
  }

  orderInk() {
    if (this.inkOrderPending || this.leonardInkWaiting) return false;
    this.inkDeliveryTimer = 5.5;
    this.inkOrderPending = true;
    this.notice('ORDERED TR2 INK!', this.RIP_PC_X);
    return true;
  }

  orderMedia() {
    if (this.mediaOrderPending || this.leonardMediaWaiting) return false;
    this.mediaDeliveryTimer = 5.5;
    this.mediaOrderPending = true;
    this.notice('ORDERED BRITELINE ROLLS!', this.RIP_PC_X);
    return true;
  }

  interactAtCurrentStation() {
    const t = this.nearbyStation();
    switch (t.station) {
      case 'ROOF_LEAK':
        this.roofLeakActive = false;
        this.score += 65;
        this.events.push('stomp');
        this.notice('ROOF PATCHED! +$65', this.roofLeakX);
        return true;
      case 'BREAKER_BOX':
        if (this.breakerTripped) {
          this.breakerTripped = false;
          this.score += 55;
          this.events.push('stomp');
          this.notice('240V RESTORED! +$55', this.BREAKER_BOX_X);
        }
        return true;
      case 'HVAC_PANEL':
        this.hvacAcOn = !this.hvacAcOn;
        this.shopTempF = 72;
        this.events.push('click');
        return true;
      case 'DRINK_COOLER':
        this.drinkBoostTimer = 10;
        this.events.push('pouch');
        this.notice('COLD DRINK BOOST! 10s', this.DRINK_COOLER_X);
        return true;
      case 'RECEIVING_DOCK':
        if (this.leonardInkWaiting) {
          this.leonardInkWaiting = false;
          this.inkOrderPending = false;
          for (const ic of INK_LIST) this.inkStock[ic.code] = Math.min(4, this.inkStock[ic.code] + 2);
          this.events.push('stomp');
          this.notice('STOCKED +2 ALL INK!', this.RECEIVING_DOCK_X);
          return true;
        }
        if (this.leonardMediaWaiting) {
          this.leonardMediaWaiting = false;
          this.mediaOrderPending = false;
          for (const g of MEDIA_LIST) this.mediaStock[g.key] = Math.min(4, this.mediaStock[g.key] + 2);
          this.events.push('stomp');
          this.notice('STOCKED +2 ALL VINYL!', this.RECEIVING_DOCK_X);
          return true;
        }
        return false;
      case 'VG3_PRINTER': {
        const p = t.printer;
        if (p.status === 'OUT_OF_INK') {
          const iIdx = this.inventory.findIndex(it => it.kind === 'INK' && it.color.code === p.emptyInkColor.code);
          if (iIdx >= 0) {
            this.inventory.splice(iIdx, 1);
            p.ink[p.emptyInkColor.code] = 1;
            p.emptyInkColor = null;
            p.status = p.job ? 'PRINTING' : 'IDLE';
            this.events.push('stomp');
            return true;
          }
          this.notice(`NEED ${p.emptyInkColor.full} POUCH!`, p.centerX, true);
          return false;
        }
        if (p.status === 'NEED_MEDIA' || p.status === 'SWAP_MEDIA') {
          const mIdx = this.inventory.findIndex(it => it.kind === 'MEDIA');
          if (mIdx >= 0) {
            const roll = this.inventory.splice(mIdx, 1)[0];
            p.mediaGrade = roll.grade;
            p.mediaLevel = 1;
            p.jobPrintedMedia = roll.grade;
            p.status = 'PRINTING';
            this.events.push('stomp');
            return true;
          }
          this.notice(`NEED ${MediaGrade[p.job.requiredMedia].short}!`, p.centerX, true);
          return false;
        }
        if (p.status === 'DONE_WAITING') {
          if (this.inventory.length >= this.maxInventory) { this.notice('HANDS FULL!', p.centerX, true); return false; }
          this.inventory.push({ kind: 'SHEET', ticket: p.job, stage: 'PRINTED', printedMedia: p.jobPrintedMedia });
          p.job = null; p.jobProgress = 0; p.status = 'IDLE';
          this.events.push('pouch');
          return true;
        }
        return false;
      }
      case 'LAMINATOR': {
        const lam = t.laminator;
        if (lam.status === 'DONE_WAITING') {
          if (this.inventory.length >= this.maxInventory) { this.notice('HANDS FULL!', lam.centerX, true); return false; }
          this.inventory.push({ kind: 'SHEET', ticket: lam.job, stage: 'LAMINATED', printedMedia: lam.jobPrintedMedia, laminatedMedia: lam.lamGrade });
          lam.job = null; lam.progress = 0; lam.status = 'IDLE';
          this.events.push('pouch');
          return true;
        }
        if (lam.status === 'IDLE') {
          const sIdx = this.inventory.findIndex(it => it.kind === 'SHEET' && it.stage === 'PRINTED');
          if (sIdx < 0) { this.notice('BRING PRINTED ROLL', lam.centerX); return false; }
          const sh = this.inventory.splice(sIdx, 1)[0];
          lam.job = sh.ticket; lam.jobPrintedMedia = sh.printedMedia; lam.progress = 0; lam.status = 'WORKING';
          this.events.push('click');
          return true;
        }
        return false;
      }
      case 'PLOTTER': {
        const cut = t.plotter;
        if (cut.status === 'DONE_WAITING') {
          if (this.inventory.length >= this.maxInventory) { this.notice('HANDS FULL!', cut.centerX, true); return false; }
          this.inventory.push({ kind: 'SHEET', ticket: cut.job, stage: 'CUT', printedMedia: cut.jobPrintedMedia, laminatedMedia: cut.jobLaminatedMedia });
          cut.job = null; cut.progress = 0; cut.status = 'IDLE';
          this.events.push('pouch');
          return true;
        }
        if (cut.status === 'IDLE') {
          const dIdx = this.inventory.findIndex(it => it.kind === 'DECAL_VINYL');
          if (dIdx >= 0) {
            const d = this.inventory.splice(dIdx, 1)[0];
            cut.loadedDecalColor = d.color;
            this.events.push('stomp');
            this.notice(`${d.color.label} VINYL LOADED!`, cut.centerX);
            return true;
          }
          const sIdx = this.inventory.findIndex(it => it.kind === 'SHEET' && it.stage === 'LAMINATED');
          if (sIdx < 0) { this.notice('BRING LAMINATED ROLL', cut.centerX); return false; }
          const sh = this.inventory.splice(sIdx, 1)[0];
          cut.job = sh.ticket; cut.jobPrintedMedia = sh.printedMedia; cut.jobLaminatedMedia = sh.laminatedMedia; cut.progress = 0; cut.status = 'WORKING';
          this.events.push('click');
          return true;
        }
        return false;
      }
      case 'WEED_TABLE': {
        const active = this.weedingSheet;
        if (!active) {
          const sIdx = this.inventory.findIndex(it => it.kind === 'SHEET' && (it.stage === 'CUT' || it.stage === 'WEEDED_DECAL'));
          if (sIdx < 0) { this.notice('BRING CUT SHEET', this.WEED_TABLE_X); return false; }
          this.weedingSheet = this.inventory.splice(sIdx, 1)[0];
          this.weedingClicks = this.weedingSheet.stage === 'WEEDED_DECAL' ? 1 : this.charCfg().weedPerTap;
          this.events.push('click');
          return true;
        }
        if (active.stage === 'WEEDED_DECAL') {
          this.weedingClicks = Math.min(this.TRANSFER_TAPE_CLICKS, this.weedingClicks + 1);
          this.events.push('click');
          if (this.weedingClicks >= this.TRANSFER_TAPE_CLICKS) {
            this.weedingSheet = null; this.weedingClicks = 0;
            this.inventory.push({ ...active, stage: 'WEEDED' });
            this.score += 45;
            this.events.push('stomp');
            this.notice('TRANSFER TAPE APPLIED! +$45', this.WEED_TABLE_X);
          }
          return true;
        }
        this.weedingClicks = Math.min(this.WEED_CLICKS_REQUIRED, this.weedingClicks + this.charCfg().weedPerTap);
        this.events.push('click');
        if (this.weedingClicks >= this.WEED_CLICKS_REQUIRED) {
          if (active.ticket.isCutDecal) {
            this.weedingSheet = { ...active, stage: 'WEEDED_DECAL' };
            this.weedingClicks = 0;
            this.notice('WEEDED! TAP 3x FOR TRANSFER TAPE', this.WEED_TABLE_X);
          } else {
            this.weedingSheet = null; this.weedingClicks = 0;
            this.inventory.push({ ...active, stage: 'WEEDED' });
            this.score += 30;
            this.events.push('stomp');
            this.notice('STICKERS WEEDED! +$30', this.WEED_TABLE_X);
          }
        }
        return true;
      }
      case 'PACK_BENCH': {
        const sIdx = this.inventory.findIndex(it => it.kind === 'SHEET' && it.stage === 'WEEDED');
        if (sIdx < 0) { this.notice('BRING WEEDED STICKERS', this.PACK_BENCH_X); return false; }
        const sh = this.inventory.splice(sIdx, 1)[0];
        const tkt = sh.ticket;
        this.dayJobsBoxed++;
        this.totalJobsBoxed++;
        this.streak++;
        const payout = tkt.payout + (tkt.isRush ? this.charCfg().rushBonus : 0);
        this.score += payout;
        this.packReadyTickets.push(tkt);
        this.events.push('stomp');
        this.notice(`BOXED #${tkt.id}! +$${payout}`, this.PACK_BENCH_X);
        if (this.dayJobsBoxed >= this.dayQuota) {
          this.state = 'DAY_COMPLETE';
        }
        return true;
      }
    }
    return false;
  }

  completeWeedFromMiniGame(bonus) {
    if (!this.weedingSheet) return false;
    const sh = this.weedingSheet;
    this.weedingSheet = null;
    this.weedingClicks = 0;
    this.inventory.push({ ...sh, stage: 'WEEDED' });
    this.score += bonus;
    this.events.push('stomp');
    return true;
  }

  petDog(dog) {
    if (dog.petCooldown > 0) return false;
    dog.state = 'HAPPY';
    dog.timer = 2.6;
    dog.petCooldown = 14;
    this.score += 35;
    this.events.push('stomp');
    return true;
  }
}
