'use strict';
// node tools/rate_decks.js [--workers 5] [--out src/deck-ratings.js]
// node tools/rate_decks.js --quick --out /tmp/ratings.cjs
// npm run rate -- --against redEyesFusion [--rounds 20]
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');

// 首次生成时评分文件可以不存在。所有对局只使用预设和引擎规则。
process.env.YGO_SKIP_RATINGS = '1';
const { PLAY_DECKS, PLAYER_DECKS } = require('../src/cards');
const Matchup = require('../src/matchup');
const advanced = require('../src/advanced').decks;
const output = path.resolve(__dirname, '../src/deck-ratings.js');

// 对局种子只取决于双方标识和先攻方，增加新预设或改变线程数不影响旧对局。
function seedFor(a, b, first) {
  let seed = 2166136261;
  for (const c of `${a}/${b}/${first}`) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  return seed >>> 0;
}

async function play() {
  const { Duel, RULES } = require('../src/engine');
  const AI = require('../src/ai');
  AI.level = 'hard';
  AI.delay = 0;
  const { cursor, pairs } = workerData;
  for (;;) {
    const index = Atomics.add(cursor, 0, 1);
    if (index >= pairs.length) return;
    const [a, b, pairedSeed, variant, tested] = pairs[index];
    const decks = [PLAY_DECKS[a], PLAY_DECKS[b]];
    if (variant) decks[tested] = advanced[[a, b][tested]] || require('../src/deck-variants').get([a, b][tested], variant);
    const lp = decks.map((d) => d.lp || RULES.LP);
    const winners = [], metrics = [];
    for (const first of [0, 1]) {
      const seed = pairedSeed ?? seedFor(a, b, first);
      let duel;
      try {
        const setup = variant ? d => metrics.push(decks.map((_, p) => ({ opening: Matchup.canOpen(d, p) }))) : null;
        duel = new Duel({ decks, lp, controllers: [AI, AI], seed, first, setup });
        await duel.start();
        for (let turn = 0; turn < 80 && !duel.over(); turn++) await AI.takeTurn(duel, duel.current, 'hard');
        if (duel.winner !== 0 && duel.winner !== 1) throw new Error('80 回合内未决出胜负');
        winners.push(duel.winner);
        if (variant) for (const p of [0, 1]) metrics[first][p].ace = !!duel.stats[p].faceUpSummons?.includes(decks[p].ace);
      } catch (cause) {
        throw new Error(`${a} vs ${b}, seed=${seed}, first=${first}, turn=${duel?.turn || 0}`, { cause });
      }
    }
    parentPort.postMessage({ index, winners, metrics });
  }
}

async function runPairs(pairs, workers, title, onResult) {
  const cursor = new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));
  const pool = [];
  const count = Math.min(workers, pairs.length);
  const interval = Math.ceil(pairs.length / 10);
  let completed = 0;
  console.error(`${title}，${2 * pairs.length} 局，${count} 个线程`);
  try {
    const tasks = Array.from({ length: count }, () => {
      const worker = new Worker(__filename, { workerData: { cursor, pairs } });
      pool.push(worker);
      worker.on('message', ({ index, winners, metrics }) => {
        onResult(pairs[index], winners, metrics);
        completed++;
        if (completed % interval === 0 || completed === pairs.length) {
          console.error(`已完成 ${2 * completed}/${2 * pairs.length} 局`);
        }
      });
      return new Promise((resolve, reject) => {
        worker.once('error', reject);
        worker.once('exit', (code) => code ? reject(new Error('评分线程异常退出 ' + code)) : resolve());
      });
    });
    await Promise.all(tasks);
  } catch (err) {
    await Promise.allSettled(pool.map((w) => w.terminate()));
    throw err;
  }
  if (completed !== pairs.length) throw new Error('赛程不完整');
}

async function tournament(keys, workers) {
  const pairs = keys.flatMap((a, i) => keys.slice(i + 1).map((b) => [a, b]));
  const records = Object.fromEntries(keys.map((k) => [k, { wins: 0, games: 0 }]));
  await runPairs(pairs, workers, `困难 AI 双循环，${keys.length} 套预设`, (seats, winners) => {
    for (const seat of seats) records[seat].games += 2;
    for (const winner of winners) records[seats[winner]].wins++;
  });
  if (keys.some((k) => records[k].games !== 2 * (keys.length - 1))) {
    throw new Error('赛程不完整，拒绝更新评分');
  }
  return records;
}

