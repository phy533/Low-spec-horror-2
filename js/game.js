/* =====================================================
   저사양 호러 2 — 화이트 백룸 · ALPHA v1.0.1
   Three.js WebGL 1인칭 공포: 낮길 → 싱크홀 → 하얀 백룸 탈출
   ===================================================== */
(function () {
'use strict';

const A = window.LSH2Audio;
let THREE = null;

/* ---------------- DOM ---------------- */
const $ = function (id) { return document.getElementById(id); };
const dom = {};
['app', 'game', 'fxVignette', 'fxDanger', 'fxNoise', 'fxFlash', 'fxFade', 'hud', 'brkVal', 'brkPill',
 'noiseStat', 'noiseIc', 'noiseLab', 'staFill', 'btnMute', 'btnGear', 'btnPause', 'prompt', 'joy', 'joyBase', 'joyKnob',
 'btnAct', 'btnActIc', 'btnActTxt', 'btnRun', 'btnCrouch',
 'devHud', 'devToggle', 'devStat', 'devDbg', 'devPanel', 'devGod', 'devBright', 'devDbgT', 'devAll', 'devUnlock',
 'devNearBrk', 'devNearExit', 'devFreeze', 'devSummon', 'devJump', 'devToRooms', 'devSink',
 'titleScreen', 'btnStart', 'btnTitleSettings', 'btnTitleLog', 'pauseModal', 'pauseInfo', 'btnResume',
 'btnPauseSettings', 'btnPauseRestart', 'btnPauseTitle', 'settingsModal', 'btnSettingsClose', 'setSens', 'sensVal',
 'setMute', 'setLowSpec', 'setEffects', 'setVibrate', 'setFullscreen', 'setDev', 'logModal', 'btnLogClose',
 'overScreen', 'overSub', 'overStats', 'btnRetry', 'btnOverTitle', 'clearScreen', 'clearStats', 'btnAgain', 'btnClearTitle',
 'boot', 'bootFill', 'bootTxt', 'bootSub', 'bootRetry', 'intro', 'introLine', 'introCount', 'btnIntroSkip'
].forEach(function (id) { dom[id] = $(id); });

/* ---------------- 상수 ---------------- */
const VERSION = 'ALPHA v1.0.1';
const TILE = 3, COLS = 25, ROWS = 17, W = COLS * TILE, D = ROWS * TILE, WALL_H = 3.1;   // 75m × 51m
const CEIL_Y = WALL_H;
const PLAYER_R = 0.36, EYE_H = 1.58, EYE_CROUCH = 0.95;
const WALK = 3.15, RUN = 5.25, CROUCH_SPD = 1.72;
const STAM_MAX = 100, STAM_DRAIN = 16, STAM_REGEN = 13;
const STALK_R = 0.28, STALK_PATROL = 1.6, STALK_SEARCH = 2.35, STALK_CHASE = 4.45;
const STALK_REPATH = 0.22;           // 추격 중 재경로 간격(초)
const STALK_CHASE_MEMORY = 5.8;      // 시야에서 놓친 뒤에도 추격을 유지하는 시간(초)
const STALK_LUNGE_DIST = 2.6, STALK_LUNGE_MUL = 1.14;   // 근거리 덮치기 가속
const STALK_GUESS_MAX = 3, STALK_GUESS_STEP = 5.0;     // 모서리 추격 — 마지막 목격 지점에서 달려간 방향으로 더 쫓아가 본다
const GS = 0.5, GW = Math.round(W / GS), GH = Math.round(D / GS);
const BREAKER_TOTAL = 5;
const SPAWN = { x: 12 * TILE + 1.5, z: 14 * TILE + 1.5, yaw: 0 };   // 남쪽 중앙 복도 (37.5, 43.5) 북쪽(EXIT)을 바라봄
const EXIT_DEF = { x: 12 * TILE + 1.5, z: 3.0, faceZ: 4.0 };          // 북쪽 중앙 복도 끝 벽면 (z = 3.0)
const GRACE_T = 9.0;               // 시작 직후 괴물이 플레이어를 못 알아보는 유예(초)
const JUMP_FALLBACK_DUR = 2.6;     // 점프스케어 비명 길이(2.60초)
const PIXEL_RATIO_MAX = 1.15, PIXEL_RATIO_LOW = 0.85;
const STREET_TRIGGER_Z = -9.0;     // 낮길에서 이 z 아래로 걸으면 싱크홀 시작
const AUTO_WALK_SPD = 3.2;         // 낮길 인트로 자동 걷기 속도 (m/s)
const AUTO_WALK_RAMP = 0.55;       // 자동 걷기 출발 램프(초)

/* 소음 반경(m) — 괴물은 눈(시야)으로 보고, 소리(청각)도 듣는다 */
const NOISE = { IDLE: 0, CROUCH: 1.5, WALK: 5.5, RUN: 12.5, BREAKER: 14.0, LOCKED: 8.0, EXIT: 11.0 };
const CATCH_DIST = 1.45, NEAR_SENSE = 2.6;
// 시야(눈 감지): 자세별 감지 거리 / 시야 반각(rad)
const SIGHT = {
  crouch: { range: 10.5, half: 0.80 },
  walk: { range: 19.0, half: 1.15 },
  run: { range: 23.0, half: 1.30 }
};

const INTRO_LINES = [
  '오후 4시 — 햇빛이 길게 드리운 하굣길.',
  '익숙한 인도, 평범한 아스팔트. 그런데 발밑에서 낮은 진동이 느껴졌다.',
  '바닥이 갈라지고, 세상이 통째로 아래로 꺼져 내렸다.',
  '눈을 떴을 때, 나는 끝없이 하얀 복도에 서 있었다.'
];

/* ---------------- 백룸 미로 맵 (25 × 17 타일, 타일 3m) ----------------
   # 벽   . 바닥   P 기둥
   중앙 4-way 아트리움(A-1) · 외곽 순환 복도 · 기둥 홀 4곳 · 막다른 알코브 3곳 */
const MAP = [
  '#########################', // 0
  '#.......................#', // 1  북쪽 복도 (EXIT = col 12)
  '#.##.###.###.##.#.##.##.#', // 2  (17,2) D-4 막다른 니치
  '#.#.......##.#...#....#.#', // 3
  '#....P.P...#.#...#......#', // 4  (10,4..5) B-2 막다른 알코브
  '#.#..P.P...#.#.P......#.#', // 5
  '#.#.......##.#...#....#.#', // 6
  '#.###.#.###P.P#.###.###.#', // 7  아트리움 북쪽 기둥 (11,7)(13,7)
  '#.......................#', // 8  중앙 가로 복도
  '#.###.##.##P.P#.####.##.#', // 9  아트리움 남쪽 기둥 (11,9)(13,9)
  '#.#.......##.#.......P#.#', // 10
  '#.....#.P..#.#...##P....#', // 11 (10,11..12) C-3 알코브 · (17..18,11..12) E-5 중앙 블록
  '#.#.P.#....#.#..P##.....#', // 12
  '#.#.......##.#P.......#.#', // 13
  '#.###.##.###.##.####.##.#', // 14
  '#.......................#', // 15 남쪽 복도 (분전반 5 = col 12 남벽)
  '#########################'  // 16
];
// 막다른 어두운 알코브 (천장등 없음 · 벽·바닥 어둡게)
const DARK_CELLS = { '10,4': 1, '10,5': 1, '17,2': 1, '10,11': 1, '10,12': 1 };

/* 분전반 5개 — 벽면 위 원점(벽 표면), yaw 로 정면 방향 결정 (local +Z = 바깥) */
const BREAKER_DEFS = [
  { id: 1, code: 'B-2', name: '서북 기둥홀', x: 11 * TILE, z: 5 * TILE + 1.5, yaw: -Math.PI / 2 },        // 서북 알코브(10,5) 동쪽 벽
  { id: 2, code: 'D-4', name: '동북 홀', x: 17 * TILE + 1.5, z: 3 * TILE, yaw: Math.PI },                // 동북 니치(17,2) 남쪽 벽
  { id: 3, code: 'C-3', name: '서남 홀', x: 6 * TILE, z: 12 * TILE, yaw: -Math.PI / 2 },                 // 서남 중앙 블록 서쪽 벽
  { id: 4, code: 'E-5', name: '동남 홀', x: 19 * TILE, z: 12 * TILE, yaw: Math.PI / 2 },                 // 동남 중앙 블록 동쪽 벽
  { id: 5, code: 'A-1', name: '남쪽 홀', x: 12 * TILE + 1.5, z: 16 * TILE, yaw: Math.PI }                // 남쪽 복도 남쪽 벽
];

/* 복도 안내 표지판 (벽면 원점 + yaw, local +Z = 바깥) */
const SIGN_DEFS = [
  { x: 36.04, y: 1.95, z: 40.5, yaw: Math.PI / 2, text: '↑  EXIT · A-1 중앙 홀' },
  { x: 38.96, y: 1.95, z: 40.5, yaw: -Math.PI / 2, text: '←  C-3  ·  E-5  →' },
  { x: 36.04, y: 1.95, z: 19.5, yaw: Math.PI / 2, text: '←  B-2  ·  D-4  →' },
  { x: 38.96, y: 1.95, z: 19.5, yaw: -Math.PI / 2, text: '↑  EXIT · A-1' }
];

/* 괴물 순찰 웨이포인트 (타일 좌표) */
const WAYPOINTS_T = [
  [4, 4], [8, 6], [6, 5], [15, 4], [20, 4], [20, 6], [16, 10], [20, 13], [20, 10], [4, 12], [8, 13], [7, 10],
  [12, 8], [12, 3], [12, 13], [2, 8], [22, 8], [6, 8], [18, 8], [4, 1], [20, 1], [4, 15], [20, 15], [12, 5], [12, 11], [1, 5], [23, 12]
];
const SPAWN_POINTS_T = [[4, 4], [15, 4], [20, 4], [4, 12], [20, 10], [6, 1], [18, 1], [20, 6], [16, 10]];
function tileW(t) { return t[0] * TILE + 1.5; }
function tileZ(t) { return t[1] * TILE + 1.5; }
const WAYPOINTS = WAYPOINTS_T.map(function (t) { return [tileW(t), tileZ(t)]; });
const SPAWN_POINTS = SPAWN_POINTS_T.map(function (t) { return [tileW(t), tileZ(t)]; });

/* 낮길(스트리트) 좌표 */
const ST = {
  sidewalkL: { x0: -2.6, x1: 1.0 }, curb: { x0: 1.0, x1: 1.3 }, road: { x0: 1.3, x1: 8.3 }, sidewalkR: { x0: 8.3, x1: 10.8 },
  z0: -46, z1: 36, leftFront: -4.6, rightFront: 11.0, startX: 0.0, startZ: 18.0,
  boundX: [-2.25, 10.2], boundZ: [-34, 27]
};

/* ---------------- 상태 ---------------- */
const S = {
  screen: 'boot',          // boot | title | playing | paused | jump | gameover | clear
  phase: 'street',         // street | sinkhole | fall | blackout | wake | rooms
  time: 0, elapsed: 0,
  breakers: 0, exitUnlocked: false,
  stamina: STAM_MAX, running: false, runToggle: false, crouch: false, camH: EYE_H, moving: false, regenDelay: 0,
  grace: 0, spotted: 0, chaseRoarT: -99,
  sinkT: 0, wakeT: 0, blackT: 0, holeR: 0, wakeDone: false,
  powerFlickT: 0, powerFlickPos: { x: 0, z: 0 }, chimeAt: -1,
  introOn: false, introIdx: 0, introT: 0, autoT: 0,
  noise: { last: null },
  danger: 0, shake: 0, hbT: 0, sinkShake: 0,
  interact: null,
  jumpT: 0, jumpDur: JUMP_FALLBACK_DUR,
  sens: 1.0, muted: false, lowSpec: false, effects: true, vibrate: true, fullscreen: true,
  settingsReturn: false,
  dev: { on: false, god: false, bright: false, dbg: false, frozen: false, noDanger: false, hudT: 0, brkCycle: 0 },
  ready: false
};

const player = {
  x: SPAWN.x, z: SPAWN.z, yaw: 0, pitch: 0, roll: 0, y: EYE_H,
  bobT: 0, stepAcc: 0, walkDist: 0, camY: EYE_H
};

const stalker = {
  x: 50, z: 20, yaw: Math.PI, state: 'patrol', phase: 0, moving: false, seeing: false, stuckT: 0,
  lastDirX: 0, lastDirZ: 0, guessN: 0,
  path: [], waitT: 1, waitMax: 1, scanBase: 0, repathT: 0, lostT: 0, alertT: 0, heardT: -99, heardLabel: '',
  lastKnown: { x: 50, z: 20 }, soundPos: { x: 50, z: 20 }, stepAcc: 0, searchPhase: 'go', searchT: 0, scanDur: 3, frozen: false,
  model: null, legL: null, legR: null, kneeL: null, kneeR: null, armL: null, armR: null, head: null, body: null, upper: null,
  tailG: null, tentacles: [], eyeHaloMat: null, mats: null
};

const input = { moveX: 0, moveY: 0, joyId: null, joyMax: 44, joyCX: 0, joyCY: 0 };
const KB = {};
const look = { id: null, x: 0, y: 0 };

/* ---------------- Three.js 오브젝트 ---------------- */
let renderer, scene, cam;
let roomsGroup = null, streetGroup = null, holeGroup = null;
let roomAmb = null, roomHemi = null, roomDir = null, sunLight = null, streetHemi = null, exitLight = null;
const lampPts = [];
let litMode = '';
let wallIM = null, lampIM = null, lampGlowIM = null, pillarSignGroup = null;
let floorMesh = null, ceilMesh = null;
let exitGroup = null, exitSignMat = null, exitGlowMat = null, exitBeaconMat = null, exitBeaconGlow = null;
const breakers = [];
let sunSprite = null;
let stalkerRoot = null, jumpFace = null, jumpHead = null, jumpLight = null, jumpTentacles = [], jumpHandL = null, jumpHandR = null, jumpMats = null;
let crackMesh = null, holeDisc = null, holeRim = null, holeRim2 = null, holeRimGroup = null, shaftMesh = null, debrisIM = null;
const debris = [];
let debrisT = 0;
let glowTex = null, wallTex = null, floorTex = null, ceilTex = null, hazardTex = null, exitSignTex = null, doorTex = null;
let crackTex = null, medallionTex = null, sideTex = null, roadTex = null, grassTex = null, facadeTex = null;
let sunGlowTex = null;

const COL = [];          // 콜라이더 {x1,z1,x2,z2,h,kind,y0,y1}
let sightBoxes = [];
const lampDefs = [];     // { x, z, c, r, mode(0=steady,1=flicker), seed, k, curK, idx }
const floorCells = {};   // 'c,r' -> 1
const cornerCells = {};

/* A* 작업용 */
const pathG = new Float32Array(GW * GH);
const pathF = new Float32Array(GW * GH);
const pathCame = new Int32Array(GW * GH);
const pathStamp = new Int32Array(GW * GH);
const pathClosed = new Uint8Array(GW * GH);
let pathEpoch = 0;
const gridBlocked = new Uint8Array(GW * GH);

/* 임시 객체 */
let _dQ = null, _dE = null, _dV = null, _dS = null, _dM = null, _dP = null, _lampC = null;

/* ---------------- 유틸 ---------------- */
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function damp(cur, tgt, k, dt) { return cur + (tgt - cur) * (1 - Math.exp(-k * dt)); }
function turnToward(cur, tgt, maxStep) {
  let d = tgt - cur;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  if (Math.abs(d) <= maxStep) return tgt;
  return cur + Math.sign(d) * maxStep;
}
function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function fmtTime(t) {
  const s = Math.max(0, Math.floor(t));
  const m = Math.floor(s / 60), ss = s % 60;
  return m + ':' + (ss < 10 ? '0' : '') + ss;
}
function vibrate(p) { try { if (S.vibrate && navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
function statHtml(pairs) {
  return pairs.map(function (p) { return '<div class="rs">' + p[0] + '<b>' + p[1] + '</b></div>'; }).join('');
}
function easeInOut(k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }
function hash2(a, b) { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177 | 0; return ((h ^ (h >> 16)) >>> 0) / 4294967296; }

/* =====================================================
   텍스처 (모두 캔버스 절차 생성)
   ===================================================== */
function makeTex(w, h, draw, rx, ry) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (rx || ry) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); }
  t.anisotropy = 2;
  return t;
}
function rnd(seedObj) { seedObj.s = (seedObj.s * 16807) % 2147483647; return (seedObj.s - 1) / 2147483646; }

function buildTextures() {
  glowTex = makeTex(128, 128, function (g) {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.26, 'rgba(255,255,255,0.6)');
    gr.addColorStop(0.62, 'rgba(255,255,255,0.16)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  });

  // 무광 흰 석고 벽패널 (세로 판 이음매 + 아래 몰딩/걸레받이 + 미세한 얼룩)
  wallTex = makeTex(256, 256, function (g, w, h) {
    const R = { s: 3771 };
    g.fillStyle = '#f2f2ed'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) {
      const x = rnd(R) * w, y = rnd(R) * h, r = 3 + rnd(R) * 22;
      const v = rnd(R) < 0.5 ? 255 : 214;
      g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v - 6) + ',' + (0.025 + rnd(R) * 0.035).toFixed(3) + ')';
      g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
    }
    // 아주 희미한 세로 얼룩 (물때)
    for (let i = 0; i < 9; i++) {
      const x = rnd(R) * w, ww = 4 + rnd(R) * 16, len = 40 + rnd(R) * 130;
      const gr = g.createLinearGradient(0, 0, 0, len);
      gr.addColorStop(0, 'rgba(150,148,138,0.07)'); gr.addColorStop(1, 'rgba(150,148,138,0)');
      g.fillStyle = gr; g.fillRect(x, 0, ww, len);
    }
    // 판 이음매 (1m 간격)
    g.fillStyle = 'rgba(150,152,148,0.5)';
    [85, 171].forEach(function (x) { g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(x + 2, 0, 1, h); g.fillStyle = 'rgba(150,152,148,0.5)'; });
    // 천장 접합부 그림자
    const top = g.createLinearGradient(0, 0, 0, 16); top.addColorStop(0, 'rgba(80,82,80,0.22)'); top.addColorStop(1, 'rgba(80,82,80,0)');
    g.fillStyle = top; g.fillRect(0, 0, w, 16);
    // 걸레받이(하단 12cm) + 그 위 때
    const bott = g.createLinearGradient(0, 214, 0, 243); bott.addColorStop(0, 'rgba(96,94,86,0)'); bott.addColorStop(1, 'rgba(96,94,86,0.2)');
    g.fillStyle = bott; g.fillRect(0, 214, w, 29);
    g.fillStyle = '#676b6d'; g.fillRect(0, 243, w, 13);
    g.fillStyle = '#8d9193'; g.fillRect(0, 243, w, 2);
    g.fillStyle = 'rgba(30,32,34,0.35)'; g.fillRect(0, 254, w, 2);
  });

  // 연회색 타일 바닥 (3m = 1.5m 타일 2×2)
  floorTex = makeTex(256, 256, function (g, w, h) {
    const R = { s: 913 };
    g.fillStyle = '#d7d8d5'; g.fillRect(0, 0, w, h);
    for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
      const sh = (rnd(R) - 0.5) * 10;
      g.fillStyle = 'rgb(' + Math.round(216 + sh) + ',' + Math.round(217 + sh) + ',' + Math.round(213 + sh) + ')';
      g.fillRect(tx * 128, ty * 128, 128, 128);
      // 유리처럼 살짝 번지는 반사
      const gr = g.createLinearGradient(tx * 128, ty * 128, tx * 128 + 128, ty * 128 + 128);
      gr.addColorStop(0, 'rgba(255,255,255,0.12)'); gr.addColorStop(0.45, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(120,124,124,0.07)');
      g.fillStyle = gr; g.fillRect(tx * 128, ty * 128, 128, 128);
    }
    for (let i = 0; i < 700; i++) {
      const x = rnd(R) * w, y = rnd(R) * h;
      g.fillStyle = rnd(R) < 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(120,122,120,0.11)';
      g.fillRect(x, y, 1 + rnd(R) * 2, 1 + rnd(R) * 2);
    }
    // 줄눈
    g.fillStyle = '#b1b3af';
    [0, 127, 128, 255].forEach(function (p) { g.fillRect(p, 0, 2, h); g.fillRect(0, p, w, 2); });
    g.fillStyle = 'rgba(255,255,255,0.35)';
    [2, 130].forEach(function (p) { g.fillRect(p, 0, 1, h); g.fillRect(0, p, w, 1); });
  });

  // 흰 격자 천장 (2×2 흡음재 패널 + 미세 구멍)
  ceilTex = makeTex(256, 256, function (g, w, h) {
    const R = { s: 5521 };
    g.fillStyle = '#e9e9e4'; g.fillRect(0, 0, w, h);
    for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(tx * 128 + 6, ty * 128 + 6, 116, 116);
      g.strokeStyle = 'rgba(140,141,136,0.5)'; g.lineWidth = 2; g.strokeRect(tx * 128 + 5, ty * 128 + 5, 118, 118);
    }
    g.fillStyle = 'rgba(150,151,146,0.6)';
    [0, 127, 128, 255].forEach(function (p) { g.fillRect(p, 0, 2, h); g.fillRect(0, p, w, 2); });
    for (let i = 0; i < 2400; i++) {
      const x = rnd(R) * w, y = rnd(R) * h;
      g.fillStyle = 'rgba(120,121,116,0.16)';
      g.fillRect(x, y, 1.5, 1.5);
    }
  });

  // 노랑/검정 경고 스트라이프
  hazardTex = makeTex(128, 32, function (g, w, h) {
    g.fillStyle = '#f0c22e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#17181a';
    for (let x = -32; x < w + 32; x += 28) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 14, 0); g.lineTo(x + 14 + 16, h); g.lineTo(x + 16, h); g.closePath(); g.fill();
    }
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, w, 2); g.fillRect(0, h - 2, w, 2);
  });

  // EXIT 표지 (흰 글씨 — 재질 color 로 빨강(잠김)/초록(열림) 틴트)
  exitSignTex = makeTex(512, 160, function (g, w, h) {
    g.fillStyle = '#101214'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#ffffff'; g.font = '900 112px Arial, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('EXIT', w / 2, h / 2 + 6);
    g.font = '800 22px Arial, sans-serif'; g.fillText('▲  비상구  ▲', w / 2, h - 22);
  });

  // 철문 도어 질감
  doorTex = makeTex(256, 384, function (g, w, h) {
    g.fillStyle = '#7e868a'; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0.16)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.16)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(30,34,38,0.6)'; g.lineWidth = 4; g.strokeRect(14, 14, w - 28, h - 28);
    g.strokeStyle = 'rgba(30,34,38,0.4)'; g.lineWidth = 3; g.strokeRect(14, 150, w - 28, 90);
    // 하단 경고 스트라이프
    g.fillStyle = '#f0c22e'; g.fillRect(12, h - 70, w - 24, 44);
    g.fillStyle = '#17181a';
    for (let x = -20; x < w + 20; x += 34) { g.beginPath(); g.moveTo(x, h - 70); g.lineTo(x + 17, h - 70); g.lineTo(x + 12, h - 26); g.lineTo(x - 5, h - 26); g.closePath(); g.fill(); }
    // 리벳
    g.fillStyle = 'rgba(40,44,48,0.75)';
    [[22, 22], [w - 22, 22], [22, h - 92], [w - 22, h - 92], [22, h / 2], [w - 22, h / 2]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 5, 0, 6.283); g.fill(); });
    g.fillStyle = 'rgba(40,44,48,0.55)'; g.font = '900 46px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('EXIT', w / 2, 106);
  });

  // 싱크홀 균열 데칼 (투명 배경 + 방사형 균열)
  crackTex = makeTex(256, 256, function (g, w, h) {
    const R = { s: 8887 };
    g.clearRect(0, 0, w, h);
    const cx = 128, cy = 128;
    const blot = g.createRadialGradient(cx, cy, 4, cx, cy, 70);
    blot.addColorStop(0, 'rgba(12,10,8,0.92)'); blot.addColorStop(0.55, 'rgba(28,24,20,0.55)'); blot.addColorStop(1, 'rgba(28,24,20,0)');
    g.fillStyle = blot; g.beginPath(); g.arc(cx, cy, 70, 0, 6.283); g.fill();
    for (let i = 0; i < 26; i++) {
      let a = (i / 26) * Math.PI * 2 + (rnd(R) - 0.5) * 0.2;
      let x = cx + Math.cos(a) * 12, y = cy + Math.sin(a) * 12;
      g.beginPath(); g.moveTo(x, y);
      const segs = 5 + Math.floor(rnd(R) * 4);
      let wd = 4.0;
      for (let s = 0; s < segs; s++) {
        a += (rnd(R) - 0.5) * 0.34;
        const len = 13 + rnd(R) * 16;
        x += Math.cos(a) * len; y += Math.sin(a) * len;
        g.lineTo(x, y);
        g.lineWidth = Math.max(1, wd); g.lineCap = 'round'; g.strokeStyle = 'rgba(16,14,12,0.88)'; g.stroke();
        wd *= 0.72;
        if (rnd(R) < 0.35) {
          const ba = a + (rnd(R) < 0.5 ? 1 : -1) * (0.5 + rnd(R) * 0.6);
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ba) * (8 + rnd(R) * 18), y + Math.sin(ba) * (8 + rnd(R) * 18)); g.lineWidth = Math.max(1, wd * 0.8); g.stroke();
        }
      }
    }
  });
  crackTex.wrapS = crackTex.wrapT = THREE.ClampToEdgeWrapping;

  // 중앙 아트리움 바닥 메달리온 ("A-1")
  medallionTex = makeTex(256, 256, function (g, w, h) {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(60,64,68,0.75)'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 112, 0, 6.283); g.stroke();
    g.strokeStyle = 'rgba(60,64,68,0.45)'; g.lineWidth = 3; g.beginPath(); g.arc(128, 128, 96, 0, 6.283); g.stroke();
    g.fillStyle = 'rgba(44,48,52,0.82)'; g.font = '900 92px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('A-1', 128, 118);
    g.font = '800 24px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'; g.fillText('CENTRAL HALL', 128, 180);
  });

  sideTex = makeTex(256, 256, function (g, w, h) {
    const R = { s: 3311 };
    g.fillStyle = '#cfc9bc'; g.fillRect(0, 0, w, h);
    for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
      const sh = (rnd(R) - 0.5) * 14;
      g.fillStyle = 'rgb(' + Math.round(205 + sh) + ',' + Math.round(199 + sh) + ',' + Math.round(186 + sh) + ')';
      g.fillRect(tx * 128, ty * 128, 128, 128);
    }
    for (let i = 0; i < 800; i++) { g.fillStyle = rnd(R) < 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(90,86,76,0.12)'; g.fillRect(rnd(R) * w, rnd(R) * h, 1.5, 1.5); }
    g.fillStyle = '#a29b8c'; [0, 127, 128, 255].forEach(function (p) { g.fillRect(p, 0, 3, h); g.fillRect(0, p, w, 3); });
  });
  roadTex = makeTex(256, 256, function (g, w, h) {
    const R = { s: 6611 };
    g.fillStyle = '#4b4e53'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      const v = 60 + Math.floor(rnd(R) * 50);
      g.fillStyle = 'rgba(' + v + ',' + (v + 2) + ',' + (v + 5) + ',' + (0.2 + rnd(R) * 0.3).toFixed(2) + ')';
      g.fillRect(rnd(R) * w, rnd(R) * h, 1 + rnd(R) * 2.5, 1 + rnd(R) * 2.5);
    }
    for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(30,32,36,0.4)'; g.lineWidth = 1.5; g.beginPath(); const x = rnd(R) * w, y = rnd(R) * h; g.moveTo(x, y); g.lineTo(x + (rnd(R) - 0.5) * 90, y + (rnd(R) - 0.5) * 90); g.stroke(); }
  });
  grassTex = makeTex(128, 128, function (g, w, h) {
    const R = { s: 2203 };
    g.fillStyle = '#8ea65c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const k = rnd(R);
      g.fillStyle = k < 0.35 ? 'rgba(60,86,40,0.5)' : k < 0.7 ? 'rgba(160,186,104,0.55)' : 'rgba(108,130,70,0.5)';
      g.fillRect(rnd(R) * w, rnd(R) * h, 1.5, 3 + rnd(R) * 3);
    }
  });

  // 건물 외벽 (흰 회벽 + 창문 4×4) — instanceColor 로 건물 색을 입힌다
  facadeTex = makeTex(256, 256, function (g, w, h) {
    g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(160,154,140,0.35)';
    for (let i = 0; i < 4; i++) g.fillRect(0, i * 64 + 60, w, 2);
    for (let ry = 0; ry < 4; ry++) for (let cx = 0; cx < 4; cx++) {
      const x = cx * 64 + 12, y = ry * 64 + 16, ww = 40, wh = 34;
      g.fillStyle = '#c9c5bb'; g.fillRect(x - 3, y - 3, ww + 6, wh + 6);
      const gr = g.createLinearGradient(x, y, x + ww, y + wh);
      gr.addColorStop(0, '#7fa8cc'); gr.addColorStop(0.5, '#b9d8ee'); gr.addColorStop(1, '#6e94b8');
      g.fillStyle = gr; g.fillRect(x, y, ww, wh);
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + ww * 0.55, y); g.lineTo(x + ww * 0.2, y + wh); g.lineTo(x, y + wh); g.closePath(); g.fill();
      g.fillStyle = '#5d646b'; g.fillRect(x + ww / 2 - 1, y, 2, wh);
    }
  });

  sunGlowTex = makeTex(128, 128, function (g) {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,252,238,1)'); gr.addColorStop(0.18, 'rgba(255,246,214,0.95)');
    gr.addColorStop(0.42, 'rgba(255,236,180,0.34)'); gr.addColorStop(1, 'rgba(255,230,170,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  });
}

/* ---------- 글자 판(표지판) 텍스처 ---------- */
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}
function makeSectorSignTex(code, name) {
  return makeTex(512, 256, function (g, w, h) {
    g.fillStyle = '#15171a'; roundRect(g, 0, 0, w, h, 18); g.fill();
    g.strokeStyle = '#eceee8'; g.lineWidth = 8; roundRect(g, 10, 10, w - 20, h - 20, 12); g.stroke();
    g.fillStyle = '#f6f7f4'; g.font = '900 132px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(code, w / 2, 104);
    g.fillStyle = '#ffd75e'; g.font = '800 44px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    g.fillText(name, w / 2, 208);
  });
}
function makeArrowSignTex(text) {
  return makeTex(768, 160, function (g, w, h) {
    g.fillStyle = '#15171a'; roundRect(g, 0, 0, w, h, 20); g.fill();
    g.strokeStyle = '#e9ebe5'; g.lineWidth = 6; roundRect(g, 8, 8, w - 16, h - 16, 14); g.stroke();
    g.fillStyle = '#f7f8f5'; g.font = '900 74px "Apple SD Gothic Neo", "Noto Sans KR", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 4);
  });
}
function makePanelLabelTex(text) {
  return makeTex(384, 96, function (g, w, h) {
    g.fillStyle = '#1b1f21'; roundRect(g, 0, 0, w, h, 10); g.fill();
    g.strokeStyle = 'rgba(240,240,230,0.55)'; g.lineWidth = 3; roundRect(g, 5, 5, w - 10, h - 10, 7); g.stroke();
    g.fillStyle = '#ffd75e';
    g.beginPath(); g.moveTo(40, 14); g.lineTo(78, 14); g.lineTo(58, 44); g.lineTo(80, 44); g.lineTo(40, 84); g.lineTo(52, 52); g.lineTo(28, 52); g.closePath(); g.fill();
    g.fillStyle = '#f3f4f0'; g.font = '900 46px "Apple SD Gothic Neo", "Noto Sans KR", Arial, sans-serif';
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(text, 96, h / 2 + 3);
  });
}
function makeSignPlane(tex, w, h, doubleSided) {
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: false, toneMapped: false });
  if (doubleSided) mat.side = THREE.DoubleSide;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  return m;
}

