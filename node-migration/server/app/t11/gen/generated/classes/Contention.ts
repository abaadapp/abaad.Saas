// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, DB, LogicException } from '../../runtime/index.js'

export class Contention {
  static fqcn = "App\\Support\\Contention"

  static async attempt($write: any): Promise<any> {

try {
return (await DB.transaction($write, 1));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Database\\UniqueConstraintViolationException")) {
return null;
} else throw err
}
  }

  static async attemptOr($write: any, $collided: any): Promise<any> {
let $e: any; 
try {
return (await DB.transaction($write, 1));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Database\\UniqueConstraintViolationException")) {
$e = err;
return (await R.fn($collided)($e));
} else throw err
}
  }

  static async retry($write: any, $times: any = 5): Promise<any> {
let $attempt: any, $e: any; $times = R.int($times); 
L1: for (($attempt = 1); (R.cmp($attempt, $times) <= 0); (($attempt = R.num($attempt) + 1) - 1)) {
try {
return (await DB.transaction($write, 1));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Database\\UniqueConstraintViolationException")) {
$e = err;
if (R.same($attempt, $times)) {
R.raise($e);
}
} else throw err
}
}
R.raise(new LogicException("unreachable"));
  }
}
R.register(Contention)
