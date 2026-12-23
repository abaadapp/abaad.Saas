// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class PaperSize {
  static fqcn = "App\\Support\\Document\\PaperSize"
  static get PRESETS(): any { return R.once(this, 'PRESETS', () => R.m([PaperSize.A4, R.m(["kind", "sheet"], ["width", 210], ["height", 297], ["top", 14], ["side", 13], ["bottom", 20], ["footer", 6])], [PaperSize.A5, R.m(["kind", "sheet"], ["width", 148], ["height", 210], ["top", 10], ["side", 10], ["bottom", 15], ["footer", 5])], [PaperSize.T80, R.m(["kind", "strip"], ["width", 80], ["height", null], ["top", 3], ["side", 3], ["bottom", 2], ["footer", 0])], [PaperSize.T58, R.m(["kind", "strip"], ["width", 58], ["height", null], ["top", 3], ["side", 2], ["bottom", 2], ["footer", 0])])) }
  static get DEFAULT(): any { return R.once(this, 'DEFAULT', () => PaperSize.A4) }
  static get A4(): any { return R.once(this, 'A4', () => "A4") }
  static get A5(): any { return R.once(this, 'A5', () => "A5") }
  static get T80(): any { return R.once(this, 'T80', () => "80mm") }
  static get T58(): any { return R.once(this, 'T58', () => "58mm") }

  static of($key: any): any {
if ($key != null) $key = R.s($key); 
return (R.at(PaperSize.PRESETS, ($key ?? "")) ?? R.at(PaperSize.PRESETS, PaperSize.DEFAULT));
  }

  static sheets(): any {

return F.array_values(F.array_keys(F.array_filter(PaperSize.PRESETS, (($p: any): any => (R.at($p, "kind") === "sheet")))));
  }

  static strips(): any {

return F.array_values(F.array_keys(F.array_filter(PaperSize.PRESETS, (($p: any): any => (R.at($p, "kind") === "strip")))));
  }
}
R.register(PaperSize)
