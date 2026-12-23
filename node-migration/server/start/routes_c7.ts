/** C7 — مساراتُ الماليّة والبنك والرواتب. يلزمه في start/routes.ts سطرُ الاستيراد (PROGRESS-C7 §8؛ c7/hooks.py في نسخة الاختبار) */
import config from '@adonisjs/core/services/config'
import { registeredFromManifest, registerFromManifest } from '../app/manifest/register.js'

const C = () => import('../app/finance/controller.js')
const ROUTES: Parameters<typeof registerFromManifest>[0] = {
  'admin.finance.index': [C, 'banksIndex'],
  'admin.finance.banks.store': [C, 'banksStore'],
  'admin.finance.banks.update': [C, 'banksUpdate'],
  'admin.finance.banks.primary': [C, 'banksPrimary'],
  'admin.finance.banks.destroy': [C, 'banksDestroy'],
  'admin.finance.statement': [C, 'statement'],

  'admin.finance.chart': [C, 'chartIndex'],
  'admin.finance.chart.store': [C, 'chartStore'],
  'admin.finance.chart.update': [C, 'chartUpdate'],
  'admin.finance.chart.toggle': [C, 'chartToggle'],
  'admin.finance.chart.destroy': [C, 'chartDestroy'],

  'admin.finance.journal': [C, 'journalIndex'],
  'admin.finance.journal.store': [C, 'journalStore'],
  'admin.finance.journal.reverse': [C, 'journalReverse'],

  'admin.finance.assets': [C, 'assetsIndex'],
  'admin.finance.assets.store': [C, 'assetsStore'],
  'admin.finance.assets.categories.destroy': [C, 'assetsHideCategory'],
  'admin.finance.assets.depreciate': [C, 'assetsDepreciate'],
  'admin.finance.assets.dispose': [C, 'assetsDispose'],
  'admin.finance.assets.destroy': [C, 'assetsDestroy'],

  'admin.finance.balanceSheet': [C, 'balanceSheet'],
}
registerFromManifest(ROUTES)

// جسمُ multipart يقرؤه محرّكُ التحقّق كما تقرؤه PHP، فلا يسبقه إليه قارئُ الإطار
const manual = config.get<string[]>('bodyparser.multipart.processManually')
for (const { pattern, method, name } of registeredFromManifest())
  if (method !== 'GET' && name in ROUTES) manual.push(pattern)
