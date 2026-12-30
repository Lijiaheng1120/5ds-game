'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { CARDS } = require('../src/cards');
const covers = require('../src/cover-map');
const { YGOView } = require('../src/view');

function browserView(globals = {}) {
  const context = vm.createContext(globals);
  for (const script of ['../src/cover-map', '../src/view']) {
    vm.runInContext(fs.readFileSync(require.resolve(script), 'utf8'), context);
  }
  return context.YGOView;
}

test('96 张专属插画按密码定位，八张图集的起始格和王牌与排版一致', () => {
  const dedicated = Object.values(CARDS).filter(covers.dedicated);
  assert.equal(dedicated.length, 96);
  assert.deepEqual(dedicated.map((d) => covers.lookup(d).index).sort((a, b) => a - b),
    Array.from({ length: 92 }, (_, i) => i).concat(96, 97, 98, 99));
  for (const [pid, index] of [[3819470, 0], [49702428, 16], [90928333, 32], [74117290, 48],
    [5309481, 64], [37818794, 65], [1546123, 79], [12652643, 80], [37132349, 91], [54693926, 96], [55063751, 97], [14558127, 98], [83326048, 99]]) {
    assert.equal(covers.lookup(CARDS['p' + pid]).index, index);
    assert.ok(YGOView.hasArt(CARDS['p' + pid]));
  }
});

test('每个格位只取中间 90%，左右上下各预留 5%', () => {
  for (let i = 0; i < 100; i++) {
    const { src, style } = covers.cell(i);
    assert.equal(src, 'covers/atlas-' + (i < 98 ? 1 + Math.floor(i / 16) : 8) + '.png');
    const css = Object.fromEntries(style.split(';').map((rule) => rule.split(':')));
    for (const [offset, size, n, count] of [['left', 'width', i < 96 ? i % 4 : i % 2, i < 96 ? 4 : 2], ['top', 'height', Math.floor(i / 4) % 4, i < 96 ? 4 : 1]]) {
      const start = -parseFloat(css[offset]) * count / parseFloat(css[size]);
      const end = start + 100 * count / parseFloat(css[size]);
      assert.ok(Math.abs(start - n - 0.05) < 0.00001, '起点 ' + i);
      assert.ok(Math.abs(end - n - 0.95) < 0.00001, '终点 ' + i);
    }
  }
});

test('干净仓库内全卡池都有图集兜底，按种族、属性和魔陷类型区分，通用图不冒充专属图', () => {
  const view = browserView({ YGO_ART_IDS: [] });
  const paths = new Set();
  for (const d of Object.values(CARDS)) {
    const html = view.defHTML(d, 'sm');
    const cell = covers.lookup(d);
    paths.add(cell.src);
    assert.ok(html.includes('src="' + cell.src + '"'), d.id);
    assert.equal((html.match(/<img /g) || []).length, 1);
    assert.equal(view.hasArt(d), covers.dedicated(d));
    assert.match(html, /loading="lazy"/);
  }
  assert.equal(paths.size, 8);
  const monster = (race, attr) => covers.lookup({ kind: 'monster', race, attr }).index;
  assert.equal(monster('龙', '光'), 92);
  assert.equal(monster('龙', '暗'), 93);
  assert.equal(monster('魔法师', '暗'), 94);
  assert.equal(covers.lookup({ kind: 'monster', race: '战士', pid: 4 }).index, 95);
  assert.notEqual(covers.lookup({ kind: 'spell', sub: 'Field' }).index, covers.lookup({ kind: 'trap', sub: 'Counter' }).index);
  assert.equal(covers.lookup({ kind: 'trap', id: 'unknown' }), null);
});

test('本地插画优先，失败后只重试一次图集，再回退到图标', () => {
  const d = CARDS.p37818794;
  const view = browserView({ YGO_ART_IDS: [d.pid] });
  const local = view.defHTML(d);
  assert.match(local, /src="art\/37818794\.jpg"/);
  assert.doesNotMatch(local, /covers\//);
  const img = { dataset: { pid: '37818794', cover: '65' }, style: {}, remove() { this.removed = true; } };
  view.artError(img);
  assert.equal(img.src, covers.cell(65).src);
  assert.equal(img.style.cssText, covers.cell(65).style);
  assert.equal(img.removed, undefined);
  assert.ok(view.hasArt(d));
  assert.match(view.defHTML(d), /class="c-img c-atlas"/);
  view.artError(img);
  assert.equal(img.removed, true);
  assert.equal(view.hasArt(d), false);
  assert.doesNotMatch(view.defHTML(d), /<img /);
  assert.match(view.defHTML(d), /class="glyph"/);
  assert.ok(view.hasArt(CARDS.p12652643));
});

test('显式图目录生效，里侧卡不暴露图源、格位、卡名及属性', () => {
  const view = browserView({ YGO_ARTDIR: 'my-art/', YGO_ART_IDS: [] });
  const d = CARDS.p37818794;
  assert.match(view.defHTML(d), /src="my-art\/37818794\.jpg"/);
  for (const renderer of [view, YGOView]) {
    const hidden = renderer.cardHTML({ def: d, uid: 987 }, { size: 'sm', hidden: true });
    assert.match(hidden, /class="card sz-sm back"/);
    assert.doesNotMatch(hidden, /img|data-cover|37818794|龙骑兵|fusion|glyph|art-/);
  }
});