async function against(opponent, rounds, workers) {
  if (!Object.hasOwn(PLAY_DECKS, opponent)) throw new Error('未知预设卡组 ' + opponent);
  const keys = Object.keys(PLAY_DECKS).filter(k => k !== opponent);
  // 固定双方座位和洗牌种子，只交换先攻方。下标按排除固定对手后的预设原序计算。
  const pairs = keys.flatMap((key, index) => Array.from({ length: rounds }, (_, s) =>
    [key, opponent, 613211 + index * 157 + (40 + s) * 7901]));
  const records = Object.fromEntries(keys.map(k => [k, { first: 0, second: 0, rounds: 0 }]));
  const title = `困难 AI 对战 ${PLAY_DECKS[opponent].name}（${opponent}），各用预设 LP，每套 ${rounds} 轮`;
  await runPairs(pairs, workers, title, ([key], winners) => {
    const row = records[key];
    if (winners[0] === 0) row.first++;
    if (winners[1] === 0) row.second++;
    row.rounds++;
  });
  if (keys.some(k => records[k].rounds !== rounds)) throw new Error('固定对手赛程不完整');
  const print = (key, name, first, second, n) => {
    const wins = first + second;
    console.log([key, name, `${first}/${n}`, `${second}/${n}`, `${wins}/${2 * n}`,
      (wins * 100 / (2 * n)).toFixed(2) + '%'].join('\t'));
  };
  console.log('卡组 ID\t卡组名称\t先攻胜场\t后攻胜场\t总胜场\t胜率');
  let first = 0, second = 0;
  for (const key of keys) {
    const row = records[key];
    print(key, PLAY_DECKS[key].name, row.first, row.second, rounds);
    first += row.first;
    second += row.second;
  }
  const n = pairs.length;
  print('总计', '挑战方合计', first, second, n);
  print(opponent, PLAY_DECKS[opponent].name, n - second, n - first, n);
}

function rank(records) {
  // 各卡组先后攻各占一半且总局数相同。胜场等价于综合胜率，平局组取平均名次。
  const keys = Object.keys(records).sort((a, b) => records[a].wins - records[b].wins);
  const n = keys.length;
  const ratings = {};
  for (let i = 0, end; i < n; i = end) {
    end = i + 1;
    while (end < n && records[keys[end]].wins === records[keys[i]].wins) end++;
    const score = i === 0 ? (end === n ? 5 : 1) : end === n ? 10 : 1 + Math.floor(10 * (i + end) / (2 * n));
    for (const key of keys.slice(i, end)) ratings[key] = { score, ...records[key] };
  }
  return ratings;
}

// 同一组对手、座位与种子，只替换待评测一侧。强化版对局同时计两侧。
async function buildProfiles(keys, workers, advancedOnly = false) {
  const variants = require('../src/deck-variants').keys;
  const rows = advancedOnly ? require('../src/deck-profiles') : {}, pairs = [];
  // 独立教学卡组也与同一组对手比较，保持原有评分基准。
  for (const key of Object.keys(advancedOnly ? advanced : { ...PLAYER_DECKS, ...advanced })) {
    rows[key] = {};
    for (const v of advanced[key] ? ['standard'] : variants) {
      rows[key][v] = { games: 0, wins: 0, first: 0, second: 0, ace: 0, opening: 0 };
      for (const rival of keys) {
        if (rival === key || (v === 'standard' && rival < key && PLAY_DECKS[key])) continue;
        const [a, b] = [key, rival].sort();
        pairs.push([a, b, null, v, +(key === b)]);
      }
    }
  }
  await runPairs(pairs, workers, '常规构筑与进阶卡组对战强化版预设', ([a, b, , v, tested], winners, metrics) => {
    for (const side of [0, 1]) {
      if (side !== tested && (v !== 'standard' || !PLAY_DECKS[[a, b][tested]])) continue;
      const r = rows[[a, b][side]][v];
      for (const first of [0, 1]) {
        r.games++;
        if (winners[first] === side) { r.wins++; r[first === side ? 'first' : 'second']++; }
        for (const m of ['ace', 'opening']) r[m] += Number(metrics[first][side][m]);
      }
    }
  });
  const ratings = rank(Object.fromEntries(keys.map(k => {
    const { games, wins } = rows[k].standard;
    return [k, { games, wins }];
  })));
  for (const [key, group] of Object.entries(rows)) {
    for (const r of Object.values(group)) {
      if (r.games !== 2 * (keys.length - +!!PLAY_DECKS[key])) throw new Error('赛程不完整 ' + key);
      const ref = Object.values(ratings);
      const less = ref.filter(s => s.wins * r.games < r.wins * s.games).length;
      const same = ref.filter(s => s.wins * r.games === r.wins * s.games);
      r.score = same[0]?.score ?? Math.min(10, 1 + Math.floor(10 * less / ref.length));
    }
  }
  save(path.join(__dirname, '../src/deck-profiles.js'), rows, 'DeckProfiles');
  save(output, ratings);
}

