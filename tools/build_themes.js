// 只从项目已有卡表缓存提取主题卡资料。无需下载卡图，也不修改 5000 张基础卡池的顺序。
'use strict';
const fs = require('node:fs'), path = require('node:path');
const { POOL, CUSTOM_PID } = require('../src/cardpool');
const themes = ['blue', 'dark', 'red', 'classics', 'dm', 'gx', 'synchro', 'history', 'fusion', 'gx-fusion', 'ruler', 'kaiju', 'ash', 'barrier'].map((name) => require('../src/theme-' + name));
const existing = new Set(POOL.concat(Object.values(CUSTOM_PID)).map((c) => c.pid));
const dl = require('./cache/dl.json').data, dlIds = new Set(dl.map((c) => c.id));
const all = new Map(require('./cache/md.json').data.concat(dl).map((c) => [c.id, c]));
const cn = new Map(Object.values(require('./cache/cdb.json')).map((c) => [c.id, c]));
const cards = [];
for (const pid of new Set(themes.flatMap((theme) => theme.add))) {
  if (existing.has(pid)) continue;
  const d = all.get(pid), zh = cn.get(pid);
  const type = d.frameType;
  const c = {
    id: 'p' + pid, pid, name: zh.md_name || zh.cn_name || zh.sc_name, en: d.name,
    text: zh.text.desc.trim().replace(/\r\n?/g, '\n'), dl: dlIds.has(pid), arch: d.archetype, impl: 'none',
  };
  if (!c.name || !c.text) throw new Error(`资料不全 ${pid}`);
  if (['spell', 'trap'].includes(type)) Object.assign(c, { kind: type, sub: d.race });
  else {
    if (!['normal', 'effect', 'synchro', 'fusion'].includes(type)) throw new Error(`不支持的类型 ${type}`);
    const [, race, attr] = zh.text.types.match(/\]\s*([^/\n]+)\/([^\n]+)/);
    Object.assign(c, { kind: 'monster', mtype: type, level: d.level, atk: Math.max(0, d.atk || 0),
      def: Math.max(0, d.def || 0), attr: attr.trim(), race: race.trim(), tuner: d.type.includes('Tuner') });
  }
  cards.push(c);
}
fs.writeFileSync(path.join(__dirname, '../src/theme-pool.js'), `// 由 tools/build_themes.js 从本地缓存生成。
(function (root) {
  'use strict';
  const cards = [
    ${cards.map((c) => JSON.stringify(c)).join(',\n    ')}
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = cards;
  else root.ThemePool = cards;
})(this);
`);
console.log('新增主题卡', cards.length);
