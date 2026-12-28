/* 花吉雞蛋糕 烘烤順序
   依每個品項要烤幾分鐘、下單先後、取餐時間、機器數量，排出先烤後烤。
   規則：同一張單烤最久的先放，盡量一起出爐；先到的單先烤；相同品項湊成一爐。
   只排「接單製作」之後的訂單。正在烤和烤好的紀錄存在這台裝置，隔天清空。 */
const HKBake = (() => {
  const KB = 'hk_bake_v1', MIN = 6e4;
  const EARLY = 5;   // 指定時間的單，提早幾分鐘出爐
  const JOIN = 10;   // 相差幾分鐘以內的單，可以湊同一爐
  const state = () => { const s = HK.load(KB, null), k = HK.dateKey(); return s && s.date === k ? s : { date: k, run: [], done: {} }; };
  const save = s => HK.put(KB, s);
  const minsOf = (item, opt) => +((item && item.bake || {})[opt || '']) || 0;
  const machine = (S, series) => { const m = (S.ovens || {})[series] || {}; return { n: Math.max(1, m.n || 1), cap: Math.max(1, m.cap || 6) }; };

  // 這張單幾點前要出爐
  function due(o, longest) {
    if (/^\d\d:\d\d$/.test(o.pickup || '')) { const d = new Date(o.createdAt); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, HK.toMin(o.pickup)).getTime() - EARLY * MIN; }
    if (o.source !== '線上') return o.createdAt + longest * MIN; // 現場的客人在等，越快越好
    const w = /(\d+)\s*分鐘後/.exec(o.shopNote || ''); // 店家留言「請 30 分鐘後再來」就照留言排
    return (w ? o.shopNoteAt + w[1] * MIN : o.createdAt + 20 * MIN) - EARLY * MIN;
  }

  function plan(orders, S, now) {
    const st = state(), byId = Object.fromEntries(S.menu.map(m => [m.id, m])), used = { ...st.done }, unset = {}, units = [];
    for (const r of st.run) for (const p of r.parts) used[p.k] = (used[p.k] || 0) + p.q;
    for (const o of orders) {
      if (o.status !== 'making') continue;
      const D = due(o, Math.max(0, ...o.lines.map(l => minsOf(byId[l.itemId], l.opt))));
      for (const l of o.lines) {
        if (o.held && o.held[l.itemId]) continue; // 賣的是已經烤好的剩餘數量
        const it = byId[l.itemId], k = o.id + '|' + l.itemId + '|' + (l.opt || ''), q = l.qty - (used[k] || 0), mins = minsOf(it, l.opt);
        if (q <= 0) continue;
        if (!mins) { unset[l.label] = (unset[l.label] || 0) + q; continue; }
        units.push({ k, q, mins, series: it.series, g: l.itemId + '|' + (l.opt || ''), code: it.code || '', name: it.name, opt: l.opt || '', no: HK.noText(o), who: o.name || '', at: o.createdAt, ls: D - mins * MIN });
      }
    }
    units.sort((a, b) => a.ls - b.ls || a.at - b.at);
    const out = [];
    for (const series of Object.keys(HK.SERIES)) {
      const { n, cap } = machine(S, series), list = units.filter(u => u.series === series);
      // 每台機器什麼時候空出來
      const ends = st.run.filter(r => r.series === series).map(r => Math.max(now, r.at + r.mins * MIN)).sort((a, b) => a - b);
      const free = ends.slice(Math.max(0, ends.length - n)); while (free.length < n) free.push(now);
      while (list.some(u => u.q)) {
        const lead = list.find(u => u.q), b = { series, mins: lead.mins, parts: [], qty: 0 };
        for (const u of list) {
          if (!u.q || b.qty >= cap || u.ls > lead.ls + JOIN * MIN || (S.bakeMix ? u.mins !== lead.mins : u.g !== lead.g)) continue;
          const q = Math.min(u.q, cap - b.qty); u.q -= q; b.qty += q; b.parts.push({ ...u, q });
        }
        const i = free.indexOf(Math.min(...free)); b.start = Math.max(free[i], lead.ls, now); free[i] = b.start + b.mins * MIN; out.push(b);
      }
    }
    out.sort((a, b) => a.start - b.start || b.mins - a.mins);
    return { next: out, run: st.run, unset };
  }
  const slim = b => b.parts.map(({ k, q, g, code, name, opt, no, who }) => ({ k, q, g, code, name, opt, no, who }));
  function start(b, now) { const s = state(); s.run.push({ id: Date.now() + '-' + Math.random().toString(36).slice(2, 6), series: b.series, mins: b.mins, qty: b.qty, at: now, parts: slim(b) }); return save(s); }
  function finish(s, parts) { for (const p of parts) s.done[p.k] = (s.done[p.k] || 0) + p.q; return save(s); }
  // 已經有現成的，不用烤
  const skip = b => finish(state(), b.parts);
  function out(id) { const s = state(), r = s.run.find(x => x.id === id); if (!r) return true; s.run = s.run.filter(x => x !== r); return finish(s, r.parts); }
  function undo(id) { const s = state(); s.run = s.run.filter(x => x.id !== id); return save(s); }
  const left = (r, now) => Math.min(r.mins * MIN, r.at + r.mins * MIN - now);
  return { plan, start, skip, out, undo, left, minsOf, machine, running: () => state().run };
})();
