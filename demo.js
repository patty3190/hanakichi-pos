/* 只有試用頁有這個檔案，正式版不要放。
   內容：示範時間、今天以前的示範營業額、今天的示範訂單、客人手機、試用說明。 */
{
  /* ---------- 示範時間：打烊後也能試，時間當作下午 3 點 ---------- */
  const t0 = Date.now(), d0 = new Date(), m0 = d0.getHours() * 60 + d0.getMinutes(), fakeTime = m0 < 720 || m0 > 1090;
  const base = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate(), 15, 0).getTime();
  if (fakeTime) HK.now = () => new Date(Math.min(base + Date.now() - t0, base + 3 * 36e5));

  /* ---------- 示範的代號和烤幾分鐘（不是店裡的真實資料） ---------- */
  const DEMO = { egg_classic: ['A1', 6, 8], egg_floss: ['A2', 6, 8], egg_cheese: ['A3', 6, 8], cake_custard: ['B1', 4], cake_cocoa: ['B2', 4], cake_lotus: ['B3', 5], cake_butter: ['B4', 5], cake_oreo: ['B5', 5], cake_mochi: ['B6', 6], cake_cheese: ['B7', 6], cake_plain: ['B8', 3] };
  const demoMenu = m => { const [code, a, b] = DEMO[m.id] || []; if (code) { m.code = m.code || code; m.bake = m.bake || (m.options ? { [m.options[0]]: a, [m.options[1]]: b } : { '': a }); } };
  HK.DEFAULT_MENU.forEach(demoMenu);

  /* ---------- 今天以前的營業額 ---------- */
  const real = HK.Store.days, today = HK.dateKey(), start = HK.dateKey(HK.addDays(new Date(), -400));
  const rnd = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
  const cache = {};
  function fake(k) {
    if (cache[k]) return cache[k];
    const [y, m, d] = k.split('-').map(Number), wd = new Date(y, m - 1, d).getDay();
    // 抽 30 筆左右當樣本再放大 5 倍，大約是每天 150 筆
    const n = Math.round((25 + 10 * rnd(k)) * (wd % 6 ? .9 : 1.3) * (1 + 0.25 * Math.cos((m - 1) / 6 * Math.PI))), os = [];
    const menu = HK.DEFAULT_MENU.filter(x => x.active);
    for (let i = 0; i < n; i++) {
      const cart = {};
      for (let j = 0; j < 1 + 1.4 * rnd(k + i); j++) { const it = menu[rnd(k + i + 'x' + j) * menu.length | 0], opt = it.options ? it.options[rnd(k + i + 'o' + j) * 2 | 0] : ''; cart[it.id + opt] = { itemId: it.id, opt, qty: 1 + (rnd(k + i + 'q' + j) * 3.4 | 0) }; }
      const lines = HK.buildLines(menu, cart);
      os.push({ no: i + 1, name: '', source: rnd(k + i + 's') < .8 ? '現場' : '線上', paid: true, status: rnd(k + i + 'c') < .02 ? 'cancelled' : 'done', cancelReason: '品項已售完', createdAt: new Date(y, m - 1, d, 12 + (rnd(k + i + 'h') * 7 | 0)).getTime(), lines, total: HK.totalAmt(lines) });
    }
    const s = HK.summarize(os);
    for (const x of ['rev', 'count', 'qty', 'walk']) s[x] *= 5;
    for (const v of Object.values(s.items)) { v[0] *= 5; v[1] *= 5; }
    for (const h in s.hours) s.hours[h] *= 5;
    return cache[k] = s;
  }
  HK.Store.days = (from, to) => {
    const out = real(from, to), [y, m, d] = from.split('-').map(Number);
    for (let t = new Date(y, m - 1, d), k; (k = HK.dateKey(t)) <= to && k < today; t = HK.addDays(t, 1)) if (k >= start && !out[k]) out[k] = fake(k);
    return out;
  };

  /* ---------- 今天的示範訂單 ---------- */
  const NAMES = ['黃小姐', '陳先生', '', '林太太', '阿凱', '', '王小姐', '張先生', '', '小雨', '李媽媽', '', '吳先生', '許小姐'];
  const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } }, del: k => { try { localStorage.removeItem(k); } catch (e) { } } };
  async function seed() {
    const menu = HK.Store.settings().menu.filter(x => x.active), now = HK.now(), open = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 2).getTime(), gap = Math.max(1, (now - open) / 15);
    for (let i = 0; i < 14; i++) {
      const cart = {}, r = x => rnd('seed' + i + x);
      for (let j = 0; j < 1 + r('n') * 2; j++) { const it = menu[r('i' + j) * menu.length | 0], opt = it.options ? it.options[r('o' + j) * 2 | 0] : ''; cart[it.id + opt] = { itemId: it.id, opt, qty: 1 + (r('q' + j) * 4 | 0) }; }
      const lines = HK.buildLines(menu, cart), web = i === 4 || i === 9 || i === 12, last = i > 9;
      const at = open + gap * i, p = new Date(now.getTime() + 70 * 6e4);
      await HK.addOrder({ createdAt: at, source: web ? '線上' : '現場', name: NAMES[i] || (web ? '客人' : ''), phone: web ? '0900-000-00' + i % 10 : '', note: '', pickup: !web ? '現場' : last ? `${p.getHours()}:${String(p.getMinutes() / 10 | 0)}0` : '盡快', lines, total: HK.totalAmt(lines), status: last ? 'making' : 'done', paid: !web || !last });
    }
  }
  const empty = () => !HK.Store.orders().some(o => o.date === HK.dateKey());
  if (!LS.get('hk_demo2')) { const s = HK.Store.settings(); s.online = true; HK.Store.saveSettings(s); LS.set('hk_demo2', '1'); }
  if (!LS.get('hk_demo3')) { const s = HK.Store.settings(); s.menu.forEach(demoMenu); HK.Store.saveSettings(s); LS.set('hk_demo3', '1'); }
  if (empty()) seed();

  /* ---------- 還沒接上的部分，用示範文字 ---------- */
  HK.cancelTell = o => `示範：客人的點餐頁會立刻顯示原因，同時傳一則 LINE 通知${o.name ? '給' + o.name : ''}。`;
  HK.noteTell = o => `示範：客人的點餐頁會立刻顯示，同時傳一則 LINE 通知${o.name ? '給' + o.name : ''}。`;
  HK.checks = rows => rows.map(r => r[1] === '每日備份' ? ['ok', '每日備份（示範）', '昨晚 21:14 備份成功'] : r[1] === '出單機' ? ['', '出單機（示範）', '試用頁不能連出單機，結帳後會看到單子的樣子'] : r);

  document.addEventListener('DOMContentLoaded', () => {
    const $ = s => document.querySelector(s), esc = HK.esc;
    document.head.insertAdjacentHTML('beforeend', `<style>
body.kitchen .tb,body.kitchen .phone{display:none!important}
.app{grid-template-rows:auto 68px minmax(0,1fr)}
.tb{background:var(--ink);color:#fff;display:flex;align-items:center;gap:10px;padding:5px 18px;font-size:14px}
.tb span{flex:1}.tb button{background:#fff;color:var(--ink);font-weight:900;border-radius:9px;padding:6px 14px;min-height:36px}
.tb button.ph{background:#2fb34a;color:#fff}
.phone{position:fixed;z-index:70;right:14px;top:56px;bottom:14px;width:384px;background:#111;border-radius:42px;padding:10px;box-shadow:0 12px 40px #0008;display:none}
.phone.show{display:block}
@media (max-width:700px){.app{grid-template-rows:auto auto minmax(0,1fr)!important}.tb{flex-wrap:wrap;padding:5px 12px;font-size:12px;gap:6px}.tb span{flex-basis:100%}.tb button{flex:1}.phone{left:6px;right:6px;top:6px;bottom:6px;width:auto;border-radius:30px;padding:6px}.scr{border-radius:24px}}
.scr{height:100%;border-radius:33px;overflow:hidden;background:#8cabd8;display:grid;grid-template-rows:auto minmax(0,1fr) auto;position:relative}
.ltop{background:#fff;color:#111;display:flex;align-items:center;gap:8px;padding:12px 16px 8px;font-weight:900;font-size:16px}
.ltop b{flex:1}.ltop button{min-width:44px;min-height:40px;font-size:15px;font-weight:700;color:#06a045}
.chat{overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;align-items:flex-start}
.msg{background:#fff;color:#111;border-radius:4px 18px 18px;padding:10px 14px;max-width:88%;font-size:15px;white-space:pre-line}
.msg.me{align-self:flex-end;background:#8de055;border-radius:18px 4px 18px 18px}.chat small.me{align-self:flex-end}
.fx{align-self:flex-end;width:min(270px,88%);background:#fff;color:#4a3228;border-radius:16px;overflow:hidden;font-size:15px;line-height:1.4;box-shadow:0 1px 3px #0002;flex:none}
.fx .fh{background:#b9735c;color:#fff;padding:14px 18px 12px;text-align:center}.fx .fh span{display:block;font-size:13px}.fx .fh b{display:block;font-size:40px;line-height:1.15;letter-spacing:2px;font-weight:900}
.fx .fb{padding:14px 18px 16px;display:grid;gap:9px}.fx .fr{display:grid;grid-template-columns:minmax(0,1fr) auto 48px;gap:8px;align-items:baseline}.fx .fr i{font-style:normal;color:#8a7468}.fx .fr em{font-style:normal;text-align:right}.fx .fr small,.fx .fr b small{display:block;font-size:13px;color:#8a7468;font-weight:400}.fx .fr b{font-weight:700}
.fx hr{border:0;border-top:1px solid #eadfd3;margin:3px 0;width:100%}.fx .ft{display:flex;justify-content:space-between;align-items:baseline;font-weight:700}.fx .ft b{font-size:24px;color:#b9735c;font-weight:900}
.fx .fi{display:grid;grid-template-columns:42px minmax(0,1fr);gap:10px;font-size:14px}.fx .fi span{color:#8a7468}
.msg.new{border:3px solid var(--warn)}.msg.say{border:3px solid var(--ok)}
.chat small{color:#24385a;font-size:13px}
.rich{background:var(--brand);color:#fff;padding:22px 12px;font-size:21px;font-weight:900;text-align:center;border-top:4px solid #fff}
.pweb{position:absolute;inset:0;display:none;grid-template-rows:auto minmax(0,1fr);background:#f4ece1;transform:translateZ(0)}
.pweb.show{display:grid}.wbody{overflow-y:auto}
.phopen .ov{right:398px}.phopen .toast{left:calc(50% - 200px)}
.guide{display:grid;gap:8px}
.guide div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;border-bottom:1px solid var(--line);padding:8px 0}
.guide b{font-size:17px}.guide p{margin:0;font-size:14px;color:var(--soft)}
.guide .btn{min-height:44px;padding:8px 18px;font-size:16px}
</style>`);
    $('.app').insertAdjacentHTML('afterbegin', `<div class="tb"><span>試用版：資料只存在這台裝置。雲端、LINE、備份、出單機都是示範${fakeTime ? '，時間當作下午 3 點' : ''}。</span><button id="gBtn">可以試什麼</button><button class="ph" id="pBtn">客人的手機</button></div>`);
    $('#v-sales .bar').insertAdjacentHTML('beforeend', '<span style="flex-basis:100%;color:var(--warn);font-weight:700;font-size:14px">今天以前都是示範數字，不是店裡的真實營業額</span>');
    const demoTag = '<span style="color:var(--warn);font-weight:700;font-size:14px">代號、烤幾分鐘、機器數量都是示範數字，不是店裡的真實資料</span>';
    $('#v-bake .bar').insertAdjacentHTML('beforeend', demoTag + '<span style="color:var(--warn);font-weight:700;font-size:14px;flex-basis:100%">現在只看得到這台裝置自己的訂單。櫃台和廚房用兩台裝置同步，要等雲端接上</span>'); $('#mt').closest('.box').querySelector('p').insertAdjacentHTML('afterend', demoTag);
    document.body.insertAdjacentHTML('beforeend', `<div class="phone" id="phone" role="dialog" aria-label="示範：客人的手機"><div class="scr">
<div class="ltop"><b>花吉雞蛋糕</b><button data-ph="close">收起</button></div>
<div class="chat" id="chat"></div><button class="rich" data-ph="web">線上點餐</button>
<div class="pweb" id="web"><div class="ltop"><button data-ph="chat">‹ LINE</button><b style="text-align:center">線上點餐</b><button data-ph="close">收起</button></div><div class="wbody"><div id="ordHost"></div></div></div></div></div>
<div class="ov" id="gOv"><div class="dlg" style="width:min(720px,100%)"><h2>可以試這幾件事</h2><p class="muted">隨便按都沒關係，不會影響店裡，也不會真的傳訊息或列印。</p><div class="guide">${[
      ['現場點一單', '點餐、收現金、看兩張單子的樣子', 'order'], ['客人用 LINE 點餐', '在客人手機送出，LINE 聊天室會留下訂單內容；iPad 會跳出提示，按接單、接單並留言或取消，再看手機的變化', 'phone'],
      ['料用完了', '單一品項售完，或全部停止製作、只賣剩下的', 'sup'], ['先烤什麼', '照烤的時間和取餐時間排順序，按開始烤會倒數', 'bake'], ['廚房的螢幕', '全螢幕大字，只有烘烤順序。右上角可以離開', 'kitchen'], ['處理訂單', '取餐、作廢、客人沒來拿', 'orders'],
      ['打烊關帳', '數錢箱，看現金和系統對不對得起來', 'close'], ['看營業額', '單日、一個月、三個月、一年', 'sales']
    ].map(([t, d, k]) => `<div><span><b>${t}</b><p>${d}</p></span><button class="btn pri" data-try="${k}">試試看</button></div>`).join('')}</div><div class="two"><button class="btn sec" id="gReset">重新開始</button><button class="btn pri" id="gClose">自己逛逛</button></div></div></div>`);
    const view = HKOrder.mount($('#ordHost'));
    let msgs = [{ t: '歡迎加入花吉雞蛋糕！\n按下面的「線上點餐」就可以先點餐，到店自取、付現金。' }], told = {};
    const chat = () => { $('#chat').innerHTML = msgs.map(m => `<div class="${m.h ? 'fx' : 'msg'}${m.n ? m.n === 2 ? ' say' : ' new' : m.me ? ' me' : ''}">${m.h || esc(m.t)}</div>${m.s ? `<small${m.me ? ' class="me"' : ''}>${m.s}</small>` : ''}${m.n ? `<small>示範訊息。正式版每${m.n === 2 ? '留言一次' : '取消一筆'}會用 1 則，LINE 每月免費 200 則</small>` : ''}`).join(''); $('#chat').scrollTop = 1e6; };
    const phone = (on, web) => { $('#phone').classList.toggle('show', on); document.body.classList.toggle('phopen', on); $('#pBtn').textContent = on ? '收起客人的手機' : '客人的手機'; if (web !== undefined) $('#web').classList.toggle('show', web); };
    // 訂單卡片：只用 LINE 卡片（Flex Message）做得到的排版，正式版照這個樣子做
    const card = o => `<div class="fh"><span>花吉雞蛋糕　取餐號碼</span><b>${HK.noText(o)}</b></div><div class="fb">${o.lines.map(l => {
      const [, n, x] = l.label.match(/^(.*?)(?:（(.*)）)?$/); return `<div class="fr"><b>${esc(n)}${x && l.opt ? `<small>${esc(x)}</small>` : ''}</b><i>× ${l.qty}</i><em>${HK.money(l.amount)}</em></div>`;
    }).join('')}<hr><div class="ft"><span>到店付現金</span><b>${HK.money(o.total)}</b></div><hr>${[['取餐', o.pickup === '盡快' ? '盡快，約 20 分鐘' : o.pickup], ['稱呼', o.name], ['備註', o.note]].filter(r => r[1]).map(r => `<div class="fi"><span>${r[0]}</span><div>${esc(r[1])}</div></div>`).join('')}</div>`;
    // 客人送出後：用客人名義在聊天室留訂單卡片和一句話，店家帳號自動回一句。
    // 卡片本身不會通知店家的系統（LINE 的規定），所以要多傳那句文字，自動回覆才會動
    HK.orderSent = o => {
      msgs.push({ me: 1, h: card(o) }, { me: 1, t: `這是我的訂單 ${HK.noText(o)}，麻煩確認`, s: '示範：系統用客人的名義傳出，不算則數' });
      msgs.push({ t: `收到你的訂單 ${HK.noText(o)}，請等店家確認。\n進度請看點餐頁，如果店家取消，會在這裡通知你。`, s: '示範：自動回覆，不算則數' });
      chat(); return true;
    };
    HK.openChat = () => phone(true, false);
    const guide = on => $('#gOv').classList.toggle('show', on);
    $('#phone').onclick = e => { const b = e.target.closest('[data-ph]'); if (!b) return; const k = b.dataset.ph; k === 'close' ? phone(false) : phone(true, k === 'web'); };
    $('#pBtn').onclick = () => phone(!$('#phone').classList.contains('show'));
    $('#gBtn').onclick = () => guide(true);
    $('#gClose').onclick = () => guide(false);
    $('#gReset').onclick = async () => { ['hk_orders_v1', 'hk_today_v1', 'hk_close_v1', 'hk_bake_v1'].forEach(LS.del); view.reset(); msgs = msgs.slice(0, 1); told = {}; chat(); await seed(); HK.pos.refresh(); HK.pos.go('order'); phone(false, false); guide(false); HK.pos.toast('已重新開始'); };
    $('.guide').onclick = e => {
      const b = e.target.closest('[data-try]'); if (!b) return; guide(false); const k = b.dataset.try;
      if (k === 'phone') { HK.pos.go('orders'); view.fill({ nm: '小安', ph: '0900-000-000' }); phone(true, true); return; }
      phone(false);
      if (k === 'kitchen') { HK.pos.kitchen(); return; }
      if (k === 'sup') { HK.pos.go('order'); HK.pos.openSup(); } else if (k === 'close') { HK.pos.go('sales'); if (document.querySelector('#v-sales.cur')) HK.pos.close(); } else HK.pos.go(k);
    };
    // 取消線上訂單：自己手機點的那筆，手機會收到 LINE；其他客人的只跳提示
    HK.Store.onChange(() => {
      // 店家留言：自己手機點的那筆，手機會收到 LINE；其他客人的只跳提示
      for (const o of HK.Store.orders()) {
        const k = o.id + '|' + o.shopNoteAt;
        if (!o.shopNote || told[k]) continue;
        told[k] = 1; if (Math.abs(HK.now() - o.shopNoteAt) > 5000) continue;
        const m = view.mine();
        if (!m || m.id !== o.id) { setTimeout(() => HK.pos.toast(`示範：已傳 LINE 通知${o.name}`), 1200); continue; }
        msgs.push({ n: 2, t: `訂單 ${HK.noText(o)} 店家留言：\n${o.shopNote}` }); chat();
      }
      for (const o of HK.Store.orders()) {
        if (o.source !== '線上' || o.cancelKind !== 'cancel' || told[o.id]) continue;
        told[o.id] = 1; if (Date.now() - o.cancelledAt > 5000) continue;
        const m = view.mine();
        if (!m || m.id !== o.id) { setTimeout(() => HK.pos.toast(`示範：已傳 LINE 通知${o.name}`), 1200); continue; }
        msgs.push({ n: 1, t: `很抱歉，你的訂單 ${HK.noText(o)} 已經取消。\n原因：${o.cancelReason}\n這筆不用付款，歡迎重新點餐。` }); chat(); phone(true);
        if (!$('#web').classList.contains('show')) continue;
        const w = $('#web'); setTimeout(() => w.classList.remove('show'), 3500); // 先看點餐頁變紅，再看 LINE 訊息
      }
    });
    chat();
    if (!LS.get('hk_guide2')) { guide(true); LS.set('hk_guide2', '1'); }
  });
}
