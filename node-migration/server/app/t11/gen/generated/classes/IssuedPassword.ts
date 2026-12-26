// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, Crypt } from '../../runtime/index.js'

export class IssuedPassword {
  static fqcn = "App\\Support\\IssuedPassword"
  static get FLASH(): any { return R.once(this, 'FLASH', () => "issued_password") }

  static open($sealed: any): any {

if (!F.is_string($sealed)) {
return null;
}
try {
return Crypt.decryptString($sealed);
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Contracts\\Encryption\\DecryptException")) {
return null;
} else throw err
}
  }
}
R.register(IssuedPassword)