function save(file, ratings, name = 'DeckRatings') {
  const lines = Object.entries(ratings).map(([k, r]) => `    ${JSON.stringify(k)}: ${JSON.stringify(r)},`);
  const source = `// 由 tools/rate_decks.js 生成。困难 AI 对阵强化版预设，双方采用各自预设 LP。
(function (root) {
  'use strict';
  const ratings = {
${lines.join('\n')}
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = ratings;
  else root.${name} = ratings;
})(globalThis);
`;
  // 只有主线程会在完整赛程结束后写一次结果。
  const tmp = file + '.' + process.pid + '.tmp';
  try {
    fs.writeFileSync(tmp, source);
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

async function main() {
  const { values } = parseArgs({ options: {
    profiles: { type: 'boolean' }, 'advanced-only': { type: 'boolean' },
    quick: { type: 'boolean' }, workers: { type: 'string', default: '5' },
    against: { type: 'string' }, rounds: { type: 'string' },
    out: { type: 'string', short: 'o' }, output: { type: 'string' }, help: { type: 'boolean', short: 'h' },
  } });
  if (values.help) return console.log('node tools/rate_decks.js [--workers 5] [--out FILE] [--quick]\n--quick 仅跑四套预设，默认不写文件。\n' +
    'npm run rate -- --against redEyesFusion [--rounds 20] [--workers 5]\n固定对手模式仅输出结果，每轮用相同种子交换先后攻，不更新评分。\n' +
    'npm run profiles 重算全部构筑。只改动进阶卡组时可追加 -- --advanced-only。');
  const workers = Number(values.workers);
  if (!Number.isInteger(workers) || workers < 1 || workers > 64) throw new Error('--workers 需要 1–64 之间的整数');
  if (values['advanced-only'] && !values.profiles) throw new Error('--advanced-only 需要 --profiles');
  if (values.profiles) {
    if (Object.keys(values).some(k => !['profiles', 'workers', 'advanced-only'].includes(k))) throw new Error('--profiles 仅支持 --workers 和 --advanced-only');
    return buildProfiles(Object.keys(PLAY_DECKS).sort(), workers, values['advanced-only']);
  }
  if (values.against !== undefined) {
    if (values.quick || values.out !== undefined || values.output !== undefined)
      throw new Error('--against 为只读模式，不与 --quick、--out 或 --output 同用');
    const rounds = Number(values.rounds ?? 20);
    if (!Number.isSafeInteger(rounds) || rounds < 1) throw new Error('--rounds 需要正整数');
    return against(values.against, rounds, workers);
  }
  if (values.rounds !== undefined) throw new Error('--rounds 仅适用于 --against');
  const dest = values.out || values.output;
  const file = dest ? path.resolve(dest) : values.quick ? null : output;
  if (values.quick && file === output) throw new Error('小样本不能覆盖正式评分文件');
  const keys = (values.quick ? ['yusei', 'aporia', 'blueEyes', 'redEyesFusion'] : Object.keys(PLAY_DECKS)).sort();
  const ratings = rank(await tournament(keys, workers));
  if (file) save(file, ratings);
  for (const [key, r] of Object.entries(ratings).reverse()) {
    console.log(`${r.score}/10\t${r.wins}/${r.games}\t${key}\t${PLAY_DECKS[key].name}`);
  }
  if (file) console.error('已写入', file);
}

if (isMainThread) main().catch((err) => { console.error(err); process.exitCode = 1; });
else play().catch((err) => { throw err; });
