// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { PlatformDocument } from './PlatformDocument.js'
import { PlatformDocuments } from './PlatformDocuments.js'
import { R } from '../../render/runtime.js'

export class DocumentController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\SuperAdmin\\DocumentController'

  async pdf($id: any): Promise<any> {
    $id = R.int($id)
    return await PlatformDocuments.paper(await PlatformDocument.query().findOrFail($id))
  }
}
R.register(DocumentController)