/* =====================================================
   지오메트리 병합 유틸 (1편 그대로)
   ===================================================== */
function mergeGeoms(parts) {
  let total = 0;
  const prepared = [];
  for (let i = 0; i < parts.length; i++) {
    const src = parts[i].geo;
    const g = src.index ? src.toNonIndexed() : src.clone();
    g.applyMatrix4(parts[i].mat);
    prepared.push(g); total += g.attributes.position.count;
  }
  const pos = new Float32Array(total * 3), nrm = new Float32Array(total * 3), uv = new Float32Array(total * 2);
  let o = 0;
  for (let i = 0; i < prepared.length; i++) {
    const g = prepared[i], n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nrm.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += n;
  }
  for (let i = 0; i < prepared.length; i++) prepared[i].dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}
// 그룹의 직계 Mesh 자식(하위 Group은 그대로 둠)을 재질별로 병합 — 애니메이션 피벗을 깨지 않는다
function compactGroup(group) {
  if (!group) return;
  const byMat = new Map();
  const ch = group.children;
  for (let i = 0; i < ch.length; i++) {
    const c = ch[i];
    if (c.isMesh && !c.isInstancedMesh && c.children.length === 0) {
      c.updateMatrix();
      let list = byMat.get(c.material);
      if (!list) { list = []; byMat.set(c.material, list); }
      list.push({ mesh: c, geo: c.geometry, mat: c.matrix.clone() });
    }
  }
  byMat.forEach(function (list, mat) {
    if (list.length < 2) return;
    for (let i = 0; i < list.length; i++) group.remove(list[i].mesh);
    group.add(new THREE.Mesh(mergeGeoms(list), mat));
  });
}
// group 아래 모든 Mesh(하위 Group 포함)를 재질별로 병합 — 내부에 움직이는 그룹이 없을 때만 사용(손·발톱·꼬리 등)
function mergeStaticSubtree(group) {
  if (!group) return;
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const byMat = new Map(), list = [];
  group.traverse(function (o) { if (o.isMesh && !o.isInstancedMesh) list.push(o); });
  if (list.length < 2) return;
  for (let i = 0; i < list.length; i++) {
    const o = list[i];
    const rel = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    let arr = byMat.get(o.material);
    if (!arr) { arr = []; byMat.set(o.material, arr); }
    arr.push({ geo: o.geometry, mat: rel });
  }
  for (let j = 0; j < list.length; j++) { if (list[j].parent) list[j].parent.remove(list[j]); }
  const empty = [];
  group.traverse(function (o) { if (o !== group && o.isGroup && o.children.length === 0) empty.push(o); });
  for (let k = 0; k < empty.length; k++) { if (empty[k].parent) empty[k].parent.remove(empty[k]); }
  byMat.forEach(function (arr, mat) { group.add(new THREE.Mesh(mergeGeoms(arr), mat)); });
}
function detachObj(o) { if (o && o.parent) o.parent.remove(o); }

/* =====================================================
   괴물 3D 모델 — 1편(저사양 호러)의 괴물을 그대로 이식
   굽은 등 · 얼굴 촉수 · 긴 팔과 갈고리 손 · 역관절 다리 · 거대한 C자 꼬리
   ===================================================== */
function _vec(x, y, z) { return new THREE.Vector3(x, y, z); }

function limbSeg(a, b, r1, r2, mat, radial) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length() || 0.001;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, len, radial || 7, 1, false), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}
function jointBall(p, r, mat) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), mat);
  m.position.copy(p); return m;
}
// 곡선 꼬리·촉수용 가변 반경 튜브 (한 메시, 끝으로 갈수록 가늘게)
function taperedTube(points, radiusFn, tubular, radial, mat) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
  const pos = [], nrm = [], uv = [], idx = [];
  const P = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), Bv = new THREE.Vector3(), V = new THREE.Vector3();
  const prevN = new THREE.Vector3(), prevT = new THREE.Vector3(), axis = new THREE.Vector3();
  let havePrev = false;
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    const tt = Math.min(1, Math.max(0, t));
    curve.getPointAt(tt, P);
    const ts = Math.min(0.9995, Math.max(0.0005, tt));
    curve.getTangentAt(ts, T);
    if (T.lengthSq() < 1e-10) T.set(0, 1, 0);
    T.normalize();
    if (!havePrev) {
      const up = Math.abs(T.y) < 0.9 ? _vec(0, 1, 0) : _vec(1, 0, 0);
      prevN.crossVectors(T, up);
      if (prevN.lengthSq() < 1e-8) prevN.set(1, 0, 0);
      prevN.normalize();
      prevT.copy(T); havePrev = true;
    } else {
      axis.crossVectors(prevT, T);
      if (axis.lengthSq() > 1e-10) {
        axis.normalize();
        const ang = Math.acos(Math.min(1, Math.max(-1, prevT.dot(T))));
        prevN.applyAxisAngle(axis, ang);
      }
      prevN.addScaledVector(T, -prevN.dot(T));
      if (prevN.lengthSq() < 1e-8) {
        const up = Math.abs(T.y) < 0.9 ? _vec(0, 1, 0) : _vec(1, 0, 0);
        prevN.crossVectors(T, up);
      }
      prevN.normalize();
      prevT.copy(T);
    }
    Bv.crossVectors(T, prevN).normalize();
    const r = radiusFn(t);
    for (let j = 0; j <= radial; j++) {
      const v = j / radial * Math.PI * 2;
      const sin = Math.sin(v), cos = -Math.cos(v);
      N.copy(prevN).multiplyScalar(cos).addScaledVector(Bv, sin);
      V.copy(P).addScaledVector(N, r);
      pos.push(V.x, V.y, V.z); nrm.push(N.x, N.y, N.z); uv.push(t, j / radial);
    }
  }
  for (let i = 1; i <= tubular; i++) {
    for (let j = 1; j <= radial; j++) {
      const a = (radial + 1) * (i - 1) + (j - 1);
      const b = (radial + 1) * i + (j - 1);
      const c = (radial + 1) * i + j;
      const d = (radial + 1) * (i - 1) + j;
      idx.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return { mesh: new THREE.Mesh(geo, mat), curve: curve };
}
// 굽은 갈고리 발톱 (아래로 내려가 앞쪽으로 말림)
function makeClaw(len, r, mat) {
  const g = new THREE.Group();
  const p0 = _vec(0, 0, 0);
  const p1 = _vec(0, -len * 0.46, -len * 0.10);
  const p2 = _vec(0, -len * 0.80, -len * 0.42);
  const p3 = _vec(0, -len * 0.97, -len * 0.80);
  g.add(limbSeg(p0, p1, r, r * 0.62, mat, 5));
  g.add(limbSeg(p1, p2, r * 0.62, r * 0.34, mat, 5));
  g.add(limbSeg(p2, p3, r * 0.34, 0.004, mat, 5));
  mergeStaticSubtree(g);
  return g;
}
// 갈고리 손톱 달린 큰 손 (원점이 손목, 손끝은 -Z/아래)
function makeClawHand(mat, M) {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.082, 9, 7), mat);
  palm.scale.set(0.86, 0.62, 1.12); palm.position.set(0, -0.02, -0.065); hand.add(palm);
  const cxs = [-0.06, -0.021, 0.021, 0.06];
  const lens = [0.19, 0.235, 0.24, 0.2];
  for (let i = 0; i < 4; i++) {
    const c = makeClaw(lens[i], 0.019, M.claw);
    c.position.set(cxs[i], -0.035, -0.135);
    c.rotation.set(-0.22 - (i === 1 || i === 2 ? 0.12 : 0), 0, cxs[i] * -1.6);
    hand.add(c);
  }
  const th = makeClaw(0.15, 0.017, M.claw);
  th.position.set(-0.075, -0.02, -0.035); th.rotation.set(-0.4, 0.7, 0.5);
  hand.add(th);
  mergeStaticSubtree(hand);
  return hand;
}
function makeMonsterMats() {
  return {
    body: new THREE.MeshStandardMaterial({ color: 0x1d1b20, roughness: 0.93, metalness: 0.02 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x09080b, roughness: 1.0, metalness: 0.0 }),
    bone: new THREE.MeshStandardMaterial({ color: 0x4f4841, roughness: 0.86, metalness: 0.03 }),
    ridge: new THREE.MeshStandardMaterial({ color: 0x342f2b, roughness: 0.9, metalness: 0.02 }),
    claw: new THREE.MeshStandardMaterial({ color: 0x958b81, roughness: 0.55, metalness: 0.06 }),
    eye: new THREE.MeshBasicMaterial({ color: 0xe9c3b4, fog: false }),
    eyeHalo: new THREE.MeshBasicMaterial({ color: 0xb4685a, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  };
}
// 머리 + 턱 + 촉수 다발 + 흐릿한 창백한 안광 (원점이 머리 중심, 얼굴은 -Z)
function makeMonsterHead(M, opts) {
  opts = opts || {};
  const headG = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 11), M.body);
  skull.scale.set(1.06, 0.95, 1.14); skull.position.set(0, 0.03, 0.01); headG.add(skull);
  const brow = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), M.ridge);
  brow.scale.set(1.1, 0.52, 0.9); brow.position.set(0, 0.135, -0.055); brow.rotation.x = 0.42; headG.add(brow);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 9), M.dark);
  face.scale.set(0.88, 0.92, 0.58); face.position.set(0, -0.01, -0.15); headG.add(face);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 8), M.ridge);
  jaw.scale.set(0.86, 0.52, 0.9); jaw.position.set(0, -0.135, -0.07); headG.add(jaw);
  [-0.085, 0, 0.085].forEach(function (sx, i) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.026, i === 1 ? 0.13 : 0.1, 5), M.bone);
    sp.position.set(sx, 0.2, 0.05 + (i === 1 ? -0.03 : 0.02)); sp.rotation.x = -0.75; headG.add(sp);
  });
  const eyeR = opts.eyeR || 0.021;
  const eyX = 0.066, eyY = 0.012, eyZ = -0.24;
  const esx = opts.slit ? 1.7 : 1.25, esy = opts.slit ? 0.5 : 0.8;
  [-eyX, eyX].forEach(function (ex) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 8, 7), M.eye);
    e.position.set(ex, eyY, eyZ); e.scale.set(esx, esy, 0.7); e.rotation.z = (ex < 0 ? -1 : 1) * (opts.slit ? 0.28 : 0); headG.add(e);
    const h = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 2.5, 8, 6), M.eyeHalo);
    h.position.set(ex, eyY, eyZ + 0.006); h.scale.set(esx * 0.8, esy * 0.9, 1); headG.add(h);
  });
  const tentacles = [];
  const roots = [
    [-0.13, -0.10, -0.075], [-0.095, -0.13, -0.14], [-0.06, -0.15, -0.12], [-0.02, -0.165, -0.17],
    [0.025, -0.16, -0.16], [0.065, -0.15, -0.115], [0.10, -0.125, -0.14], [0.135, -0.095, -0.07]
  ];
  const tLen = [0.82, 1.05, 0.95, 1.1, 0.9, 1.02, 0.88, 0.78];
  for (let i = 0; i < roots.length; i++) {
    const r = roots[i], len = tLen[i] * (opts.tentScale || 1);
    const g = new THREE.Group(); g.position.set(r[0], r[1], r[2]); headG.add(g);
    const sw = (i - 3.5) * 0.02, ph = i * 1.37;
    const pts = [
      _vec(0, 0, 0),
      _vec(sw * 0.6, -len * 0.3, -0.025 + Math.sin(ph) * 0.02),
      _vec(sw * 1.4 + Math.sin(ph) * 0.035, -len * 0.62, -0.05 + Math.cos(ph) * 0.035),
      _vec(sw * 2.0 + Math.sin(ph + 1) * 0.05, -len * 0.86, -0.03 + Math.cos(ph + 1) * 0.04),
      _vec(sw * 2.2 + Math.sin(ph + 2) * 0.04, -len, -0.08 + Math.cos(ph + 2) * 0.04)
    ];
    const tb = taperedTube(pts, function (t) { return 0.019 * Math.pow(Math.max(0, 1 - t), 0.85) + 0.0038; }, 10, 5, M.body);
    g.add(tb.mesh);
    tentacles.push({ g: g, ph: ph, rx: (i % 2 ? 0.05 : -0.04) });
  }
  return { group: headG, tentacles: tentacles };
}

