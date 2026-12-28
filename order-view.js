/* 客人的線上點餐頁。order.html 直接使用；試用頁也把它放進示範手機裡，所以樣式包在 shadow DOM。 */
const HKOrder = (() => {
  const CSS = `:host{all:initial;display:block;color-scheme:light;--bg:#f4ece1;--panel:#fffaf3;--ink:#4a3329;--soft:#8a6f62;--line:#e6d8c7;--brand:#b8735c;--brand2:#e9c9b4;--ok:#4f8a5b}
*{box-sizing:border-box;min-width:0}
.page{background:var(--bg);color:var(--ink);font:16px/1.5 "Noto Sans TC","PingFang TC",sans-serif;min-height:100%;padding-bottom:110px}
button{font:inherit;color:inherit;border:0;background:none;cursor:pointer}
button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid var(--brand);outline-offset:2px}
input,select,textarea{font:inherit;font-size:16px;border:1.5px solid var(--line);border-radius:12px;padding:11px 12px;background:#fff;color:var(--ink);width:100%}
header{background:var(--brand);color:#fff;padding:22px 18px 18px}
header h1{margin:0;font-size:30px;font-weight:900;letter-spacing:2px}
header p{margin:4px 0 0;opacity:.95;font-size:14px}
.wrap{max-width:560px;margin:0 auto;padding:0 14px}
.notice{margin:14px 0;background:#fff;border-radius:16px;padding:14px 16px;border:1.5px solid var(--line);font-size:14px}
.closed{background:#fbe3e1;border:2px solid #d9534f;border-radius:18px;padding:22px;margin:18px 0;text-align:center}
.closed h2{margin:0 0 6px;color:#c0392b;font-size:22px}
.closed b{font-size:20px}
h2.s{font-size:19px;margin:22px 0 8px}
.it{background:var(--panel);border:1.5px solid var(--line);border-radius:16px;padding:12px 14px;margin-bottom:10px}
.it .t{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.it .n{font-weight:900;font-size:17px}
.it .p{font-weight:700;color:var(--brand)}
.tg{font-size:13px;color:var(--soft)}
.bd{font-size:12px;background:var(--ink);color:#fff;border-radius:6px;padding:1px 6px}
.op{display:flex;justify-content:space-between;align-items:center;margin-top:8px}
.st{display:flex;align-items:center;gap:6px}
.st button{width:40px;height:40px;border-radius:12px;background:var(--brand2);font-size:22px;font-weight:900}
.st span{min-width:26px;text-align:center;font-weight:900;font-size:17px}
.f{display:grid;gap:6px;margin-bottom:12px}
.f label{font-weight:700;font-size:14px}
.bar{position:fixed;left:0;right:0;bottom:0;z-index:2;background:#fff;border-top:1.5px solid var(--line);padding:12px 14px calc(12px + env(safe-area-inset-bottom))}
.bar .wrap{display:flex;align-items:center;gap:12px;padding:0}
.bar b{font-size:24px;color:var(--brand)}
.go{margin-left:auto;background:var(--brand);color:#fff;font-weight:900;border-radius:14px;padding:14px 22px;font-size:17px;min-height:50px}
.go:disabled{opacity:.4}
.done{text-align:center;background:#fff;border-radius:20px;padding:28px 18px;margin:24px 0;border:1.5px solid var(--line)}
.done .no{font-size:44px;font-weight:900;color:var(--brand)}
.err{color:#c0392b;font-weight:700;font-size:14px}
.done .big{font-size:22px;font-weight:900;margin:4px 0}
.done.ok{border:3px solid var(--ok)}.done.ok .big{color:var(--ok)}
.done.bad{border:3px solid #d9534f;background:#fbe3e1}.done.bad .big{color:#c0392b}
.done ul{list-style:none;margin:14px 0;padding:12px 0;border:solid var(--line);border-width:1px 0;text-align:left}
.done li{display:flex;justify-content:space-between;gap:10px;padding:3px 0}
.why{background:#fff;border-radius:12px;padding:10px 12px;margin:12px 0;font-weight:700}
.say{background:#e4f3e6;border:2px solid var(--ok);border-radius:14px;padding:12px 14px;margin:12px 0;font-size:18px;font-weight:700;overflow-wrap:anywhere}
.say span{display:block;font-size:13px;color:var(--soft)}
.wait{display:inline-block;width:12px;height:12px;border-radius:50%;background:#ff7a45;margin-right:8px;animation:bl 1s infinite alternate}
@keyframes bl{to{opacity:.25}}
@media (prefers-reduced-motion:reduce){.wait{animation:none}}
.last{background:#fff6d8;border:2px solid #e8b93c;border-radius:16px;padding:12px 16px;margin:14px 0}
.last b{display:block;font-size:19px}
.lf{font-size:13px;font-weight:900;color:#c0392b;margin-left:6px}
.pv{font-size:12px;color:var(--soft);margin:0 0 12px}
.demo{font-size:12px;color:var(--soft);text-align:center;margin:20px 0}`;
  const ADDR = '新北市板橋區北門街20號', TEL = '0968-933-576', KM = 'hk_myorder_v1';
  const { esc, money } = HK;

  function mount(host) {
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style><div class="page"><header><div class="wrap"><h1>花吉雞蛋糕</h1><p>線上點餐・到店自取・現金付款</p></div></header>
<div class="wrap" id="root"></div>
<div class="bar" id="bar" hidden><div class="wrap"><div><div class="tg" id="q">共 0 顆</div><b id="t">$0</b></div><button class="go" id="go" disabled>送出訂單</button></div></div></div>`;
    const $ = s => root.querySelector(s);
    let S = HK.Store.settings(), cart = {}, f = { nm: '', ph: '', pk: '盡快', nt: '' }, msg = '', sending = false, sig = '';
    let my = null; try { my = JSON.parse(localStorage.getItem(KM)); } catch (e) { }
    if (my && my.date !== HK.dateKey()) my = null;
    const remember = v => { my = v; try { v ? localStorage.setItem(KM, JSON.stringify(v)) : localStorage.removeItem(KM); } catch (e) { } };
    const key = (id, o) => id + '|' + (o || '');
    const mins = () => { const d = HK.now(); return d.getHours() * 60 + d.getMinutes(); };
    const lastMin = () => HK.toMin(S.close) - (S.lastOnline || 0);
    const hhmm = m => String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    function slots() { const out = []; for (let m = Math.ceil((mins() + 20) / 10) * 10; m < HK.toMin(S.close); m += 10) out.push(hhmm(m)); return out; }
    function state() {
      if (!HK.isOpen(S)) return 'closed';
      const t = HK.today();
      if (t.closed) return 'shut';
      if (t.noLine) return 'stopped';
      if (!S.online) return 'off';
      if (mins() >= lastMin()) return 'late';
      return 'open';
    }
    const inCart = id => Object.values(cart).filter(c => c.itemId === id).reduce((a, c) => a + c.qty, 0);
    // 店家改了剩餘數量時，把超過的部分拿掉
    function clamp() {
      msg = '';
      for (const c of Object.values(cart)) {
        const over = inCart(c.itemId) - HK.stock(c.itemId);
        if (over > 0) { c.qty = Math.max(0, c.qty - over); msg = '有品項剛剛賣掉了，已經幫你調整數量，請再確認一次'; }
      }
    }
    function mineView(o) {
      const list = `<ul>${o.lines.map(l => `<li><span>${esc(l.label)} × ${l.qty}</span><span>${money(l.amount)}</span></li>`).join('')}<li><b>${o.status === 'cancelled' ? '原本金額' : o.status === 'done' ? '已付現金' : '到店付現金'}</b><b>${money(o.total)}</b></li></ul>`;
      const no = `<div class="tg">取餐號碼</div><div class="no">${HK.noText(o)}</div>`;
      if (o.status === 'cancelled') return `<div class="done bad"><div class="big">訂單已取消</div>${no}<div class="why">店家說明：${esc(o.cancelReason)}</div><p>這筆不用付款，很抱歉讓你白等了。</p>${list}<button class="go" id="again">重新點餐</button></div>`;
      if (o.status === 'done') return `<div class="done ok"><div class="big">已取餐，謝謝你！</div>${no}${list}<button class="go" id="again">再點一份</button></div>`;
      if (o.status === 'making') return `<div class="done ok"><div class="big">店家已接單</div>${no}${o.shopNote ? `<div class="say"><span>店家留言　${HK.hm(new Date(o.shopNoteAt))}</span>${esc(o.shopNote)}</div>` : ''}<p>取餐時間：<b>${esc(o.pickup !== '盡快' ? o.pickup : o.shopNote ? '盡快，請看店家留言' : '盡快，約 20 分鐘')}</b><br>到店報號碼或給店家看這個畫面</p>${list}<p class="tg">${ADDR}<br>如果店家臨時取消，會用 LINE 通知你</p></div>`;
      const slow = Date.now() - my.at > 6e5;
      return `<div class="done"><div class="big"><span class="wait"></span>${slow ? '店家還沒回應' : '等店家確認中'}</div>${no}<p>${slow ? `店裡可能正在忙，請直接打電話確認<br><b>${TEL}</b>` : '確認後這個畫面會自動更新，不用重新整理'}</p>${list}${my.chat ? '<p class="tg">訂單內容也傳到 LINE 聊天室了</p><button class="go" id="toChat">看聊天室</button>' : ''}</div>`;
    }
    function render() {
      S = HK.Store.settings();
      if (!HK.Store.ready()) { $('#bar').hidden = true; $('#root').innerHTML = '<div class="notice">載入中…</div>'; return; }
      const o = my && HK.Store.myOrder(my.id);
      if (o) { $('#bar').hidden = true; $('#root').innerHTML = mineView(o); const a = $('#again'); if (a) a.onclick = () => { remember(null); cart = {}; f.nt = ''; f.pk = '盡快'; render(); }; const g = $('#toChat'); if (g) g.onclick = () => HK.openChat && HK.openChat(); return; }
      const st = state(), hours = `<p>營業時間<br><b>每天 ${esc(S.open)} – ${esc(S.close)}</b></p>`;
      if (st !== 'open') {
        $('#bar').hidden = true;
        const T = {
          closed: ['現在是非營業時間', '目前不能下單，請在營業時間內再來點餐喔！'], off: ['目前暫停線上點餐', '店家現在沒有開放線上接單，歡迎直接到店購買。'],
          shut: ['今天已經打烊了', '謝謝你，歡迎下次營業時間再來點餐！'],
          stopped: ['今天的線上點餐結束了', '今天的料用完了，現場可能還有少量，歡迎打電話問問。'], late: ['今天的線上點餐結束了', `線上點餐到 ${hhmm(lastMin())} 為止，現在請直接到店購買。`]
        }[st];
        $('#root').innerHTML = `<div class="closed"><h2>${T[0]}</h2><p>${T[1]}</p>${hours}</div><div class="demo">${ADDR}<br>${TEL}</div>`; return;
      }
      $('#bar').hidden = false;
      const t = HK.today(), menu = S.menu.filter(m => m.active && !(t.stopped && !HK.stock(m.id, t)));
      const sec = Object.entries(HK.SERIES).map(([k, title]) => {
        const items = menu.filter(m => m.series === k); if (!items.length) return '';
        return `<h2 class="s">${title}</h2>${items.map(m => {
          const n = HK.stock(m.id, t), opts = m.options && m.options.length ? m.options : [''];
          return `<div class="it"${n ? '' : ' style="opacity:.55"'}><div class="t"><span class="n">${esc(m.name)} <span class="tg">(${esc(m.tag)})</span>${n === Infinity ? '' : `<span class="lf">${n ? `剩 ${n} 顆` : '今日售完'}</span>`}</span><span class="p">${money(m.price)}${m.bundleN ? ` <span class="bd">${m.bundleN}個${money(m.bundlePrice)}</span>` : ''}</span></div>${n ? opts.map(o => { const c = cart[key(m.id, o)]; return `<div class="op"><span>${o ? esc(o) : '數量'}</span><div class="st"><button data-k="${esc(key(m.id, o))}" data-d="-1" aria-label="減少">−</button><span>${c ? c.qty : 0}</span><button data-k="${esc(key(m.id, o))}" data-d="1" aria-label="增加">+</button></div></div>`; }).join('') : ''}</div>`;
        }).join('')}`;
      }).join('');
      const sl = slots(); if (f.pk !== '盡快' && !sl.includes(f.pk)) f.pk = '盡快';
      $('#root').innerHTML = `${t.stopped ? '<div class="last"><b>今日最後剩下</b>料用完了，只剩下面這些，賣完為止。</div>' : `<div class="notice">只接受<b>到店自取、現金付款</b>。餐點現點現烤，請耐心等候喔！線上點餐到 ${hhmm(lastMin())}。</div>`}${sec || '<div class="closed"><h2>今天都賣完了</h2><p>謝謝你，明天再來喔！</p></div>'}
  <h2 class="s">取餐資料</h2>
  <div class="f"><label for="nm">取餐稱呼 *</label><input id="nm" placeholder="例：黃小姐" maxlength="20" autocomplete="off"></div>
  <div class="f"><label for="ph">手機號碼 *</label><input id="ph" type="tel" placeholder="09xx-xxx-xxx" maxlength="20" autocomplete="off"></div>
  <p class="pv">花吉雞蛋糕只用你的稱呼和手機聯絡這筆訂單，3 天後刪除。沒有填就不能線上點餐。想查詢或刪除請來電 ${TEL}。</p>
  <div class="f"><label for="pk">取餐時間</label><select id="pk"><option value="盡快">盡快（約 20 分鐘）</option>${sl.map(s => `<option>${s}</option>`).join('')}</select></div>
  <div class="f"><label for="nt">備註</label><textarea id="nt" rows="2" maxlength="100" placeholder="想跟店家說的話"></textarea></div>
  <div class="err" id="err" role="alert"></div>`;
      for (const k in f) { const e = $('#' + k); e.value = f[k]; e.oninput = e.onchange = () => f[k] = e.value; }
      $('#err').textContent = msg; sum();
    }
    function sum() { const lines = HK.buildLines(S.menu, cart); $('#q').textContent = `共 ${HK.totalQty(lines)} 顆`; $('#t').textContent = money(HK.totalAmt(lines)); $('#go').disabled = !lines.length || sending; $('#go').textContent = sending ? '送出中…' : '送出訂單'; }
    $('#root').addEventListener('click', e => {
      const b = e.target.closest('[data-k]'); if (!b) return;
      const [id, o] = b.dataset.k.split('|'), k = key(id, o), c = cart[k] || (cart[k] = { itemId: id, opt: o, qty: 0 }), d = +b.dataset.d;
      if (d > 0 && inCart(id) >= HK.stock(id)) { msg = `只剩 ${HK.stock(id)} 顆了`; $('#err').textContent = msg; return; }
      c.qty = Math.max(0, c.qty + d); b.parentNode.querySelector('span').textContent = c.qty; sum();
    });
    $('#go').onclick = async () => {
      S = HK.Store.settings(); if (state() !== 'open') { render(); return; }
      const name = f.nm.trim(), phone = f.ph.trim();
      if (!name || !/^[0-9+\-\s]{8,}$/.test(phone)) { msg = '請填寫取餐稱呼與手機號碼'; $('#err').textContent = msg; $('#err').scrollIntoView({ block: 'center' }); return; }
      const lines = HK.buildLines(S.menu, cart); if (!lines.length || sending) return;
      sending = true; msg = ''; sum();
      try {
        const o = await HK.addOrder({ createdAt: HK.now().getTime(), source: '線上', name, phone, note: f.nt.trim(), pickup: f.pk, lines, total: HK.totalAmt(lines), status: 'pending', paid: false });
        // 用客人名義在 LINE 聊天室留一張訂單卡片。由 LINE（LIFF）那一端接上，沒接或傳失敗都不影響訂單
        let chat = false; try { chat = !!(HK.orderSent && await HK.orderSent(o)); } catch (e) { }
        remember({ id: o.id, date: HK.dateKey(), at: Date.now(), chat }); cart = {};
      } catch (e) { if (e.sold) clamp(); msg = e.sold ? e.message + '，請再確認一次數量' : '訂單沒有送出，請檢查網路後再試一次'; }
      sending = false; render(); host.scrollTop = 0; if (host.parentElement) host.parentElement.scrollTop = 0;
    };
    // 只有看得到的內容變了才重畫，才不會打斷正在打字的客人
    function check() {
      if (sending) return;
      S = HK.Store.settings();
      const o = my && HK.Store.myOrder(my.id), t = HK.today();
      const n = o ? [o.status, o.cancelReason, o.shopNote, o.shopNoteAt, Date.now() - my.at > 6e5].join() : [HK.Store.ready() && state(), JSON.stringify(t), JSON.stringify(S.menu), my && 1].join();
      if (n === sig) return; sig = n; if (!o) clamp(); render();
    }
    HK.Store.onChange(check); setInterval(check, 10000); check();
    return { mine: () => my, reset() { remember(null); cart = {}; f = { nm: '', ph: '', pk: '盡快', nt: '' }; sig = ''; check(); } , fill(v) { Object.assign(f, v); render(); } };
  }
  return { mount };
})();
