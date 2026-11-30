/**
 * Google Snake: Statueモードの配信コードからの抜粋（整形版）
 * 取得日: 2026-12-01（日本時間）
 * 取得元: https://www.google.com/fbx?fbx=snake_arcade&hl=en
 * 配信ビルド: xjs.s.en_GB.P1B2PMU7GPU.2023.O / pKhWu
 * 抽出元 google-snake-core.js の SHA-256:
 * 4787298e69e368ded4af2549834b57256535a1a9d24c07dc3e78cade202dcb59
 *
 * esbuildで整形。関数名・プロパティ名は取得した版のものを保持。
 * Googleの共通処理・ゲーム本体への参照があり、単独実行用ではない。
 *
 * dWG: 指定した座標の周辺の石像を削除する。
 * JWG: 石像を1マス削除し、破片の演出を追加する。
 * KWG: ひび割れ済みの石像を削除し、残りがひび割れるか抽選する。
 * LWG: 石像をMapと壁の管理データへ登録する。
 * QWG: 体の位置に石像を作り、リンゴの出現禁止領域を更新する。
 * RWG: Twin併用時に、新しい頭の周辺の石像を削除する。
 * MWG / NWG: 盤面のマスが障害物として扱われるか判定する。
 * OWG: 行き止まりの細い通路を末端から処理する。
 * PWG: 頭からつながっている領域を調べる。
 */

