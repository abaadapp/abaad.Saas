// يزيح ساعة Node بـC1_SHIFT ثانية (تُحمَّل بـ‎--import‎): لتشغيل السيناريوهات في ساعةٍ من اليوم يختلف فيها تاريخ مسقط عن UTC. وPHP وPostgreSQL بـlibfaketime
const by = Number(process.env.C1_SHIFT ?? 0) * 1000, Real = Date
globalThis.Date = class Date extends Real {
  constructor(...a) { a.length ? super(...a) : super(Real.now() + by) }
  static now() { return Real.now() + by }
}
