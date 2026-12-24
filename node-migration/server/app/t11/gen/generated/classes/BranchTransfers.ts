// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Permissions } from './Permissions.js'
import { R } from '../../runtime/index.js'

export class BranchTransfers {
  static fqcn = "App\\Support\\BranchTransfers"

  static async covers($user: any, ...$branchIds$: any[]): Promise<any> {
let $id: any; let $branchIds: any = (R.l as any)(...$branchIds$); 
if (R.t(Permissions.isOwner($user))) {
return true;
}
L1: for (const [, v1] of R.each($branchIds)) {
$id = v1;
if ((R.t($id) && R.t((await R.call($user, "worksAt", [$id]))))) {
return true;
}
}
return false;
  }
}
R.register(BranchTransfers)
