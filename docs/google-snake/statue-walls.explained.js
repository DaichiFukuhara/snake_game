/**
 * Google Snake — Statueモードの壁の破壊処理（読解用）
 * 壁の作成・リンゴの配置制限も含む全体版は statue-walls.readable.js を参照。
 *
 * 取得日: 2026-12-01（日本時間）
 * 取得元: https://www.google.com/fbx?fbx=snake_arcade&hl=en
 * 配信ビルド: xjs.s.en_GB.P1B2PMU7GPU.2023.O / pKhWu
 *
 * このファイルは、実コードの処理順を保って変数名を書き換えた説明用コード。
 * 元の名前を残した整形版は statue-walls.original.js を参照。
 * ゲーム本体ではなく、描画・音声・壁の追加削除などは引数の関数に任せる。
 * 対象は通常のStatueモード。特殊モードの併用による追加効果は末尾を参照。
 *
 * 元コードとの対応:
 *   KWG              → updateStatuesOnAppleEaten
 *   a.Xc.ef.length   → snakeLength（頭を含む長さ）
 *   a.ka.oa          → board（width / height）
 *   a.oa             → statues（座標をキーに持つMap）
 *   statue.OP.cbb    → statue.cracked（ひび割れ済み）
 *   statue.OP.HZb    → statue.age（下記のカウンター）
 *   statue.OP.Zhb    → statue.linkedKey（Yin Yang併用時の対応する石像）
 *   JWG(a, key)      → destroyStatue(key)
 *   HWG.Prc.play()   → playCrumbleSound()
 */

/**
 * リンゴを食べたとき、既存の石像を更新する。
 *
 * 1. 前回までにひび割れた石像を削除。
 * 2. 残った石像について、ひび割れるかを1マスずつ抽選。
 *
 * この呼び出しの後で、体の位置に新しい石像が作られる。
 * 新しくひび割れた石像が壊れるのは、次にリンゴを食べたとき。
 * 通常のStatueモードでは、時間だけが経過してもこの抽選は進まない。
 */
function updateStatuesOnAppleEaten({
  statues,
  snakeLength,
  board,
  destroyStatue,
  playCrumbleSound,
  yinYangEnabled = false,
}) {
  let destroyedAny = false;

  // destroyStatueは、元のJWGと同じくMapからの削除と演出を担当する。
  for (const key of statues.keys()) {
    if (statues.get(key).cracked) {
      destroyStatue(key);
      destroyedAny = true;
    }
  }

  if (destroyedAny) {
    playCrumbleSound();
  }

  // p = min(40%, 6 × ヘビの長さ ÷ 盤面のマス数)
  const crackProbability = Math.min(
    0.4,
    snakeLength / (board.width * board.height / 6),
  );

  for (const key of statues.keys()) {
    const statue = statues.get(key);

    // 元コードと同じ順で乱数を消費し、ageの条件を確認する。
    // age >= snakeLength は、体が石像から抜けるまでの保護条件。
    if (Math.random() < crackProbability && statue.age >= snakeLength) {
      statue.cracked = true;

      // Yin Yangを併用すると、対応する反対側の石像もひび割れる。
      if (yinYangEnabled) {
        const linkedStatue = statues.get(statue.linkedKey);
        if (linkedStatue) {
          linkedStatue.cracked = true;
        }
      }
    }
  }
}

/**
 * ageの作成値と加算方法。
 *
 * 石像を作るとき: age = bodyIndex
 *   bodyIndexは頭を0とした体の位置番号。通常は1から末尾まで。
 *   元コード: OP: { cbb: !1, HZb: d, ... }
 *
 * ヘビが1歩進んだ処理の末尾: 各石像のage += 1
 *   元コード: for (let kc of pc.oa.values()) kc.OP.HZb += 1;
 *
 * ageは「リンゴを食べた回数」ではなく、体の位置番号と移動歩数に由来する。
 * 単純な「生成後、必ず何個目のリンゴで壊れる」という固定寿命はない。
 */

/**
 * 1個のリンゴを食べたときの呼び出し順（通常のStatueモードの要約）。
 * createStatuesFromBodyは元のQWGに相当し、既に壁がある位置を避けて
 * 頭以外の体の位置に石像を追加する。リンゴ配置の制限もそこで再計算する。
 */
function onAppleEaten(context, createStatuesFromBody) {
  updateStatuesOnAppleEaten(context);
  createStatuesFromBody();
}

/**
 * 確率の例: 標準サイズ17×15 = 255マス
 *   長さ10: min(0.4, 60 / 255) ≈ 23.53%
 *   長さ17: min(0.4, 102 / 255) = 40%
 * 条件を満たす各石像について、リンゴを食べるたびに抽選する。
 *
 * 特殊モード併用時の追加破壊（上の通常処理とは別）:
 *   Twin: 頭と尾が入れ替わった際、RWGが新しい頭の周辺を消去する。
 *   Minesweeper: 爆発でdWGを呼び、周辺の石像を消去する処理もある。
 */
