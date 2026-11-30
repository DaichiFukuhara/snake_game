/**
 * Google Snake / Statueモード — 元コードを意味のわかる名前で書き直した版
 *
 * 対象: statue-walls.original.js に保存した10関数すべて。
 * 取得元: https://www.google.com/fbx?fbx=snake_arcade&hl=en
 * 取得日: 2026-12-01 / 配信ビルド: xjs.s.en_GB.P1B2PMU7GPU.2023.O
 *
 * カンマで連結された処理、短絡評価、三項演算子を、通常のif文とループに展開。
 * 名前を変えても、判定の境界値・処理順・乱数を消費する順序は保つ。
 * 通常のStatueだけでなく、元の抜粋にある他モード併用の分岐も含む。
 * これはGoogleの開発時のソースではなく、配信コードを読解して書き換えたもの。
 *
 * このモジュールが扱うstateの構造（元コードとの対応）:
 *   board: { width, height, cellSize }       ← a.ka.oa / a.ka.ka
 *   modes: Set<string>                      ← L7(a.settings, モード番号)
 *   pixelGraphics: boolean                  ← a.settings.nM()
 *   snake: { body: Position[], overlay: [] } ← a.Xc.ef / a.Xc.Qa
 *   statues: Map<座標キー, 壁オブジェクト>    ← a.oa
 *   walls: Map<座標キー, 壁オブジェクト>      ← a.Hx.wa
 *   occupancy: number[][]                   ← a.Hx.oa（マスごとの占有カウンター）
 *   particles: []                           ← a.Ba.particles
 *   excludedAppleCells: Set<座標キー>        ← a.Aa
 *   reachableCellCount: number               ← a.wa
 *   sounds: { crumble(), form() }            ← HWG.Prc / HWG.x7c
 *   getHotdogWalls(): 壁オブジェクト[]        ← fWG(a.Hx)
 *
 * 壁オブジェクトの名前:
 *   position / justCreated / auxiliaryFlag / primaryDimension
 *     ← pos / jn / faa / Cg
 *   statue ← OP:
 *     cracked / clearanceCounter / pairedKey ← cbb / HZb / Zhb
 *     color / shape / angle                   ← color / type / angle
 *     crackTextureIndex / crackTextureAngle   ← Wyc / Vyc
 *   hotdog ← qw（Hotdog併用時のみ）:
 *     colorIndex / mirrored ← XEd / htd
 *
 * auxiliaryFlagとoverlayの数値は、抜粋だけで用途を確定できない部分がある。
 * 読み替えでは値を保持し、断定的な意味付けはしていない。
 *
 * 関数対応:
 *   dWG → destroyStatuesNear       JWG → destroyStatue
 *   KWG → updateCracksOnAppleEaten LWG → registerStatue
 *   QWG → createStatuesFromBody    RWG → clearStatuesAfterTwinSwap
 *   MWG → isBlockedForSpawn        NWG → isPositionBlockedForSpawn
 *   OWG → pruneDeadEndCorridor     PWG → markReachableCells
 *
 * Googleの画面にそのまま差し込むファイルではない。
 * 上記の構造へ変換したstateを渡せば、各関数を実行して動きを確認できる。
 */

export const Mode = Object.freeze({
  WALL: "wall",          // 元のモード番号1
  PORTAL: "portal",      // 2
  CHEESE: "cheese",      // 3
  BORDERLESS: "borderless", // 4
  TWIN: "twin",          // 5
  YIN_YANG: "yinYang",   // 7
  HOTDOG: "hotdog",      // 17
  PEACEFUL: "peaceful",  // 21
});

export const StatueShape = Object.freeze({ TAIL: 0, STRAIGHT: 1, CORNER: 2 });

// 元の座標クラス _.de の、この抜粋で使用する部分。
export class Position {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }
  clone() {
    return new Position(this.x, this.y);
  }
}

// 元のG7。xを上位16ビット、yを下位16ビットに詰めてMap/Setのキーにする。
export function cellKey(position) {
  return (position.x << 16) | position.y;
}

