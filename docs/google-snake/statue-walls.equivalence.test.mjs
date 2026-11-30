// 読み替えでゲームの判定・乱数の順番を変えていないか、保存済み元コードと比較する。
// 実行: node --test docs/google-snake/statue-walls.equivalence.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";
import * as readable from "./statue-walls.readable.js";

const { Position, Mode, cellKey } = readable;
const originalSource = fs.readFileSync(new URL("./statue-walls.original.js", import.meta.url), "utf8");
const modeNames = new Map([
  [1, Mode.WALL], [2, Mode.PORTAL], [3, Mode.CHEESE], [4, Mode.BORDERLESS],
  [5, Mode.TWIN], [7, Mode.YIN_YANG], [17, Mode.HOTDOG], [21, Mode.PEACEFUL],
]);

function seededRandom(seed) {
  let value = seed >>> 0;
  let calls = 0;
  return {
    random() {
      calls++;
      value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
      return value / 2 ** 32;
    },
    get calls() { return calls; },
  };
}

function rawWall(x, y, extra = {}) {
  return { pos: new Position(x, y), jn: false, faa: false, Cg: true, ...extra };
}

function rawStatue(x, y, age, cracked = false, pairedKey = -1) {
  return rawWall(x, y, {
    OP: { cbb: cracked, HZb: age, Zhb: pairedKey, color: "gray", type: 1,
      angle: Math.PI / 2, Wyc: 2, Vyc: Math.PI },
  });
}

function makeState({ modes = [], pixel = false, seed = 0, dense = false } = {}) {
  const width = 10;
  const height = 9;
  const occupied = Array.from({ length: height }, () => Array(width).fill(0));
  const statues = new Map();
  const walls = new Map();
  const activeModes = new Set(modes);
  const body = [[6, 4], [5, 4], [4, 4], [4, 5], [3, 5], [2, 5], [2, 6]]
    .map(([x, y]) => new Position(x, y));
  const put = (wall, isStatue) => {
    const key = cellKey(wall.pos);
    if (isStatue) statues.set(key, wall);
    walls.set(key, wall);
    occupied[wall.pos.y][wall.pos.x]++;
  };
  const random = seededRandom(seed);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (body.some(point => point.x === x && point.y === y)) continue;
      if (random.random() < (dense ? 0.55 : 0.15)) {
        put(rawStatue(x, y, Math.floor(random.random() * 20), random.random() < 0.15), true);
      }
    }
  }
  // 元コードのMapの挙動も含めて比較するため、両側の石像を実際に対にする。
  if (activeModes.has(7)) {
    for (const wall of [...statues.values()]) {
      const paired = rawStatue(width - 1 - wall.pos.x, height - 1 - wall.pos.y,
        wall.OP.HZb, wall.OP.cbb, cellKey(wall.pos));
      if (!statues.has(cellKey(paired.pos))) put(paired, true);
      wall.OP.Zhb = cellKey(paired.pos);
      statues.get(cellKey(paired.pos)).OP.Zhb = cellKey(wall.pos);
    }
  }
  if (activeModes.has(1) && !walls.has(cellKey(new Position(0, 4)))) put(rawWall(0, 4), false);
  const hotdogWalls = [];
  if (activeModes.has(17)) {
    for (const [x, y] of [[7, 1], [8, 1]]) {
      if (walls.has(cellKey(new Position(x, y)))) continue;
      const wall = rawWall(x, y, { Cg: x % 2 === 0, qw: { XEd: x, htd: x % 2 !== 0 } });
      put(wall, false);
      hotdogWalls.push(wall);
    }
  }
  return {
    settings: { activeModes, nM: () => pixel },
    ka: { oa: { width, height }, ka: 16 },
    Xc: { ef: body, Qa: body.map(() => 1) },
    oa: statues,
    Hx: { wa: walls, oa: occupied, Ba: point => walls.get(cellKey(point)), hotdogWalls },
    Ba: { particles: [] },
    Aa: new Set([123]), wa: 0,
    soundEvents: [], colorEvents: [],
  };
}

