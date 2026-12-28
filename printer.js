/* 花吉雞蛋糕 出單列印（EPSON TM-m30III，80mm 感熱紙、自動切刀）
   現場訂單印兩張：訂單明細（店裡用）、號碼單（給客人），印完各自切開。LINE 線上訂單只印訂單明細。
   做法：把單子畫成黑白圖片，用 Epson 的 ePOS-Print XML 透過店內 Wi‑Fi 送到印表機。
   網頁是 https 時印表機也要走 https，iPad 必須先信任印表機的憑證（步驟見 README.md）。 */
const HKPrint = (() => {
  const W = 576;              // 80mm 紙的可印寬度（203 dpi）
  const P = 16;               // 左右留白
  const NS = 'http://www.epson-pos.com/schemas/2011/03/epos-print';
  // 先用 iPad 內建的蘋方，沒有網路也能印
  const FONT = '"PingFang TC","Noto Sans TC","Noto Sans CJK TC","Microsoft JhengHei",sans-serif';
  const no3 = o => HK.noText(o);
  const stamp = t => { const d = new Date(t); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${HK.hm(d)}`; };

  /* ---------- 畫單子 ---------- */
  function wrap(x, text, maxW) {
    const out = [];
    for (const para of String(text).split(/\r?\n/)) {
      let cur = '';
      for (const ch of para) {
        if (cur && x.measureText(cur + ch).width > maxW) {
          const n = cur.length > 1 && '）)，。'.includes(ch) ? 1 : 0; // 右括號不單獨掉到下一行
          out.push(cur.slice(0, cur.length - n)); cur = cur.slice(cur.length - n) + ch;
        } else cur += ch;
      }
      out.push(cur);
    }
    return out;
  }
  function sheet(maxH) {
    const c = document.createElement('canvas'); c.width = W; c.height = maxH;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, maxH); x.fillStyle = '#000'; x.textBaseline = 'middle';
    let y = 6;
    const font = (s, w) => { x.font = `${w || 500} ${s}px ${FONT}`; };
    const api = {
      gap(n) { y += n; },
      center(t, s, w) {
        font(s, w);
        for (const ln of wrap(x, t, W - P * 2)) { x.textAlign = 'center'; x.fillText(ln, W / 2, y + s * 0.62); y += s * 1.24; }
      },
      // 單行置中，太寬就縮小字
      fit(t, s, w) {
        font(s, w); const m = x.measureText(t).width; if (m > W - P * 2) s = Math.floor(s * (W - P * 2) / m);
        api.center(t, s, w);
      },
      // 左邊文字（可換行）＋右邊文字
      row(l, r, s, w, rs) {
        rs = rs || s; font(rs, w); const rw = r ? x.measureText(r).width + 20 : 0;
        x.textAlign = 'right'; if (r) x.fillText(r, W - P, y + Math.max(s, rs) * 0.65);
        font(s, w); x.textAlign = 'left';
        const h = Math.max(s, rs) * 1.3;
        wrap(x, l, W - P * 2 - rw).forEach((ln, i) => { x.fillText(ln, P, y + (i ? s : Math.max(s, rs)) * 0.65); y += i ? s * 1.3 : h; });
      },
      line(dash) { y += 10; x.lineWidth = 3; x.setLineDash(dash ? [8, 8] : []); x.beginPath(); x.moveTo(P, y); x.lineTo(W - P, y); x.stroke(); y += 12; },
      boxed(t, s, w) {
        font(s, w); const ls = wrap(x, t, W - P * 2 - 28), h = ls.length * s * 1.3 + 20;
        x.lineWidth = 3; x.setLineDash([]); x.strokeRect(P + 2, y, W - P * 2 - 4, h);
        x.textAlign = 'left'; ls.forEach((ln, i) => x.fillText(ln, P + 14, y + 10 + s * 1.3 * (i + 0.5))); y += h + 8;
      },
      done() {
        const h = Math.min(maxH, Math.ceil(y + 6));
        const r = document.createElement('canvas'); r.width = W; r.height = h;
        r.getContext('2d', { willReadFrequently: true }).drawImage(c, 0, 0); return r;
      }
    };
    return api;
  }

  // 第一張：訂單明細
  function drawDetail(o) {
    const s = sheet(1600 + o.lines.length * 220);
    s.center('花吉雞蛋糕　訂單明細', 30, 700);
    s.center(no3(o), 84, 900);
    s.row(o.source + (o.name ? '　' + o.name : ''), '', 38, 900);
    if (o.phone) s.row('電話　' + o.phone, '', 28);
    s.row('下單　' + stamp(o.createdAt), '', 26);
    if (o.pickup && o.pickup !== '現場') s.row('取餐　' + o.pickup, '', 36, 900);
    s.line();
    for (const l of o.lines) { s.row((l.code ? l.code + '　' : '') + l.label, '× ' + l.qty, 32, 900, 40); s.row('', HK.money(l.amount), 26); s.gap(6); }
    s.line();
    s.row(`共 ${HK.totalQty(o.lines)} 顆`, HK.money(o.total), 36, 900, 52);
    s.row(o.paid ? '已收現金' : '尚未收款，取餐時收現金', '', 30, 900);
    if (o.note) { s.gap(8); s.boxed('備註：' + o.note, 34, 900); }
    return s.done();
  }
  // 第二張：給客人的號碼單
  function drawNumber(o) {
    const s = sheet(1400);
    s.center('花吉雞蛋糕', 44, 900);
    s.gap(4); s.center('取餐號碼', 32, 700);
    s.fit(no3(o), 220, 900);
    if (o.name) s.fit(o.name, 44, 900);
    s.line(true);
    s.center(`共 ${HK.totalQty(o.lines)} 顆　${HK.money(o.total)}${o.paid ? '' : '（未付款）'}`, 32, 700);
    if (o.pickup && o.pickup !== '現場') s.center('取餐時間　' + o.pickup, 30, 700);
    s.center(stamp(o.createdAt), 26);
    s.gap(6); s.center('請留意叫號，憑本單取餐', 28, 700);
    return s.done();
  }
  const KINDS = { detail: { name: '訂單明細', draw: drawDetail }, number: { name: '號碼單', draw: drawNumber } };
  // LINE 線上訂單只印明細，客人看手機上的號碼
  const kindsOf = o => o.source === '線上' ? ['detail'] : ['detail', 'number'];
  const slips = (o, kinds) => (kinds || kindsOf(o)).map(k => ({ kind: k, name: KINDS[k].name, canvas: KINDS[k].draw(o) }));

  /* ---------- 送到印表機 ---------- */
  function raster(c) {
    const w = c.width, h = c.height, wb = Math.ceil(w / 8);
    const px = c.getContext('2d').getImageData(0, 0, w, h).data, bits = new Uint8Array(wb * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if ((px[i] + px[i + 1] + px[i + 2]) / 3 < 150) bits[y * wb + (x >> 3)] |= 0x80 >> (x & 7); // 1 = 黑點
    }
    let s = ''; for (let i = 0; i < bits.length; i += 0x8000) s += String.fromCharCode.apply(null, bits.subarray(i, i + 0x8000));
    return btoa(s);
  }
  // 每張圖後面各接一次切紙，所以兩張會分開
  function xml(canvases) {
    const body = canvases.map(c => `<image width="${c.width}" height="${c.height}" color="color_1" mode="mono" align="left">${raster(c)}</image><cut type="feed"/>`).join('');
    return `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><epos-print xmlns="${NS}">${body}</epos-print></s:Body></s:Envelope>`;
  }
  const cleanHost = h => String(h || '').trim().replace(/^https?:\/\//i, '').replace(/[\/?#].*$/, '');
  const scheme = () => location.protocol === 'https:' ? 'https:' : 'http:';
  const baseUrl = host => `${scheme()}//${cleanHost(host)}`;

  const ERR = {
    EPTR_REC_EMPTY: '沒有紙了，請換紙捲', EPTR_COVER_OPEN: '印表機上蓋沒關好', EPTR_CUTTER: '切刀卡住了，請打開上蓋清除卡紙',
    EPTR_MECHANICAL: '印表機機械錯誤，請關機再開', EPTR_AUTOMATICAL: '印表機過熱或暫時停止，請稍等再重印', EPTR_UNRECOVERABLE: '印表機故障，請關機再開',
    DeviceNotFound: '印表機的裝置 ID 要設成 local_printer', EX_TIMEOUT: '印表機太久沒有回應', EX_ENPC_TIMEOUT: '印表機太久沒有回應',
    EX_BADPORT: '印表機連線異常，請關機再開', EX_SPOOLER: '印表機忙碌中，請稍等再重印', EX_DEVICE_BUSY: '印表機忙碌中，請稍等再重印',
    TooManyRequests: '印表機忙碌中，請稍等再重印', RequestEntityTooLarge: '這張單子太長，印表機收不下', SchemaError: '列印資料格式錯誤', PrintSystemError: '印表機系統錯誤，請關機再開'
  };
  async function post(host, body) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000);
    let text;
    try {
      const r = await fetch(`${baseUrl(host)}/cgi-bin/epos/service.cgi?devid=local_printer&timeout=10000`, { method: 'POST', body, signal: ctl.signal });
      if (!r.ok) throw Object.assign(new Error(`印表機拒絕連線（${r.status}），請確認 ePOS-Print 有開啟`), { known: true });
      text = await r.text();
    } catch (e) {
      if (e.known) throw e;
      // 逾時的時候單子可能其實有印出來
      if (e.name === 'AbortError') throw new Error('等不到印表機回應，請先看有沒有出紙，沒有再重印');
      throw new Error('連不到印表機，請檢查電源、Wi‑Fi、IP 位址和憑證');
    } finally { clearTimeout(timer); }
    const res = new DOMParser().parseFromString(text, 'application/xml').getElementsByTagNameNS('*', 'response')[0];
    if (!res) throw new Error('這個 IP 不是支援的 EPSON 印表機');
    const ok = /^(true|1)$/.test(res.getAttribute('success') || ''), code = res.getAttribute('code') || '';
    if (!ok) throw new Error(ERR[code] || `列印失敗（${code || '原因不明'}）`);
    return { lowPaper: !!((+res.getAttribute('status') || 0) & 0x20000) };
  }
  // 排隊一筆一筆送，連續結帳時單子不會互相插隊
  let tail = Promise.resolve();
  function send(host, o, kinds) {
    const job = tail.then(() => {
      if (!cleanHost(host)) throw new Error('請先到「設定」填印表機 IP');
      return post(host, xml(slips(o, kinds).map(s => s.canvas)));
    });
    tail = job.catch(() => { });
    return job;
  }

  return { slips, kindsOf, xml, send, cleanHost, baseUrl };
})();
