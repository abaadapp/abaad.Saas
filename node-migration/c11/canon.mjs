// C11 — ما يختلف حتمًا بين ردّين لصفحةٍ واحدة: رمزُ النموذج العشوائيّ، وترتيبُ المتساوين حيث لا كاسرَ تعادل
export const canon = (r) => { const p = r.page?.props; if (!p) return r; if (p.formToken) p.formToken = /^[0-9a-f-]{36}$/.test(p.formToken) ? '«uuid»' : p.formToken; delete p.csrf
  // ترتيبٌ بعمودٍ يتكرّر بلا كاسر تعادلٍ في Laravel: المتساوون بترتيب خطّة PostgreSQL. يُثبَت أنّ العمود مرتَّبٌ ثمّ يُرتَّب المتساوون بمعرّفهم
  const ties = (rows, by, tie, dir) => { if (rows.some((x, i) => i && (dir > 0 ? by(x) < by(rows[i - 1]) : by(x) > by(rows[i - 1])))) rows.unshift({ what: 'العمودُ غيرُ مرتَّب' }); else rows.sort((a, b) => (by(a) === by(b) ? (tie(a) < tie(b) ? -1 : 1) : (by(a) < by(b) ? -1 : 1) * dir)) }
  if (r.page.component === 'Admin/Purchases/Register') {
    // الأوامرُ قبل السندات في اليوم الواحد: ترتيبُ الضمّ يحفظه الفرزُ المستقرّ
    if (p.rows.some((x, i) => i && x.date === p.rows[i - 1].date && x.type === 'order' && p.rows[i - 1].type !== 'order')) p.rows.unshift({ what: 'سندٌ قبل أمرٍ في يومه' })
    ties(p.rows, (x) => x.date ?? '', (x) => x.key, -1)
  }
  if (r.page.component === 'Admin/Inventory/Receipts' && ['receiver', 'date'].includes(p.filters.sort)) ties(p.notes, (x) => (p.filters.sort === 'date' ? x.received_at : ''), (x) => x.id, p.filters.dir === 'asc' ? 1 : -1)
  return r }