function convertStatue(metadata) {
  if (!metadata) return undefined;
  return {
    cracked: metadata.cbb, clearanceCounter: metadata.HZb, pairedKey: metadata.Zhb,
    color: metadata.color, shape: metadata.type, angle: metadata.angle,
    crackTextureIndex: metadata.Wyc, crackTextureAngle: metadata.Vyc,
  };
}

function convertWall(wall) {
  return {
    position: wall.pos.clone(), justCreated: wall.jn, auxiliaryFlag: wall.faa,
    primaryDimension: wall.Cg,
    ...(wall.OP ? { statue: convertStatue(wall.OP) } : {}),
    ...(wall.qw ? { hotdog: { colorIndex: wall.qw.XEd, mirrored: wall.qw.htd } } : {}),
  };
}

function readableState(raw) {
  const walls = new Map([...raw.Hx.wa].map(([key, wall]) => [key, convertWall(wall)]));
  const state = {
    board: { ...raw.ka.oa, cellSize: raw.ka.ka },
    modes: new Set([...raw.settings.activeModes].map(mode => modeNames.get(mode))),
    pixelGraphics: raw.settings.nM(),
    snake: { body: raw.Xc.ef.map(point => point.clone()), overlay: [...raw.Xc.Qa] },
    statues: new Map([...raw.oa].map(([key]) => [key, walls.get(key)])),
    walls, occupancy: raw.Hx.oa.map(row => [...row]), particles: [],
    excludedAppleCells: new Set(raw.Aa), reachableCellCount: raw.wa,
    soundEvents: [], colorEvents: [],
    getHotdogWalls: () => raw.Hx.hotdogWalls.map(wall => walls.get(cellKey(wall.pos))),
  };
  state.sounds = {
    crumble: () => state.soundEvents.push("crumble"),
    form: () => state.soundEvents.push("form"),
  };
  return state;
}

function originalFunctions(state, random) {
  const hasMode = (settings, mode) => settings.activeModes.has(mode);
  const wraps = settings => hasMode(settings, 4) || hasMode(settings, 21);
  const wrap = (board, point) => {
    if (point.x > board.oa.width - 1) point.x -= board.oa.width;
    else if (point.x < 0) point.x += board.oa.width;
    if (point.y > board.oa.height - 1) point.y -= board.oa.height;
    else if (point.y < 0) point.y += board.oa.height;
    return point;
  };
  const math = Object.create(Math);
  math.random = () => random.random();
  const context = {
    Math: math, _: { de: Position }, G7: cellKey, L7: hasMode, Y7: wraps,
    dQG: (x, y, otherX, otherY) => Math.max(Math.abs(x - otherX), Math.abs(y - otherY)),
    YRG: (board, from, to) => {
      const offsetsX = hasMode(state.settings, 4) ? [-board.oa.width, 0, board.oa.width] : [0];
      const offsetsY = hasMode(state.settings, 4) ? [-board.oa.height, 0, board.oa.height] : [0];
      return Math.min(...offsetsX.flatMap(dx => offsetsY.map(dy =>
        Math.abs(from.x + dx - to.x) + Math.abs(from.y + dy - to.y))));
    },
    V7: (board, point) => new Position(board.oa.width - 1 - point.x, board.oa.height - 1 - point.y),
    U7: wrap,
    X7: (board, point) => point.x >= 0 && point.y >= 0 && point.x < board.oa.width && point.y < board.oa.height,
    lQG: delta => delta < -1 ? 1 : delta > 1 ? -1 : delta,
    OVG: (registry, point) => {
      registry.wa.delete(cellKey(point));
      registry.oa[point.y][point.x]--;
    },
    RVG: (registry, point, wall) => {
      registry.wa.set(cellKey(point), wall);
      registry.oa[point.y][point.x]++;
    },
    fWG: registry => registry.hotdogWalls,
    HWG: {
      Prc: { play: () => state.soundEvents.push("crumble") },
      x7c: { play: () => state.soundEvents.push("form") },
    },
  };
  vm.runInNewContext(originalSource, context);
  return context;
}