function hasMode(state, mode) {
  return state.modes.has(mode);
}

function wrapsAtEdges(state) {
  return hasMode(state, Mode.BORDERLESS) || hasMode(state, Mode.PEACEFUL);
}

function isInsideBoard(state, position) {
  return position.x >= 0 && position.x < state.board.width &&
    position.y >= 0 && position.y < state.board.height;
}

// 元のU7と同じく、端を一度またいだ座標を反対側へ移す。
function wrapPosition(state, position) {
  if (position.x > state.board.width - 1) position.x -= state.board.width;
  else if (position.x < 0) position.x += state.board.width;
  if (position.y > state.board.height - 1) position.y -= state.board.height;
  else if (position.y < 0) position.y += state.board.height;
  return position;
}

// 元のV7。Yin Yangの対応位置は盤面中央を中心とする点対称。
function mirrorPosition(state, position) {
  return new Position(
    state.board.width - 1 - position.x,
    state.board.height - 1 - position.y,
  );
}

// 再帰で巡る順番も元コードのまま、左・右・上・下。
function neighboringCells(state, position) {
  const cells = [
    new Position(position.x - 1, position.y),
    new Position(position.x + 1, position.y),
    new Position(position.x, position.y - 1),
    new Position(position.x, position.y + 1),
  ];
  return wrapsAtEdges(state) ? cells.map(cell => wrapPosition(state, cell)) : cells;
}

// 元のYRG。通常は上下左右の歩数、Borderlessでは端を回り込む最短歩数。
function movementDistance(state, from, to) {
  const dx = Math.abs(from.x - to.x);
  const dy = Math.abs(from.y - to.y);
  if (!hasMode(state, Mode.BORDERLESS)) return dx + dy;
  return Math.min(dx, state.board.width - dx) +
    Math.min(dy, state.board.height - dy);
}

/** dWG: 中心から指定距離以内の石像を削除する。 */
export function destroyStatuesNear(state, center, radius, includeDiagonals = false) {
  for (const key of state.statues.keys()) {
    const wall = state.statues.get(key);
    // includeDiagonals=trueなら、斜め1マスも距離1として扱う（元のdQG）。
    const distance = includeDiagonals
      ? Math.max(Math.abs(center.x - wall.position.x), Math.abs(center.y - wall.position.y))
      : movementDistance(state, center, wall.position);
    if (distance > radius) continue;

    destroyStatue(state, key);
    if (hasMode(state, Mode.YIN_YANG) && wall.statue && wall.statue.pairedKey !== -1) {
      destroyStatue(state, wall.statue.pairedKey);
    }
  }
}

/** JWG: 石像を1マス消し、壁の占有情報を更新して、破片の演出を追加する。 */
export function destroyStatue(state, key) {
  const wall = state.statues.get(key);
  state.statues.delete(key);
  removeWallOccupancy(state, wall.position);

  // 乱数3回の呼び出し順も元コードと同じ。
  state.particles.push({
    position: new Position(
      wall.position.x * state.board.cellSize,
      wall.position.y * state.board.cellSize,
    ),
    velocity: new Position(Math.random() * 2 * 8 - 8, Math.random() * -15),
    angleDegrees: wall.statue.angle * 180 / Math.PI,
    angularVelocity: Math.random() * 2 * 10 - 10,
    size: 1,
    spriteIndex: -1,
    particleType: 4,
    statue: wall.statue,
  });
}

/**
 * KWG: リンゴを食べたときの、ひび割れ・破壊。
 * 前からひび割れていた石像を先に消し、残りを抽選する。
 * 今回ひび割れた石像が自然に壊れるのは、次にリンゴを食べたとき。
 */