function buildStalker() {
  const M = makeMonsterMats();
  stalkerRoot = new THREE.Group();
  const body = new THREE.Group(); stalkerRoot.add(body); stalker.body = body;

  const upper = new THREE.Group(); upper.position.set(0, 1.02, 0.38); body.add(upper); stalker.upper = upper;
  const inner = new THREE.Group(); inner.position.set(0, -1.02, -0.38); upper.add(inner);

  // ---- 몸통·골반·흉곽 (앞으로 깊게 굽은 자세, 등 꼭대기 ~1.9m) ----
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 9), M.body);
  pelvis.scale.set(1.0, 1.05, 1.15); pelvis.position.set(0, 1.04, 0.42); inner.add(pelvis);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 9), M.body);
  belly.scale.set(1.0, 1.32, 1.25); belly.position.set(0, 1.27, 0.16); inner.add(belly);
  const ribcage = new THREE.Mesh(new THREE.SphereGeometry(0.33, 14, 10), M.body);
  ribcage.scale.set(1.0, 1.06, 1.36); ribcage.position.set(0, 1.57, -0.18); ribcage.rotation.x = -0.38; inner.add(ribcage);
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 9), M.body);
  hump.scale.set(1.0, 0.74, 1.26); hump.position.set(0, 1.80, -0.08); inner.add(hump);
  [-1, 1].forEach(function (sx) {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), M.body);
    sh.scale.set(1.0, 0.92, 1.15); sh.position.set(sx * 0.27, 1.60, -0.34); inner.add(sh);
  });
  inner.add(limbSeg(_vec(0, 1.64, -0.42), _vec(0, 1.47, -0.62), 0.125, 0.105, M.body, 8));
  inner.add(jointBall(_vec(0, 1.50, -0.58), 0.115, M.body));

  // ---- 갈비뼈·뼈마디 질감 ----
  const ribZ = [-0.42, -0.30, -0.18, -0.06, 0.06];
  const ribYT = [1.62, 1.70, 1.72, 1.68, 1.58];
  const ribYB = [1.37, 1.37, 1.36, 1.35, 1.32];
  for (let i = 0; i < ribZ.length; i++) {
    [-1, 1].forEach(function (sx) {
      inner.add(limbSeg(
        _vec(sx * 0.075, ribYT[i], ribZ[i] - 0.02),
        _vec(sx * 0.302, ribYB[i], ribZ[i] + 0.05),
        0.016, 0.011, i % 2 ? M.bone : M.ridge, 5
      ));
    });
  }
  inner.add(limbSeg(_vec(0, 1.74, -0.42), _vec(0, 1.77, 0.02), 0.028, 0.02, M.bone, 6));

  // ---- 굽은 등줄기 가시·강모 줄 ----
  const spineCurve = new THREE.CatmullRomCurve3([
    _vec(0, 1.63, -0.50), _vec(0, 1.84, -0.28), _vec(0, 1.96, 0.02),
    _vec(0, 1.86, 0.24), _vec(0, 1.52, 0.42), _vec(0, 1.16, 0.50)
  ], false, 'catmullrom', 0.5);
  const centerPt = _vec(0, 1.22, 0.02);
  for (let i = 0; i < 13; i++) {
    const t = 0.04 + (i / 12) * 0.92;
    const P = spineCurve.getPointAt(t), T = spineCurve.getTangentAt(t);
    const out = new THREE.Vector3().subVectors(P, centerPt).normalize();
    out.addScaledVector(T, -0.25).normalize();
    const h = 0.2 + 0.075 * Math.sin(i * 1.9 + 0.5) + (i % 3 === 0 ? 0.03 : 0);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.034, h, 5), i % 2 ? M.bone : M.ridge);
    sp.position.copy(P).addScaledVector(out, h * 0.38);
    sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), out);
    inner.add(sp);
  }
  for (let i = 0; i < 14; i++) {
    const t = 0.05 + (i / 13) * 0.9;
    const P = spineCurve.getPointAt(t);
    const out = new THREE.Vector3().subVectors(P, centerPt).normalize();
    out.x += (i % 2 ? 0.35 : -0.35); out.z += 0.55; out.normalize();
    const h = 0.16 + 0.1 * Math.abs(Math.sin(i * 2.3));
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.011, h, 4), M.ridge);
    b.position.copy(P).addScaledVector(out, h * 0.45);
    b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), out);
    inner.add(b);
  }

  // ---- 머리 ----
  const hd = makeMonsterHead(M, { tentScale: 1.0 });
  const headG = hd.group; headG.position.set(0, 1.42, -0.72); inner.add(headG);
  stalker.head = headG; stalker.tentacles = hd.tentacles;
  stalker.eyeHaloMat = M.eyeHalo;
  stalker.mats = M;

  // ---- 아주 길고 가느다란 양팔 ----
  function makeArm(sx) {
    const pv = new THREE.Group(); pv.position.set(sx * 0.27, 1.60, -0.34); inner.add(pv);
    const elbow = _vec(sx * 0.06, -0.72, -0.20);
    const wrist = _vec(sx * 0.02, -1.44, -0.44);
    pv.add(jointBall(_vec(0, 0, 0), 0.09, M.body));
    pv.add(limbSeg(_vec(0, 0, 0), elbow, 0.072, 0.05, M.body, 7));
    pv.add(jointBall(elbow, 0.058, M.body));
    pv.add(limbSeg(elbow, wrist, 0.048, 0.034, M.body, 6));
    pv.add(jointBall(wrist, 0.04, M.body));
    const hand = makeClawHand(M.body, M); hand.position.copy(wrist); pv.add(hand);
    return pv;
  }
  stalker.armL = makeArm(-1); stalker.armR = makeArm(1);

  // ---- 역관절(디지티그레이드) 뒷다리 ----
  function makeLeg(sx) {
    const pv = new THREE.Group(); pv.position.set(sx * 0.17, 1.06, 0.40); body.add(pv);
    const kneeL = _vec(sx * 0.02, -0.46, -0.34);
    const hockL = _vec(sx * 0.02, -0.76, 0.06);
    const footL = _vec(sx * 0.02, -1.005, -0.12);
    pv.add(jointBall(_vec(0, 0, 0), 0.105, M.body));
    pv.add(limbSeg(_vec(0, 0, 0), kneeL, 0.098, 0.06, M.body, 7));
    const kneeG = new THREE.Group(); kneeG.position.copy(kneeL); pv.add(kneeG);
    kneeG.add(jointBall(_vec(0, 0, 0), 0.064, M.body));
    kneeG.add(limbSeg(_vec(0, 0, 0), hockL, 0.056, 0.037, M.body, 6));
    kneeG.add(jointBall(hockL, 0.045, M.body));
    kneeG.add(limbSeg(hockL, footL, 0.04, 0.033, M.body, 6));
    const footG = new THREE.Group(); footG.position.copy(footL); kneeG.add(footG);
    footG.add(jointBall(_vec(0, 0, 0), 0.044, M.body));
    [-0.045, 0, 0.045].forEach(function (tx, i) {
      const toe = makeClaw(i === 1 ? 0.15 : 0.125, 0.016, M.claw);
      toe.position.set(tx, 0.0, -0.015); toe.rotation.x = 1.28; footG.add(toe);
    });
    pv.userData.kneeG = kneeG; pv.userData.footG = footG;
    return pv;
  }
  stalker.legL = makeLeg(-1); stalker.legR = makeLeg(1);
  stalker.kneeL = stalker.legL.userData.kneeG; stalker.kneeR = stalker.legR.userData.kneeG;
  mergeStaticSubtree(stalker.kneeL); mergeStaticSubtree(stalker.kneeR);
  compactGroup(stalker.legL); compactGroup(stalker.legR);
  mergeStaticSubtree(stalker.armL); mergeStaticSubtree(stalker.armR);

  // ---- 거대한 채찍 꼬리 (꼭대기 ~2.72m < 천장 3.1m) ----
  const tailG = new THREE.Group(); tailG.position.set(0, 1.02, 0.48); body.add(tailG); stalker.tailG = tailG;
  const tailPts = [
    _vec(0, 0.03, 0.0), _vec(0, -0.24, 0.34), _vec(0, -0.62, 0.58), _vec(0, -0.86, 0.78),
    _vec(0.02, -0.58, 1.05), _vec(0.03, 0.02, 1.17), _vec(0.02, 0.82, 1.06), _vec(0.0, 1.42, 0.70),
    _vec(0.0, 1.70, 0.18), _vec(0.0, 1.65, -0.34), _vec(-0.02, 1.39, -0.84), _vec(-0.05, 1.17, -1.16)
  ];
  const tailR = function (t) {
    if (t < 0.12) return 0.096 - t * 0.16;
    if (t < 0.7) return 0.077 - (t - 0.12) * 0.036;
    return 0.056 * Math.pow(Math.max(0, 1 - (t - 0.7) / 0.3), 1.15) + 0.006;
  };
  const tail = taperedTube(tailPts, tailR, 56, 8, M.body);
  tailG.add(tail.mesh);
  const tailCurve = tail.curve;
  const xAxis = _vec(1, 0, 0);
  [0.055, 0.13, 0.22, 0.33, 0.44, 0.55, 0.66, 0.76].forEach(function (t, i) {
    const P = tailCurve.getPointAt(t), T = tailCurve.getTangentAt(t).normalize();
    const rr = tailR(t) * 1.04 + 0.004;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.012, 5, 10), i % 2 ? M.bone : M.ridge);
    ring.position.copy(P);
    ring.quaternion.setFromUnitVectors(_vec(0, 0, 1), T);
    tailG.add(ring);
  });
  [0.09, 0.17, 0.27, 0.38, 0.49, 0.60, 0.71, 0.81, 0.89].forEach(function (t, i) {
    const P = tailCurve.getPointAt(t), T = tailCurve.getTangentAt(t).normalize();
    const out = new THREE.Vector3().crossVectors(xAxis, T).normalize();
    out.addScaledVector(T, 0.35).normalize();
    const h = 0.075 + 0.045 * Math.abs(Math.sin(i * 1.7));
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.022, h, 5), i % 2 ? M.bone : M.ridge);
    sp.position.copy(P).addScaledVector(out, tailR(t) * 0.85 + h * 0.3);
    sp.quaternion.setFromUnitVectors(_vec(0, 1, 0), out);
    tailG.add(sp);
  });

  compactGroup(inner); compactGroup(headG);
  mergeStaticSubtree(tailG);
  roomsGroup.add(stalkerRoot);
  stalker.model = stalkerRoot;
  stalkerRoot.position.set(stalker.x, 0, stalker.z);
  stalkerRoot.rotation.y = stalker.yaw;
}

function animStalker() {
  const st = stalker;
  if (!stalkerRoot || !stalkerRoot.visible) return;
  stalkerRoot.position.set(st.x, 0, st.z);
  stalkerRoot.rotation.y = st.yaw;
  const t = S.time;
  const chase = st.state === 'chase' || st.state === 'noticed';
  const moving = st.moving;
  const sp = st.phase;
  const sw = moving ? Math.sin(sp) : 0;
  const amp = chase ? 0.8 : 0.5;
  if (st.legL) {
    st.legL.rotation.x = sw * amp;
    st.legR.rotation.x = -sw * amp;
    if (st.kneeL) st.kneeL.rotation.x = -Math.max(0, Math.cos(sp)) * (chase ? 0.55 : 0.32) * (moving ? 1 : 0);
    if (st.kneeR) st.kneeR.rotation.x = -Math.max(0, -Math.cos(sp)) * (chase ? 0.55 : 0.32) * (moving ? 1 : 0);
  }
  const bob = moving ? Math.abs(Math.sin(sp)) * (chase ? 0.075 : 0.04) : Math.sin(t * 1.25) * 0.014;
  if (st.upper) {
    st.upper.position.y = 1.02 + bob;
    st.upper.rotation.x = (chase ? -0.11 : -0.025) + (moving ? Math.sin(sp * 2) * 0.03 : Math.sin(t * 1.1) * 0.012);
    st.upper.rotation.y = moving ? Math.sin(sp) * (chase ? 0.1 : 0.06) : Math.sin(t * 0.6) * 0.03;
    st.upper.rotation.z = moving ? Math.sin(sp) * 0.035 : Math.sin(t * 0.9) * 0.015;
  }
  if (st.head) {
    if (chase) {
      st.head.rotation.x = -0.16 + Math.sin(sp * 2) * 0.06;
      st.head.rotation.y = Math.sin(t * 2.2) * 0.1;
      st.head.rotation.z = Math.sin(sp * 3) * 0.08;
    } else {
      st.head.rotation.x = 0.06 + Math.sin(t * 1.3) * 0.05;
      st.head.rotation.y = (st.waitT > 0 ? Math.sin(t * 0.9) * 0.45 : Math.sin(t * 0.5) * 0.2);
      st.head.rotation.z = Math.sin(t * 0.8) * 0.06;
    }
  }
  if (st.armL) {
    if (chase) {
      const swipe = Math.sin(sp * 2);
      st.armL.rotation.x = 0.95 + swipe * 0.28;
      st.armR.rotation.x = 0.95 - swipe * 0.28;
      st.armL.rotation.z = -0.26 + swipe * 0.12;
      st.armR.rotation.z = 0.26 - swipe * 0.12;
      st.armL.rotation.y = -0.12; st.armR.rotation.y = 0.12;
    } else {
      st.armL.rotation.x = sw * 0.4 + 0.04;
      st.armR.rotation.x = -sw * 0.4 + 0.04;
      st.armL.rotation.z = -0.04 + Math.sin(t * 1.4) * 0.03;
      st.armR.rotation.z = 0.04 - Math.sin(t * 1.4) * 0.03;
      st.armL.rotation.y = 0; st.armR.rotation.y = 0;
    }
  }
  if (st.tailG) {
    if (chase) {
      st.tailG.rotation.z = Math.sin(sp * 1.7) * 0.14 + Math.sin(t * 8.5) * 0.05;
      st.tailG.rotation.y = Math.sin(sp * 1.3 + 0.6) * 0.12;
      st.tailG.rotation.x = Math.sin(t * 6.0) * 0.04;
    } else {
      st.tailG.rotation.z = Math.sin(t * 1.15) * 0.055;
      st.tailG.rotation.y = Math.sin(t * 0.85 + 0.5) * 0.05;
      st.tailG.rotation.x = Math.sin(t * 1.6) * 0.02;
    }
  }
  for (let i = 0; i < st.tentacles.length; i++) {
    const tn = st.tentacles[i];
    const k = chase ? 2.6 : 1.0;
    tn.g.rotation.x = tn.rx + Math.sin(t * (1.8 + i * 0.13) * k + tn.ph) * (chase ? 0.17 : 0.07);
    tn.g.rotation.z = Math.sin(t * (1.5 + i * 0.11) * k + tn.ph * 1.7) * (chase ? 0.15 : 0.06);
  }
  if (st.eyeHaloMat) st.eyeHaloMat.opacity = 0.2 + 0.08 * Math.sin(t * 2.3);
  st.moving = false;
}

/* ---------------- 점프스케어 얼굴(1편 그대로) ---------------- */
function buildJumpFace() {
  jumpMats = makeMonsterMats();
  jumpMats.body.color.setHex(0x19171c); jumpMats.bone.color.setHex(0x3e3833); jumpMats.ridge.color.setHex(0x2a2622); jumpMats.claw.color.setHex(0x7d746a);
  jumpMats.eye.color.setHex(0xcf9f8e);
  jumpMats.eyeHalo.opacity = 0.28;
  jumpFace = new THREE.Group();
  jumpFace.position.set(0, -0.42, -1.30);
  jumpFace.visible = false;
  cam.add(jumpFace);
  const hd = makeMonsterHead(jumpMats, { tentScale: 1.05, eyeR: 0.0145, slit: true });
  jumpHead = hd.group;
  jumpHead.rotation.y = Math.PI;
  jumpHead.position.set(0, 0.02, 0);
  jumpFace.add(jumpHead);
  jumpTentacles = hd.tentacles;
  const neck = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), jumpMats.body);
  neck.scale.set(1.6, 1.0, 0.9); neck.position.set(0, -0.34, -0.34); jumpFace.add(neck);
  function makeJumpHand(sx) {
    const g = new THREE.Group();
    g.add(limbSeg(_vec(sx * 0.95, -0.95, -0.55), _vec(sx * 0.45, -0.42, -0.02), 0.085, 0.055, jumpMats.body, 7));
    const hand = makeClawHand(jumpMats.body, jumpMats);
    hand.position.set(sx * 0.45, -0.42, -0.02);
    hand.rotation.set(-1.35, 0, sx * 0.35);
    hand.scale.setScalar(1.5);
    g.add(hand);
    mergeStaticSubtree(g);
    return g;
  }
  jumpHandL = makeJumpHand(-1); jumpHandR = makeJumpHand(1);
  jumpFace.add(jumpHandL); jumpFace.add(jumpHandR);
  jumpLight = new THREE.PointLight(0xd8e2ff, 0, 4.5, 1.5);
  jumpLight.position.set(0, 0.2, 0.08);
  jumpLight.visible = false;
  cam.add(jumpLight);
}

/* =====================================================
   충돌 · 시야 · A*
   ===================================================== */
const _colOut = { x: 0, z: 0 };
function resolveCollision(x, z, r) {
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < COL.length; i++) {
      const c = COL[i];
      if (c.off) continue;
      const cx = clamp(x, c.x1, c.x2), cz = clamp(z, c.z1, c.z2);
      let dx = x - cx, dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        x = cx + dx / d * r; z = cz + dz / d * r;
      } else {
        const l = x - c.x1, rr = c.x2 - x, t = z - c.z1, b = c.z2 - z;
        const m = Math.min(l, rr, t, b);
        if (m === l) x = c.x1 - r; else if (m === rr) x = c.x2 + r;
        else if (m === t) z = c.z1 - r; else z = c.z2 + r;
      }
    }
  }
  x = clamp(x, 0.35 + r * 0.2, W - 0.35 - r * 0.2);
  z = clamp(z, 0.35 + r * 0.2, D - 0.35 - r * 0.2);
  _colOut.x = x; _colOut.z = z;
  return _colOut;
}

function spotFree(x, z, pad) {
  if (x < 0.5 + pad || z < 0.5 + pad || x > W - 0.5 - pad || z > D - 0.5 - pad) return false;
  for (let i = 0; i < COL.length; i++) {
    const c = COL[i];
    if (x > c.x1 - pad && x < c.x2 + pad && z > c.z1 - pad && z < c.z2 + pad) return false;
  }
  return true;
}

function buildGrid() {
  for (let gz = 0; gz < GH; gz++) {
    for (let gx = 0; gx < GW; gx++) {
      const x = gx * GS + GS / 2, z = gz * GS + GS / 2;
      let b = (x < 0.8 || z < 0.8 || x > W - 0.8 || z > D - 0.8);
      if (!b) {
        for (let i = 0; i < COL.length; i++) {
          const c = COL[i];
          if (x > c.x1 - 0.3 && x < c.x2 + 0.3 && z > c.z1 - 0.3 && z < c.z2 + 0.3) { b = true; break; }
        }
      }
      gridBlocked[gz * GW + gx] = b ? 1 : 0;
    }
  }
}
function cellBlocked(gx, gz) { return gx < 0 || gz < 0 || gx >= GW || gz >= GH || gridBlocked[gz * GW + gx] === 1; }
function nearestFreeCell(x, z) {
  const gx = Math.floor(x / GS), gz = Math.floor(z / GS);
  if (!cellBlocked(gx, gz)) return [gx, gz];
  for (let r = 1; r <= 10; r++) {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      if (!cellBlocked(gx + dx, gz + dz)) return [gx + dx, gz + dz];
    }
  }
  return null;
}
function lineFree(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(1, Math.ceil(d / 0.25));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (cellBlocked(Math.floor((ax + (bx - ax) * t) / GS), Math.floor((az + (bz - az) * t) / GS))) return false;
  }
  return true;
}
function findPath(sx, sz, tx, tz) {
  const s = nearestFreeCell(sx, sz), t = nearestFreeCell(tx, tz);
  if (!s || !t) return [];
  const sidx = s[1] * GW + s[0], tidx = t[1] * GW + t[0];
  if (sidx === tidx) return [[t[0] * GS + GS / 2, t[1] * GS + GS / 2]];
  pathEpoch++;
  const ep = pathEpoch;
  const heap = [];
  function push(idx, f) {
    heap.push([f, idx]); let i = heap.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; const tmp = heap[p]; heap[p] = heap[i]; heap[i] = tmp; i = p; }
  }
  function pop() {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        const tmp = heap[m]; heap[m] = heap[i]; heap[i] = tmp; i = m;
      }
    }
    return top;
  }
  function h(gx, gz) {
    const dx = Math.abs(gx - t[0]), dz = Math.abs(gz - t[1]);
    return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz);
  }
  pathStamp[sidx] = ep; pathG[sidx] = 0; pathF[sidx] = h(s[0], s[1]); pathCame[sidx] = -1; pathClosed[sidx] = 0;
  push(sidx, pathF[sidx]);
  let found = false, guard = 0;
  while (heap.length && guard++ < 200000) {
    const top = pop(); const cur = top[1];
    if (pathClosed[cur] === 1 && pathStamp[cur] === ep) continue;
    pathClosed[cur] = 1;
    if (cur === tidx) { found = true; break; }
    const cx = cur % GW, cz = (cur - cx) / GW;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      const nx = cx + dx, nz = cz + dz;
      if (cellBlocked(nx, nz)) continue;
      if (dx && dz && (cellBlocked(cx + dx, cz) || cellBlocked(cx, cz + dz))) continue;
      const nidx = nz * GW + nx;
      const step = (dx && dz) ? Math.SQRT2 : 1;
      const g = pathG[cur] + step;
      if (pathStamp[nidx] !== ep || g < pathG[nidx]) {
        pathStamp[nidx] = ep; pathG[nidx] = g; pathF[nidx] = g + h(nx, nz); pathCame[nidx] = cur; pathClosed[nidx] = 0;
        push(nidx, pathF[nidx]);
      }
    }
  }
  if (!found) return [];
  const pts = [];
  let cur = tidx;
  while (cur !== -1) { const cx = cur % GW, cz = (cur - cx) / GW; pts.push([cx * GS + GS / 2, cz * GS + GS / 2]); cur = pathCame[cur]; }
  pts.reverse();
  const full = [[sx, sz]].concat(pts);
  const out = []; let i = 0;
  while (i < full.length - 1) {
    let j = full.length - 1;
    while (j > i + 1 && !lineFree(full[i][0], full[i][1], full[j][0], full[j][1])) j--;
    out.push(full[j]); i = j;
  }
  while (out.length && Math.hypot(out[0][0] - sx, out[0][1] - sz) < 0.3) out.shift();
  return out;
}

/* =====================================================
   백룸 월드 구축 (화이트 백룸)
   ===================================================== */
function isFloorCh(ch) { return ch === '.' || ch === 'P'; }

