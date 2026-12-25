// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { JournalEntry } from './JournalEntry.js'
import { Period } from './Period.js'
import { R } from '../../runtime/index.js'

export class BusinessArchive extends R.Model {
  static fqcn = "App\\Models\\BusinessArchive"
  static meta = {"table":"business_archives","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","period_start":"date","period_end":"date","file_size":"integer","archive_version":"integer","started_at":"datetime","completed_at":"datetime","expires_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\BusinessArchive","foreign":"business_archive_id","fillable":[],"with":[],"appends":[],"events":false}
  static get READY(): any { return R.once(this, 'READY', () => "جاهز") }
  static get FAILED(): any { return R.once(this, 'FAILED', () => "فشل") }
  static get PENDING(): any { return R.once(this, 'PENDING', () => "بانتظار") }
  static get PROCESSING(): any { return R.once(this, 'PROCESSING', () => "قيد الإنشاء") }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  async changedSinceBuilt(): Promise<any> {

if ((((!R.same(R.prop(this, "status"), BusinessArchive.READY) || !R.t(R.prop(this, "completed_at"))) || !R.t(R.prop(this, "period_start"))) || !R.t(R.prop(this, "period_end")))) {
return false;
}
return (await R.call(R.call(R.call(JournalEntry.query().where("business_id", R.prop(this, "business_id")), "whereBetween", ["entry_date", R.l(R.call(R.call(R.prop(this, "period_start"), "copy", []), "startOfDay", []), R.call(R.call(R.prop(this, "period_end"), "copy", []), "endOfDay", []))]), "where", ["created_at", ">", R.prop(this, "completed_at")]), "exists", []));
  }

  downloadable(): any {

return ((R.same(R.prop(this, "status"), BusinessArchive.READY) && (R.prop(this, "storage_path") != null)) && !R.t(R.call(this, "hasExpired", [])));
  }

  hasExpired(): any {

return ((R.prop(this, "expires_at") != null) && R.t(R.call(R.prop(this, "expires_at"), "isPast", [])));
  }

  isWeekly(): any {

return R.same(R.prop(this, "archive_type"), Period.WEEKLY);
  }

  period(): any {

return Period.stored(R.s(R.prop(this, "archive_type")), R.prop(this, "period_start"));
  }

  periodKey(): any {

return R.call(R.call(this, "period", []), "key", []);
  }

  async periodLabel(): Promise<any> {

return (await R.call(R.call(this, "period", []), "label", []));
  }
}
R.register(BusinessArchive)