function snapshot(state, isOriginal) {
  const wallMap = isOriginal ? state.Hx.wa : state.walls;
  const statueMap = isOriginal ? state.oa : state.statues;
  const result = {
    walls: [...wallMap].map(([key, wall]) => [key, isOriginal ? convertWall(wall) : wall]),
    statues: [...statueMap].map(([key, wall]) => [key, isOriginal ? convertWall(wall) : wall]),
    occupancy: isOriginal ? state.Hx.oa : state.occupancy,
    overlay: isOriginal ? state.Xc.Qa : state.snake.overlay,
    excluded: [...(isOriginal ? state.Aa : state.excludedAppleCells)],
    reachable: isOriginal ? state.wa : state.reachableCellCount,
    sounds: state.soundEvents, colors: state.colorEvents,
    particles: isOriginal ? state.Ba.particles.map(particle => ({
      position: particle.pos, velocity: particle.He, angleDegrees: particle.angle,
      angularVelocity: particle.U_, size: particle.size, spriteIndex: particle.tI,
      particleType: particle.type, statue: convertStatue(particle.OP),
    })) : state.particles,
  };
  // VM由来のArray/Objectも、同じJSON表現にして比較する。
  return JSON.parse(JSON.stringify(result));
}

function colorFor(state) {
  return (...args) => {
    state.colorEvents.push(args);
    return `${args[1]}:${args[3]}`;
  };
}

function compareOperation(options, originalOperation, readableOperation, randomSeed = 8) {
  const original = makeState(options);
  options.prepare?.(original);
  const translated = readableState(original);
  const originalRandom = seededRandom(randomSeed);
  const translatedRandom = seededRandom(randomSeed);
  const functions = originalFunctions(original, originalRandom);
  const expectedResult = originalOperation(functions, original);
  const savedRandom = Math.random;
  let actualResult;
  try {
    Math.random = () => translatedRandom.random();
    actualResult = readableOperation(translated);
  } finally {
    Math.random = savedRandom;
  }
  assert.equal(actualResult, expectedResult);
  assert.equal(translatedRandom.calls, originalRandom.calls, "乱数の消費回数");
  assert.deepEqual(snapshot(translated, false), snapshot(original, true));
}

test("元コードと読み替え版: 盤面・モード併用・描画・乱数の結果が一致する", () => {
  const combinations = [[], [1], [2], [3], [4], [5], [7], [17], [21],
    [2, 5], [2, 7], [3, 4], [3, 7], [4, 7], [5, 7], [7, 17], [1, 4, 7, 17]];
  for (const modes of combinations) {
    for (const pixel of [false, true]) {
      for (let seed = 0; seed < 6; seed++) {
        const options = { modes, pixel, seed, dense: seed % 2 === 0 };
        compareOperation(options,
          (functions, state) => functions.QWG(state, colorFor(state)),
          state => readable.createStatuesFromBody(state, colorFor(state)), seed + 1);
        compareOperation(options,
          (functions, state) => functions.KWG(state),
          state => readable.updateCracksOnAppleEaten(state), seed + 1);
      }
    }
  }
});

test("元コードと読み替え版: 周辺破壊・Twinの掃除・壁判定が一致する", () => {
  for (const modes of [[], [1], [4], [7], [4, 7], [5]]) {
    compareOperation({ modes, seed: 91 },
      (functions, state) => functions.RWG(state),
      state => readable.clearStatuesAfterTwinSwap(state));
    for (const diagonal of [false, true]) {
      compareOperation({ modes, seed: 12 },
        (functions, state) => functions.dWG(state, new Position(0, 0), 2, diagonal),
        state => readable.destroyStatuesNear(state, new Position(0, 0), 2, diagonal));
    }
    const original = makeState({ modes, seed: 5 });
    const translated = readableState(original);
    const functions = originalFunctions(original, seededRandom(8));
    for (let y = 0; y < 9; y++) {
      for (let x = 0; x < 10; x++) {
        assert.equal(readable.isBlockedForSpawn(translated, x, y), functions.MWG(original, x, y));
        assert.equal(readable.isPositionBlockedForSpawn(translated, new Position(x, y)),
          functions.NWG(original, new Position(x, y)));
      }
    }
  }
});

