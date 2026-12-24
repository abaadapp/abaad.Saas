// C16 — تشغيلُ الطفرات وحده: عدّادُ المكتوب بيد
export const hand = { id: -1, hits: new Set() }
globalThis.__c16mut = (i, x) => { hand.hits.add(i); return i === hand.id ? !x : x }