export function updateCracksOnAppleEaten(state) {
  let destroyedAny = false;
  for (const key of state.statues.keys()) {
    if (state.statues.get(key).statue?.cracked) {
      destroyStatue(state, key);
      destroyedAny = true;
    }
  }
  if (destroyedAny) state.sounds.crumble();

  const crackProbability = Math.min(
    0.4,
    state.snake.body.length / (state.board.width * state.board.height / 6),
  );
  for (const key of state.statues.keys()) {
    const wall = state.statues.get(key);
    // 抽選を先に行う。対象外の石像でも、元コードは乱数を1回消費する。
    if (Math.random() < crackProbability && wall.statue &&
        wall.statue.clearanceCounter >= state.snake.body.length) {
      wall.statue.cracked = true;
      if (hasMode(state, Mode.YIN_YANG)) {
        const pairedWall = state.statues.get(wall.statue.pairedKey);
        if (pairedWall?.statue) pairedWall.statue.cracked = true;
      }
    }
  }
}

/** LWG: 石像と、他モードとも共有する壁情報の両方へ登録する。 */
export function registerStatue(state, position, wall) {
  state.statues.set(cellKey(position), wall);
  state.walls.set(cellKey(position), wall);
  state.occupancy[position.y][position.x]++;
}

function removeWallOccupancy(state, position) {
  state.walls.delete(cellKey(position));
  state.occupancy[position.y][position.x]--;
}

// 元のlQG。端をまたぐ体の座標差を、隣接マスへの向きに直す。
function normalizeWrappedStep(delta) {
  if (delta < -1) return 1;
  if (delta > 1) return -1;
  return delta;
}

function statueAppearance(state, bodyIndex) {
  const body = state.snake.body;
  const position = body[bodyIndex];
  if (state.pixelGraphics) return { shape: StatueShape.STRAIGHT, angle: 0 };

  const towardHead = body[bodyIndex - 1];
  if (bodyIndex === body.length - 1) {
    let dx = position.x - towardHead.x;
    let dy = position.y - towardHead.y;
    if (wrapsAtEdges(state)) {
      dx = normalizeWrappedStep(dx);
      dy = normalizeWrappedStep(dy);
    }
    let angle = 0;
    if (dx === -1) angle = Math.PI * 3 / 2;
    else if (dx === 1) angle = Math.PI / 2;
    else if (dy === -1) angle = 0;
    else if (dy === 1) angle = Math.PI;
    return { shape: StatueShape.TAIL, angle };
  }

  // Portalの出口直後は、体のつながりから角を求めず直線として描く。
  if (hasMode(state, Mode.PORTAL) && bodyIndex === 1) {
    return { shape: StatueShape.STRAIGHT, angle: 0 };
  }

  const towardTail = body[bodyIndex + 1];
  let dx = position.x - towardTail.x + position.x - towardHead.x;
  let dy = position.y - towardTail.y + position.y - towardHead.y;
  if (wrapsAtEdges(state)) {
    dx = normalizeWrappedStep(dx);
    dy = normalizeWrappedStep(dy);
  }
  if (dx === 0 || dy === 0) return { shape: StatueShape.STRAIGHT, angle: 0 };

  let angle;
  if (dx === -1) angle = dy === -1 ? 0 : Math.PI * 3 / 2;
  else angle = dy === -1 ? Math.PI / 2 : Math.PI;
  return { shape: StatueShape.CORNER, angle };
}

function makeStatueWall(position, clearanceCounter, color, shape, angle, pairedKey = -1) {
  return {
    position,
    justCreated: true,
    auxiliaryFlag: false,
    primaryDimension: true,
    statue: {
      cracked: false,
      clearanceCounter,
      pairedKey,
      color,
      shape,
      angle,
      crackTextureIndex: Math.floor(Math.random() * 4),
      crackTextureAngle: Math.floor(Math.random() * 4) * Math.PI / 2,
    },
  };
}

/**
 * QWG: リンゴを食べた後、頭以外の体の位置に石像を作る。
 * colorForSegment(体の割合, 位置番号, アニメーション値, 反対側か)は元のb。
 */