function buildRooms() {
  const g = roomsGroup;
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();

  // ---- 셀 맵 ----
  const wallCells = [], pillars = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const ch = MAP[r][c];
    if (ch === '.' || ch === 'P') floorCells[c + ',' + r] = ch;
  }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const ch = MAP[r][c];
    if (ch === 'P') { pillars.push([c, r]); continue; }
    if (ch !== '#') continue;
    let adj = false;
    for (let dz = -1; dz <= 1 && !adj; dz++) for (let dx = -1; dx <= 1; dx++) {
      const rr = r + dz, cc = c + dx;
      if (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS && MAP[rr][cc] !== '#') { adj = true; break; }
    }
    if (adj) wallCells.push([c, r]);
  }

  // ---- 바닥 (연회색 타일 1.5m) ----
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(COLS, ROWS);
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.58, metalness: 0.03 });
  floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  floorMesh.rotation.x = -Math.PI / 2; floorMesh.position.set(W / 2, 0, D / 2);
  g.add(floorMesh);

  // ---- 천장 (흰 격자 흡음재) ----
  ceilTex.wrapS = ceilTex.wrapT = THREE.RepeatWrapping; ceilTex.repeat.set(COLS, ROWS);
  const ceilMat = new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 0.95, metalness: 0 });
  ceilMesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilMat);
  ceilMesh.rotation.x = Math.PI / 2; ceilMesh.position.set(W / 2, CEIL_Y, D / 2);
  g.add(ceilMesh);

  // ---- 벽·기둥 InstancedMesh ----
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.96, metalness: 0 });
  wallIM = new THREE.InstancedMesh(boxGeo, wallMat, wallCells.length + pillars.length);
  wallIM.frustumCulled = false;
  const white = new THREE.Color(1, 1, 1), darkTint = new THREE.Color(0.72, 0.74, 0.78), pilTint = new THREE.Color(0.97, 0.97, 0.965);
  let wi = 0;
  for (let i = 0; i < wallCells.length; i++) {
    const c = wallCells[i][0], r = wallCells[i][1];
    let dark = false;
    if (DARK_CELLS[(c + 1) + ',' + r] || DARK_CELLS[(c - 1) + ',' + r] || DARK_CELLS[c + ',' + (r + 1)] || DARK_CELLS[c + ',' + (r - 1)]) dark = true;
    m4.compose(v3.set(c * TILE + 1.5, WALL_H / 2, r * TILE + 1.5), q0, s3.set(TILE, WALL_H, TILE));
    wallIM.setMatrixAt(wi, m4);
    wallIM.setColorAt(wi, dark ? darkTint : white);
    wi++;
    COL.push({ x1: c * TILE, z1: r * TILE, x2: c * TILE + TILE, z2: r * TILE + TILE, h: WALL_H, kind: 'wall', y0: 0, y1: WALL_H });
  }
  for (let i = 0; i < pillars.length; i++) {
    const c = pillars[i][0], r = pillars[i][1];
    const cx = c * TILE + 1.5, cz = r * TILE + 1.5;
    m4.compose(v3.set(cx, WALL_H / 2, cz), q0, s3.set(0.95, WALL_H, 0.95));
    wallIM.setMatrixAt(wi, m4);
    wallIM.setColorAt(wi, pilTint);
    wi++;
    COL.push({ x1: cx - 0.475, z1: cz - 0.475, x2: cx + 0.475, z2: cz + 0.475, h: WALL_H, kind: 'pillar', y0: 0, y1: WALL_H });
  }
  wallIM.instanceMatrix.needsUpdate = true;
  if (wallIM.instanceColor) wallIM.instanceColor.needsUpdate = true;
  g.add(wallIM);
  sightBoxes = COL;

  // ---- 막다른 알코브: 어둑한 바닥/천장 틴트 ----
  const darkMatFloor = new THREE.MeshBasicMaterial({ color: 0x0d1116, transparent: true, opacity: 0.24, depthWrite: false });
  const darkMatCeil = new THREE.MeshBasicMaterial({ color: 0x0b0e13, transparent: true, opacity: 0.5, depthWrite: false });
  Object.keys(DARK_CELLS).forEach(function (key) {
    const pr = key.split(','), c = +pr[0], r = +pr[1];
    const fq = new THREE.Mesh(new THREE.PlaneGeometry(TILE, TILE), darkMatFloor);
    fq.rotation.x = -Math.PI / 2; fq.position.set(c * TILE + 1.5, 0.012, r * TILE + 1.5); g.add(fq);
    const cq = new THREE.Mesh(new THREE.PlaneGeometry(TILE, TILE), darkMatCeil);
    cq.rotation.x = Math.PI / 2; cq.position.set(c * TILE + 1.5, CEIL_Y - 0.008, r * TILE + 1.5); g.add(cq);
  });

  // ---- 중앙 아트리움 바닥 메달리온 ----
  const med = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: medallionTex, transparent: true, opacity: 0.86, depthWrite: false }));
  med.rotation.x = -Math.PI / 2; med.position.set(12 * TILE + 1.5, 0.016, 8 * TILE + 1.5);
  g.add(med);

  // ---- 천장 형광등 (InstancedMesh + 글로우) ----
  const lampCells = [];
  for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) {
    if (MAP[r][c] !== '.' || DARK_CELLS[c + ',' + r]) continue;
    if ((c + r) % 2 === 0) lampCells.push([c, r, false]);
  }
  // EXIT 앞(12,1)은 강제로 등 하나
  let hasExitLamp = false;
  for (let i = 0; i < lampCells.length; i++) if (lampCells[i][0] === 12 && lampCells[i][1] === 1) hasExitLamp = true;
  if (!hasExitLamp) lampCells.push([12, 1, false]);

  const lampN = lampCells.length;
  lampIM = new THREE.InstancedMesh(boxGeo.clone(), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), lampN);
  lampIM.frustumCulled = false;
  const lampFrameIM = new THREE.InstancedMesh(boxGeo.clone(), new THREE.MeshStandardMaterial({ color: 0xb4b6b1, roughness: 0.8, metalness: 0.1 }), lampN);
  lampFrameIM.frustumCulled = false;
  lampGlowIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }), lampN);
  lampGlowIM.frustumCulled = false;
  const qDown = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  const cWhite = new THREE.Color(1, 1, 1), cDim = new THREE.Color(0.14, 0.14, 0.15);
  for (let i = 0; i < lampN; i++) {
    const c = lampCells[i][0], r = lampCells[i][1];
    const x = c * TILE + 1.5, z = r * TILE + 1.5;
    const up = isFloorCh(MAP[r - 1][c]), dn = isFloorCh(MAP[r + 1][c]), lf = isFloorCh(MAP[r][c - 1]), rt = isFloorCh(MAP[r][c + 1]);
    const orientZ = (up && dn && !lf && !rt);
    const flick = hash2(c * 7 + 11, r * 13 + 5) < 0.085 && !(c === 12 && (r === 1 || r === 8 || r === 14));
    const def = { x: x, z: z, c: c, r: r, orientZ: orientZ, mode: flick ? 1 : 0, seed: hash2(c * 3 + 1, r * 5 + 7) * 20, k: 1, curK: -1, curG: -1, idx: i, dark: 0 };
    lampDefs.push(def);
    // 등기구 본체
    m4.compose(v3.set(x, CEIL_Y - 0.045, z), q0, s3.set(orientZ ? 0.34 : 1.75, 0.06, orientZ ? 1.75 : 0.34));
    lampIM.setMatrixAt(i, m4);
    lampIM.setColorAt(i, cWhite);
    // 테두리 프레임
    m4.compose(v3.set(x, CEIL_Y - 0.012, z), q0, s3.set(orientZ ? 0.52 : 1.95, 0.02, orientZ ? 1.95 : 0.52));
    lampFrameIM.setMatrixAt(i, m4);
    // 천장 글로우
    m4.compose(v3.set(x, CEIL_Y - 0.06, z), qDown, s3.set(orientZ ? 2.5 : 4.0, orientZ ? 4.0 : 2.5, 1));
    lampGlowIM.setMatrixAt(i, m4);
    lampGlowIM.setColorAt(i, cWhite);
  }
  lampIM.instanceMatrix.needsUpdate = true; if (lampIM.instanceColor) lampIM.instanceColor.needsUpdate = true;
  lampFrameIM.instanceMatrix.needsUpdate = true;
  lampGlowIM.instanceMatrix.needsUpdate = true; if (lampGlowIM.instanceColor) lampGlowIM.instanceColor.needsUpdate = true;
  g.add(lampFrameIM); g.add(lampIM); g.add(lampGlowIM);

  // ---- 복도 안내 표지판 ----
  for (let i = 0; i < SIGN_DEFS.length; i++) {
    const sd = SIGN_DEFS[i];
    const m = makeSignPlane(makeArrowSignTex(sd.text), sd.w || 2.35, sd.h || 0.49, false);
    m.position.set(sd.x, sd.y, sd.z);
    m.rotation.y = sd.yaw;
    g.add(m);
  }

  // ---- EXIT 문 ----
  buildExit();

  // ---- 분전반 5개 ----
  for (let i = 0; i < BREAKER_DEFS.length; i++) buildBreaker(BREAKER_DEFS[i], i);
}

function buildExit() {
  exitGroup = new THREE.Group();
  exitGroup.position.set(EXIT_DEF.x, 0, EXIT_DEF.z);
  roomsGroup.add(exitGroup);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2c3135, roughness: 0.5, metalness: 0.55 });
  [-0.87, 0.87].forEach(function (px) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.52, 0.28), frameMat);
    p.position.set(px, 1.26, 0.14); exitGroup.add(p);
  });
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.2, 0.3), frameMat);
  head.position.set(0, 2.5, 0.15); exitGroup.add(head);
  const doorMat = new THREE.MeshStandardMaterial({ map: doorTex, roughness: 0.46, metalness: 0.5 });
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.54, 2.4, 0.09), doorMat);
  leaf.position.set(0, 1.2, 0.07); exitGroup.add(leaf);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.075, 0.06), new THREE.MeshStandardMaterial({ color: 0xd6dadd, roughness: 0.28, metalness: 0.85 }));
  bar.position.set(0, 1.08, 0.145); exitGroup.add(bar);
  // EXIT 표지 (흰 글씨 텍스처 × 재질 color = 잠김 빨강 / 열림 초록)
  exitSignMat = new THREE.MeshBasicMaterial({ map: exitSignTex, color: 0x7a2a24, toneMapped: false });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.45), exitSignMat);
  sign.position.set(0, 2.82, 0.32); exitGroup.add(sign);
  const signBox = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.54, 0.16), frameMat);
  signBox.position.set(0, 2.82, 0.22); exitGroup.add(signBox);
  exitGlowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0x5cffa2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, toneMapped: false, fog: false });
  const sg = new THREE.Sprite(exitGlowMat); sg.scale.set(2.8, 1.6, 1); sg.position.set(0, 2.82, 0.42); exitGroup.add(sg);
  // 경광등(베이컨) + 글로우
  exitBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff3322, toneMapped: false });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), exitBeaconMat);
  beacon.position.set(1.07, 2.18, 0.2); exitGroup.add(beacon);
  exitBeaconGlow = new THREE.SpriteMaterial({ map: glowTex, color: 0xff3a26, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.75, toneMapped: false, fog: false });
  const bg = new THREE.Sprite(exitBeaconGlow); bg.scale.set(0.8, 0.8, 1); bg.position.set(1.07, 2.18, 0.26); exitGroup.add(bg);
  exitLight = new THREE.PointLight(0xff3a26, 2.0, 9, 1.6);
  exitLight.position.set(0, 2.45, 1.3); exitGroup.add(exitLight);
  refreshExitVisuals();
}

function refreshExitVisuals() {
  const on = S.exitUnlocked;
  if (!exitSignMat) return;
  exitSignMat.color.setHex(on ? 0x8dffbe : 0x7a2a24);
  exitGlowMat.opacity = on ? 0.85 : 0;
  exitBeaconMat.color.setHex(on ? 0x52ff9c : 0xff3322);
  exitBeaconGlow.color.setHex(on ? 0x52ff9c : 0xff3a26);
  exitLight.color.setHex(on ? 0x66ffb0 : 0xff3a26);
  exitLight.intensity = on ? 5.2 : 1.8;
}

const LEVER_OFF = 2.42, LEVER_ON = 0.52;
function buildBreaker(def, index) {
  const g = new THREE.Group();
  g.position.set(def.x, 1.42, def.z);
  g.rotation.y = def.yaw;
  const metal = new THREE.MeshStandardMaterial({ color: 0x87918d, roughness: 0.5, metalness: 0.45 });
  const doorM = new THREE.MeshStandardMaterial({ color: 0x99a29d, roughness: 0.42, metalness: 0.5 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.86, 0.15), metal);
  box.position.z = 0.075; g.add(box);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.03), doorM);
  door.position.z = 0.16; g.add(door);
  // 경고 스트라이프
  const hz = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.075), new THREE.MeshBasicMaterial({ map: hazardTex, toneMapped: false }));
  hz.position.set(0, -0.33, 0.178); g.add(hz);
  // 이름표
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.115), new THREE.MeshBasicMaterial({ map: makePanelLabelTex('분전반 ' + def.id + ' · ' + def.code), toneMapped: false }));
  lbl.position.set(0, 0.315, 0.178); g.add(lbl);
  // 상태 LED (빨강 = OFF → 초록 = ON)
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xff2a1e, toneMapped: false });
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.045, 14), ledMat);
  led.position.set(0.17, 0.1, 0.179); g.add(led);
  const ledRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.011, 6, 14), new THREE.MeshStandardMaterial({ color: 0x24272a, roughness: 0.6, metalness: 0.6 }));
  ledRing.position.copy(led.position); g.add(ledRing);
  const glowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xff3a24, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.6, toneMapped: false, fog: false });
  const glow = new THREE.Sprite(glowMat); glow.scale.set(0.55, 0.55, 1); glow.position.set(0.17, 0.1, 0.23); g.add(glow);
  // 레버 손잡이
  const lever = new THREE.Group(); lever.position.set(-0.1, -0.03, 0.19); g.add(lever);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.035, 10), new THREE.MeshStandardMaterial({ color: 0x27292b, roughness: 0.6, metalness: 0.5 }));
  base.rotation.x = Math.PI / 2; base.position.z = 0.01; lever.add(base);
  const armMat = new THREE.MeshStandardMaterial({ color: 0xcf3d2a, roughness: 0.45, metalness: 0.3, emissive: 0x3c0d06, emissiveIntensity: 0.7 });
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.045), armMat);
  arm.position.y = 0.09; lever.add(arm);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), armMat);
  knob.position.set(0, 0.2, 0.015); lever.add(knob);
  lever.rotation.x = LEVER_OFF;
  // 구역 표지판 (패널 위)
  const sign = makeSignPlane(makeSectorSignTex(def.code, def.name), 1.02, 0.51, false);
  sign.position.set(0, 0.97, 0.05); g.add(sign);
  roomsGroup.add(g);
  breakers.push({
    def: def, idx: index, group: g, lever: lever, ledMat: ledMat, glowMat: glowMat, on: false, leverT: 1, onAge: 0,
    nx: Math.sin(def.yaw), nz: Math.cos(def.yaw),
    fx: def.x + Math.sin(def.yaw) * 0.42, fz: def.z + Math.cos(def.yaw) * 0.42
  });
}

/* =====================================================
   낮길 (스트리트) 월드
   ===================================================== */
function texClone(tex, rx, ry) {
  const t = tex.clone(); t.needsUpdate = true;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  return t;
}
function groundPlane(tex, x0, x1, z0, z1, y, tileSize, opts) {
  const w = x1 - x0, len = z1 - z0;
  const mat = new THREE.MeshStandardMaterial(Object.assign({ map: texClone(tex, w / tileSize, len / tileSize), roughness: 0.95, metalness: 0 }, opts || {}));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len), mat);
  m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  return m;
}

function buildStreet() {
  const g = streetGroup;
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const qFloor = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const z0 = ST.z0, z1 = ST.z1, zLen = z1 - z0, zMid = (z0 + z1) / 2;

  // ---- 바닥: 잔디 배경 / 왼쪽 인도 / 도로 / 오른쪽 인도 / 정원 띠 ----
  const base = groundPlane(grassTex, -160, 180, -190, 130, -0.04, 5.0, { roughness: 1 });
  g.add(base);
  g.add(groundPlane(sideTex, ST.sidewalkL.x0, ST.sidewalkL.x1, z0, z1, 0, 2.4));
  g.add(groundPlane(sideTex, ST.sidewalkR.x0, ST.sidewalkR.x1, z0, z1, 0, 2.4));
  g.add(groundPlane(roadTex, ST.road.x0, ST.road.x1, z0, z1, -0.012, 3.4, { roughness: 0.88 }));
  g.add(groundPlane(grassTex, -4.6, ST.sidewalkL.x0, z0, z1, 0.004, 2.6, { roughness: 1 }));

  // ---- 커브 ----
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xbdb9ad, roughness: 0.9 });
  [1.15, 8.3].forEach(function (cx) {
    const cb = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.17, zLen), curbMat);
    cb.position.set(cx, 0.065, zMid); g.add(cb);
  });

  // ---- 도로 중앙선 + 횡단보도 ----
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xe9e7d8, toneMapped: false });
  const dashGeo = new THREE.BoxGeometry(1, 1, 1);
  const dashN = Math.floor(zLen / 6);
  const dashIM = new THREE.InstancedMesh(dashGeo, lineMat, dashN + 6);
  for (let i = 0; i < dashN; i++) {
    m4.compose(v3.set(4.8, 0.004, z0 + 3 + i * 6), q0, s3.set(0.14, 0.012, 2.6));
    dashIM.setMatrixAt(i, m4);
  }
  for (let i = 0; i < 6; i++) {
    m4.compose(v3.set(2.0 + i * 1.08, 0.004, -5.6), q0, s3.set(0.52, 0.012, 2.7));
    dashIM.setMatrixAt(dashN + i, m4);
  }
  dashIM.instanceMatrix.needsUpdate = true; g.add(dashIM);

  // ---- 왼쪽 건물 줄 + 오른쪽 건물 줄 + 끝 막이 건물 (InstancedMesh + facadeTex + instanceColor) ----
  const palette = [0xf1e8d8, 0xe4ddd0, 0xd8d2c4, 0xebe3d0, 0xd3dae0, 0xe8d6c6, 0xdde2e6, 0xefe6d2];
  const bSpecs = [];
  function buildingRow(frontX, side, seedBase) {
    let z = 38;
    let k = 0;
    while (z > -48) {
      const len = 10 + hash2(seedBase + k, 3) * 5.5;
      const h = 8.5 + hash2(seedBase + k, 7) * 8.5;
      const depth = 9;
      const cx = side < 0 ? frontX - depth / 2 : frontX + depth / 2;
      bSpecs.push({ x: cx, z: z - len / 2, depth: depth, h: h, len: len, col: palette[Math.floor(hash2(seedBase + k, 11) * palette.length) % palette.length] });
      z -= len + 0.35;
      k++;
    }
  }
  buildingRow(ST.leftFront, -1, 100);
  buildingRow(ST.rightFront, 1, 200);
  // 거리 끝·뒤 막이 건물
  bSpecs.push({ x: 6, z: -53.5, depth: 12, h: 13, len: 40, col: palette[2] });
  bSpecs.push({ x: 6, z: -41, depth: 10, h: 9, len: 18, col: palette[4], off: 1 });
  bSpecs.push({ x: 6, z: 42.5, depth: 11, h: 10.5, len: 40, col: palette[1] });

  const bIM = new THREE.InstancedMesh(dashGeo, new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.92, metalness: 0 }), bSpecs.length);
  const cTmp = new THREE.Color();
  for (let i = 0; i < bSpecs.length; i++) {
    const b = bSpecs[i];
    if (b.off) { m4.compose(v3.set(b.x, b.h / 2, b.z), q0, s3.set(b.len, b.h, b.depth)); } // 가로로 눕힌 블록 (거리 끝 가림막)
    else m4.compose(v3.set(b.x, b.h / 2, b.z), q0, s3.set(b.depth, b.h, b.len));
    bIM.setMatrixAt(i, m4);
    bIM.setColorAt(i, cTmp.setHex(b.col));
  }
  bIM.instanceMatrix.needsUpdate = true; if (bIM.instanceColor) bIM.instanceColor.needsUpdate = true;
  g.add(bIM);

  // ---- 울타리 낮은 생울타리 (왼쪽 정원 띠) ----
  const hedgeN = Math.floor(zLen / 4.3);
  const hedgeIM = new THREE.InstancedMesh(dashGeo, new THREE.MeshStandardMaterial({ color: 0x4f7a3b, roughness: 1 }), hedgeN);
  for (let i = 0; i < hedgeN; i++) {
    const hh = 0.72 + hash2(i, 41) * 0.16;
    m4.compose(v3.set(-3.02, 0.3 + hh / 2, z0 + 2 + i * 4.3), q0, s3.set(0.72, hh, 4.05));
    hedgeIM.setMatrixAt(i, m4);
    hedgeIM.setColorAt(i, cTmp.setHex(i % 2 ? 0x4f7a3b : 0x466f35));
  }
  hedgeIM.instanceMatrix.needsUpdate = true; if (hedgeIM.instanceColor) hedgeIM.instanceColor.needsUpdate = true;
  g.add(hedgeIM);

  // ---- 가로수 (왼쪽 정원 띠 + 오른쪽 인도 끝) ----
  const trees = [];
  [24, 15, 6, -3, -12, -21, -30, -39].forEach(function (z) { trees.push([-3.18, z, 0.84]); });
  [19, 4, -12, -27].forEach(function (z) { trees.push([10.3, z, 0.72]); });
  const trunkIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.2, 2.9, 7), new THREE.MeshStandardMaterial({ color: 0x6b513b, roughness: 0.95 }), trees.length);
  const leafIM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 7), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), trees.length * 2);
  for (let i = 0; i < trees.length; i++) {
    const t = trees[i], sc = t[2];
    m4.compose(v3.set(t[0], 1.45 * sc, t[1]), q0, s3.set(sc, sc, sc));
    trunkIM.setMatrixAt(i, m4);
    m4.compose(v3.set(t[0], 3.55 * sc, t[1]), q0, s3.set(1.65 * sc, 1.45 * sc, 1.65 * sc));
    leafIM.setMatrixAt(i * 2, m4);
    leafIM.setColorAt(i * 2, cTmp.setHex(i % 3 === 0 ? 0x4e8a3a : (i % 3 === 1 ? 0x5a9a44 : 0x437d33)));
    m4.compose(v3.set(t[0] + 0.75 * sc, 3.1 * sc, t[1] + 0.4 * sc), q0, s3.set(1.05 * sc, 0.92 * sc, 1.05 * sc));
    leafIM.setMatrixAt(i * 2 + 1, m4);
    leafIM.setColorAt(i * 2 + 1, cTmp.setHex(0x58a044));
  }
  trunkIM.instanceMatrix.needsUpdate = true;
  leafIM.instanceMatrix.needsUpdate = true; if (leafIM.instanceColor) leafIM.instanceColor.needsUpdate = true;
  g.add(trunkIM); g.add(leafIM);

  // ---- 가로등 ----
  const lampsP = [];
  [22, 8, -6, -20, -34].forEach(function (z) { lampsP.push([1.15, z, 1]); });
  [15, 1, -13, -27].forEach(function (z) { lampsP.push([8.45, z, -1]); });
  const poleIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.085, 5.1, 7), new THREE.MeshStandardMaterial({ color: 0x4c5257, roughness: 0.5, metalness: 0.5 }), lampsP.length);
  const armIM = new THREE.InstancedMesh(dashGeo, new THREE.MeshStandardMaterial({ color: 0x4c5257, roughness: 0.5, metalness: 0.5 }), lampsP.length);
  const headIM = new THREE.InstancedMesh(dashGeo, new THREE.MeshBasicMaterial({ color: 0xfff9e0, toneMapped: false }), lampsP.length);
  for (let i = 0; i < lampsP.length; i++) {
    const lp = lampsP[i], dir = lp[2];
    m4.compose(v3.set(lp[0], 2.55, lp[1]), q0, s3.set(1, 1, 1));
    poleIM.setMatrixAt(i, m4);
    m4.compose(v3.set(lp[0] + 0.55 * dir, 5.02, lp[1]), q0, s3.set(1.15, 0.07, 0.07));
    armIM.setMatrixAt(i, m4);
    m4.compose(v3.set(lp[0] + 1.12 * dir, 4.94, lp[1]), q0, s3.set(0.52, 0.12, 0.24));
    headIM.setMatrixAt(i, m4);
  }
  poleIM.instanceMatrix.needsUpdate = true; armIM.instanceMatrix.needsUpdate = true; headIM.instanceMatrix.needsUpdate = true;
  g.add(poleIM); g.add(armIM); g.add(headIM);

  // ---- 주차된 차들 ----
  const cars = [[7.1, 20, 0xd0503f], [7.1, 4, 0x3f6fb0], [7.1, -11, 0xe9e9e4], [7.1, -25, 0x4b5056], [2.6, -17, 0xd9b44a]];
  const carBody = new THREE.InstancedMesh(dashGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.35 }), cars.length);
  const carTop = new THREE.InstancedMesh(dashGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.3 }), cars.length);
  const wheelIM = new THREE.InstancedMesh(dashGeo, new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.9 }), cars.length * 4);
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    m4.compose(v3.set(c[0], 0.56, c[1]), q0, s3.set(1.78, 0.6, 4.1));
    carBody.setMatrixAt(i, m4); carBody.setColorAt(i, cTmp.setHex(c[2]));
    m4.compose(v3.set(c[0], 1.06, c[1] - 0.15), q0, s3.set(1.56, 0.5, 2.05));
    carTop.setMatrixAt(i, m4); carTop.setColorAt(i, cTmp.setHex(c[2]));
    const wy = 0.3;
    [[-0.82, -1.3], [0.82, -1.3], [-0.82, 1.3], [0.82, 1.3]].forEach(function (w, k) {
      m4.compose(v3.set(c[0] + w[0], wy, c[1] + w[1]), q0, s3.set(0.22, 0.6, 0.62));
      wheelIM.setMatrixAt(i * 4 + k, m4);
    });
  }
  carBody.instanceMatrix.needsUpdate = true; if (carBody.instanceColor) carBody.instanceColor.needsUpdate = true;
  carTop.instanceMatrix.needsUpdate = true; if (carTop.instanceColor) carTop.instanceColor.needsUpdate = true;
  wheelIM.instanceMatrix.needsUpdate = true;
  g.add(carBody); g.add(carTop); g.add(wheelIM);

  // ---- 구름 · 해 ----
  for (let i = 0; i < 8; i++) {
    const sm = new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.82, depthWrite: false, fog: false });
    const sp = new THREE.Sprite(sm);
    const sx = -90 + hash2(i, 301) * 200, sy = 34 + hash2(i, 303) * 22, sz = -140 + hash2(i, 307) * 110;
    sp.position.set(sx, sy, sz);
    sp.scale.set(36 + hash2(i, 311) * 34, 11 + hash2(i, 313) * 8, 1);
    g.add(sp);
  }
  const sunMat = new THREE.SpriteMaterial({ map: sunGlowTex, color: 0xfff8e2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 1 });
  sunSprite = new THREE.Sprite(sunMat);
  sunSprite.position.set(42, 46, -100); sunSprite.scale.set(46, 46, 1);
  g.add(sunSprite);
}

/* =====================================================
   싱크홀 (균열 → 구멍 → 추락 굴)
   ===================================================== */
