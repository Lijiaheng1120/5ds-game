'use strict';
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const { roomHub, ApiError, check } = require('./rooms');
const { saveStore } = require('./saves');
const root = path.resolve(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png' };

function json(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

async function api(req, res, handler, limit) {
  try {
    check(req.method === 'POST', '仅支持 POST', 405);
    check(req.headers['content-type']?.split(';')[0] === 'application/json', '请提交 JSON', 415);
    const origin = req.headers.origin;
    check(!origin || origin === 'http://' + req.headers.host || origin === 'https://' + req.headers.host, '请从同一站点访问', 403);
    check(!(Number(req.headers['content-length']) > limit), '数据超出限制', 413);
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      check(size <= limit, '数据超出限制', 413);
      chunks.push(chunk);
    }
    let data;
    try { data = JSON.parse(Buffer.concat(chunks).toString()); } catch (_) { throw new ApiError(400, '数据格式错误'); }
    check(data && typeof data === 'object' && !Array.isArray(data), '请提交对象');
    json(res, 200, await handler(data));
  } catch (e) {
    if (e instanceof ApiError) json(res, e.status, { error: e.message });
    else { console.error('服务错误', e.code || e.name); json(res, 500, { error: '服务暂时不可用，请稍后重试' }); }
  }
}

function createServer(options = {}) {
  const room = roomHub(options), saves = saveStore(options.dataDir);
  const limits = new Map();
  const art = path.join(root, 'art');
  const ids = fs.existsSync(art) ? fs.readdirSync(art).filter((s) => /^\d+\.jpg$/.test(s)).map((s) => Number(s.slice(0, -4))) : [];
  return http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (url === '/api/rooms' || url === '/api/saves') {
      const ip = req.socket.remoteAddress;
      const now = Date.now();
      let count = limits.get(ip);
      if (!count || count.until < now) {
        for (const [k, v] of limits) if (v.until < now) limits.delete(k);
        limits.set(ip, count = { until: now + 60_000, total: 0, saves: 0 });
      }
      if (++count.total > 2400 || (url === '/api/saves' && ++count.saves > 60)) return json(res, 429, { error: '操作频繁，请稍后重试' });
      return url === '/api/rooms' ? api(req, res, room, 16384) : api(req, res, saves, 8 * 1024 * 1024);
    }
    const file = url === '/' ? '/index.html' : url;
    if (!['GET', 'HEAD'].includes(req.method) || !/^\/(index\.html|(?:style|career|arena|review|online|battle|training|advanced|journey)\.css|src\/[\w-]+\.js|art\/\d+\.jpg|covers\/atlas-[1-8]\.png|vendor\/three\.min\.js)$/.test(file)) {
      res.writeHead(404).end();
      return;
    }
    fs.readFile(path.join(root, file), (err, contents) => {
      if (err) return res.writeHead(404).end();
      if (file === '/index.html') {
        contents = contents.toString().replace('<!-- local-art -->', '<script>window.YGO_ART_IDS=' + JSON.stringify(ids) + '</script>');
      }
      const cache = file.startsWith('/covers/') ? 'public, max-age=3600' : 'no-cache';
      res.writeHead(200, { 'Content-Type': mime[path.extname(file)], 'Cache-Control': cache });
      res.end(contents);
    });
  });
}
if (require.main === module) {
  const server = createServer();
  const host = process.argv.includes('--lan') ? '0.0.0.0' : (process.env.HOST || '127.0.0.1');
  const port = Number(process.env.PORT || 8765);
  server.once('error', (err) => {
    if (err.code !== 'EADDRINUSE' || process.env.PORT) throw err;
    console.log('端口 8765 已占用，尝试 8766。不同端口使用独立浏览器存档。');
    server.listen(8766, host);
  });
  server.once('listening', () => {
    const active = server.address().port;
    const addresses = host === '0.0.0.0' ? ['127.0.0.1', ...Object.values(require('node:os').networkInterfaces()).flat()
      .filter((n) => n.family === 'IPv4' && !n.internal).map((n) => n.address)] : [host];
    for (const address of addresses) console.log('http://' + (address.includes(':') ? '[' + address + ']' : address) + ':' + active);
    if (host !== '127.0.0.1' && host !== 'localhost') console.log('已监听外部连接。请仅在可信网络中使用，跨公网访问请配置 HTTPS。');
  });
  server.listen(port, host);
}
module.exports = { createServer };