export function createStatuesFromBody(state, colorForSegment) {
  const body = state.snake.body;
  const firstIndex = hasMode(state, Mode.TWIN) && !hasMode(state, Mode.PORTAL) ? 2 : 1;

  for (let bodyIndex = firstIndex; bodyIndex < body.length; bodyIndex++) {
    const position = body[bodyIndex].clone();
    if (state.walls.get(cellKey(position))) continue;
    if (hasMode(state, Mode.CHEESE) && (position.x + position.y) % 2 === 0) continue;

    state.snake.overlay[bodyIndex] = -1;
    const { shape, angle } = statueAppearance(state, bodyIndex);
    const color = colorForSegment(bodyIndex / body.length, bodyIndex, 0, false);
    // カウンターは0ではなく、頭を0とした体の位置番号から始める。
    const wall = makeStatueWall(position, bodyIndex, color, shape, angle);
    registerStatue(state, position, wall);

    if (hasMode(state, Mode.YIN_YANG)) {
      const mirroredPosition = mirrorPosition(state, position);
      const mirroredColor = colorForSegment(bodyIndex / body.length, bodyIndex, 0, true);
      const pairedWall = makeStatueWall(
        mirroredPosition, bodyIndex, mirroredColor, shape, angle + Math.PI, cellKey(position),
      );
      registerStatue(state, mirroredPosition, pairedWall);
      wall.statue.pairedKey = cellKey(mirroredPosition);
    }
  }

  if (hasMode(state, Mode.HOTDOG)) {
    // getHotdogWallsは元のfWGと同じ対象・順番を返すものとする。
    for (const hotdogWall of state.getHotdogWalls()) {
      const color = colorForSegment(
        0.5, hotdogWall.hotdog.colorIndex % body.length, 0, hotdogWall.hotdog.mirrored,
      );
      const pairedKey = hasMode(state, Mode.YIN_YANG)
        ? cellKey(mirrorPosition(state, hotdogWall.position)) : -1;
      const wall = makeStatueWall(
        hotdogWall.position, 0, color, StatueShape.STRAIGHT, 0, pairedKey,
      );
      wall.justCreated = false;
      wall.primaryDimension = hotdogWall.primaryDimension;
      removeWallOccupancy(state, hotdogWall.position);
      registerStatue(state, hotdogWall.position, wall);
    }
  }

  state.sounds.form();
  state.excludedAppleCells.clear();
  if (!hasMode(state, Mode.PEACEFUL)) rebuildAppleSpawnRestrictions(state);
}

/**
 * QWGの後半: リンゴの出現禁止マスを作り直す。
 *
 * 「到達可能」はこの計算専用の判定。ヘビの体との衝突や将来の進路まで含めた
 * 安全保証ではない。通路の処理と、頭からの連結領域をもとに候補を制限する。
 */
export function rebuildAppleSpawnRestrictions(state) {
  const grid = [];
  for (let y = 0; y < state.board.height; y++) {
    const row = [];
    grid.push(row);
    for (let x = 0; x < state.board.width; x++) {
      const blocked = isBlockedForSpawn(state, x, y);
      let exits = -1;
      if (!blocked) {
        let blockedNeighbors = 0;
        for (const neighbor of neighboringCells(state, new Position(x, y))) {
          if (!isInsideBoard(state, neighbor) || isPositionBlockedForSpawn(state, neighbor)) {
            blockedNeighbors++;
          }
        }
        exits = 4 - blockedNeighbors;
      }
      row.push({
        exits,                    // 元のKib。通路の処理で値が減る。
        corridorVisited: blocked, // jsd。初期値は障害物の有無。
        reachabilityVisited: false, // Ajd。到達探索で訪問したか。
        reachable: false,         // n8c。頭からの探索で到達したか。
      });
    }
  }

  // 出口1個のマスから、行き止まりの通路を末端側からたどって取り除く。
  // 単に「幅1マス」というだけでは除外されない。両端の開いた通路は残り得る。
  for (let y = 0; y < state.board.height; y++) {
    for (let x = 0; x < state.board.width; x++) {
      pruneDeadEndCorridor(state, grid, x, y, false);
    }
  }

  state.reachableCellCount = 0;
  markReachableCells(state, grid, state.snake.body[0]);

  const totalCells = state.board.width * state.board.height;
  const reachable = state.reachableCellCount;
  // 元の式を保持。分母は代数的には totalCells - state.statues.size。
  // 盤面の25%ではなく、石像のマス数を引いた数に対する割合。
  const reachableRatio = reachable / (reachable + (totalCells - reachable - state.statues.size));
  if (reachableRatio >= 0.25) {
    for (const row of grid) {
      for (const cell of row) {
        if (!cell.reachable) cell.exits = 0;
      }
    }
  }

  for (let y = 0; y < state.board.height; y++) {
    for (let x = 0; x < state.board.width; x++) {
      if (grid[y][x].exits <= 1) {
        state.excludedAppleCells.add(cellKey(new Position(x, y)));
      }
    }
  }
}

