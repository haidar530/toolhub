// Pagination: places the flat item list of every section onto pages (columns, keep rules, widow/orphan control,
// table row splitting with repeated header rows, continuous-section column balancing, header/footer reservation).

export function columnGeometry(props, textW) {
  const c = props.cols, n = Math.max(1, c.n || 1); if (n === 1) return { w: [textW], x: [0] };
  if (!c.equal && c.list.length === n) { const w = c.list.map((l) => l.w), x = []; let cur = 0; for (let i = 0; i < n; i++) { x.push(cur); cur += w[i] + (c.list[i].space ?? c.space); } return { w, x }; }
  const w = (textW - c.space * (n - 1)) / n; return { w: Array(n).fill(w), x: Array.from({ length: n }, (_, i) => i * (w + c.space)) };
}

function splitRow(row, avail) {
  if (row.cantSplit || row.cells.some((c) => c.rowSpan > 1)) return null;
  const A = [], B = []; let progress = false;
  for (const c of row.cells) {
    let used = c.mar.top, take = 0; while (take < c.items.length && used + c.items[take].h <= avail - c.mar.bottom + 0.01) { used += c.items[take].h; take++; }
    if (take === 0 && c.items.length) return null; if (take > 0) progress = true;
    const restItems = c.items.slice(take), restH = restItems.reduce((a, i) => a + i.h, 0);
    A.push({ ...c, items: c.items.slice(0, take), contentH: used + c.mar.bottom }); B.push({ ...c, items: restItems, contentH: restH + c.mar.top + c.mar.bottom });
  }
  if (!progress) return null;
  return [{ ...row, cells: A, h: avail, glue: false }, { ...row, cells: B, h: Math.max(row.exact ? 0 : 0, ...B.map((c) => c.contentH)), header: false, continued: true }];
}

