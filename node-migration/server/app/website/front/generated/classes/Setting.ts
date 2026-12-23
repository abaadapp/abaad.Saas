// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { MarketingSettings } from './MarketingSettings.js'
import { R } from '../../runtime/index.js'

export class Setting extends R.Model {
  static fqcn = "App\\Models\\Setting"
  static meta = {"table":"settings","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\Setting","foreign":"setting_id","fillable":[],"with":[],"appends":[],"events":true}

  static boot$() {
let $forget: any; 
$forget = (($s: any): any => MarketingSettings.forget(R.int(R.prop($s, "business_id"))));
R.on(this, 'saved', $forget);
R.on(this, 'deleted', $forget);
  }
}
R.register(Setting)