function buildHole() {
  holeGroup = new THREE.Group();
  holeGroup.visible = false;
  scene.add(holeGroup);
  crackMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 8.2), new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0, depthWrite: false }));
  crackMesh.rotation.x = -Math.PI / 2; crackMesh.position.y = 0.02; holeGroup.add(crackMesh);
  holeDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 30), new THREE.MeshBasicMaterial({ color: 0x040404 }));
  holeDisc.rotation.x = -Math.PI / 2; holeDisc.position.y = 0.03; holeDisc.scale.setScalar(0.001); holeGroup.add(holeDisc);
  holeRimGroup = new THREE.Group(); holeRimGroup.scale.setScalar(0.001); holeGroup.add(holeRimGroup);
  holeRim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 6, 24), new THREE.MeshStandardMaterial({ color: 0x7a7468, roughness: 0.98 }));
  holeRim.rotation.x = Math.PI / 2; holeRim.position.y = 0.02; holeRim.scale.set(1, 1, 0.55); holeRimGroup.add(holeRim);
  holeRim2 = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.045, 5, 20), new THREE.MeshBasicMaterial({ color: 0x1c1814 }));
  holeRim2.rotation.x = Math.PI / 2; holeRim2.position.y = 0.005; holeRim2.scale.set(1, 1, 0.5); holeRimGroup.add(holeRim2);
  // 부서진 아스팔트·콘크리트 조각 (테두리 주변에 어긋나게 박힌 블록들)
  const chunkMat = new THREE.MeshStandardMaterial({ color: 0x827c71, roughness: 0.98 });
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + (hash2(i, 51) - 0.5) * 0.22;
    const rr = 0.93 + hash2(i, 53) * 0.18;
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.16 + hash2(i, 57) * 0.2, 0.05 + hash2(i, 59) * 0.08, 0.12 + hash2(i, 61) * 0.16), chunkMat);
    ch.position.set(Math.cos(a) * rr, 0.015 + hash2(i, 63) * 0.03, Math.sin(a) * rr);
    ch.rotation.set((hash2(i, 67) - 0.5) * 0.5, -a + (hash2(i, 69) - 0.5) * 0.8, (hash2(i, 71) - 0.5) * 0.5);
    holeRimGroup.add(ch);
  }
  shaftMesh = new THREE.Mesh(new THREE.CylinderGeometry(2.08, 1.75, 9.5, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x1d1813, side: THREE.BackSide }));
  shaftMesh.position.y = -4.75; holeGroup.add(shaftMesh);
  debrisIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), 36);
  debrisIM.frustumCulled = false;
  holeGroup.add(debrisIM);
  const cols = [0x8a857c, 0x5d5852, 0x9b968c, 0x6e665c, 0x4a4d52, 0xb0aaa0];
  const cT = new THREE.Color();
  for (let i = 0; i < 36; i++) {
    debris.push({ active: false, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, sx: 0.12, sy: 0.12, sz: 0.12, rx: 0, ry: 0, rz: 0, vrx: 0, vry: 0, vrz: 0 });
    debrisIM.setColorAt(i, cT.setHex(cols[i % cols.length]));
    debris[i].ci = i;
  }
  if (debrisIM.instanceColor) debrisIM.instanceColor.needsUpdate = true;
  for (let i = 0; i < 36; i++) {
    _dM = _dM || new THREE.Matrix4();
    _dM.compose(new THREE.Vector3(0, -99, 0), new THREE.Quaternion(), new THREE.Vector3(0, 0, 0));
    debrisIM.setMatrixAt(i, _dM);
  }
  debrisIM.instanceMatrix.needsUpdate = true;
}

function spawnDebris(n) {
  const p = S.sinkPos;
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < debris.length; i++) {
      const d = debris[i];
      if (d.active) continue;
      d.active = true;
      const a = Math.random() * Math.PI * 2, rr = 0.25 + Math.random() * (0.4 + S.holeR * 0.55);
      d.x = p.x + Math.cos(a) * rr; d.z = p.z + Math.sin(a) * rr; d.y = 0.08;
      const out = 0.5 + Math.random() * 2.0;
      d.vx = Math.cos(a) * out; d.vz = Math.sin(a) * out; d.vy = 1.8 + Math.random() * 3.8;
      const sc = 0.09 + Math.random() * 0.2;
      d.sx = sc * (0.8 + Math.random() * 0.9); d.sy = sc * (0.5 + Math.random() * 0.5); d.sz = sc * (0.8 + Math.random() * 0.9);
      d.rx = Math.random() * 3; d.ry = Math.random() * 3; d.rz = Math.random() * 3;
      d.vrx = (Math.random() - 0.5) * 9; d.vry = (Math.random() - 0.5) * 9; d.vrz = (Math.random() - 0.5) * 9;
      break;
    }
  }
}
function updateDebris(dt) {
  let any = false;
  for (let i = 0; i < debris.length; i++) {
    const d = debris[i];
    if (!d.active) continue;
    any = true;
    d.vy -= 12.5 * dt;
    d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
    d.rx += d.vrx * dt; d.ry += d.vry * dt; d.rz += d.vrz * dt;
    if (d.y < -8.5) { d.active = false; d.y = -99; }
    _dE.set(d.rx, d.ry, d.rz); _dQ.setFromEuler(_dE);
    _dM.compose(_dP.set(d.x, d.y, d.z), _dQ, _dS.set(d.sx, d.sy, d.sz));
    debrisIM.setMatrixAt(d.ci != null ? d.ci : i, _dM);
  }
  if (any || debrisT > 0) { debrisIM.instanceMatrix.needsUpdate = true; }
  debrisT = any ? 0.05 : 0;
}
function hideDebris() {
  for (let i = 0; i < debris.length; i++) {
    const d = debris[i]; d.active = false; d.y = -99;
    _dM.compose(_dP.set(0, -99, 0), _dQ.identity(), _dS.set(0, 0, 0));
    debrisIM.setMatrixAt(d.ci != null ? d.ci : i, _dM);
  }
  debrisIM.instanceMatrix.needsUpdate = true;
}

/* =====================================================
   조명 · 화면 모드
   ===================================================== */
function buildLights() {
  roomAmb = new THREE.AmbientLight(0xffffff, 1.3);
  scene.add(roomAmb);
  roomHemi = new THREE.HemisphereLight(0xffffff, 0xebebea, 1.4);
  roomHemi.position.set(W / 2, 30, D / 2);
  scene.add(roomHemi);
  roomDir = new THREE.DirectionalLight(0xffffff, 1.2);
  roomDir.position.set(-12, 34, 10);
  scene.add(roomDir);
  sunLight = new THREE.DirectionalLight(0xfff2d6, 2.3);
  sunLight.position.set(30, 46, 16);
  scene.add(sunLight);
  streetHemi = new THREE.HemisphereLight(0xd9edff, 0xa59c87, 1.1);
  scene.add(streetHemi);
  applyRoomLight();
  for (let i = 0; i < 4; i++) {
    const l = new THREE.PointLight(0xfffdf4, 0, 10.5, 1.7);
    l.position.set(SPAWN.x, 2.75, SPAWN.z);
    scene.add(l);
    lampPts.push(l);
  }
}

function setLighting(mode) {
  litMode = mode;
  if (mode === 'street') {
    scene.background.setHex(0x9ed3ff);
    scene.fog.color.setHex(0xd4e9ff); scene.fog.density = S.lowSpec ? 0.0115 : 0.0085;
    sunLight.visible = true; streetHemi.visible = true;
    roomAmb.visible = false; roomHemi.visible = false; roomDir.visible = false;
    for (let i = 0; i < lampPts.length; i++) { lampPts[i].visible = false; lampPts[i].intensity = 0; }
    if (exitLight) exitLight.visible = false;
  } else {
    scene.background.setHex(0xe9e9e3);
    scene.fog.color.setHex(0xe9e9e3); scene.fog.density = S.lowSpec ? 0.035 : 0.027;
    sunLight.visible = false; streetHemi.visible = false;
    roomAmb.visible = true; roomHemi.visible = true; roomDir.visible = true;
    applyRoomLight();
    for (let i = 0; i < lampPts.length; i++) lampPts[i].visible = true;
    if (exitLight) exitLight.visible = true;
  }
}

let curAmb = -1;
function applyPhaseVisuals() {
  let streetOn = false;
  if (S.screen === 'playing' || S.screen === 'paused' || S.screen === 'jump' || S.screen === 'gameover') {
    streetOn = (S.phase === 'street' || S.phase === 'sinkhole' || S.phase === 'fall');
  }
  if (streetGroup.visible !== streetOn) streetGroup.visible = streetOn;
  if (roomsGroup.visible !== !streetOn) roomsGroup.visible = !streetOn;
  const holeOn = (S.screen === 'playing' || S.screen === 'paused') && (S.phase === 'sinkhole' || S.phase === 'fall');
  if (holeGroup.visible !== holeOn) holeGroup.visible = holeOn;
  const mode = streetOn ? 'street' : 'rooms';
  if (litMode !== mode) setLighting(mode);
  if (stalkerRoot) stalkerRoot.visible = !streetOn && S.screen !== 'clear' && S.screen !== 'gameover' && S.screen !== 'jump';
  const amb = streetOn ? 1 : 2;
  if (amb !== curAmb) {
    curAmb = amb;
    if (A && A.setAmb) A.setAmb(amb);
  }
}

/* =====================================================
   오디오 잠금 해제 · 인트로
   ===================================================== */
function unlockAudio() {
  try {
    A.init();
    A.resume();
    A.setMuted(S.muted);
  } catch (e) {}
}

function setIntroLine(i) {
  dom.introLine.textContent = INTRO_LINES[i];
  dom.introLine.classList.remove('fade'); void dom.introLine.offsetWidth; dom.introLine.classList.add('fade');
  dom.introCount.textContent = (i + 1) + ' / ' + INTRO_LINES.length;
}
function showIntro() {
  S.introOn = true; S.introIdx = 0; S.introT = 0;
  dom.intro.classList.remove('hidden');
  setIntroLine(0);
  // 인트로 배경은 검은 화면 — 3D 화면은 그대로 둔다
}
function advanceIntro() {
  if (!S.introOn) return;
  S.introT = 0;
  S.introIdx++;
  if (S.introIdx >= INTRO_LINES.length) { endIntro(); return; }
  setIntroLine(S.introIdx);
}
function endIntro() {
  S.introOn = false;
  dom.intro.classList.add('hidden');
  startGame();
}

/* =====================================================
   게임 시작 · 리셋
   ===================================================== */
const fxCache = { dOp: -1, dOn: false, nOp: -1, pOk: null };
const hudCache = { brk: -1, sta: -1, noise: -1, prompt: null, actShow: null, actCls: '', actLabel: '', run: null, crouch: null, cut: null };

function resetRun() {
  S.elapsed = 0; S.breakers = 0; S.exitUnlocked = false;
  S.stamina = STAM_MAX; S.running = false; S.runToggle = false; S.crouch = false; S.camH = EYE_H; S.moving = false; S.regenDelay = 0;
  S.grace = 0; S.spotted = 0; S.chaseRoarT = -99;
  S.sinkT = 0; S.wakeT = 0; S.blackT = 0; S.fallT = 0; S.holeR = 0; S.wakeDone = false; S.sinkHold = false;
  S.crack1 = false; S.crack2 = false; S.spawnAcc = 0; S.sinkPos = { x: 0, z: 0 };
  S.powerFlickT = 0; S.chimeAt = -1;
  S.danger = 0; S.shake = 0; S.hbT = 0; S.sinkShake = 0;
  S.interact = null; S.jumpT = 0; S.jumpDur = JUMP_FALLBACK_DUR; S.autoT = 0;
  S.noise.last = null;
  S.dev.frozen = false; S.dev.hudT = 0; S.dev.brkCycle = 0; S.dev.noDanger = false;
  for (let i = 0; i < breakers.length; i++) {
    const b = breakers[i];
    b.on = false; b.leverT = 1; b.onAge = 0; b.lever.rotation.x = LEVER_OFF;
    b.ledMat.color.setHex(0xff2a1e); b.glowMat.color.setHex(0xff3a24); b.glowMat.opacity = 0.6;
  }
  refreshExitVisuals();
  fxCache.dOp = -1; fxCache.dOn = false; fxCache.nOp = -1; fxCache.pOk = null;
  hudCache.brk = -1; hudCache.sta = -1; hudCache.noise = -1; hudCache.prompt = null; hudCache.actShow = null; hudCache.actCls = ''; hudCache.actLabel = ''; hudCache.run = null; hudCache.crouch = null; hudCache.cut = null;
  if (debrisIM) hideDebris();
  if (jumpFace) jumpFace.visible = false;
  if (jumpLight) { jumpLight.intensity = 0; jumpLight.visible = false; }
  dom.fxFlash.classList.remove('on');
  setDangerFx(0, false);
  dom.fxFade.style.opacity = '0';
  dom.prompt.classList.add('off');
  dom.btnAct.classList.add('off');
}

function startGame() {
  unlockAudio();
  S.screen = 'playing';
  resetRun();
  [dom.titleScreen, dom.overScreen, dom.clearScreen, dom.pauseModal, dom.settingsModal, dom.logModal].forEach(function (e) { e.classList.add('hidden'); });
  dom.hud.classList.remove('off');
  // ---- 낮길 시작 ----
  S.phase = 'street'; S.autoT = 0;
  player.x = ST.startX; player.z = ST.startZ; player.yaw = 0; player.pitch = 0; player.roll = 0; player.y = EYE_H;
  player.bobT = 0; player.stepAcc = 0; S.camH = EYE_H;
  holeGroup.position.set(0, 0, 0);
  cam.position.set(player.x, EYE_H, player.z);
  cam.rotation.set(0, 0, 0, 'YXZ');
  if (stalkerRoot) stalkerRoot.visible = false;
  applyPhaseVisuals();
  resetJoy();
  A.setPlaying(true); A.setPaused(false); A.setDrone(0);
}

/* =====================================================
   싱크홀 도입부 (균열 → 붕괴 → 추락 → 암전 → 백룸에서 눈뜸)
   ===================================================== */
function beginSinkhole() {
  if (S.phase !== 'street') return;
  S.phase = 'sinkhole'; S.sinkT = 0; S.holeR = 0.22;
  S.sinkPos = { x: player.x, z: player.z - 0.3 };
  S.sinkShake = 0.012; S.crack1 = false; S.crack2 = false; S.spawnAcc = 0; S.sinkHold = false;
  S.runToggle = false; S.running = false; S.crouch = false; S.moving = false;
  resetJoy();
  holeGroup.position.set(S.sinkPos.x, 0, S.sinkPos.z);
  holeGroup.visible = true;
  crackMesh.material.opacity = 0; crackMesh.scale.setScalar(0.25);
  holeDisc.scale.setScalar(0.001); holeRimGroup.scale.setScalar(0.001);
  A.sinkRumble();
  vibrate([70, 50, 140]);
}

function cameraSinkView() {
  const t = S.time, s = S.sinkShake;
  const camY = (S.phase === 'fall') ? player.y : EYE_H;
  cam.position.set(player.x + Math.sin(t * 41) * s * 0.5, camY + Math.sin(t * 53) * s * 0.8, player.z + Math.sin(t * 47 + 1) * s * 0.5);
  cam.rotation.set(player.pitch + Math.sin(t * 39 + 2) * s * 0.9, player.yaw + Math.sin(t * 43) * s * 0.6, player.roll + Math.sin(t * 37) * s * 0.8, 'YXZ');
}

function beginFall() {
  S.phase = 'fall'; S.fallT = 0;
  S.sinkShake = 0.05;
  A.whoosh(); vibrate([90, 60, 200]);
}
function beginBlackout() {
  S.phase = 'blackout'; S.blackT = 0; S.fallT = 0;
  dom.fxFade.style.opacity = '1';
  S.sinkShake = 0.035;
  A.thud(); vibrate(120);
}
function beginWake() {
  S.phase = 'wake'; S.wakeT = 0;
  holeGroup.visible = false;
  player.x = SPAWN.x; player.z = SPAWN.z; player.yaw = 0; player.pitch = 0.62; player.roll = 0.56; player.y = EYE_H;
  player.bobT = 0; player.stepAcc = 0; S.camH = 0.42;
  applyPhaseVisuals();
  resetStalker();
  A.wakeSwell();
  vibrate(20);
}
function enterRoomsPlay() {
  S.phase = 'rooms';
  S.wakeDone = true;
  player.pitch = 0; player.roll = 0; S.camH = EYE_H;
  S.grace = GRACE_T;
  S.elapsed = 0;
  dom.fxFade.style.opacity = '0';
  A.setAmb(2);
  hudCache.brk = -1; hudCache.prompt = null; hudCache.actShow = null;
}

function updateSinkhole(dt) {
  if (S.phase === 'sinkhole') {
    if (!S.sinkHold) S.sinkT += dt;
    const t = S.sinkT;
    const k = clamp(t / 1.12, 0, 1);
    const e = k * k * (3 - 2 * k);
    S.holeR = 0.22 + 2.02 * e;
    const sc = S.holeR;
    holeDisc.scale.setScalar(sc); holeRimGroup.scale.setScalar(sc);
    crackMesh.scale.setScalar(0.3 + 0.75 * e);
    crackMesh.material.opacity = clamp(t / 0.22, 0, 1) * 0.95;
    S.sinkShake = 0.012 + 0.055 * e;
    if (!S.sinkHold) {
      if (t > 0.14 && !S.crack1) { S.crack1 = true; A.crackBurst(); }
      if (t > 0.72 && !S.crack2) { S.crack2 = true; A.crackBurst(); vibrate(40); }
      player.pitch = damp(player.pitch, -0.62 * e, 6, dt);
    }
    S.spawnAcc += dt;
    while (S.spawnAcc > 0.035) { S.spawnAcc -= 0.035; spawnDebris(1); }
    cameraSinkView();
    updateDebris(dt);
    if (!S.sinkHold && t >= 1.12) beginFall();
    return;
  }
  if (S.phase === 'fall') {
    S.fallT += dt;
    const ft = S.fallT;
    S.sinkShake = Math.max(0.01, S.sinkShake - dt * 0.02);
    S.sinkT += dt;
    player.y = EYE_H - Math.min(9.4, 0.5 * 19 * ft * ft);
    player.pitch = damp(player.pitch, 0.74, 4.5, dt);
    player.roll = damp(player.roll, Math.sin(ft * 5.5) * 0.14, 3.5, dt);
    const fade = clamp((ft - 0.26) / 0.6, 0, 1);
    dom.fxFade.style.opacity = fade.toFixed(3);
    cameraSinkView();
    updateDebris(dt);
    if (ft >= 0.98) beginBlackout();
    return;
  }
  if (S.phase === 'blackout') {
    S.blackT += dt;
    S.sinkT += dt;
    S.sinkShake = Math.max(0, S.sinkShake - dt * 0.12);
    cam.position.set(player.x + Math.sin(S.time * 43) * S.sinkShake * 0.4, 0.4, player.z);
    cam.rotation.set(0, 0, Math.sin(S.time * 37) * S.sinkShake, 'YXZ');
    if (S.blackT >= 0.72) beginWake();
    return;
  }
  if (S.phase === 'wake') {
    S.wakeT += dt;
    S.sinkT += dt;
    const wt = S.wakeT;
    const k = easeInOut((wt - 0.15) / 1.8);
    S.camH = 0.42 + (EYE_H - 0.42) * k + Math.sin(S.time * 1.4) * 0.006;
    player.roll = 0.56 * (1 - k);
    player.pitch = 0.62 * (1 - k) + Math.sin(S.time * 0.9) * 0.012 * (1 - k);
    cam.position.set(player.x, S.camH, player.z);
    cam.rotation.set(player.pitch, player.yaw, player.roll, 'YXZ');
    const fade = 1 - clamp((wt - 0.22) / 1.45, 0, 1);
    dom.fxFade.style.opacity = fade.toFixed(3);
    if (wt >= 2.55) enterRoomsPlay();
    return;
  }
}

/* =====================================================
   플레이어 이동 · 시점 · 카메라
   ===================================================== */
function applyLook(dx, dy) {
  if (S.screen !== 'playing') return;
  if (S.phase !== 'street' && S.phase !== 'rooms') return;
  const k = 0.0031 * S.sens;
  player.yaw -= dx * k;
  player.pitch = clamp(player.pitch - dy * k * 0.9, -1.15, 1.15);
  if (S.phase === 'street') {
    // 인트로 자동 걷기 중에는 가벼운 둘러보기만 — 시선이 한참 벗어나지 않게 제한
    player.yaw = clamp(player.yaw, -0.6, 0.6);
    player.pitch = clamp(player.pitch, -0.55, 0.35);
  }
}

/* 낮길 인트로 컷신 — 입력 없이 인도를 따라 싱크홀까지 자동으로 걸어간다 */
function updateStreetAuto(dt) {
  const p = player;
  S.autoT += dt;
  S.running = false; S.runToggle = false; S.crouch = false;
  S.camH = damp(S.camH, EYE_H, 10, dt);
  const ramp = easeInOut(S.autoT / AUTO_WALK_RAMP);
  const spd = AUTO_WALK_SPD * (0.5 + 0.5 * ramp);   // 1.6 → 3.2 m/s, 자연스럽게 출발
  const ox = p.x, oz = p.z;
  p.z = clamp(p.z - spd * dt, ST.boundZ[0], ST.boundZ[1]);
  p.x = damp(p.x, ST.startX, 2.4, dt);              // 인도 한가운데로 부드럽게
  const moved = Math.hypot(p.x - ox, p.z - oz);
  if (moved > 0.0004) {
    p.bobT += moved * 2.8;
    p.stepAcc += moved;
    if (p.stepAcc >= 1.42) { p.stepAcc = 0; A.footstep(false, false, true); }
    S.moving = true;
  } else S.moving = false;
  // 시점: 손으로 드래그하지 않으면 도로 쪽 앞을 부드럽게 바라보고, 싱크홀이 가까워지면 살짝 아래로
  if (look.id === null) {
    const near = easeInOut((STREET_TRIGGER_Z + 3.4 - p.z) / 3.4);
    p.yaw = damp(p.yaw, 0, 2.0, dt);
    p.pitch = damp(p.pitch, -0.02 - 0.24 * near, 2.8, dt);
  }
  if (p.z <= STREET_TRIGGER_Z) beginSinkhole();
}

function updatePlayer(dt, onStreet) {
  if (onStreet) { updateStreetAuto(dt); return; }
  const p = player;
  let mx = input.moveX, my = input.moveY;
  if (KB.KeyW || KB.ArrowUp) my += 1;
  if (KB.KeyS || KB.ArrowDown) my -= 1;
  if (KB.KeyD || KB.ArrowRight) mx += 1;
  if (KB.KeyA || KB.ArrowLeft) mx -= 1;
  const mlen = Math.hypot(mx, my);
  if (mlen > 1) { mx /= mlen; my /= mlen; }
  const moving = mlen > 0.08;
  const shift = !!(KB.ShiftLeft || KB.ShiftRight);
  if (S.crouch && moving && (S.runToggle || shift) && S.stamina > 0.5) S.crouch = false;
  const wantRun = (S.runToggle || shift) && moving && S.stamina > 0.5 && !S.crouch;
  S.running = wantRun;
  if (S.running) {
    S.stamina = Math.max(0, S.stamina - STAM_DRAIN * dt);
    S.regenDelay = 0.85;
    if (S.stamina <= 0) { S.running = false; S.runToggle = false; }
  } else {
    S.regenDelay -= dt;
    if (S.regenDelay <= 0) S.stamina = Math.min(STAM_MAX, S.stamina + STAM_REGEN * dt);
  }
  if (S.dev.inf) S.stamina = STAM_MAX;
  if (S.runToggle && S.stamina <= 0.5) S.runToggle = false;
  S.camH = damp(S.camH, S.crouch ? EYE_CROUCH : EYE_H, 10, dt);

  const speed = S.running ? RUN : (S.crouch ? CROUCH_SPD : WALK);
  const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
  const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
  let vx = fx * my + rx * mx, vz = fz * my + rz * mx;
  const vlen = Math.hypot(vx, vz);
  if (vlen > 1) { vx /= vlen; vz /= vlen; }
  let nx = p.x + vx * speed * dt, nz = p.z + vz * speed * dt, moved;
  if (onStreet) {
    nx = clamp(nx, ST.boundX[0], ST.boundX[1]); nz = clamp(nz, ST.boundZ[0], ST.boundZ[1]);
    moved = Math.hypot(nx - p.x, nz - p.z);
  } else {
    const res = resolveCollision(nx, nz, PLAYER_R);
    nx = res.x; nz = res.z;
    moved = Math.hypot(nx - p.x, nz - p.z);
  }
  p.x = nx; p.z = nz;

  if (moved > 0.0004) {
    p.bobT += moved * (S.running ? 2.35 : S.crouch ? 3.0 : 2.8);
    p.stepAcc += moved;
    const stepLen = S.running ? 1.95 : (S.crouch ? 1.05 : 1.42);
    if (p.stepAcc >= stepLen) {
      p.stepAcc = 0;
      A.footstep(S.running, S.crouch, onStreet);
      if (!onStreet) emitSound(p.x, p.z, S.running ? NOISE.RUN : (S.crouch ? NOISE.CROUCH : NOISE.WALK), S.running ? '달리기 발소리' : (S.crouch ? '웅크린 발소리' : '걷기 발소리'));
    }
    S.moving = true;
  } else {
    p.bobT += dt * 0.6;
    S.moving = false;
  }

  if (onStreet && p.z <= STREET_TRIGGER_Z) beginSinkhole();
}

