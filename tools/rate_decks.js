'use strict';
// node tools/rate_decks.js [--workers 5] [--out src/deck-ratings.js]
// node tools/rate_decks.js --quick --out /tmp/ratings.cjs
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');

// 首次生成时评分文件可以不存在。所有对局只使用预设和引擎规则。
process.env.YGO_SKIP_RATINGS = '1';
const { PLAY_DECKS } = require('../src/cards');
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
    const [a, b] = pairs[index];
    const decks = [PLAY_DECKS[a], PLAY_DECKS[b]];
    const lp = decks.map((d) => d.lp || RULES.LP);
    const winners = [];
    for (const first of [0, 1]) {
      const seed = seedFor(a, b, first);
      let duel;
      try {
        duel = new Duel({ decks, lp, controllers: [AI, AI], seed, first });
        await duel.start();
        for (let turn = 0; turn < 80 && !duel.over(); turn++) await AI.takeTurn(duel, duel.current, 'hard');
        if (duel.winner !== 0 && duel.winner !== 1) throw new Error('80 回合内未决出胜负');
        winners.push(duel.winner);
      } catch (cause) {
        throw new Error(`${a} vs ${b}, seed=${seed}, first=${first}, turn=${duel?.turn || 0}`, { cause });
      }
    }
    parentPort.postMessage({ index, winners });
  }
}

async function tournament(keys, workers) {
  const pairs = keys.flatMap((a, i) => keys.slice(i + 1).map((b) => [a, b]));
  const cursor = new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));
  const records = Object.fromEntries(keys.map((k) => [k, { wins: 0, games: 0 }]));
  const pool = [];
  const count = Math.min(workers, pairs.length);
  const interval = Math.ceil(pairs.length / 10);
  let completed = 0;
  console.error(`困难 AI 双循环，${keys.length} 套预设，${2 * pairs.length} 局，${count} 个线程`);
  try {
    const tasks = Array.from({ length: count }, () => {
      const worker = new Worker(__filename, { workerData: { cursor, pairs } });
      pool.push(worker);
      worker.on('message', ({ index, winners }) => {
        const seats = pairs[index];
        for (const seat of seats) records[seat].games += 2;
        for (const winner of winners) records[seats[winner]].wins++;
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
  if (completed !== pairs.length || keys.some((k) => records[k].games !== 2 * (keys.length - 1))) {
    throw new Error('赛程不完整，拒绝更新评分');
  }
  return records;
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

function save(file, ratings) {
  const lines = Object.entries(ratings).map(([k, r]) => `    ${JSON.stringify(k)}: ${JSON.stringify(r)},`);
  const source = `// 由 tools/rate_decks.js 生成。困难 AI 双循环，双方采用各自预设 LP。
(function (root) {
  'use strict';
  const ratings = {
${lines.join('\n')}
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = ratings;
  else root.DeckRatings = ratings;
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
    quick: { type: 'boolean' }, workers: { type: 'string', default: '5' },
    out: { type: 'string', short: 'o' }, output: { type: 'string' }, help: { type: 'boolean', short: 'h' },
  } });
  if (values.help) return console.log('node tools/rate_decks.js [--workers 5] [--out FILE] [--quick]\n--quick 仅跑四套预设，默认不写文件。');
  const workers = Number(values.workers);
  if (!Number.isInteger(workers) || workers < 1 || workers > 64) throw new Error('--workers 需要 1–64 之间的整数');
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
