'use strict';
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg' };

// 仅向本机提供游戏运行用文件。未准备本地插图时直接使用内置卡框。
function createServer() {
  const art = path.join(root, 'art');
  const ids = fs.existsSync(art) ? fs.readdirSync(art).filter((s) => /^\d+\.jpg$/.test(s)).map((s) => Number(s.slice(0, -4))) : [];
  return http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    const file = url === '/' ? '/index.html' : url;
    if (!['GET', 'HEAD'].includes(req.method) || !/^\/(index\.html|style\.css|src\/[\w-]+\.js|art\/\d+\.jpg)$/.test(file)) {
      res.writeHead(404).end();
      return;
    }
    fs.readFile(path.join(root, file), (err, contents) => {
      if (err) return res.writeHead(404).end();
      if (file === '/index.html') {
        contents = contents.toString().replace('<!-- local-art -->', '<script>window.YGO_ART_IDS=' + JSON.stringify(ids) + '</script>');
      }
      res.writeHead(200, { 'Content-Type': mime[path.extname(file)], 'Cache-Control': 'no-cache' });
      res.end(contents);
    });
  });
}
if (require.main === module) {
  const server = createServer();
  server.listen(Number(process.env.PORT || 8765), '127.0.0.1', () => {
    console.log('http://127.0.0.1:' + server.address().port);
  });
}
module.exports = { createServer };