function updateCamera(dt) {
  const p = player;
  const amp = S.running ? 0.06 : (S.crouch ? 0.024 : 0.032);
  const bobY = Math.sin(p.bobT * 2) * amp + Math.sin(S.time * 1.6) * 0.008;
  const roll = Math.sin(p.bobT) * (S.running ? 0.009 : 0.005);
  let sx = 0, sy = 0, sz = 0;
  if (S.shake > 0.0004 && S.effects) {
    const t = S.time;
    sx = Math.sin(t * 37.3) * S.shake * 0.9;
    sy = Math.sin(t * 29.1 + 1.3) * S.shake * 0.7;
    sz = Math.sin(t * 23.7 + 0.7) * S.shake * 1.2;
  }
  cam.position.set(p.x, S.camH + bobY, p.z);
  cam.rotation.set(p.pitch + sx, p.yaw + sy, roll + sz, 'YXZ');
}

/* =====================================================
   괴물 AI — 눈 감지(시야 LOS) + 소리(청각) + A* 추격
   ===================================================== */
function resetStalker() {
  const st = stalker;
  const far = SPAWN_POINTS.filter(function (p) { return Math.hypot(p[0] - SPAWN.x, p[1] - SPAWN.z) > 24; });
  const pool = far.length ? far : SPAWN_POINTS;
  const sp = pool[Math.floor(Math.random() * pool.length)];
  st.x = sp[0]; st.z = sp[1];
  st.yaw = Math.random() * Math.PI * 2;
  st.state = 'patrol'; st.path = []; st.waitT = 1.3 + Math.random() * 1.2; st.waitMax = st.waitT;
  st.scanBase = st.yaw; st.repathT = 0; st.lostT = 0; st.alertT = 0; st.heardT = -99; st.heardLabel = ''; st.frozen = S.dev.frozen;
  st.lastKnown = { x: st.x, z: st.z }; st.soundPos = { x: st.x, z: st.z };
  st.seeing = false; st.phase = 0; st.moving = false; st.stepAcc = 0; st.searchPhase = 'go'; st.searchT = 0; st.scanDur = 3; st.stuckT = 0;
  st.guessN = 0; st.lastDirX = 0; st.lastDirZ = 0;
  if (st.model) st.model.visible = true;
}

function stalkerPickWaypoint() {
  const st = stalker;
  const minD = S.grace > 0 ? 13 : 5.5;
  let cands = WAYPOINTS.filter(function (w) { return Math.hypot(w[0] - st.x, w[1] - st.z) > 5.5 && Math.hypot(w[0] - player.x, w[1] - player.z) > minD; });
  if (!cands.length) cands = WAYPOINTS.filter(function (w) { return Math.hypot(w[0] - st.x, w[1] - st.z) > 5.5; });
  if (!cands.length) return;
  cands.sort(function (a, b) { return Math.hypot(a[0] - st.x, a[1] - st.z) - Math.hypot(b[0] - st.x, b[1] - st.z); });
  const pool = cands.slice(0, Math.min(7, cands.length));
  const w = pool[Math.floor(Math.random() * pool.length)];
  st.path = findPath(st.x, st.z, w[0], w[1]);
}

function enterSearch(st) {
  st.state = 'search'; st.waitT = 0; st.alertT = 0;
  st.searchPhase = 'go'; st.searchT = 0; st.lostT = 0;
  st.path = findPath(st.x, st.z, st.lastKnown.x, st.lastKnown.z);
}

/* 청각: 소리 이벤트(발소리·분전반 CLUNK·잠긴 EXIT 등) */
function emitSound(x, z, radius, label) {
  S.noise.last = { x: x, z: z, radius: radius, label: label || '', t: S.time, dist: null, heard: false };
  if (S.screen !== 'playing' || S.phase !== 'rooms') return;
  const st = stalker;
  const d = Math.hypot(st.x - x, st.z - z);
  S.noise.last.dist = d;
  if (d > radius) return;
  if (S.grace > 0) return;
  S.noise.last.heard = true;
  st.soundPos.x = x; st.soundPos.z = z;
  st.lastKnown.x = x; st.lastKnown.z = z;
  st.lostT = 0; st.heardT = S.time; st.heardLabel = label || '';
  if (st.state === 'chase') {
    st.repathT = 0;
  } else if (st.state === 'noticed') {
    st.alertT = Math.max(st.alertT, 0.08); st.repathT = 0;
  } else {
    const wasSearch = st.state === 'search';
    st.state = 'noticed'; st.alertT = wasSearch ? 0.06 : 0.12; st.path = []; st.waitT = 0; st.repathT = 0;
    A.sting(); vibrate(30);
  }
}

/* 시야: 눈으로 본다 — 자세별 감지 거리·시야각 + 벽/기둥 LOS */
function canSeePlayer(st) {
  if (S.grace > 0) return false;
  const dx = player.x - st.x, dz = player.z - st.z;
  const dist = Math.hypot(dx, dz);
  const cfg = S.crouch ? SIGHT.crouch : (S.running ? SIGHT.run : SIGHT.walk);
  if (dist > cfg.range) return false;
  if (dist > NEAR_SENSE) {
    const fx = -Math.sin(st.yaw), fz = -Math.cos(st.yaw);
    const dot = (dx * fx + dz * fz) / dist;
    if (dot < Math.cos(cfg.half)) return false;
  }
  return lineFree(st.x, st.z, player.x, player.z);
}

function noticePlayer(st) {
  st.state = 'noticed'; st.alertT = 0.14; st.path = []; st.waitT = 0; st.repathT = 0; st.lostT = 0; st.stuckT = 0; st.guessN = 0;
  st.lastKnown.x = player.x; st.lastKnown.z = player.z;
  st.soundPos.x = player.x; st.soundPos.z = player.z;
  S.spotted++;
  A.sting(); vibrate(40);
}
function onChaseStart() {
  if (S.time - S.chaseRoarT > 6) {
    S.chaseRoarT = S.time;
    A.grabRoar();
  }
}

function updateStalker(dt) {
  const st = stalker, p = player;
  if (S.phase !== 'rooms') { st.moving = false; return; }
  if (st.frozen) { st.moving = false; return; }
  const dx = p.x - st.x, dz = p.z - st.z;
  const dist = Math.hypot(dx, dz);
  st.seeing = canSeePlayer(st);

  if (S.grace > 0) S.grace = Math.max(0, S.grace - dt);

  // 접촉 — 벽·기둥이 사이에 막고 있지 않으면 잡힌다 (바닥이 같은 rooms 단계)
  if (dist < CATCH_DIST && lineFree(st.x, st.z, p.x, p.z)) {
    if (!S.dev.god && S.grace <= 0) { triggerJumpscare(); return; }
  }
  if (st.seeing) {
    st.lastKnown.x = p.x; st.lastKnown.z = p.z;
    if (S.moving) { st.lastDirX = -Math.sin(p.yaw); st.lastDirZ = -Math.cos(p.yaw); }
    st.guessN = 0;
    if (st.state === 'patrol' || st.state === 'search') noticePlayer(st);
    else if (st.state === 'chase') st.lostT = 0;
    else if (st.state === 'noticed' && dist < NEAR_SENSE) st.alertT = Math.min(st.alertT, 0.06);
  } else if (dist < NEAR_SENSE && st.state !== 'chase' && st.state !== 'noticed') {
    // 가까이 지나가면 눈이 마주치지 않아도 기척을 느낀다 (벽 너머는 제외)
    if (lineFree(st.x, st.z, p.x, p.z)) noticePlayer(st);
  }

  if (st.alertT > 0) {
    st.alertT -= dt;
    if (st.alertT <= 0 && st.state === 'noticed') { st.state = 'chase'; st.lostT = 0; st.repathT = 0; st.stuckT = 0; onChaseStart(); }
  }

  if (st.state === 'noticed') {
    const tx = st.lastKnown.x - st.x, tz = st.lastKnown.z - st.z;
    st.yaw = turnToward(st.yaw, Math.atan2(-tx, -tz), dt * 10);
  } else if (st.state === 'chase') {
    st.lostT += dt;
    const dT = Math.hypot(st.lastKnown.x - st.x, st.lastKnown.z - st.z);
    if (st.lostT > STALK_CHASE_MEMORY) enterSearch(st);
    else if (!st.seeing && st.path.length === 0 && dT < 0.95) {
      // 마지막 목격 지점에 도착했는데 안 보이면 — 플레이어가 달려간 방향으로 더 쫓아가 본다 (모서리를 돌아 사라져도 계속 추격)
      let guessed = false;
      if (st.lostT > 0.3 && st.guessN < STALK_GUESS_MAX) {
        const dlen = Math.hypot(st.lastDirX, st.lastDirZ);
        if (dlen > 0.1) {
          const gx = clamp(st.lastKnown.x + st.lastDirX / dlen * STALK_GUESS_STEP, 0.6, W - 0.6);
          const gz = clamp(st.lastKnown.z + st.lastDirZ / dlen * STALK_GUESS_STEP, 0.6, D - 0.6);
          if (Math.hypot(gx - st.x, gz - st.z) > 0.9) {
            st.guessN++;
            st.lastKnown.x = gx; st.lastKnown.z = gz;
            st.path = findPath(st.x, st.z, gx, gz);
            st.repathT = STALK_REPATH;
            guessed = true;
          }
        }
      }
      if (!guessed) enterSearch(st);
    } else {
      st.repathT -= dt;
      if (st.repathT <= 0) {
        st.path = findPath(st.x, st.z, st.lastKnown.x, st.lastKnown.z);
        st.repathT = STALK_REPATH;
      }
    }
  } else if (st.state === 'search') {
    if (st.searchPhase === 'go') {
      st.lostT += dt;
      if (!st.path.length || st.lostT > 4.4) {
        st.searchPhase = 'look'; st.searchDur = 3.0 + Math.random() * 0.6; st.searchT = st.searchDur; st.scanBase = st.yaw;
      }
    } else {
      st.searchT -= dt;
      st.yaw = st.scanBase + Math.sin((st.searchDur - st.searchT) * 2.2) * 1.25;
      if (st.searchT <= 0) { st.state = 'patrol'; st.waitT = 0; st.path = []; st.lostT = 0; }
    }
  } else if (st.state === 'patrol') {
    if (st.waitT > 0) {
      st.waitT -= dt;
      st.yaw = st.scanBase + Math.sin((st.waitMax - st.waitT) * 1.7) * 0.8;
    } else if (!st.path.length) {
      st.waitT = 1.0 + Math.random() * 1.5; st.waitMax = st.waitT; st.scanBase = st.yaw;
      stalkerPickWaypoint();
    }
  }

  // ---- 이동 ----
  // 추격 중 눈에 보이면 경로를 따지지 않고 플레이어를 곧장 덮친다
  const direct = (st.state === 'chase' && st.seeing);
  if (st.state !== 'noticed' && !(st.state === 'search' && st.searchPhase === 'look') && st.waitT <= 0 && (st.path.length || direct)) {
    const spdBase = st.state === 'chase' ? STALK_CHASE : st.state === 'search' ? STALK_SEARCH : STALK_PATROL;
    let spd = spdBase;
    if (st.state === 'chase' && dist < STALK_LUNGE_DIST && lineFree(st.x, st.z, p.x, p.z)) spd *= STALK_LUNGE_MUL;
    const tx = direct ? p.x : st.path[0][0], tz = direct ? p.z : st.path[0][1];
    let mx = tx - st.x, mz = tz - st.z;
    const d = Math.hypot(mx, mz);
    if (!direct && d < 0.24) { st.path.shift(); }
    else if (d > 0.02) {
      mx /= d; mz /= d;
      const ox = st.x, oz = st.z, want = spd * dt;
      const res = resolveCollision(st.x + mx * spd * dt, st.z + mz * spd * dt, STALK_R);
      st.x = res.x; st.z = res.z;
      const prog = Math.hypot(st.x - ox, st.z - oz);
      st.moving = true;
      const ty = Math.atan2(-mx, -mz);
      st.yaw = turnToward(st.yaw, ty, dt * (st.state === 'chase' ? 11 : 5.5));
      st.phase += dt * spd * 2.35;
      st.stepAcc += spd * dt;
      if (st.stepAcc > 1.45) {
        st.stepAcc = 0;
        const sv = 1 - dist / 12;
        if (sv > 0.05) A.stalkerStep(sv * (st.state === 'chase' ? 1.0 : 0.55));
      }
      // 막힘 감지 — 벽·기둥 모서리나 좁은 입구에 끼이면 즉시 재경로·경로 노드 넘기기
      if (prog < want * 0.35) {
        st.stuckT += dt;
        if (st.stuckT > 0.22 && st.state === 'chase') st.repathT = 0;
        if (st.stuckT > 0.42) {
          if (!direct && st.path.length > 1) st.path.shift();
          if (prog < want * 0.12) {
            const c = nearestFreeCell(st.x, st.z);
            if (c) { st.x = c[0] * GS + GS / 2; st.z = c[1] * GS + GS / 2; st.path = []; }
          }
          st.repathT = 0; st.stuckT = 0;
        }
      } else st.stuckT = 0;
    }
  }
}

/* =====================================================
   상호작용 — 분전반 5개 · EXIT
   ===================================================== */
function toggleRun() {
  if (S.screen !== 'playing' || S.phase !== 'rooms') return;
  if (S.crouch) S.crouch = false;
  S.runToggle = !S.runToggle;
  if (S.runToggle && S.stamina <= 0.5) S.runToggle = false;
  if (S.runToggle) S.running = true;
}
function toggleCrouch() {
  if (S.screen !== 'playing' || S.phase !== 'rooms') return;
  S.crouch = !S.crouch;
  if (S.crouch) { S.runToggle = false; S.running = false; }
}

function pulseBrkPill() {
  if (!dom.brkPill) return;
  dom.brkPill.classList.remove('pulse'); void dom.brkPill.offsetWidth; dom.brkPill.classList.add('pulse');
}

function updateInteract() {
  if (S.phase !== 'rooms' || S.screen !== 'playing') { S.interact = null; return; }
  const p = player;
  const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
  let best = null, bestScore = 1e9;
  for (let i = 0; i < breakers.length; i++) {
    const b = breakers[i];
    if (b.on) continue;
    const dx = b.fx - p.x, dz = b.fz - p.z;
    const d = Math.hypot(dx, dz);
    if (d > 2.2) continue;
    const side = (p.x - b.def.x) * b.nx + (p.z - b.def.z) * b.nz;   // 패널 정면 쪽에 서 있는지
    if (side < 0.25) continue;
    const facing = d > 0.001 ? (dx * fx + dz * fz) / d : 1;
    if (d > 0.85 && facing < 0.42) continue;
    const score = d - facing * 0.8;
    if (score < bestScore) {
      bestScore = score;
      best = { type: 'breaker', idx: i, label: '분전반 ' + b.def.id + ' 켜기 · ' + b.def.code, act: '켜기', ic: '⚡' };
    }
  }
  // EXIT 문
  {
    const ex = EXIT_DEF.x, ez = EXIT_DEF.z + 0.6;
    const dx = ex - p.x, dz = ez - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 2.7 && (p.z - EXIT_DEF.z) > 0.25) {
      const facing = d > 0.001 ? (dx * fx + dz * fz) / d : 1;
      if (d < 1.05 || facing > 0.42) {
        const score = d - facing * 0.8 - 0.35;
        if (score < bestScore) {
          bestScore = score;
          if (S.exitUnlocked) best = { type: 'exit', ready: true, label: 'EXIT — 문 열기', act: '나가기', ic: '🚪' };
          else best = { type: 'exit', ready: false, label: 'EXIT — 잠김 · 분전반 ' + (BREAKER_TOTAL - S.breakers) + '개 남음', act: '잠김', ic: '🚪' };
        }
      }
    }
  }
  S.interact = best;
}

function doInteract() {
  if (S.screen !== 'playing' || S.phase !== 'rooms') return;
  const it = S.interact;
  if (!it) return;
  if (it.type === 'breaker') { flipBreaker(it.idx); return; }
  if (it.type === 'exit') {
    if (S.exitUnlocked) clearGame();
    else { A.locked(); vibrate(30); emitSound(player.x, player.z, NOISE.LOCKED, '잠긴 EXIT'); }
    return;
  }
}

function flipBreaker(idx) {
  const b = breakers[idx];
  if (!b || b.on) return;
  b.on = true; b.leverT = 0; b.onAge = 0;
  b.ledMat.color.setHex(0x3cff7c);
  b.glowMat.color.setHex(0x46ff88);
  S.breakers++;
  A.breakerClunk();
  vibrate(28);
  emitSound(player.x, player.z, NOISE.BREAKER, '분전반 켜짐');
  S.powerFlickT = 1.05;
  S.powerFlickPos.x = b.def.x; S.powerFlickPos.z = b.def.z;
  pulseBrkPill();
  if (S.breakers >= BREAKER_TOTAL && !S.exitUnlocked) unlockExit();
}

function unlockExit() {
  if (S.exitUnlocked) return;
  S.exitUnlocked = true;
  refreshExitVisuals();
  A.powerOn();
  S.chimeAt = S.time + 0.55;
  vibrate([30, 40, 30]);
  emitSound(EXIT_DEF.x, EXIT_DEF.z + 1, NOISE.EXIT, 'EXIT 잠금 해제');
}

function updateBreakersFx(dt) {
  const t = S.time;
  for (let i = 0; i < breakers.length; i++) {
    const b = breakers[i];
    if (b.leverT < 1) {
      b.leverT = Math.min(1, b.leverT + dt / 0.22);
      b.lever.rotation.x = LEVER_OFF + (LEVER_ON - LEVER_OFF) * easeInOut(b.leverT);
    }
    if (b.on) {
      b.onAge += dt;
      b.glowMat.opacity = 0.74 + 0.2 * Math.sin(t * 4.2 + i * 1.7);
    } else {
      b.glowMat.opacity = 0.5 + 0.2 * Math.sin(t * 2.6 + i);
    }
  }
}

/* =====================================================
   위험도 · 화면 효과 · HUD
   ===================================================== */
function setDangerFx(op, on) {
  if (fxCache.dOp !== op) { fxCache.dOp = op; dom.fxDanger.style.opacity = op === 0 ? '0' : op.toFixed(2); }
  if (fxCache.dOn !== on) { fxCache.dOn = on; dom.fxDanger.classList.toggle('on', on); }
}

function applyRoomLight() {
  if (!roomAmb) return;
  const b = S.dev.on && S.dev.bright;
  roomAmb.intensity = b ? 1.7 : 1.3;
  roomHemi.intensity = b ? 1.8 : 1.4;
  roomDir.intensity = b ? 2.2 : 1.2;
}

function updateDanger(dt) {
  if (S.phase !== 'rooms' || S.dev.noDanger) {
    S.danger = damp(S.danger, 0, 8, dt); if (S.danger < 0.02) S.danger = 0;
    A.setDrone(0);
    if (S.effects) setDangerFx(0, false);
    return;
  }
  const st = stalker;
  const dist = Math.hypot(st.x - player.x, st.z - player.z);
  const chasing = st.state === 'chase' || st.state === 'noticed';
  let d = clamp((14 - dist) / 13, 0, 1) * 0.7;
  if (chasing) d = Math.max(d, 0.4 + 0.6 * clamp((10 - dist) / 10, 0, 1));
  if (st.seeing) d = Math.max(d, 0.32 + 0.3 * clamp((12 - dist) / 12, 0, 1));
  S.danger = damp(S.danger, d, 4.5, dt);
  if (S.danger > 0.07) {
    S.hbT -= dt;
    if (S.hbT <= 0) {
      A.heartbeat(S.danger * (chasing ? 1 : 0.75));
      S.hbT = 60 / (54 + 96 * S.danger);
    }
  } else S.hbT = 0;
  A.setDrone(chasing ? 1 : (st.state === 'search' ? 0.4 : 0));
  if (S.effects) {
    setDangerFx(Math.round(S.danger * 0.82 * 100) / 100, S.danger > 0.55);
    if (!S.lowSpec) {
      const nop = Math.round((0.04 + S.danger * 0.1) * 1000);
      if (fxCache.nOp !== nop) { fxCache.nOp = nop; dom.fxNoise.style.opacity = (nop / 1000).toFixed(3); }
    }
    S.shake = S.danger * 0.01 + (chasing ? 0.005 : 0);
  } else {
    setDangerFx(0, false);
    S.shake = 0;
  }
}

const NOISE_META = [['🔇', '정지'], ['🤫', '웅크림'], ['🔈', '걷기'], ['🔊', '달리기']];
function updateHUD() {
  // 도입부 컷신(낮길 자동 걷기 → 싱크홀 → 추락 → 암전 → 눈뜸): 이동·상태 HUD는 숨기고 우상단(소리·설정·일시정지)만 남긴다
  const cut = (S.phase === 'street' || S.phase === 'sinkhole' || S.phase === 'fall' || S.phase === 'blackout' || S.phase === 'wake');
  if (hudCache.cut !== cut) { hudCache.cut = cut; dom.hud.classList.toggle('cut', cut); }
  if (hudCache.brk !== S.breakers) {
    hudCache.brk = S.breakers;
    dom.brkVal.textContent = S.breakers + '/' + BREAKER_TOTAL;
    dom.brkPill.classList.toggle('full', S.breakers >= BREAKER_TOTAL);
  }
  const sw = Math.round(S.stamina);
  if (hudCache.sta !== sw) {
    hudCache.sta = sw;
    dom.staFill.style.width = sw + '%';
    dom.staFill.parentElement.parentElement.classList.toggle('tired', sw < 15);
  }
  const canMove = (S.phase === 'street' || S.phase === 'rooms');
  const lv = (canMove && S.moving) ? (S.running ? 3 : (S.crouch ? 1 : 2)) : 0;
  if (hudCache.noise !== lv) {
    hudCache.noise = lv;
    dom.noiseStat.className = 'stat noise lv' + lv;
    dom.noiseStat.setAttribute('data-lv', String(lv));
    dom.noiseIc.textContent = NOISE_META[lv][0];
    dom.noiseLab.textContent = NOISE_META[lv][1];
  }
  const runOn = S.runToggle || S.running;
  if (hudCache.run !== runOn) { hudCache.run = runOn; dom.btnRun.classList.toggle('on', runOn); }
  if (hudCache.crouch !== S.crouch) { hudCache.crouch = S.crouch; dom.btnCrouch.classList.toggle('on', S.crouch); }

  let ptext = '', actShow = false, actLabel = '', actIc = '', actCls = 'abtn act', pOk = false;
  if (S.interact && S.phase === 'rooms') {
    actShow = true;
    const it = S.interact;
    actLabel = it.act || '확인'; actIc = it.ic || '⚡'; ptext = it.label || '';
    if (it.type === 'exit') { actCls = it.ready ? 'abtn act exit' : 'abtn act lock'; pOk = !!it.ready; }
  }
  if (hudCache.prompt !== ptext || fxCache.pOk !== pOk) {
    hudCache.prompt = ptext; fxCache.pOk = pOk;
    dom.prompt.textContent = ptext;
    dom.prompt.classList.toggle('off', !ptext);
    dom.prompt.classList.toggle('ok', pOk);
  }
  if (hudCache.actShow !== actShow) { hudCache.actShow = actShow; dom.btnAct.classList.toggle('off', !actShow); }
  if (actShow) {
    if (dom.btnAct.className !== actCls) dom.btnAct.className = actCls;
    const lab = actLabel + '|' + actIc;
    if (hudCache.actLabel !== lab) {
      hudCache.actLabel = lab;
      dom.btnActTxt.textContent = actLabel;
      dom.btnActIc.textContent = actIc;
    }
  }
}