export function paginate(model, layout, geo, hf, report) {
  const pages = []; let pageNo = 0, cur = null, S = null; const headerRows = new Map();
  const mkPage = (sec, secIdx, first) => {
    const p = sec.props; pageNo = first && p.pgStart != null ? p.pgStart : pageNo + 1;
    const page = { sec, secIdx, w: p.w, h: p.h, items: [], floats: [], no: pageNo, firstInSection: first, shift: 0 };
    pages.push(page); cur = page; return page;
  };
  const textW = (p) => p.w - p.mar.left - p.mar.right - (p.mar.gutter || 0);
  /** reserve header/footer space for the page just created; returns body top/bottom */
  const bounds = (page) => {
    const p = page.sec.props; const hh = hf.height(page, 'header'), fh = hf.height(page, 'footer');
    return { top: Math.max(p.mar.top, hh ? p.mar.header + hh : 0), bottom: Math.min(p.h - p.mar.bottom, fh ? p.h - p.mar.footer - fh : p.h) };
  };
  const startPage = (sec, secIdx, first, cg) => {
    const page = mkPage(sec, secIdx, first), b = bounds(page); S = { sec, secIdx, cg, top: b.top, bottom: b.bottom, col: 0, y: b.top, left: sec.props.mar.left + (sec.props.mar.gutter || 0), autoBroke: false, regionTop: b.top, region: [] };
    return page;
  };
  const colX = () => S.left + S.cg.x[S.col];
  const atTop = () => S.y <= S.regionTop + 0.01 || (S.col > 0 && S.y <= S.regionTop + 0.01);
  const fits = (h) => S.y + h <= S.bottom + 0.01;
  const newColumnOrPage = (explicit) => {
    if (S.cg.w.length > 1 && S.col < S.cg.w.length - 1) { S.col++; S.y = S.regionTop; S.autoBroke = !explicit; return; }
    const sec = S.sec, idx = S.secIdx, cg = S.cg; startPage(sec, idx, false, cg); S.autoBroke = !explicit;
    if (sec.props.cols.n > 1) S.regionTop = S.top;
  };
  const place = (it, x, y) => { const rec = { it, x, y, col: S.col }; cur.items.push(rec); S.region.push(rec); return rec; };
  const addFloats = (it, x, y) => { if (it.floats) for (const f of it.floats) cur.floats.push({ ...f, px: x, py: y, secProps: S.sec.props, colX: colX(), colW: S.cg.w[S.col] }); };
  const popBack = (u, count) => { // remove the last `count` lines of unit u (and a preceding 'before' spacer if all lines go)
    let moved = 0; while (cur.items.length && moved < count) { const r = cur.items[cur.items.length - 1]; if (r.it.u !== u) break; cur.items.pop(); S.region.pop(); S.y -= r.it.h; if (r.it.kind === 'line') moved++; }
  };

  const items0 = (sec) => layout.layoutBlocks(sec.blocks, 1, null);
  void items0;

  model.sections.forEach((sec, si) => {
    const p = sec.props, tw = textW(p), cg = columnGeometry(p, tw);
    const items = layout.layoutBlocks(sec.blocks, cg.w[0], { PAGE: '1', NUMPAGES: '1' }, {});
    const cont = si > 0 && p.type === 'continuous' && S && Math.abs(S.sec.props.w - p.w) < 1 && Math.abs(S.sec.props.h - p.h) < 1;
    if (cont) {
      // balance the previous multi-column region before switching layouts
      if (S.cg.w.length > 1 && !S.sawPageBreak) balance(S, cur);
      let maxY = S.y; if (S.cg.w.length > 1) maxY = Math.max(S.y, ...S.region.filter((r) => r.it.kind !== 'pb').map((r) => r.y + (r.it.h || 0)));
      const prevSec = S.sec; S = { ...S, sec, secIdx: si, cg, col: 0, y: maxY, regionTop: maxY, region: [], left: p.mar.left + (p.mar.gutter || 0), top: S.top, bottom: S.bottom, sawPageBreak: false }; void prevSec;
      S.sectionStartPageIdx = pages.length - 1; sec.startPage = cur;
    } else {
      // next page / odd / even
      startPage(sec, si, true, cg); if (p.type === 'oddPage' && pageNo % 2 === 0 || p.type === 'evenPage' && pageNo % 2 === 1) { /* blank filler page */ startPage(sec, si, false, cg); }
      S.sectionStartPageIdx = pages.length - 1; S.sawPageBreak = false;
    }
    S.firstPageOfSection = pages.length - 1;
    const sectionPagesBefore = pages.length;
    run(items);
    sec.pageRange = [S.firstPageOfSection, pages.length - 1];
    if (pages.length === sectionPagesBefore && p.vAlign && p.vAlign !== 'top') { // single-page section with vertical alignment (cover pages)
      const used = Math.max(0, ...S.region.map((r) => r.y + (r.it.h || 0))) - S.top, free = S.bottom - S.top - used; if (free > 0) cur.shift = p.vAlign === 'center' ? free / 2 : p.vAlign === 'bottom' ? free : 0;
    }
  });
  if (!pages.length) startPage({ props: { w: 612, h: 792, mar: { top: 72, bottom: 72, left: 72, right: 72, header: 36, footer: 36 }, cols: { n: 1 } }, hf: {} }, 0, true, { w: [468], x: [0] });
  return { pages };

  function run(items) {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.kind === 'pb') { S.sawPageBreak = true; newColumnOrPage(true); S.autoBroke = !!model.settings.suppressSpBfAfterPgBrk; continue; }
      if (it.kind === 'cb') { if (S.cg.w.length > 1 && S.col < S.cg.w.length - 1) { S.col++; S.y = S.regionTop; } else { S.sawPageBreak = true; newColumnOrPage(true); } S.autoBroke = false; continue; }
      const prev = items[i - 1], starts = !prev || prev.u !== it.u;
      if (starts && it.kind !== 'row') {
        // unit-level rules: page-break-before, keep-with-next chain, keep-lines
        let k = i; while (k < items.length && items[k].u === it.u && items[k].kind !== 'pb' && items[k].kind !== 'cb') k++;
        const unitH = items.slice(i, k).reduce((a, x) => a + x.h, 0), avail = S.bottom - S.top;
        if (it.u.pbb && !atTop()) { S.sawPageBreak = true; newColumnOrPage(true); S.autoBroke = false; }
        else if (it.u.keepNext) {
          let need = unitH, m = k, u = it.u, guard = 0;
          while (u.keepNext && m < items.length && guard++ < 8) { const nu = items[m].u; if (!nu) break; let e = m; while (e < items.length && items[e].u === nu && items[e].kind !== 'pb') e++; const nItems = items.slice(m, e), firstLines = []; let cnt = 0; for (const q of nItems) { firstLines.push(q); if (q.kind === 'line' && ++cnt >= 2) break; } if (items[m].kind === 'row') { need += nItems[0].h; break; } if (nu.keepNext) { need += nItems.reduce((a, x) => a + x.h, 0); u = nu; m = e; } else { need += firstLines.reduce((a, x) => a + x.h, 0); break; } }
          if (!fits(need) && need <= avail && !atTop()) newColumnOrPage(false);
        } else if (it.u.keepLines && !fits(unitH) && unitH <= avail && !atTop()) newColumnOrPage(false);
      }
      if (it.kind === 'space') { if (it.sp === 'b' && S.autoBroke && atTop()) { continue; } place(it, colX(), S.y); addFloats(it, colX(), S.y); S.y += it.h; if (it.h) S.autoBroke = false; continue; }
      if (it.kind === 'line') {
        if (!fits(it.h) && !(atTop())) {
          const k = it.idx, n = it.n; let back = 0;
          if (it.u.widow) { if (k === 1 && n >= 2) back = 1; else if (n - k === 1 && k >= 3) back = 1; else if (n - k === 1 && k === 2) back = 2; }
          if (back > k) back = k;
          if (back) { popBack(it.u, back); i -= back; if (back === k) { const before = items[i - 1]; if (before && before.u === it.u && before.sp === 'b') { const last = cur.items[cur.items.length - 1]; if (last && last.it === before) { cur.items.pop(); S.region.pop(); S.y -= before.h; } i -= 1; } } }
          else if (k === 0) { const before = items[i - 1]; if (before && before.u === it.u && before.sp === 'b') { const last = cur.items[cur.items.length - 1]; if (last && last.it === before) { cur.items.pop(); S.region.pop(); S.y -= before.h; i -= 1; } } }
          newColumnOrPage(false); i -= 1; continue;
        }
        place(it, colX(), S.y); addFloats(it, colX(), S.y); S.y += it.h; S.autoBroke = false; continue;
      }
      if (it.kind === 'row') { placeRow(it, items, i); continue; }
    }
  }
  function placeRow(row, items, i) {
    // header rows of this table are remembered so they can repeat on following pages/columns
    if (row.header && !headerRows.has(row.tid + ':done')) { const list = headerRows.get(row.tid) || []; list.push(row); headerRows.set(row.tid, list); } else if (!row.header) headerRows.set(row.tid + ':done', true);
    // glued rows (vertically merged cell chains) stay together
    let chainH = row.h; if (row.glue) { let k = i + 1; while (k < items.length && items[k].kind === 'row' && items[k - 1].glue) { chainH += items[k].h; k++; } }
    if (!fits(chainH) && !atTop() && chainH <= S.bottom - S.top) { newColumnOrPage(false); repeatHeaders(row); }
    let r = row;
    while (!fits(r.h)) {
      const avail = S.bottom - S.y; const sp = !row.cantSplit && avail > 24 ? splitRow(r, avail) : null;
      if (sp) { place(sp[0], colX(), S.y); S.y += sp[0].h; r = sp[1]; newColumnOrPage(false); repeatHeaders(row); continue; }
      if (!atTop()) { newColumnOrPage(false); repeatHeaders(row); continue; }
      break; // taller than a page and not splittable: place anyway
    }
    place(r, colX(), S.y); S.y += r.h; S.autoBroke = false;
  }
  function repeatHeaders(row) {
    const hs = headerRows.get(row.tid); if (!hs || row.header) return;
    for (const h of hs) { if (!fits(h.h)) break; place(h, colX(), S.y); S.y += h.h; }
  }
  /** balance the columns of the region that just ended (continuous section break) */
  function balance(St, page) {
    const recs = St.region.filter((r) => r.it.kind === 'line' || r.it.kind === 'row' || r.it.kind === 'space'); if (!recs.length || page !== pages[pages.length - 1]) return;
    const n = St.cg.w.length, total = recs.reduce((a, r) => a + r.it.h, 0), avail = St.bottom - St.regionTop; let lo = Math.ceil(total / n), hi = Math.floor(avail), best = hi;
    const sim = (H) => { let c = 0, y = 0; for (const r of recs) { if (y + r.it.h > H + 0.01 && y > 0) { c++; y = 0; if (c >= n) return false; } y += r.it.h; } return true; };
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (sim(mid)) { best = mid; hi = mid - 1; } else lo = mid + 1; }
    let c = 0, y = 0; for (const r of recs) { if (y + r.it.h > best + 0.01 && y > 0) { c++; y = 0; } r.col = c; r.x = St.left + St.cg.x[c]; r.y = St.regionTop + y; y += r.it.h; }
    St.y = St.regionTop + best; St.region.forEach((r) => { r.balanced = true; });
  }
}
