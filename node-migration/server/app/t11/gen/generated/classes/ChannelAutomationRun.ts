// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class ChannelAutomationRun extends R.Model {
  static fqcn = "App\\Models\\ChannelAutomationRun"
  static meta = {"table":"channel_automation_runs","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at",null],"casts":{"id":"int"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\ChannelAutomationRun","foreign":"channel_automation_run_id","fillable":[],"with":[],"appends":[],"events":false}
  static get SENT(): any { return R.once(this, 'SENT', () => "sent") }
  static get FAILED(): any { return R.once(this, 'FAILED', () => "failed") }
  static get SKIPPED(): any { return R.once(this, 'SKIPPED', () => "skipped") }
}
R.register(ChannelAutomationRun)
