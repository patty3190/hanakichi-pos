/* 花吉雞蛋糕 共用資料與邏輯
   - 有 Firebase 設定（firebase-config.js）：店家設定、訂單存在雲端，手機和平板即時同步。
   - 沒有設定：資料只存在這台裝置（localStorage），方便離線測試。 */
const HK = (() => {
  const api = { now: () => new Date() };
  const DEFAULT_MENU = [
    { id: 'egg_classic', series: 'egg', name: '經典雞蛋燒', tag: '鹹', price: 40, options: ['蛋黃半熟', '蛋黃全熟'], active: true },
    { id: 'egg_floss', series: 'egg', name: '最愛肉鬆蛋', tag: '鹹', price: 45, options: ['蛋黃半熟', '蛋黃全熟'], active: true },
    { id: 'egg_cheese', series: 'egg', name: '最愛起司蛋', tag: '鹹', price: 45, options: ['蛋黃半熟', '蛋黃全熟'], active: true },
    { id: 'cake_custard', series: 'cake', name: '濃郁卡士達', tag: '甜', price: 25, bundleN: 6, bundlePrice: 145, active: true },
    { id: 'cake_cocoa', series: 'cake', name: '可可圓舞曲', tag: '甜', price: 30, active: true },
    { id: 'cake_lotus', series: 'cake', name: '午後蓮花餅', tag: '甜', price: 30, active: true },
    { id: 'cake_butter', series: 'cake', name: '飯後吃奶酥', tag: '甜', price: 35, active: true },
    { id: 'cake_oreo', series: 'cake', name: '星際OREO', tag: '甜', price: 35, active: true },
    { id: 'cake_mochi', series: 'cake', name: '黑糖佐麻糬', tag: '甜', price: 35, active: true },
    { id: 'cake_cheese', series: 'cake', name: '起司快樂頌', tag: '鹹', price: 35, active: true },
    { id: 'cake_plain', series: 'cake', name: '花吉古早味', tag: '無餡', price: 20, bundleN: 6, bundlePrice: 110, active: true },
    { id: 'ltd_1', series: 'cake', name: '期間限定版', tag: '甜', price: 35, active: false },
    { id: 'ltd_2', series: 'cake', name: '期間限定版', tag: '甜', price: 35, active: false }
  ];
  const SERIES = { egg: '雞蛋燒系列', cake: '雞蛋糕系列' };
  const SHOP_KEYS = ['menu', 'open', 'close', 'online', 'lastOnline', 'ovens', 'bakeMix']; // 這些設定在雲端共用，其餘（印表機）留在各台裝置
  const KS = 'hk_settings_v1', KO = 'hk_orders_v1', KD = 'hk_days_v1';
  const KT = 'hk_today_v1', KC = 'hk_close_v1', KP = 'hk_pad_v1'; // 今天的供應狀況、關帳紀錄、預留空間
  const KEEP_DAYS = 3;    // 訂單明細留 3 天，之後只留每日統計
  const KEEP_STATS = 1100; // 每日統計留 3 年

  const pad = n => String(n).padStart(2, '0');
  const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const hm = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const toMin = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  function isOpen(s, d = api.now()) { const m = d.getHours() * 60 + d.getMinutes(); return m >= toMin(s.open) && m < toMin(s.close); }

  function load(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  // 空間滿的保險：平常先佔住一小塊空間。存不下時放掉這塊，把舊訂單收成每日統計，再存一次，結帳就不會卡住
  function pad4full() { try { if (!localStorage.getItem(KP)) localStorage.setItem(KP, 'x'.repeat(150000)); } catch (e) { } }
  function saveOrders(all) {
    if (save(KO, all)) return;
    try { localStorage.removeItem(KP); } catch (e) { }
    let ok = save(KO, all);
    for (const n of [1, 0]) if (!ok) { all = rollup(all, n); ok = save(KO, all); }
    pad4full();
    if (!ok) throw new Error('這台裝置的儲存空間滿了');
  }
  function put(k, v) { if (save(k, v)) return true; try { localStorage.removeItem(KP); } catch (e) { } const ok = save(k, v); pad4full(); return ok; }
  // 用掉多少空間（Safari 大約可存 250 萬個字）
  function usage() { let n = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== KP) n += k.length + localStorage.getItem(k).length; } } catch (e) { } return n / 2.5e6; }

  /* ---------- 單號：現場 001、線上 L001 ---------- */
  const noText = o => (o.source === '線上' ? 'L' : '') + String(o.no).padStart(3, '0');

  /* ---------- 每日統計（營業額只算已收款、沒取消的訂單） ---------- */
  function summarize(orders) {
    const d = { rev: 0, count: 0, qty: 0, walk: 0, unpaid: 0, items: {}, hours: {}, cx: [] };
    for (const o of orders) {
      if (o.status === 'cancelled') { d.cx.push([noText(o), o.name || '', o.total, o.cancelReason || '']); continue; }
      if (!o.paid) { d.unpaid += o.total; continue; }
      d.rev += o.total; d.count++; if (o.source === '現場') d.walk += o.total;
      const h = new Date(o.createdAt).getHours(); d.hours[h] = (d.hours[h] || 0) + o.total;
      for (const l of o.lines) { const x = d.items[l.label] || (d.items[l.label] = [0, 0]); x[0] += l.qty; x[1] += l.amount; d.qty += l.qty; }
    }
    return d;
  }
  function mergeDays(list) {
    const t = summarize([]);
    for (const d of list) {
      for (const k of ['rev', 'count', 'qty', 'walk', 'unpaid']) t[k] += d[k];
      for (const [n, v] of Object.entries(d.items)) { const x = t.items[n] || (t.items[n] = [0, 0]); x[0] += v[0]; x[1] += v[1]; }
      for (const [h, v] of Object.entries(d.hours)) t.hours[h] = (t.hours[h] || 0) + v;
      t.cx.push(...d.cx);
    }
    return t;
  }
  function groupDays(orders, from, to) {
    const g = {}; for (const o of orders) if (o.date >= from && o.date <= to) (g[o.date] = g[o.date] || []).push(o);
    return Object.fromEntries(Object.entries(g).map(([k, v]) => [k, summarize(v)]));
  }
  // 離線模式：把舊訂單整天整天收成每日統計。先確定統計存好了，才移除訂單
  function rollup(all, keepDays = KEEP_DAYS) {
    const cut = dateKey(addDays(new Date(), -keepDays)), old = all.filter(o => o.date < cut);
    if (!old.length) return all;
    const add = groupDays(old, '', cut), min = dateKey(addDays(new Date(), -KEEP_STATS));
    for (const d of Object.values(add)) d.cx.forEach(c => c[1] = ''); // 長期統計不留客人稱呼
    if (!save(KD, Object.fromEntries(Object.entries({ ...load(KD, {}), ...add }).filter(([k]) => k >= min)))) return all;
    const keep = all.filter(o => o.date >= cut); save(KO, keep); return keep;
  }
  function defaults() {
    return {
      menu: DEFAULT_MENU.map(x => ({ ...x })), open: '12:00', close: '19:00', online: false,
      eposHost: '', // EPSON 出單機的 IP
      autoPrint: true,
      ovens: { egg: { n: 1, cap: 6 }, cake: { n: 1, cap: 6 } }, // 每種機器有幾台、一次烤幾顆（先放的數字，要問店家）
      bakeMix: false, // 不同口味、時間一樣的可不可以同一爐
      lastOnline: 30, // 線上點餐在打烊前幾分鐘停止
      pin: ''         // 老闆密碼，空白就是不鎖
    };
  }
  function mergeSettings(local, shop) {
    const d = defaults(), s = { ...d, ...(local || {}) };
    s.menu = (local && local.menu) || d.menu;
    if (shop) SHOP_KEYS.forEach(k => { if (shop[k] !== undefined) s[k] = shop[k]; });
    return s;
  }

  /* ---------- 今天的供應：售完、只剩幾顆、全部停止製作。隔天自動恢復 ---------- */
  // left[品項 id] = 剩幾顆（0 是售完，沒有這一筆就是照常現做）；stopped = 全部停止製作；noLine = 今天不再接線上訂單；closed = 今天已提早打烊
  function today() {
    const t = cloud ? shopDoc && shopDoc.today : load(KT, null), k = dateKey();
    return t && t.date === k ? { ...t, left: { ...t.left } } : { date: k, stopped: false, noLine: false, left: {} };
  }
  function saveToday(t) {
    if (!cloud) { put(KT, t); emit(); return; }
    if (!user) return;
    shopDoc = { ...(shopDoc || {}), today: t };
    fs.doc('config/shop').set({ today: t }, { mergeFields: ['today'] }).catch(e => alertErr('供應狀況沒有存到雲端', e));
    emit();
  }
  const stock = (id, t = today()) => t.left[id] === undefined ? (t.stopped ? 0 : Infinity) : t.left[id];
  // 只有限量的品項要扣；數量不夠就擋下來
  function need(lines) {
    const t = today(), q = {};
    for (const l of lines) q[l.itemId] = (q[l.itemId] || 0) + l.qty;
    for (const id of Object.keys(q)) {
      const n = stock(id, t);
      if (n === Infinity) { delete q[id]; continue; }
      if (q[id] > n) { const l = lines.find(x => x.itemId === id); throw Object.assign(new Error(`「${l.label}」${n ? `只剩 ${n} 顆` : '已經賣完'}`), { sold: true }); }
    }
    return q;
  }
  function moveStock(q, sign) {
    if (!q || !Object.keys(q).length) return;
    const t = today(); let hit = false;
    for (const [id, n] of Object.entries(q)) if (t.left[id] !== undefined) { t.left[id] = Math.max(0, t.left[id] + sign * n); hit = true; }
    if (hit) saveToday(t);
  }

  /* ---------- 儲存層 ---------- */
  const listeners = [];
  const emit = () => listeners.forEach(f => { try { f(); } catch (e) { console.error(e); } });
  const cloud = !!(window.HK_FIREBASE && window.firebase);
  let fs = null, auth = null, shopDoc = null, shopLoaded = false, user = null;
  const orderCache = {};          // id -> order（雲端模式）
  const mine = {};                // 客人自己的訂單（雲端模式）
  const loadedDates = {};         // dateKey -> true
  let todayUnsub = null, todayKey = null;

  if (cloud) {
    firebase.initializeApp(window.HK_FIREBASE);
    fs = firebase.firestore();
    auth = firebase.auth();
    if (window.HK_FIREBASE.emulator) { fs.useEmulator('localhost', 8080); auth.useEmulator('http://localhost:9099', { disableWarnings: true }); } // 只在測試用
    fs.doc('config/shop').onSnapshot(s => { shopDoc = s.exists ? s.data() : null; shopLoaded = true; emit(); }, e => { console.warn(e); shopLoaded = true; emit(); });
  }

  function subscribeToday() {
    const dk = dateKey();
    if (!cloud || !user || todayKey === dk) return;
    if (todayUnsub) todayUnsub();
    todayKey = dk;
    todayUnsub = fs.collection('orders').where('date', '==', dk).onSnapshot(qs => {
      qs.docChanges().forEach(c => { if (c.type === 'removed') delete orderCache[c.doc.id]; else orderCache[c.doc.id] = { ...c.doc.data(), id: c.doc.id }; });
      loadedDates[dk] = true; emit();
    }, e => alertErr('讀不到訂單', e));
  }

  // 雲端模式：讀取一段期間的訂單，同一段只讀一次（一年份會讀很多筆，正式上雲端時建議改成存每日統計）
  function loadRange(from, to) {
    const key = from + '~' + to;
    if (!user || loadedDates[key] || (from === to && loadedDates[from])) return;
    loadedDates[key] = true;
    fs.collection('orders').where('date', '>=', from).where('date', '<=', to).get().then(qs => { qs.forEach(d => orderCache[d.id] = { ...d.data(), id: d.id }); emit(); }).catch(e => { delete loadedDates[key]; alertErr('讀不到訂單', e); });
  }

  const Store = {
    cloud,
    ready: () => !cloud || shopLoaded,
    user: () => user,
    hasShop: () => !!shopDoc,
    settings() { return mergeSettings(load(KS, null), cloud ? shopDoc : null); },
    saveSettings(s) {
      put(KS, s);
      if (cloud && user) {
        const shop = {}; SHOP_KEYS.forEach(k => shop[k] = s[k]);
        shopDoc = { ...(shopDoc || {}), ...shop };
        fs.doc('config/shop').set({ ...shop, updatedAt: Date.now() }, { merge: true }).catch(e => alertErr('設定沒有存到雲端', e));
      }
    },
    orders() { return cloud ? Object.values(orderCache) : load(KO, []); },
    // 某段期間每一天的統計：{ '2026-12-25': {rev,count,…} }，沒有訂單的日子不會出現
    days(from, to) {
      if (cloud) { loadRange(from, to); return groupDays(Object.values(orderCache), from, to); }
      const kept = Object.fromEntries(Object.entries(load(KD, {})).filter(([k]) => k >= from && k <= to));
      return { ...kept, ...groupDays(load(KO, []), from, to) };
    },
    async addOrder(o) {
      const dk = dateKey(new Date(o.createdAt)); o.date = dk;
      const held = !cloud || user ? need(o.lines) : {}; // 雲端模式的線上訂單由店家的 iPad 扣數量（接雲端時要補）
      if (Object.keys(held).length) o.held = held;
      if (!cloud) {
        const all = rollup(load(KO, []));
        o.no = all.filter(x => x.date === dk && x.source === o.source).reduce((m, x) => Math.max(m, x.no), 0) + 1;
        o.id = dk + '-' + o.no + '-' + Math.random().toString(36).slice(2, 6);
        all.push(o); saveOrders(all); moveStock(o.held, -1); emit(); return o;
      }
      const cRef = fs.doc('counters/' + dk + (o.source === '線上' ? '-L' : '')), oRef = fs.collection('orders').doc();
      await fs.runTransaction(async t => {
        const c = await t.get(cRef);
        const n = c.exists ? (c.data().n || 0) + 1 : 1;
        o.no = n;
        if (c.exists) t.update(cRef, { n }); else t.set(cRef, { n });
        t.set(oRef, o);
      });
      o.id = oRef.id;
      if (user) orderCache[o.id] = { ...o };
      moveStock(o.held, -1);
      emit(); return o;
    },
    updateOrder(id, patch) {
      if (!cloud) {
        const all = load(KO, []); const o = all.find(x => x.id === id);
        if (o) Object.assign(o, patch); try { saveOrders(all); } catch (e) { alertErr('訂單沒有存好', e); } emit(); return o;
      }
      const o = orderCache[id]; if (o) Object.assign(o, patch);
      fs.doc('orders/' + id).update(patch).catch(e => alertErr('訂單沒有存到雲端', e));
      emit(); return o;
    },
    // 客人看自己那筆訂單的進度
    myOrder(id) {
      if (!cloud) return load(KO, []).find(o => o.id === id) || null;
      if (!(id in mine)) { mine[id] = null; fs.doc('orders/' + id).onSnapshot(s => { mine[id] = s.exists ? { ...s.data(), id } : null; emit(); }, () => { }); }
      return mine[id];
    },
    onChange(fn) {
      listeners.push(fn);
      if (!cloud) window.addEventListener('storage', e => { if ([KS, KO, KT].includes(e.key)) fn(); });
    },
    // 店家登入（雲端模式）
    onAuth(fn) { if (!cloud) { fn(null); return; } auth.onAuthStateChanged(u => { user = u; todayKey = null; if (u) subscribeToday(); fn(u); emit(); }); },
    signIn: (email, pw) => auth.signInWithEmailAndPassword(email, pw),
    signOut: () => auth.signOut(),
    tick() { subscribeToday(); }
  };
  function alertErr(msg, e) { console.error(msg, e); try { window.dispatchEvent(new CustomEvent('hk-error', { detail: msg + '：' + (e && e.message || e) })); } catch (_) { } }

  // 取消、作廢、沒來拿：不算營業額，限量的品項加回來
  function cancelOrder(o, reason, kind) {
    if (o.status === 'cancelled') return o;
    const held = o.held, n = Store.updateOrder(o.id, { status: 'cancelled', cancelReason: reason, cancelKind: kind, cancelledAt: Date.now() });
    moveStock(held, 1);
    return n;
  }
  const closing = date => load(KC, {})[date] || null;
  function saveClosing(date, c) { const all = load(KC, {}); all[date] = c; const min = dateKey(addDays(new Date(), -KEEP_STATS)); for (const k of Object.keys(all)) if (k < min) delete all[k]; return put(KC, all); }

  if (!cloud) { rollup(load(KO, [])); pad4full(); }

  /* ---------- 價格 ---------- */
  function lineAmount(item, qty) {
    if (item.bundleN && item.bundlePrice) return Math.floor(qty / item.bundleN) * item.bundlePrice + (qty % item.bundleN) * item.price;
    return qty * item.price;
  }
  const itemLabel = (item, opt) => `${item.name}（${opt || item.tag}）`;
  function buildLines(menu, cart) {
    return Object.values(cart).filter(c => c.qty > 0).map(c => {
      const it = menu.find(m => m.id === c.itemId);
      if (!it) return null;
      return { itemId: it.id, opt: c.opt || '', label: itemLabel(it, c.opt), qty: c.qty, unit: it.price, amount: lineAmount(it, c.qty), ...(it.code ? { code: it.code } : {}) };
    }).filter(Boolean);
  }
  const totalQty = lines => lines.reduce((a, l) => a + l.qty, 0);
  const totalAmt = lines => lines.reduce((a, l) => a + l.amount, 0);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '$' + Number(n || 0).toLocaleString('zh-TW');

  Object.assign(api, {
    Store, SERIES, DEFAULT_MENU, dateKey, addDays, summarize, mergeDays, hm, toMin, isOpen, lineAmount, itemLabel, buildLines, totalQty, totalAmt,
    noText, today, saveToday, stock, cancelOrder, closing, saveClosing, usage, load, put,
    addOrder: o => Store.addOrder(o), updateOrder: (id, p) => Store.updateOrder(id, p), esc, money
  });
  return api;
})();
