#!/usr/bin/env node
// خطوة بناء: ينسخ node-migration/manifest/routes.json إلى server/manifest/routes.json ليدخل حزمة البناء (metaFiles) فيقرؤه تسجيل المسارات وقت التشغيل.
import { existsSync, mkdirSync, copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
const src = resolve(import.meta.dirname, '../../manifest/routes.json'), dest = resolve(import.meta.dirname, '../manifest/routes.json')
if (!existsSync(src)) { console.error('FAIL prepare-manifest: ' + src + ' غائب'); process.exit(1) }
mkdirSync(resolve(dest, '..'), { recursive: true }); copyFileSync(src, dest); console.log('ok prepare-manifest → server/manifest/routes.json')