/* =====================================================
   화면 전환 — 일시정지 · 타이틀 · 점프스케어 · 결과
   ===================================================== */
function pauseGame() {
  if (S.screen !== 'playing') return;
  S.screen = 'paused';
  S.runToggle = false; S.running = false; input.moveX = 0; input.moveY = 0; resetJoy();
  dom.pauseInfo.textContent = '분전반 ' + S.breakers + '/' + BREAKER_TOTAL + ' · ' + fmtTime(S.elapsed);
  dom.settingsModal.classList.add('hidden');
  dom.pauseModal.classList.remove('hidden');
  A.setPaused(true); A.setDrone(0);
  S.danger = 0; S.shake = 0; S.sinkShake = 0;
  if (S.effects) setDangerFx(0, false);
}
function resumeGame() {
  if (S.screen !== 'paused') return;
  dom.pauseModal.classList.add('hidden');
  dom.settingsModal.classList.add('hidden');
  S.screen = 'playing';
  A.setPaused(false);
}

function prepareTitle() {
  S.phase = 'street'; S.grace = 0; S.interact = null; S.danger = 0; S.shake = 0; S.sinkShake = 0;
  S.crouch = false; S.runToggle = false; S.running = false; S.moving = false; S.camH = EYE_H;
  const st = stalker;
  st.x = 37.5; st.z = 23.3; st.yaw = Math.PI; st.state = 'patrol'; st.moving = false; st.phase = 0; st.path = []; st.waitT = 0; st.seeing = false; st.frozen = false;
  if (stalkerRoot) stalkerRoot.visible = true;
  holeGroup.visible = false;
  dom.fxFade.style.opacity = '0';
  setDangerFx(0, false); fxCache.nOp = -1; dom.fxNoise.style.opacity = '';
  dom.prompt.classList.add('off'); dom.btnAct.classList.add('off');
  A.setDrone(0);
  applyPhaseVisuals();
}

function toTitle() {
  S.screen = 'title';
  S.introOn = false; dom.intro.classList.add('hidden');
  S.jumpT = 0;
  jumpFace.visible = false; jumpLight.intensity = 0; jumpLight.visible = false;
  dom.fxFlash.classList.remove('on');
  [dom.overScreen, dom.clearScreen, dom.pauseModal, dom.settingsModal, dom.logModal].forEach(function (e) { e.classList.add('hidden'); });
  dom.hud.classList.add('off');
  dom.titleScreen.classList.remove('hidden');
  A.setPlaying(false); A.setPaused(false);
  prepareTitle();
  updateTitle(0);
}

function updateTitle(dt) {
  const t = S.time;
  cam.position.set(36.5 + Math.sin(t * 0.11) * 0.34, 1.62 + Math.sin(t * 0.6) * 0.02, 29.6 + Math.sin(t * 0.17) * 0.38);
  cam.rotation.set(0.015 + Math.sin(t * 0.21) * 0.01, 0.175 + Math.sin(t * 0.09) * 0.04, Math.sin(t * 0.5) * 0.005, 'YXZ');
  stalker.x = 37.5; stalker.z = 23.3; stalker.yaw = Math.PI + Math.sin(t * 0.33) * 0.1;
  stalker.moving = false; stalker.phase = 0;
}

function triggerJumpscare() {
  if (S.screen !== 'playing') return;
  S.screen = 'jump'; S.jumpT = 0;
  S.running = false; S.runToggle = false; S.crouch = false;
  S.interact = null;
  if (stalkerRoot) stalkerRoot.visible = false;
  dom.hud.classList.add('off');
  dom.prompt.classList.add('off'); dom.btnAct.classList.add('off');
  dom.fxFlash.classList.remove('on'); void dom.fxFlash.offsetWidth; dom.fxFlash.classList.add('on');
  jumpFace.visible = true;
  jumpFace.position.set(0, -0.42, -1.30);
  jumpFace.scale.setScalar(0.72);
  jumpFace.rotation.set(0, 0, 0);
  jumpLight.intensity = 0; jumpLight.visible = true;
  A.jumpscare(); A.setDrone(0); A.setPlaying(false);
  const jd = A.jumpDuration ? A.jumpDuration() : JUMP_FALLBACK_DUR;
  S.jumpDur = (typeof jd === 'number' && isFinite(jd) && jd > 0.5) ? jd : JUMP_FALLBACK_DUR;
  vibrate([90, 60, 160]);
}

function updateJump(dt) {
  S.jumpT += dt;
  const t = S.jumpT;
  const dur = (S.jumpDur && S.jumpDur > 0.5) ? S.jumpDur : JUMP_FALLBACK_DUR;
  const k = Math.min(1, t / 0.30);
  const ease = 1 - Math.pow(1 - k, 3);
  const creep = clamp((t - 0.30) / Math.max(0.2, dur - 0.30), 0, 1);
  const vibr = 1 + 0.9 * creep;
  jumpFace.position.set(Math.sin(t * 43) * 0.02 * vibr, -0.42 + 0.44 * ease + 0.05 * creep + Math.sin(t * 35) * 0.02 * vibr, -1.30 + 0.64 * ease + 0.09 * creep);
  jumpFace.scale.setScalar(0.72 + 0.40 * ease + 0.10 * creep);
  jumpFace.rotation.z = Math.sin(t * 39) * 0.045 * vibr;
  jumpLight.intensity = (5.6 + 1.1 * creep) * ease * (0.88 + 0.12 * Math.abs(Math.sin(t * 31)));
  jumpMats.eyeHalo.opacity = 0.26 + 0.16 * Math.abs(Math.sin(t * 47));
  if (jumpHead) {
    jumpHead.rotation.x = -0.05 + Math.sin(t * 55) * 0.05 * vibr + 0.12 * ease + 0.06 * creep;
    jumpHead.rotation.z = Math.sin(t * 47) * 0.07 * vibr;
  }
  for (let i = 0; i < jumpTentacles.length; i++) {
    const tn = jumpTentacles[i];
    tn.g.rotation.x = tn.rx + Math.sin(t * 21 + tn.ph) * 0.3 * vibr - 0.3 * ease;
    tn.g.rotation.z = Math.sin(t * 25 + tn.ph * 1.4) * 0.24 * vibr;
  }
  const hx = 0.9 - 0.36 * ease - 0.10 * creep;
  if (jumpHandL) { jumpHandL.position.x = -hx * 0.14; jumpHandL.rotation.z = -0.15 * ease; jumpHandL.position.y = Math.sin(t * 41) * 0.02 * vibr; }
  if (jumpHandR) { jumpHandR.position.x = hx * 0.14; jumpHandR.rotation.z = 0.15 * ease; jumpHandR.position.y = Math.cos(t * 37) * 0.02 * vibr; }
  cam.position.set(player.x, S.camH + Math.sin(t * 55) * 0.03 * vibr, player.z);
  cam.rotation.set(player.pitch + Math.sin(t * 47) * 0.07 * vibr, player.yaw + Math.sin(t * 41) * 0.09 * vibr, Math.sin(t * 39) * 0.12 * (0.8 + 0.5 * creep), 'YXZ');
  if (t >= dur) showGameOver();
}

function showGameOver() {
  S.screen = 'gameover';
  jumpFace.visible = false; jumpLight.intensity = 0; jumpLight.visible = false;
  dom.fxFlash.classList.remove('on');
  dom.overSub.textContent = S.breakers >= BREAKER_TOTAL ? 'EXIT 문 앞에서 붙잡혔다.' : '하얀 복도에 검은 그림자가 덮쳐 왔다.';
  dom.overStats.innerHTML = statHtml([['버틴 시간', fmtTime(S.elapsed)], ['켠 분전반', S.breakers + '/' + BREAKER_TOTAL], ['들킨 횟수', String(S.spotted)]]);
  dom.overScreen.classList.remove('hidden');
}

function clearGame() {
  if (S.screen !== 'playing') return;
  S.screen = 'clear';
  S.runToggle = false; S.crouch = false; S.running = false; S.moving = false;
  S.interact = null;
  A.exitOpen(); setTimeout(function () { A.chime(); }, 650);
  A.setDrone(0); A.setPlaying(false);
  dom.hud.classList.add('off');
  setDangerFx(0, false);
  dom.clearStats.innerHTML = statHtml([['탈출 시간', fmtTime(S.elapsed)], ['켠 분전반', S.breakers + '/' + BREAKER_TOTAL], ['들킨 횟수', String(S.spotted)]]);
  dom.clearScreen.classList.remove('hidden');
  vibrate([20, 40, 20]);
  if (S.effects) S.shake = 0;
}

/* =====================================================
   월드 FX — 형광등 깜빡임 · 파워 플리커 · 동적 라이트 풀링 · EXIT 점멸
   ===================================================== */
let lampPoolT = 0, lampPoolPX = 1e9, lampPoolPZ = 1e9;

function updateLampFx(dt) {
  const t = S.time;
  const pf = S.powerFlickT > 0;
  if (pf) S.powerFlickT = Math.max(0, S.powerFlickT - dt);
  const pfk = pf ? S.powerFlickT / 1.05 : 0;
  for (let i = 0; i < lampDefs.length; i++) {
    const L = lampDefs[i];
    let k = 1;
    if (L.mode === 1) {
      const n1 = Math.sin(t * 13.7 + L.seed) * Math.sin(t * 7.3 + L.seed * 2.1);
      const n2 = Math.sin(t * 31.1 + L.seed * 1.7);
      let on = n1 + n2 * 0.35 > 0.1;
      if (Math.sin(t * 0.9 + L.seed) > 0.72) on = Math.sin(t * 47 + L.seed) > 0;
      k = on ? 1 : 0.12;
    }
    if (pf && Math.abs(L.x - S.powerFlickPos.x) < 10 && Math.abs(L.z - S.powerFlickPos.z) < 10) {
      k *= (Math.sin(t * 58 + i * 1.7) > (0.35 - pfk * 1.05)) ? 1 : 0.06;
    }
    if (Math.abs(k - L.curK) > 0.02) {
      L.curK = k; L.k = k;
      _lampC.setRGB(k, k, k);
      lampIM.setColorAt(i, _lampC);
      const g = 0.22 + 0.78 * k;
      _lampC.setRGB(g, g, g);
      lampGlowIM.setColorAt(i, _lampC);
      lampIM.instanceColor.needsUpdate = true;
      lampGlowIM.instanceColor.needsUpdate = true;
    }
  }
}

function updateLampPool(dt) {
  lampPoolT -= dt;
  const cx = cam.position.x, cz = cam.position.z;
  if (lampPoolT > 0 && Math.abs(cx - lampPoolPX) + Math.abs(cz - lampPoolPZ) < 1.5) return;
  lampPoolT = 0.2; lampPoolPX = cx; lampPoolPZ = cz;
  if (litMode !== 'rooms') { for (let i = 0; i < lampPts.length; i++) lampPts[i].intensity = 0; return; }
  const arr = [];
  for (let i = 0; i < lampDefs.length; i++) {
    const L = lampDefs[i];
    if (L.mode === 1 && L.curK < 0.5) continue;
    const d = (L.x - cx) * (L.x - cx) + (L.z - cz) * (L.z - cz);
    if (d < 225) arr.push([d, L]);
  }
  arr.sort(function (a, b) { return a[0] - b[0]; });
  const base = (S.dev.on && S.dev.bright) ? 11.0 : 8.0;
  const maxOn = S.lowSpec ? 2 : lampPts.length;   // 저사양 모드: 풀링 라이트 2개만
  for (let i = 0; i < lampPts.length; i++) {
    const lp = lampPts[i];
    if (i < arr.length && i < maxOn) {
      const L = arr[i][1];
      lp.position.set(L.x, CEIL_Y - 0.35, L.z);
      const fade = clamp(1 - Math.sqrt(arr[i][0]) / 15, 0, 1);
      lp.intensity = base * (0.35 + 0.65 * fade) * Math.max(0, L.curK);
    } else lp.intensity = 0;
  }
}

function updateExitFx() {
  if (!exitLight) return;
  const t = S.time;
  if (S.exitUnlocked) {
    exitGlowMat.opacity = 0.8 + 0.18 * Math.sin(t * 3.4);
    exitBeaconGlow.opacity = 0.72 + 0.26 * Math.abs(Math.sin(t * 4.6));
    exitLight.intensity = 4.8 + 0.9 * Math.sin(t * 3.4);
  } else {
    exitBeaconGlow.opacity = 0.4 + 0.36 * Math.abs(Math.sin(t * 1.9));
    exitLight.intensity = 1.4 + 0.7 * Math.abs(Math.sin(t * 1.9));
  }
  if (S.chimeAt > 0 && S.time >= S.chimeAt) { S.chimeAt = -1; A.chime(); }
}

/* =====================================================
   메인 루프
   ===================================================== */
let lastT = 0, perfFrameEma = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const rawMs = now - lastT;
  let dt = rawMs / 1000;
  lastT = now;
  if (rawMs > 0 && rawMs < 1000) perfFrameEma += (rawMs - perfFrameEma) * 0.06;
  if (!isFinite(dt) || dt < 0) dt = 0.016;
  if (dt > 0.05) dt = 0.05;
  S.time += dt;

  if (S.introOn) {
    S.introT += dt;
    if (S.introT > 3.55) advanceIntro();
  }

  if (S.screen === 'title') {
    updateTitle(dt);
  } else if (S.screen === 'playing') {
    const ph = S.phase;
    if (ph === 'street' || ph === 'rooms') {
      if (ph === 'rooms') S.elapsed += dt;
      updatePlayer(dt, ph === 'street');
    }
    if (S.phase === 'rooms' && S.screen === 'playing') {
      updateStalker(dt);
      if (S.screen === 'playing') updateDanger(dt);
    }
    if (S.screen === 'playing' && (S.phase === 'sinkhole' || S.phase === 'fall' || S.phase === 'blackout' || S.phase === 'wake')) {
      updateSinkhole(dt);
    }
    if (S.screen === 'playing') {
      if (S.phase === 'rooms') updateInteract(); else S.interact = null;
      if (S.phase === 'street' || S.phase === 'rooms') updateCamera(dt);
      updateHUD();
    }
  } else if (S.screen === 'jump') {
    updateJump(dt);
  } else if (S.screen === 'paused') {
    setDangerFx(0, false);
  }

  applyPhaseVisuals();
  updateLampFx(dt);
  updateLampPool(dt);
  updateExitFx();
  updateBreakersFx(dt);
  animStalker();
  if (S.dev.on && S.dev.bright && litMode === 'rooms') applyRoomLight();
  if (S.dev.on) updateDevHud(dt);
  if (renderer) renderer.render(scene, cam);
}

/* =====================================================
   설정 · 전체화면
   ===================================================== */
function loadSettings() {
  try {
    const j = JSON.parse(localStorage.getItem('lsh2.v1.settings') || 'null');
    if (j) {
      if (typeof j.sens === 'number') S.sens = clamp(j.sens, 0.4, 2.2);
      S.muted = !!j.muted;
      S.lowSpec = !!j.lowSpec;
      S.effects = j.effects !== false;
      S.vibrate = j.vibrate !== false;
      S.fullscreen = j.fullscreen !== false;
    }
  } catch (e) {}
  if (dom.setSens) dom.setSens.value = String(S.sens);
}
function saveSettings() {
  try {
    localStorage.setItem('lsh2.v1.settings', JSON.stringify({ sens: S.sens, muted: S.muted, lowSpec: S.lowSpec, effects: S.effects, vibrate: S.vibrate, fullscreen: S.fullscreen }));
  } catch (e) {}
}
function syncFullscreenToggle() {
  const el = dom.setFullscreen;
  if (!el) return;
  el.classList.toggle('on', !!S.fullscreen);
  el.textContent = S.fullscreen ? '켜짐' : '꺼짐';
  el.setAttribute('aria-pressed', String(!!S.fullscreen));
}
function applySettings(save) {
  S.sens = clamp(parseFloat(dom.setSens.value) || 1.0, 0.4, 2.2);
  dom.sensVal.textContent = S.sens.toFixed(1) + '×';
  function setTgl(el, on, txt) { el.classList.toggle('on', on); el.textContent = txt || (on ? '켜짐' : '꺼짐'); el.setAttribute('aria-pressed', String(on)); }
  setTgl(dom.setMute, !S.muted); setTgl(dom.setLowSpec, S.lowSpec); setTgl(dom.setEffects, S.effects); setTgl(dom.setVibrate, S.vibrate);
  setTgl(dom.setDev, S.dev.on);
  syncFullscreenToggle();
  syncDevButtons();
  dom.btnMute.textContent = S.muted ? '🔇' : '🔊';
  dom.btnMute.classList.toggle('off2', S.muted);
  A.setMuted(S.muted);
  if (renderer) {
    renderer.setPixelRatio(targetPixelRatio());
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    if (scene && scene.fog) {
      if (litMode === 'street') scene.fog.density = S.lowSpec ? 0.0115 : 0.0085;
      else scene.fog.density = S.lowSpec ? 0.035 : 0.027;
    }
    if (litMode === 'rooms') applyRoomLight();
  }
  dom.fxNoise.style.display = (S.effects && !S.lowSpec) ? '' : 'none';
  dom.fxVignette.style.display = S.effects ? '' : 'none';
  if (!S.effects) setDangerFx(0, false);
  fxCache.nOp = -1;
  if (save !== false) saveSettings();
}
function openSettings() {
  S.settingsReturn = (S.screen === 'playing');
  if (S.settingsReturn) {
    S.screen = 'paused';
    S.runToggle = false; input.moveX = 0; input.moveY = 0; resetJoy();
    A.setPaused(true); A.setDrone(0);
    S.danger = 0; S.shake = 0;
    setDangerFx(0, false);
    dom.pauseModal.classList.add('hidden');
  }
  dom.settingsModal.classList.remove('hidden');
}
function closeSettings() {
  dom.settingsModal.classList.add('hidden');
  if (S.settingsReturn) {
    S.settingsReturn = false;
    S.screen = 'playing';
    A.setPaused(false);
  }
}

function resetJoy() {
  input.joyId = null; input.moveX = 0; input.moveY = 0;
  if (dom.joyKnob) dom.joyKnob.style.transform = 'translate(0px, 0px)';
  if (dom.joy) dom.joy.classList.add('idle');
}

function fsElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement || null;
}
function isFullscreen() { return !!fsElement(); }
let fsPending = false, fsReqAt = 0;
function enterFullscreen(force) {
  if (!S.fullscreen || isFullscreen()) return;
  const now = (window.performance && performance.now) ? performance.now() : Date.now();
  if (!force && (fsPending || now - fsReqAt < 600)) return;
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
  if (!req) return;
  fsPending = true; fsReqAt = now;
  try {
    const p = req.call(el);
    if (p && typeof p.then === 'function') {
      p.then(function () { fsPending = false; }, function () { fsPending = false; });
    } else setTimeout(function () { fsPending = false; }, 300);
  } catch (e) { fsPending = false; }
}
function exitFullscreen() {
  if (!isFullscreen()) return;
  const ex = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen;
  if (!ex) return;
  try {
    const p = ex.call(document);
    if (p && typeof p.then === 'function') p.then(function () { fsPending = false; }, function () { fsPending = false; });
  } catch (e) {}
}
function bindFullscreen() {
  function auto(e) {
    if (!S.fullscreen || isFullscreen()) return;
    const t = e && e.target;
    if (t && t.closest && (t.closest('#settingsModal') || t.closest('#logModal') || t.closest('#devHud'))) return;
    enterFullscreen();
  }
  document.addEventListener('pointerup', auto, { passive: true });
  document.addEventListener('click', auto, { passive: true });
  ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange'].forEach(function (evName) {
    document.addEventListener(evName, function () {
      fsPending = false; fsReqAt = 0;
      try { onResize(); } catch (e) {}
      setTimeout(onResize, 120);
      setTimeout(onResize, 400);
    });
  });
}

/* =====================================================
   입력
   ===================================================== */
