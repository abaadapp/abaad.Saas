// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Version {
  static fqcn = 'App\\Support\\Document\\Version'
  static get KNOWN(): any {
    return R.once(this, 'KNOWN', () => R.m(['abaad-modern-v1', 'documents.v1']))
  }
  static get CURRENT(): any {
    return R.once(this, 'CURRENT', () => 'abaad-modern-v1')
  }

  static views($version: any): any {
    if ($version != null) $version = R.s($version)
    return R.at(Version.KNOWN, $version ?? '') ?? R.at(Version.KNOWN, Version.CURRENT)
  }
}
R.register(Version)