test("元コードと読み替え版: リンゴを続けて食べると同じ石像がひび割れ、次回に消える", () => {
  compareOperation({ seed: 18 },
    (functions, state) => { for (let i = 0; i < 5; i++) functions.KWG(state); },
    state => { for (let i = 0; i < 5; i++) readable.updateCracksOnAppleEaten(state); }, 2026);
});

// 指定されたマスだけを空け、残りを石像で埋める。境界条件を正確に作るための盤面。
function fillExcept(state, openCells) {
  const open = new Set(openCells.map(([x, y]) => cellKey(new Position(x, y))));
  state.oa.clear();
  state.Hx.wa.clear();
  state.Hx.oa.forEach(row => row.fill(0));
  state.Xc.ef = [new Position(1, 1)];
  state.Xc.Qa = [1];
  for (let y = 0; y < state.ka.oa.height; y++) {
    for (let x = 0; x < state.ka.oa.width; x++) {
      if (open.has(cellKey(new Position(x, y)))) continue;
      const wall = rawStatue(x, y, 100);
      state.oa.set(cellKey(wall.pos), wall);
      state.Hx.wa.set(cellKey(wall.pos), wall);
      state.Hx.oa[y][x] = 1;
    }
  }
}

test("25%ちょうどなら別区画を除外し、25%未満なら別区画を候補に残す", () => {
  for (const otherRoomHeight of [6, 7]) {
    const room = [[1, 1], [2, 1], [1, 2], [2, 2]];
    for (let y = 1; y <= otherRoomHeight; y++) room.push([5, y], [6, y]);
    const expectedExcluded = otherRoomHeight === 6;
    compareOperation({ prepare: state => fillExcept(state, room) },
      (functions, state) => {
        functions.QWG(state, colorFor(state));
        assert.equal(state.wa, 4);
        assert.equal(state.Aa.has(cellKey(new Position(5, 1))), expectedExcluded);
      },
      state => {
        readable.createStatuesFromBody(state, colorFor(state));
        assert.equal(state.reachableCellCount, 4);
        assert.equal(state.excludedAppleCells.has(cellKey(new Position(5, 1))), expectedExcluded);
      });
  }
});

test("行き止まりの通路を末端から除外し、隣の広い領域は残す", () => {
  const open = [[1, 1], [2, 1], [1, 2], [2, 2], [3, 1], [4, 1]];
  compareOperation({ prepare: state => fillExcept(state, open) },
    (functions, state) => {
      functions.QWG(state, colorFor(state));
      assert.equal(state.Aa.has(cellKey(new Position(3, 1))), true);
      assert.equal(state.Aa.has(cellKey(new Position(2, 1))), false);
    },
    state => {
      readable.createStatuesFromBody(state, colorFor(state));
      assert.equal(state.excludedAppleCells.has(cellKey(new Position(3, 1))), true);
      assert.equal(state.excludedAppleCells.has(cellKey(new Position(2, 1))), false);
    });
});

test("端をまたぐ体の石像も、形・向き・乱数の消費順が一致する", () => {
  for (const modes of [[4], [21], [3, 4], [2, 4]]) {
    compareOperation({ modes, prepare(state) {
      state.Xc.ef = [[0, 4], [9, 4], [8, 4], [8, 3]].map(([x, y]) => new Position(x, y));
      state.Xc.Qa = [1, 1, 1, 1];
    } },
    (functions, state) => functions.QWG(state, colorFor(state)),
    state => readable.createStatuesFromBody(state, colorFor(state)));
  }
});