/** RWG: Twin併用で頭と尾が入れ替わったとき、新しい頭の周辺を開ける。 */
export function clearStatuesAfterTwinSwap(state) {
  const previousCount = state.statues.size;
  destroyStatuesNear(state, state.snake.body[0], 3);
  state.snake.overlay[0] = 1;
  state.snake.overlay[1] = 1;
  state.snake.overlay[2] = 1;
  state.snake.overlay[3] = 1;
  if (previousCount !== state.statues.size) state.sounds.crumble();
}

/**
 * MWG: 出口数を計算するときの障害物判定。
 * ひび割れた石像は、この判定では障害物に数えない。
 * Wallを併用した場合、石像が登録されていないマスの通常の壁も障害物にする。
 */
export function isBlockedForSpawn(state, x, y) {
  const key = cellKey(new Position(x, y));
  const wall = state.statues.get(key);
  return Boolean(
    (wall && wall.statue && !wall.statue.cracked) ||
    (wall === undefined && hasMode(state, Mode.WALL) && state.walls.get(key)),
  );
}

/** NWG: 座標オブジェクトを受け取る版。 */
export function isPositionBlockedForSpawn(state, position) {
  return isBlockedForSpawn(state, position.x, position.y);
}

/** OWG: 行き止まりの通路を再帰的に処理する。 */
export function pruneDeadEndCorridor(state, grid, x, y, neighborWasPruned) {
  const position = new Position(x, y);
  if (!isInsideBoard(state, position)) return;

  const cell = grid[y][x];
  const skipVisitedCell = !neighborWasPruned || cell.exits <= 1;
  if (cell.corridorVisited && skipVisitedCell) return;
  cell.corridorVisited = true;

  // 隣が通路として除外されたなら、このマスの出口も1つ減る。
  if (neighborWasPruned && cell.exits > 1) cell.exits--;
  if (cell.exits !== 1) return;

  for (const neighbor of neighboringCells(state, position)) {
    pruneDeadEndCorridor(state, grid, neighbor.x, neighbor.y, true);
  }
}

/**
 * PWG: 通路処理後の盤面で、頭からつながる領域を探索する。
 * 出口数の判定と異なり、ここではひび割れ済みも含む「石像の登録」があると止まる。
 * 元コードのこの違いも、そのまま保っている。
 */
export function markReachableCells(state, grid, position) {
  if (!isInsideBoard(state, position) || state.statues.get(cellKey(position))) return;
  const cell = grid[position.y][position.x];
  if (cell.reachabilityVisited) return;
  cell.reachabilityVisited = true;
  if (cell.exits < 1) return;

  cell.reachable = true;
  state.reachableCellCount++;
  for (const neighbor of neighboringCells(state, position)) {
    markReachableCells(state, grid, neighbor);
  }
}

/**
 * 呼び出し側で行われる処理の補足（上の10関数の抜粋とは別）。
 *
 * リンゴを食べる: KWG → QWG → 新しいリンゴの配置処理。
 * ヘビの移動処理の末尾: 全石像のclearanceCounterを1増やす。
 * カウンターは「食べたリンゴの数」ではなく、体の位置番号と移動歩数に由来する。
 *
 * 出現禁止マスができた後の最終抽選は、ゲーム本体のwbで行う。
 * このファイルの範囲には、wb・ヘビ全体の移動・描画本体は含まれない。
 * 描画用のparticlesの名前も読み替えているため、元の描画関数へ直接は渡せない。
 */
