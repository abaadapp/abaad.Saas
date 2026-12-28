// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class ChannelAutomation extends R.Model {
  static fqcn = "App\\Models\\ChannelAutomation"
  static meta = {"table":"channel_automations","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","keywords":"array","excluded":"array","buttons":"array","posts":"array","public_replies":"array","accounts":"array","cooldown_minutes":"integer","published_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\ChannelAutomation","foreign":"channel_automation_id","fillable":[],"with":[],"appends":[],"events":false}
  static get PUBLISHED(): any { return R.once(this, 'PUBLISHED', () => "published") }
  static get PAUSED(): any { return R.once(this, 'PAUSED', () => "paused") }
  static get DRAFT(): any { return R.once(this, 'DRAFT', () => "draft") }
}
R.register(ChannelAutomation)
