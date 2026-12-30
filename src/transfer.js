(function (root) {
  'use strict';
  const A = YGOArchive, P = YGOProgress, storage = P.storage, esc = YGOView.esc;
  const binding = 'ygo-sync-device';
  function paired() {
    try { return JSON.parse(storage.getItem(binding)); } catch (_) { return null; }
  }
  function snapshot() {
    const data = { 'ygo-progress-v1': P.get() };
    for (const k of A.keys.slice(1)) {
      const value = storage.getItem(k);
      if (value) data[k] = JSON.parse(value);
    }
    data['ygo-decks'] ||= [];
    return A.validate({ format: 'speed-duel/2', data });
  }
  function restore(archive, pair) {
    const { data } = A.validate(archive);
    const entries = A.keys.map((k) => [k, data[k] == null ? null : JSON.stringify(data[k])]);
    entries.push([binding, pair ? JSON.stringify(pair) : null]);
    storage.restore(entries);
    P.load();
  }
  function deckCode(deck) {
    const bytes = new TextEncoder().encode(JSON.stringify(A.cleanDeck(deck)));
    return 'SD2-' + btoa(String.fromCharCode(...bytes));
  }
  function fromCode(code) {
    if (code.length > 6000 || !code.startsWith('SD2-')) throw new Error('请输入以 SD2- 开头的卡组码');
    let value;
    try {
      const bytes = Uint8Array.from(atob(code.slice(4)), (ch) => ch.charCodeAt(0));
      value = JSON.parse(new TextDecoder().decode(bytes));
    } catch (_) { throw new Error('无法读取卡组码，请检查是否完整'); }
    const deck = A.cleanDeck(value);
    return deck;
  }
  async function api(op, payload) {
    const response = await fetch('/api/saves', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op, ...payload }), signal: AbortSignal.timeout(15000) });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error || '同步服务不可用，请检查网络并使用 npm start 启动服务');
    return data;
  }
  const summary = (archive) => {
    const s = archive.data[A.keys[0]];
    return `${s.stats.duels || 0} 局 · ${s.gems} 宝石 · ${Object.keys(s.coll).length} 种卡 · ${archive.data[A.keys[1]].length} 套卡组`;
  };
  const syncLabel = (s) => '版本 ' + s.revision + ' · ' + new Date(s.updated).toLocaleString();
  function open(ctx, notice = '') {
    const el = ctx.root, $ = (sel) => el.querySelector(sel), saved = paired(), decks = ctx.decks();
    el.innerHTML = `<main class="net-page save-page">${ctx.topBar('存档与同步')}
      <header class="net-heading"><small>SAVE DATA　 /　 2.0</small><h1>存档与同步</h1>
        <p>本机已完成 ${P.stat('duels')} 局 · ${Object.keys(P.get().coll).length} 种卡片 · ${P.get().replays.length} 份战报</p></header>
      <div id="saveStatus" role="status" tabindex="-1">${esc(notice)}</div>
      <section class="net-box">
        <h2>跨设备云存档</h2>
        <p>手动同步到当前游戏服务器。包含生涯、剧情、收藏、卡组、战报、胜率、竞技场与残局，也会同步地图进度、远征补给、周首领记录、联赛积分和卡组熟练度。设备偏好和联机房间不参与同步。</p>
        <p>同步码可读取、更新或删除云存档，请妥善保管，只在可信设备上使用。公网请使用 HTTPS。</p>
        ${saved ? `<p class="save-current">本机关联　${esc(syncLabel(saved))}</p>
          <label>私人同步码<input type="password" id="syncKey" readonly value="${esc(saved.key)}"></label>
          <div class="net-row"><button id="revealKey">显示同步码</button><button id="copyKey">复制同步码</button>
          <button id="cloudCheck">查询版本</button></div>
          <div class="net-row"><button class="primary" id="cloudPush">上传本机进度</button><button id="cloudPull">从云端恢复</button>
          <button id="unlinkKey">取消关联</button><button class="net-danger" id="cloudDelete">删除云存档</button></div>` :
          `<div class="net-row"><button class="primary" id="cloudCreate">创建云存档</button><span>首次创建会上传当前进度。</span></div>
          <label>在新设备上恢复<input type="password" id="syncKey" autocomplete="off" placeholder="输入原设备的私人同步码"></label>
          <div><button id="cloudPull">读取云端进度</button></div>`}
      </section>
      <div class="net-grid"><section class="net-box">
        <h2>本机备份</h2><p>备份文件不包含同步码。恢复文件时会取消当前设备的云端关联。</p>
        <button id="backup">下载 JSON 备份</button>
        <label>从本机文件恢复<input type="file" accept=".json,application/json" id="restoreFile"></label>
      </section><section class="net-box">
        <h2>卡组分享</h2><select id="shareDeck" aria-label="选择要分享的卡组">${decks.map(({ deck }, i) => `<option value="${i}">${esc(deck.name)}</option>`).join('')}</select>
        <textarea rows="3" id="deckCode" aria-label="卡组码" placeholder="生成卡组码，或粘贴好友发来的 SD2- 卡组码"></textarea>
        <div class="net-row"><button id="makeCode">生成并复制</button><button id="readCode">导入为新卡组</button></div>
      </section></div>
    </main>`;
    ctx.bindTop();
    const status = $('#saveStatus');
    function message(text) { status.textContent = text; status.scrollIntoView({ block: 'nearest' }); }
    async function copy(input, text) {
      try { await navigator.clipboard.writeText(input.value); message(text); }
      catch (_) { input.disabled = false; if (input.type === 'password') input.type = 'text'; input.focus(); input.select(); message('内容已选中，请手动复制'); }
    }
    function on(sel, fn) {
      const button = $(sel);
      if (!button) return;
      button.onclick = async () => {
        const inputs = el.querySelectorAll('button,input,textarea,select');
        inputs.forEach((b) => { b.disabled = true; });
        try { await fn(); } catch (error) { message(error.message); }
        finally { inputs.forEach((b) => { b.disabled = false; }); }
      };
    }
    function bind(key, data) { return { key, revision: data.revision, updated: data.updated }; }
    function apply(archive, pair) {
      A.validate(archive);
      if (!confirm(`将恢复以下进度\n${summary(archive)}\n本机原有进度将被替换。建议先下载备份，确定继续？`)) return;
      try { restore(archive, pair); }
      catch (error) { if (error.memoryOnly) downloadBackup(); throw error; }
      open(ctx, '已恢复进度和卡组。');
    }
    on('#cloudCreate', async () => {
      const data = await api('create', { archive: snapshot() });
      const persisted = storage.setItem(binding, JSON.stringify(bind(data.key, data)));
      open(ctx, persisted ? '云存档已创建。请复制同步码，在另一台设备上读取。' : '已创建，但浏览器无法保存同步码。请在离开前立即复制。');
    });
    on('#cloudPush', async () => {
      const data = await api('push', { ...saved, archive: snapshot() });
      storage.setItem(binding, JSON.stringify(bind(saved.key, data)));
      open(ctx, '已上传最新进度。其他设备可从云端恢复。');
    });
    on('#cloudPull', async () => {
      const key = $('#syncKey').value.trim();
      if (!/^[\w-]{43}$/.test(key)) throw new Error('请填写完整的 43 位同步码');
      const data = await api('pull', { key });
      apply(data.archive, bind(key, data));
    });
    on('#cloudCheck', async () => {
      const data = await api('head', saved);
      message('云端' + syncLabel(data) + (data.revision > saved.revision ? '，有新进度可恢复。' : '，没有其他设备的更新。'));
    });
    on('#unlinkKey', () => {
      if (!confirm('请先保管好同步码。确定从本机移除关联？本机和服务器上的进度都会保留。')) return;
      storage.removeItem(binding); open(ctx, '已取消关联。');
    });
    on('#cloudDelete', async () => {
      if (!confirm('确定永久删除此云存档？所有设备都将无法再通过该同步码读取，本机进度会保留。')) return;
      await api('delete', saved); storage.removeItem(binding); open(ctx, '已删除云存档，本机进度未改变。');
    });
    on('#revealKey', () => {
      const hidden = $('#syncKey').type === 'password';
      $('#syncKey').type = hidden ? 'text' : 'password'; $('#revealKey').textContent = hidden ? '隐藏同步码' : '显示同步码';
    });
    on('#copyKey', () => copy($('#syncKey'), '已复制私人同步码，请勿分享给其他人。'));
    function downloadBackup() {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(snapshot())], { type: 'application/json' }));
      a.download = 'speed-duel-' + Date.now() + '.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
    on('#backup', downloadBackup);
    $('#restoreFile').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        if (file.size > 8 * 1024 * 1024) throw new Error('文件超过 8 MB');
        const archive = JSON.parse(await file.text());
        if (el.contains(e.target)) apply(archive, null);
      } catch (err) { message('恢复失败，' + err.message); }
      e.target.value = '';
    };
    on('#makeCode', async () => {
      const input = $('#deckCode');
      input.value = deckCode(decks[$('#shareDeck').selectedIndex].deck);
      await copy(input, '卡组码已复制。');
    });
    on('#readCode', () => {
      const d = ctx.importDeck(fromCode($('#deckCode').value.trim()));
      open(ctx, '已导入「' + d.name + '」，可在自由对战中选用。');
    });
  }
  root.YGOTransfer = { open, snapshot, restore, deckCode, fromCode };
})(this);
