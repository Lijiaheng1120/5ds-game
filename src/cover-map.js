(function (root) {
  'use strict';
  // 前六张图集各 4 × 4 格，其余各 2 × 1 格，行优先。固定密码与格位的对应关系，不依赖卡池顺序。
  const pids = [
    3819470, 19252988, 38275183, 41420027,
    49010598, 59344077, 77414722, 77538567,
    38517737, 30576089, 48800175, 17725109,
    47222536, 23020408, 97631303, 60709218,

    49702428, 73616671, 95477924, 27657173,
    88264978, 96561011, 52684508, 85651167,
    91932350, 12206212, 90219263, 75782277,
    56364287, 86686671, 33041277, 63995093,

    90928333, 64043465, 58604027, 75347539,
    4740489, 42940404, 47355498, 93023479,
    99523325, 72405967, 69884162, 37412656,
    33846209, 63035430, 37694547, 44052074,

    74117290, 33017655, 79126789, 78004197,
    29981921, 72345736, 57774843, 58996430,
    96235275, 51808422, 13504844, 52352005,
    93542102, 92826944, 2204140, 6021033,

    5309481, 37818794, 11901678, 90660762,
    6172122, 24094653, 26902560, 37630732,
    94820406, 35809262, 61204971, 25366484,
    22160245, 21947653, 74157028, 1546123,

    12652643, 5368615, 36256625, 10248389,
    76763417, 95281259, 90579153, 30757127,
    90140980, 40391316, 90011152, 37132349,
    // 92–95 是通用的白水晶飞龙、红黑飞龙、星空大法师和持剑骑士。
  ];
  const byPid = new Map(pids.map((pid, i) => [pid, i]));
  byPid.set(54693926, 96);
  byPid.set(55063751, 97);
  byPid.set(14558127, 98);
  byPid.set(83326048, 99);
  const spells = {
    Field: [18, 27, 36, 38, 45, 46, 49, 90], Continuous: [12, 53],
    'Quick-Play': [13, 17, 44], Equip: [47, 71, 85], Normal: [10, 15, 16, 26, 40, 62, 69, 70],
  };
  const traps = { Counter: [0, 1, 2, 3, 4, 5, 6, 7], Continuous: [2, 33], Normal: [1, 4, 43, 58] };
  const races = {
    战士: [42, 52, 56, 57, 95], 机械: [28, 37, 60, 80, 81, 82], 魔法师: [14, 39, 94],
    鸟兽: [24, 25, 73], 兽: [55, 88, 89], 兽战士: [55, 59, 61], 天使: [3, 54, 75],
    恶魔: [50, 51, 76, 77], 不死: [61, 63, 64], 岩石: [35, 77], 念动力: [14, 74, 94],
    电子界: [28, 60, 79], 恐龙: [66, 67, 93], 爬虫类: [19, 21, 93],
    水: [92], 水族: [92], 海龙: [92], 鱼: [92], 炎: [63, 67], 雷: [44, 74],
    昆虫: [24, 73], 植物: [27, 36], 幻想魔: [34, 94], 幻神兽: [34, 54],
  };
  const elements = { 光: [54, 56], 暗: [51, 64], 地: [35, 57], 炎: [67, 76], 水: [92], 风: [24, 73], 神: [34] };
  function generic(d) {
    const pick = (choices) => choices[(Number(d.pid) >>> 0) % choices.length];
    if (d.kind === 'spell') return pick(spells[d.sub] || spells.Normal);
    if (d.kind === 'trap') return pick(traps[d.sub] || traps.Normal);
    if (d.race === '龙' || d.race === '幻龙') {
      if (d.attr === '暗' || d.attr === '炎') return 93;
      return 92;
    }
    if (d.race === '魔法师' && d.attr === '暗') return 94;
    if (d.race === '战士' && d.attr === '暗') return pick([23, 52, 86, 87]);
    if (d.race === '机械' && d.attr === '光') return pick([28, 78, 79]);
    return pick(races[d.race] || elements[d.attr] || [95]);
  }

  // 可见区域只取格内的中间 90%。图框不为正方形时，以本格的中心为裁切锚点。
  const cells = Array.from({ length: 100 }, (_, index) => {
    const [cols, rows] = index < 96 ? [4, 4] : [2, 1];
    const col = index % cols, row = Math.floor(index / cols) % rows;
    const offset = (n) => (-100 * (n + 0.05) / 0.9).toFixed(5) + '%';
    const size = (n) => (100 * n / 0.9).toFixed(5) + '%';
    return {
      index, src: 'covers/atlas-' + (index < 96 ? Math.floor(index / 16) + 1 : 7 + Math.floor((index - 96) / 2)) + '.png',
      style: `width:${size(cols)};height:${size(rows)};max-width:none;max-height:none;left:${offset(col)};top:${offset(row)};right:auto;bottom:auto;object-fit:cover;object-position:${100 * (col + 0.5) / cols}% ${100 * (row + 0.5) / rows}%`,
    };
  });
  function lookup(d) {
    if (!d || !['monster', 'spell', 'trap'].includes(d.kind) || d.id?.startsWith('unknown')) return null;
    return cells[byPid.get(Number(d.pid)) ?? generic(d)];
  }
  const api = { lookup, dedicated: (d) => byPid.has(Number(d?.pid)), cell: (i) => cells[i] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.YGOCoverMap = api;
})(globalThis);