function bindInput() {
  const canvas = dom.game;

  // ---- 시점 드래그 (화면 왼쪽 절반 바깥 … 캔버스 전체) ----
  canvas.addEventListener('pointerdown', function (e) {
    if (S.screen !== 'playing') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (S.phase !== 'street' && S.phase !== 'rooms') return;
    if (look.id !== null) return;
    look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  });
  canvas.addEventListener('pointermove', function (e) {
    if (look.id !== e.pointerId) return;
    const dx = e.clientX - look.x, dy = e.clientY - look.y;
    look.x = e.clientX; look.y = e.clientY;
    applyLook(dx, dy);
  });
  function lookEnd(e) { if (look.id === e.pointerId) look.id = null; }
  canvas.addEventListener('pointerup', lookEnd);
  canvas.addEventListener('pointercancel', lookEnd);
  canvas.addEventListener('lostpointercapture', lookEnd);
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  // ---- 조이스틱 ----
  const joy = dom.joy, knob = dom.joyKnob;
  function joyMove(e) {
    const r = joy.getBoundingClientRect();
    input.joyCX = r.left + r.width / 2; input.joyCY = r.top + r.height / 2;
    const max = r.width / 2 - 20;
    input.joyMax = max;
    let dx = e.clientX - input.joyCX, dy = e.clientY - input.joyCY;
    const d = Math.hypot(dx, dy);
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    knob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
    let nx = dx / max, ny = -dy / max;
    if (Math.hypot(nx, ny) < 0.14) { nx = 0; ny = 0; }
    input.moveX = nx; input.moveY = ny;
  }
  joy.addEventListener('pointerdown', function (e) {
    if (S.screen !== 'playing' || S.phase !== 'rooms') return;
    e.preventDefault(); e.stopPropagation();
    if (input.joyId !== null) return;
    input.joyId = e.pointerId;
    try { joy.setPointerCapture(e.pointerId); } catch (err) {}
    joy.classList.remove('idle');
    joyMove(e);
  });
  joy.addEventListener('pointermove', function (e) { if (e.pointerId !== input.joyId) return; e.preventDefault(); joyMove(e); });
  function joyEnd(e) { if (e.pointerId !== input.joyId) return; resetJoy(); }
  joy.addEventListener('pointerup', joyEnd);
  joy.addEventListener('pointercancel', joyEnd);
  joy.addEventListener('lostpointercapture', joyEnd);

  // ---- 조작 버튼 ----
  function bindPress(el, down) {
    if (!el) return;
    el.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (S.screen !== 'playing') return;
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      down(e);
    });
  }
  bindPress(dom.btnRun, function () { toggleRun(); });
  bindPress(dom.btnCrouch, function () { toggleCrouch(); });
  bindPress(dom.btnAct, function () { doInteract(); });

  // ---- 상단 HUD 버튼 ----
  dom.btnMute.addEventListener('click', function () { S.muted = !S.muted; applySettings(); if (!S.muted) { A.resume(); } });
  dom.btnGear.addEventListener('click', function () { unlockAudio(); openSettings(); });
  dom.btnPause.addEventListener('click', function () { pauseGame(); });

  // ---- 타이틀 · 인트로 ----
  dom.btnStart.addEventListener('click', function () { unlockAudio(); A.click(); showIntro(); });
  dom.intro.addEventListener('pointerdown', function () { A.click(); advanceIntro(); });
  dom.btnIntroSkip.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  dom.btnIntroSkip.addEventListener('click', function (e) { e.stopPropagation(); A.click(); endIntro(); });
  dom.btnTitleSettings.addEventListener('click', function () { unlockAudio(); openSettings(); });
  dom.btnTitleLog.addEventListener('click', function () { dom.logModal.classList.remove('hidden'); });
  dom.btnLogClose.addEventListener('click', function () { dom.logModal.classList.add('hidden'); });
  dom.logModal.addEventListener('click', function (e) { if (e.target === dom.logModal) dom.logModal.classList.add('hidden'); });

  // ---- 설정 모달 ----
  dom.btnSettingsClose.addEventListener('click', function () { A.click(); closeSettings(); });
  dom.setSens.addEventListener('input', function () { applySettings(); });
  dom.setMute.addEventListener('click', function () { S.muted = !S.muted; A.click(); applySettings(); });
  dom.setLowSpec.addEventListener('click', function () { S.lowSpec = !S.lowSpec; A.click(); applySettings(); });
  dom.setEffects.addEventListener('click', function () { S.effects = !S.effects; A.click(); applySettings(); });
  dom.setVibrate.addEventListener('click', function () { S.vibrate = !S.vibrate; A.click(); if (S.vibrate) vibrate(20); applySettings(); });
  dom.setFullscreen.addEventListener('click', function () {
    S.fullscreen = !S.fullscreen; A.click(); applySettings();
    if (S.fullscreen) enterFullscreen(true); else exitFullscreen();
  });

  // ---- 개발자 모드 ----
  dom.setDev.addEventListener('click', function (e) { e.stopPropagation(); A.click(); S.dev.on = !S.dev.on; saveSettings(); applySettings(false); });
  dom.devToggle.addEventListener('click', function (e) {
    e.preventDefault(); e.stopPropagation();
    const open = dom.devPanel.classList.toggle('hidden') === false;
    dom.devToggle.setAttribute('aria-expanded', String(open));
  });
  function bindDevBtn(id, fn) {
    const el = dom[id];
    if (!el) return;
    el.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); A.click(); fn(); syncDevButtons(); });
  }
  bindDevBtn('devGod', function () { S.dev.god = !S.dev.god; });
  bindDevBtn('devBright', function () { S.dev.bright = !S.dev.bright; applyRoomLight(); });
  bindDevBtn('devDbgT', function () { S.dev.dbg = !S.dev.dbg; });
  bindDevBtn('devAll', devFlipAll);
  bindDevBtn('devUnlock', function () { unlockExit(); });
  bindDevBtn('devNearBrk', function () { teleportNearBreaker(); });
  bindDevBtn('devNearExit', function () { teleportNearExit(); });
  bindDevBtn('devFreeze', function () { S.dev.frozen = !S.dev.frozen; stalker.frozen = S.dev.frozen; if (S.dev.frozen) stalker.path = []; });
  bindDevBtn('devSummon', devSummon);
  bindDevBtn('devJump', function () { if (S.screen === 'playing' && S.phase === 'rooms') triggerJumpscare(); });
  bindDevBtn('devToRooms', skipToRooms);
  bindDevBtn('devSink', function () { gotoSinkhole(0.72); });

  // ---- 일시정지 ----
  dom.btnResume.addEventListener('click', function () { A.click(); resumeGame(); });
  dom.btnPauseSettings.addEventListener('click', function () { A.click(); openSettings(); });
  dom.btnPauseRestart.addEventListener('click', function () { A.click(); S.screen = 'paused'; startGame(); });
  dom.btnPauseTitle.addEventListener('click', function () { A.click(); toTitle(); });
  dom.pauseModal.addEventListener('click', function (e) { if (e.target === dom.pauseModal) resumeGame(); });

  // ---- 결과 ----
  dom.btnRetry.addEventListener('click', function () { A.click(); startGame(); });
  dom.btnAgain.addEventListener('click', function () { A.click(); startGame(); });
  dom.btnOverTitle.addEventListener('click', function () { A.click(); toTitle(); });
  dom.btnClearTitle.addEventListener('click', function () { A.click(); toTitle(); });

  // ---- 키보드 ----
  window.addEventListener('keydown', function (e) {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(code) >= 0) e.preventDefault();
    if (e.repeat) { KB[code] = true; return; }
    KB[code] = true;
    if (!dom.settingsModal.classList.contains('hidden')) { if (code === 'Escape') closeSettings(); return; }
    if (!dom.logModal.classList.contains('hidden')) { if (code === 'Escape') dom.logModal.classList.add('hidden'); return; }
    if (S.introOn) {
      if (code === 'Enter' || code === 'Space') advanceIntro();
      else if (code === 'Escape') endIntro();
      return;
    }
    if (S.screen === 'playing') {
      if (code === 'KeyC' || code === 'ControlLeft' || code === 'ControlRight') toggleCrouch();
      else if (code === 'KeyE' || code === 'Space') doInteract();
      else if (code === 'KeyP' || code === 'Escape') pauseGame();
    } else if (S.screen === 'paused') {
      if (code === 'KeyP' || code === 'Escape' || code === 'Enter') resumeGame();
    } else if (S.screen === 'title') {
      if (code === 'Enter') { unlockAudio(); A.click(); showIntro(); }
    } else if (S.screen === 'gameover' || S.screen === 'clear') {
      if (code === 'Enter') startGame();
    }
  });
  window.addEventListener('keyup', function (e) { KB[e.code] = false; });
  window.addEventListener('blur', function () {
    for (const k in KB) KB[k] = false;
    S.runToggle = false; resetJoy(); look.id = null;
    if (S.screen === 'playing') pauseGame();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && S.screen === 'playing') pauseGame();
  });
}

function targetPixelRatio() { return S.lowSpec ? PIXEL_RATIO_LOW : Math.min(window.devicePixelRatio || 1, PIXEL_RATIO_MAX); }
function onResize() {
  if (!renderer) return;
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(targetPixelRatio());
  renderer.setSize(w, h, false);
  cam.aspect = w / h;
  cam.fov = (h > w) ? 84 : 72;
  cam.updateProjectionMatrix();
}

/* =====================================================
   개발자 모드 헬퍼
   ===================================================== */
function syncDevButtons() {
  const D = S.dev;
  function setT(el, on, txt) { if (!el) return; el.classList.toggle('on', !!on); el.setAttribute('aria-pressed', String(!!on)); if (txt) el.textContent = txt; }
  setT(dom.setDev, D.on);
  setT(dom.devGod, D.god, D.god ? '무적 ON' : '무적');
  setT(dom.devBright, D.bright, D.bright ? '밝게 ON' : '밝게 보기');
  setT(dom.devDbgT, D.dbg, D.dbg ? '디버그 ON' : '디버그 정보');
  setT(dom.devFreeze, D.frozen, D.frozen ? '괴물 정지됨' : '괴물 정지');
  if (dom.devHud) dom.devHud.classList.toggle('hidden', !D.on);
  if (dom.devDbg) dom.devDbg.classList.toggle('hidden', !(D.on && D.dbg));
}

function updateDevHud(dt) {
  S.dev.hudT -= dt;
  if (S.dev.hudT > 0) return;
  S.dev.hudT = 0.3;
  if (!dom.devStat || !renderer) return;
  const info = renderer.info;
  const fps = perfFrameEma > 0 ? Math.round(1000 / perfFrameEma) : 0;
  let lights = 0;
  scene.traverseVisible(function (o) { if (o.isLight) lights++; });
  dom.devStat.textContent = 'FPS ' + fps + ' · DC ' + info.render.calls + ' · ' + (info.render.triangles / 1000).toFixed(1) + 'k△ · ' + lights + 'L';
  if (S.dev.dbg && dom.devDbg) {
    const st = stalker;
    const d = Math.hypot(st.x - player.x, st.z - player.z);
    dom.devDbg.textContent =
      'phase ' + S.phase + ' · t ' + S.time.toFixed(1) + '\n' +
      'monster ' + st.state + ' d=' + d.toFixed(1) + ' see=' + (st.seeing ? 1 : 0) + ' path=' + st.path.length + '\n' +
      'monster (' + st.x.toFixed(1) + ', ' + st.z.toFixed(1) + ') yaw ' + st.yaw.toFixed(2) + '\n' +
      'player (' + player.x.toFixed(1) + ', ' + player.z.toFixed(1) + ') yaw ' + player.yaw.toFixed(2) + '\n' +
      'grace ' + S.grace.toFixed(1) + ' · danger ' + S.danger.toFixed(2) + ' · brk ' + S.breakers + '/5 · exit ' + (S.exitUnlocked ? 'OPEN' : 'LOCK') + '\n' +
      'noise ' + (S.noise.last ? (S.noise.last.label + ' r=' + S.noise.last.radius + (S.noise.last.heard ? ' HEARD' : '')) : '-');
  }
  if (dom.devFreeze) { dom.devFreeze.classList.toggle('on', !!S.dev.frozen); dom.devFreeze.textContent = S.dev.frozen ? '괴물 정지됨' : '괴물 정지'; }
}

function ensureRoomsForDev() {
  if (S.introOn) { S.introOn = false; dom.intro.classList.add('hidden'); }
  if (S.screen === 'paused') resumeGame();
  if (S.screen !== 'playing') startGame();
  if (S.phase !== 'rooms') {
    S.phase = 'rooms'; S.wakeDone = true;
    player.x = SPAWN.x; player.z = SPAWN.z; player.yaw = 0; player.pitch = 0; player.roll = 0; S.camH = EYE_H; player.y = EYE_H;
    dom.fxFade.style.opacity = '0';
    resetStalker();
    applyPhaseVisuals();
    A.setAmb(2);
    S.grace = 0;
    hudCache.prompt = null; hudCache.actShow = null;
  }
}
function skipToRooms() {
  ensureRoomsForDev();
  player.x = SPAWN.x; player.z = SPAWN.z; player.yaw = 0; player.pitch = 0; player.roll = 0;
  S.grace = 0;
  resetStalker();
  S.interact = null;
}
function gotoSinkhole(t) {
  if (S.introOn) { S.introOn = false; dom.intro.classList.add('hidden'); }
  if (S.screen === 'paused') resumeGame();
  if (S.screen !== 'playing' || S.phase !== 'street') {
    S.screen = 'paused';
    startGame();
  }
  player.x = ST.startX; player.z = STREET_TRIGGER_Z + 2.2; player.yaw = 0; player.pitch = 0; player.roll = 0;
  beginSinkhole();
  S.sinkT = (t != null ? t : 0.72);
  S.sinkHold = true;
  // 시작 프레임만 시각값 즉시 반영
  const k = clamp(S.sinkT / 1.12, 0, 1), e = k * k * (3 - 2 * k);
  S.holeR = 0.22 + 2.02 * e;
  holeDisc.scale.setScalar(S.holeR); holeRimGroup.scale.setScalar(S.holeR);
  crackMesh.scale.setScalar(0.3 + 0.75 * e);
  crackMesh.material.opacity = clamp(S.sinkT / 0.22, 0, 1) * 0.95;
  player.pitch = -0.62 * e;
  cameraSinkView();
  return S.sinkT;
}
function devFlipAll() {
  for (let i = 0; i < breakers.length; i++) {
    const b = breakers[i];
    if (b.on) continue;
    b.on = true; b.leverT = 0; b.onAge = 0;
    b.ledMat.color.setHex(0x3cff7c); b.glowMat.color.setHex(0x46ff88);
  }
  S.breakers = BREAKER_TOTAL;
  A.breakerClunk();
  S.powerFlickT = 1.05; S.powerFlickPos.x = breakers[0].def.x; S.powerFlickPos.z = breakers[0].def.z;
  pulseBrkPill();
  if (!S.exitUnlocked) unlockExit();
}
function teleportNearBreaker(i) {
  ensureRoomsForDev();
  const n = breakers.length;
  const idx = (i != null ? i : (S.dev.brkCycle++)) % n;
  const b = breakers[idx];
  player.x = clamp(b.def.x + b.nx * 1.66, 0.6, W - 0.6);
  player.z = clamp(b.def.z + b.nz * 1.66, 0.6, D - 0.6);
  player.yaw = Math.atan2(b.nx, b.nz);
  player.pitch = 0.05;
  S.camH = EYE_H;
  S.interact = null; hudCache.prompt = null;
  return idx;
}
function teleportNearExit() {
  ensureRoomsForDev();
  player.x = EXIT_DEF.x; player.z = 5.95; player.yaw = 0; player.pitch = 0.1;
  S.camH = EYE_H;
  S.interact = null; hudCache.prompt = null;
}
function devSummon() {
  if (S.screen !== 'playing' || S.phase !== 'rooms') return;
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  let placed = false;
  for (let d = 3.2; d >= 1.9 && !placed; d -= 0.35) {
    const sx = player.x + fx * d, sz = player.z + fz * d;
    if (spotFree(sx, sz, 0.42)) { stalker.x = sx; stalker.z = sz; placed = true; }
  }
  if (!placed) {
    const c = nearestFreeCell(player.x + fx * 3.2, player.z + fz * 3.2);
    if (c) { stalker.x = c[0] * GS + GS / 2; stalker.z = c[1] * GS + GS / 2; }
  }
  stalker.yaw = Math.atan2(fx, fz);
  stalker.state = 'patrol'; stalker.path = []; stalker.waitT = 0.5; stalker.waitMax = 0.5; stalker.scanBase = stalker.yaw;
  stalker.repathT = 0; stalker.lostT = 0; stalker.alertT = 0; stalker.seeing = false; stalker.moving = false;
  stalker.frozen = false; S.dev.frozen = false;
  stalker.lastKnown.x = stalker.x; stalker.lastKnown.z = stalker.z;
}

/* =====================================================
   성능 계측 · 초기화
   ===================================================== */
function perfInfo() {
  const r = renderer, info = r.info;
  let lights = 0, meshes = 0, instanced = 0;
  scene.traverseVisible(function (o) {
    if (o.isLight) lights++;
    else if (o.isMesh) { meshes++; if (o.isInstancedMesh) instanced++; }
  });
  return {
    version: VERSION,
    drawCalls: info.render.calls, triangles: info.render.triangles,
    lines: info.render.lines, points: info.render.points,
    programs: info.programs ? info.programs.length : 0,
    geometries: info.memory.geometries, textures: info.memory.textures,
    lights: lights, meshes: meshes, instancedMeshes: instanced,
    pixelRatio: +r.getPixelRatio().toFixed(2), buffer: [r.domElement.width, r.domElement.height],
    roomsVisible: !!(roomsGroup && roomsGroup.visible), streetVisible: !!(streetGroup && streetGroup.visible), holeVisible: !!(holeGroup && holeGroup.visible),
    litMode: litMode, monsterVisible: !!(stalkerRoot && stalkerRoot.visible),
    frameMs: +perfFrameEma.toFixed(2), fps: perfFrameEma > 0 ? +(1000 / perfFrameEma).toFixed(1) : null
  };
}

function bindUIHelpers() {
  dom.settingsModal.addEventListener('click', function (e) { if (e.target === dom.settingsModal) closeSettings(); });
  dom.titleScreen.addEventListener('pointerdown', function () { unlockAudio(); }, { passive: true });
}

function init() {
  THREE = window.THREE;
  if (!THREE) throw new Error('Three.js를 불러오지 못했다');

  // 노이즈 타일
  (function () {
    const c = document.createElement('canvas'); c.width = c.height = 160;
    const g = c.getContext('2d'); const img = g.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255 | 0;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = Math.random() * 95 | 0;
    }
    g.putImageData(img, 0, 0);
    dom.app.style.setProperty('--noise-url', 'url(' + c.toDataURL('image/png') + ')');
  })();

  loadSettings();

  renderer = new THREE.WebGLRenderer({ canvas: dom.game, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
  renderer.setPixelRatio(targetPixelRatio());
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9e9e3);
  scene.fog = new THREE.FogExp2(0xe9e9e3, 0.027);

  cam = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.06, 260);
  cam.rotation.order = 'YXZ';
  scene.add(cam);

  roomsGroup = new THREE.Group(); roomsGroup.name = 'rooms';
  streetGroup = new THREE.Group(); streetGroup.name = 'street'; streetGroup.visible = false;
  scene.add(roomsGroup); scene.add(streetGroup);

  _dQ = new THREE.Quaternion(); _dE = new THREE.Euler(); _dV = new THREE.Vector3(); _dS = new THREE.Vector3(); _dM = new THREE.Matrix4(); _dP = new THREE.Vector3(); _lampC = new THREE.Color();

  buildTextures();
  buildLights();
  buildRooms();
  buildStreet();
  buildHole();
  buildGrid();
  buildStalker();
  buildJumpFace();
  bindInput();
  bindUIHelpers();
  applySettings(false);
  setLighting('rooms');

  // ---- 타이틀 ----
  S.screen = 'title';
  dom.titleScreen.classList.remove('hidden');
  dom.hud.classList.add('off');
  prepareTitle();
  updateTitle(0);
  updateLampFx(0.016);
  updateLampPool(0.5);

  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', function () { setTimeout(onResize, 150); });
  bindFullscreen();
  onResize();

  if (dom.bootFill) dom.bootFill.style.width = '100%';
  dom.boot.classList.add('done');
  setTimeout(function () { dom.boot.style.display = 'none'; }, 500);

  S.ready = true;
  window.__LSH.ready = true;
  window.__lshReady = true;

  if ('serviceWorker' in navigator) {
    try { navigator.serviceWorker.register('./sw.js').catch(function () {}); } catch (e) {}
  }

  lastT = performance.now();
  requestAnimationFrame(frame);
}

/* =====================================================
   공개 API (검증 · 디버그)
   ===================================================== */
window.__LSH = {
  version: VERSION,
  init: init,
  ready: false,
  perf: perfInfo,
  debug: {
    state: S, player: player, stalker: stalker, breakers: breakers,
    BREAKER_DEFS: BREAKER_DEFS, MAP: MAP, SPAWN: SPAWN, EXIT_DEF: EXIT_DEF, WAYPOINTS: WAYPOINTS, SPAWN_POINTS: SPAWN_POINTS,
    startGame: startGame, showIntro: showIntro, endIntro: endIntro, advanceIntro: advanceIntro,
    pause: pauseGame, resume: resumeGame, toTitle: toTitle, interact: doInteract, applyLook: applyLook,
    skipToRooms: skipToRooms, ensureRooms: ensureRoomsForDev,
    gotoSinkhole: gotoSinkhole, holdSink: function (v) { S.sinkHold = !!v; },
    breakSinkHold: function () { S.sinkHold = false; },
    flipBreaker: flipBreaker, flipAll: devFlipAll, unlockExit: unlockExit,
    teleportNearBreaker: teleportNearBreaker, teleportNearExit: teleportNearExit,
    setPlayer: function (x, z, yaw, pitch) {
      player.x = x; player.z = z;
      if (yaw != null) player.yaw = yaw;
      if (pitch != null) player.pitch = pitch;
      S.camH = S.crouch ? EYE_CROUCH : EYE_H;
    },
    look: function (yaw, pitch) { if (yaw != null) player.yaw = yaw; if (pitch != null) player.pitch = pitch; },
    freezeStalker: function (on) { S.dev.frozen = !!on; stalker.frozen = !!on; if (on) { stalker.path = []; stalker.moving = false; } },
    teleportStalker: function (x, z, yaw, state) {
      const st = stalker; st.x = x; st.z = z;
      if (yaw != null) st.yaw = yaw;
      if (state) st.state = state;
      st.path = []; st.waitT = 0; st.repathT = 0; st.alertT = 0; st.lostT = 0; st.seeing = false; st.moving = false; st.stuckT = 0; st.guessN = 0;
      st.lastKnown = { x: x, z: z }; st.soundPos = { x: x, z: z };
    },
    forceChase: function () {
      const st = stalker; st.state = 'chase'; st.alertT = 0; st.lostT = 0; st.repathT = 0; st.stuckT = 0; st.guessN = 0;
      st.lastKnown = { x: player.x, z: player.z };
    },
    forceNotice: function () { noticePlayer(stalker); },
    setGrace: function (v) { S.grace = v; },
    setStamina: function (v) { S.stamina = v; },
    emitSound: emitSound, summon: devSummon,
    forceClear: function () { clearGame(); },
    forceGameOver: triggerJumpscare,
    canSee: function () { return canSeePlayer(stalker); },
    lineFree: lineFree, findPath: findPath,
    breakersInfo: function () {
      return breakers.map(function (b) {
        return { id: b.def.id, code: b.def.code, x: b.def.x, z: b.def.z, yaw: +b.def.yaw.toFixed(3), on: b.on,
          leverX: +b.lever.rotation.x.toFixed(2), led: b.ledMat.color.getHexString(), glow: +b.glowMat.opacity.toFixed(2),
          fx: +b.fx.toFixed(2), fz: +b.fz.toFixed(2) };
      });
    },
    exitInfo: function () {
      return { x: EXIT_DEF.x, z: EXIT_DEF.z, unlocked: S.exitUnlocked, sign: exitSignMat.color.getHexString(),
        glow: +exitGlowMat.opacity.toFixed(2), beacon: exitBeaconMat.color.getHexString(), light: +exitLight.intensity.toFixed(2), lightColor: exitLight.color.getHexString() };
    },
    interactInfo: function () { const it = S.interact; return it ? { type: it.type, idx: it.idx, label: it.label, act: it.act, ready: !!it.ready } : null; },
    gridStats: function () {
      let b = 0; for (let i = 0; i < gridBlocked.length; i++) if (gridBlocked[i]) b++;
      return { gw: GW, gh: GH, blocked: b, free: gridBlocked.length - b, colliders: COL.length, lampCount: lampDefs.length, wallInstances: wallIM ? wallIM.count : 0 };
    },
    viewInfo: function () {
      return { w: window.innerWidth, h: window.innerHeight, fov: cam.fov, aspect: +cam.aspect.toFixed(3), dpr: renderer.getPixelRatio(),
        litMode: litMode, fog: +scene.fog.density.toFixed(4), bg: scene.background.getHexString(),
        hemiI: roomHemi ? +roomHemi.intensity.toFixed(2) : null, dirI: roomDir ? +roomDir.intensity.toFixed(2) : null,
        sunI: sunLight ? +sunLight.intensity.toFixed(2) : null, hemiVis: roomHemi ? roomHemi.visible : null };
    },
    audioInfo: function () { return A.info ? A.info() : null; },
    lampInfo: function () {
      return { count: lampDefs.length, flicker: lampDefs.filter(function (l) { return l.mode === 1; }).length,
        dimmed: lampDefs.filter(function (l) { return l.curK < 0.5; }).length,
        poolI: lampPts.map(function (l) { return +l.intensity.toFixed(2); }) };
    },
    setDev: function (o) { Object.assign(S.dev, o || {}); applySettings(false); applyRoomLight(); },
    setDangerOff: function (v) { S.dev.noDanger = !!v; },
    setPhase: function (ph) { S.phase = ph; },
    camRef: function () { return cam; }, sceneRef: function () { return scene; }
  }
};

})();
