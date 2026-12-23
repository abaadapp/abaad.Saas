// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { R, F } from '../../runtime/index.js'

export class TenantExportGuard {
  static fqcn = 'App\\Support\\TenantExportGuard'
  static get VERIFIED(): any {
    return R.once(this, 'VERIFIED', () => 'tenant_export.business_id')
  }

  static async business(): Promise<any> {
    return await Demo.business(await TenantExportGuard.businessId())
  }

  static async businessId(): Promise<any> {
    let $verified: any
    $verified = await R.call(R.prop(F.request(), 'attributes'), 'get', [TenantExportGuard.VERIFIED])
    return R.t(F.is_int($verified)) ? $verified : await Demo.bid()
  }
}
R.register(TenantExportGuard)