var dWG = function(a, b, c, d = false) {
  for (let e of a.oa.keys()) {
    let f = a.oa.get(e);
    (d ? dQG(b.x, b.y, f.pos.x, f.pos.y) : YRG(a.ka, b, f.pos)) <= c && (JWG(a, e), L7(a.settings, 7) && f.OP && f.OP.Zhb !== -1 && JWG(a, f.OP.Zhb));
  }
}, JWG = function(a, b) {
  var c = a.oa.get(b);
  a.oa.delete(b);
  OVG(a.Hx, c.pos);
  a.Ba.particles.push({ pos: new _.de(c.pos.x * a.ka.ka, c.pos.y * a.ka.ka), He: new _.de(Math.random() * 2 * 8 - 8, Math.random() * -15), angle: c.OP.angle * 180 / Math.PI, U_: Math.random() * 2 * 10 - 10, size: 1, tI: -1, type: 4, OP: c.OP });
}, KWG = function(a) {
  var b = a.Xc.ef, c = false;
  for (let d of a.oa.keys()) a.oa.get(d).OP?.cbb && (JWG(a, d), c = true);
  c && HWG.Prc.play();
  b = Math.min(0.4, b.length / (a.ka.oa.width * a.ka.oa.height / 6));
  for (let d of a.oa.keys()) c = a.oa.get(d), Math.random() < b && c.OP && c.OP.HZb >= a.Xc.ef.length && (c.OP.cbb = true, L7(a.settings, 7) && (c = a.oa.get(c.OP.Zhb)) && c.OP && (c.OP.cbb = true));
}, LWG = function(a, b, c) {
  a.oa.set(G7(b), c);
  RVG(a.Hx, b, c);
}, QWG = function(a, b) {
  for (var c = a.Xc.ef, d = L7(a.settings, 5) && !L7(a.settings, 2) ? 2 : 1; d < c.length; d++) {
    var e = c[d].clone();
    if (a.Hx.Ba(e)) continue;
    if (L7(
      a.settings,
      3
    ) && (e.x + e.y) % 2 === 0) continue;
    a.Xc.Qa[d] = -1;
    var f = void 0, g = 0;
    if (a.settings.nM()) f = 1;
    else if (d === c.length - 1) {
      f = 0;
      var h = c[d - 1], k = e.x - h.x;
      h = e.y - h.y;
      Y7(a.settings) && (k = lQG(k), h = lQG(h));
      k === -1 ? g = Math.PI * 3 / 2 : k === 1 ? g = Math.PI / 2 : h === -1 ? g = 0 : h === 1 && (g = Math.PI);
    } else L7(a.settings, 2) && d === 1 ? f = 1 : (f = c[d + 1], h = c[d - 1], k = e.x - f.x + (e.x - h.x), h = e.y - f.y + (e.y - h.y), Y7(a.settings) && (k < -1 ? k = 1 : k > 1 && (k = -1), h < -1 ? h = 1 : h > 1 && (h = -1)), k !== 0 && h !== 0 ? (f = 2, g = k === -1 ? h === -1 ? 0 : Math.PI * 3 / 2 : h === -1 ? Math.PI / 2 : Math.PI) : f = 1);
    k = b(d / c.length, d, 0, false);
    k = { pos: e, jn: true, faa: false, Cg: true, OP: { cbb: false, HZb: d, Zhb: -1, color: k, type: f, angle: g, Wyc: Math.floor(Math.random() * 4), Vyc: Math.floor(Math.random() * 4) * Math.PI / 2 } };
    LWG(a, e, k);
    if (L7(a.settings, 7)) {
      h = V7(a.ka, e);
      g += Math.PI;
      var l = b(d / c.length, d, 0, true);
      LWG(a, h, { pos: h, jn: true, faa: false, Cg: true, OP: { cbb: false, HZb: d, Zhb: G7(e), color: l, type: f, angle: g, Wyc: Math.floor(Math.random() * 4), Vyc: Math.floor(Math.random() * 4) * Math.PI / 2 } });
      k.OP.Zhb = G7(h);
    }
  }
  if (L7(a.settings, 17)) {
    c = fWG(a.Hx);
    for (var n of c) c = b(0.5, n.qw.XEd % a.Xc.ef.length, 0, n.qw.htd), c = { pos: n.pos, jn: false, faa: false, Cg: n.Cg, OP: { cbb: false, HZb: 0, Zhb: L7(a.settings, 7) ? G7(V7(a.ka, n.pos)) : -1, color: c, type: 1, angle: 0, Wyc: Math.floor(Math.random() * 4), Vyc: Math.floor(Math.random() * 4) * Math.PI / 2 } }, OVG(a.Hx, n.pos), LWG(a, n.pos, c);
  }
  HWG.x7c.play();
  a.Aa.clear();
  if (!L7(a.settings, 21)) {
    b = [];
    for (d = 0; d < a.ka.oa.height; d++) for (b.push([]), e = 0; e < a.ka.oa.width; e++) f = MWG(a, e, d), n = b[d], c = n.push, f ? g = -1 : (g = a, k = e, h = d, l = 0, Y7(g.settings) ? (NWG(g, U7(g.ka, new _.de(k - 1, h))) && l++, NWG(g, U7(g.ka, new _.de(k + 1, h))) && l++, NWG(g, U7(
      g.ka,
      new _.de(k, h - 1)
    )) && l++, NWG(g, U7(g.ka, new _.de(k, h + 1))) && l++) : ((k === 0 || MWG(g, k - 1, h)) && l++, (k === g.ka.oa.width - 1 || MWG(g, k + 1, h)) && l++, (h === 0 || MWG(g, k, h - 1)) && l++, (h === g.ka.oa.height - 1 || MWG(g, k, h + 1)) && l++), g = 4 - l), c.call(n, { Kib: g, jsd: f, Ajd: false, n8c: false });
    for (n = 0; n < a.ka.oa.height; n++) for (c = 0; c < a.ka.oa.width; c++) OWG(a, b, c, n, false);
    a.wa = 0;
    PWG(a, b, a.Xc.ef[0]);
    if (a.wa / (a.wa + (a.ka.oa.width * a.ka.oa.height - a.wa - a.oa.size)) >= 0.25) for (n = 0; n < a.ka.oa.height; n++) for (c = 0; c < a.ka.oa.width; c++) d = b[n][c], d.n8c || (d.Kib = 0);
    for (n = 0; n < a.ka.oa.height; n++) for (c = 0; c < a.ka.oa.width; c++) b[n][c].Kib <= 1 && a.Aa.add(c << 16 | n);
  }
}, RWG = function(a) {
  var b = a.oa.size;
  dWG(a, a.Xc.ef[0], 3);
  a.Xc.Qa[0] = 1;
  a.Xc.Qa[1] = 1;
  a.Xc.Qa[2] = 1;
  a.Xc.Qa[3] = 1;
  b !== a.oa.size && HWG.Prc.play();
}, MWG = function(a, b, c) {
  b = b << 16 | c;
  c = a.oa.get(b);
  return !!(c && c.OP && !c.OP.cbb || c === void 0 && L7(a.settings, 1) && a.Hx.wa.get(b));
}, OWG = function(a, b, c, d, e) {
  if (!(c < 0 || d < 0 || c >= a.ka.oa.width || d >= a.ka.oa.height)) {
    var f = b[d][c], g = !e || f.Kib <= 1;
    f.jsd && g || (f.jsd = true, e && f.Kib > 1 && --f.Kib, f.Kib === 1 && (Y7(a.settings) ? (e = U7(a.ka, new _.de(c - 1, d)), OWG(a, b, e.x, e.y, true), e = U7(a.ka, new _.de(c + 1, d)), OWG(a, b, e.x, e.y, true), e = U7(a.ka, new _.de(c, d - 1)), OWG(a, b, e.x, e.y, true), c = U7(a.ka, new _.de(c, d + 1)), OWG(a, b, c.x, c.y, true)) : (OWG(a, b, c - 1, d, true), OWG(a, b, c + 1, d, true), OWG(a, b, c, d - 1, true), OWG(a, b, c, d + 1, true))));
  }
}, PWG = function(a, b, c) {
  if (X7(a.ka, c) && !a.oa.get(G7(c))) {
    var d = b[c.y][c.x];
    d.Ajd || (d.Ajd = true, d.Kib >= 1 && (d.n8c = true, a.wa++, Y7(a.settings) ? (PWG(a, b, U7(a.ka, new _.de(c.x - 1, c.y))), PWG(a, b, U7(a.ka, new _.de(c.x + 1, c.y))), PWG(a, b, U7(a.ka, new _.de(
      c.x,
      c.y - 1
    ))), PWG(a, b, U7(a.ka, new _.de(c.x, c.y + 1)))) : (PWG(a, b, new _.de(c.x - 1, c.y)), PWG(a, b, new _.de(c.x + 1, c.y)), PWG(a, b, new _.de(c.x, c.y - 1)), PWG(a, b, new _.de(c.x, c.y + 1)))));
  }
}, NWG = function(a, b) {
  return MWG(a, b.x, b.y);
};
