'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { randomBytes, createHash } = require('node:crypto');
const { validate } = require('../src/archive');
const { ApiError, check } = require('./rooms');

// 单进程服务。在校验版本和原子替换之间不让出执行权。同步码只交付给创建者，不写入快照。
function saveStore(directory = process.env.DUEL_DATA_DIR || path.join(os.homedir(), '.speed-duel', 'saves')) {
  const fileFor = (key) => path.join(directory, createHash('sha256').update(key).digest('hex') + '.json');
  return function handle(body) {
    const creating = body.op === 'create';
    const key = creating ? randomBytes(32).toString('base64url') : body.key;
    check(typeof key === 'string' && /^[\w-]{43}$/.test(key), '请填写完整的同步码');
    const file = fileFor(key);
    let previous;
    if (!creating) {
      try { previous = JSON.parse(fs.readFileSync(file, 'utf8')); }
      catch (e) { if (e.code === 'ENOENT') throw new ApiError(404, '没有找到对应存档，请检查同步码和服务器'); throw e; }
      if (body.op === 'pull') return previous;
      if (body.op === 'head') return { revision: previous.revision, updated: previous.updated };
      check(body.op === 'push' || body.op === 'delete', '未知的存档操作');
      check(Number.isInteger(body.revision) && body.revision === previous.revision, '云端已有更新，请先查看并下载最新版本。本机存档未改动。', 409);
      if (body.op === 'delete') { fs.unlinkSync(file); return { deleted: true }; }
    }
    let archive;
    try { archive = validate(body.archive); } catch (e) { throw new ApiError(400, e.message); }
    const revision = (previous?.revision || 0) + 1, updated = Date.now();
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
    if (creating) check(fs.readdirSync(directory).length < 256, '存档服务已满', 507);
    const tmp = file + '.' + randomBytes(8).toString('hex') + '.tmp';
    try {
      fs.writeFileSync(tmp, JSON.stringify({ revision, updated, archive }), { mode: 0o600, flag: 'wx' });
      fs.renameSync(tmp, file);
    } finally {
      fs.rmSync(tmp, { force: true });
    }
    return { revision, updated, key: creating ? key : undefined };
  };
}
module.exports = { saveStore };
