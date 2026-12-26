/*
|--------------------------------------------------------------------------
| HTTP server entrypoint
|--------------------------------------------------------------------------
|
| The "server.ts" file is the entrypoint for starting the AdonisJS HTTP
| server. Either you can run this file directly or use the "serve"
| command to run this file and monitor file changes
|
*/

await import('reflect-metadata')
const { Ignitor, prettyPrintError } = await import('@adonisjs/core/ignitor')

/**
 * URL to the application root. AdonisJS need it to resolve
 * paths to file and directories for scaffolding commands
 */
const APP_ROOT = new URL('../', import.meta.url)

/**
 * The importer is used to import files in context of the
 * application.
 */
const IMPORTER = (filePath: string) => {
  if (filePath.startsWith('./') || filePath.startsWith('../')) {
    return import(new URL(filePath, APP_ROOT).href)
  }
  return import(filePath)
}

new Ignitor(APP_ROOT, { importer: IMPORTER })
  .tap((app) => {
    app.booting(async () => {
      await import('#start/env')
    })
    // C13: الإيقافُ يُنهي العمليّة. كان ‎terminate‎ يغلق المنفذ وحده، ويُبقيها اتّصالاتُ القاعدة والمتصفّحُ حيّةً (وجدها C12): بعد آخر طلبٍ يُغلقان ثمّ تنتهي،
    // وما علق أكثر من 25 ثانية يُقطع قبل أن يقتله systemd
    app.listen('SIGTERM', async () => {
      setTimeout(() => process.exit(1), 25_000).unref()
      await app.terminate()
      const { shutdown } = await import('#start/shutdown')
      await shutdown()
      process.exit(0)
    })
    app.listenIf(app.managedByPm2, 'SIGINT', () => app.terminate())
  })
  .httpServer()
  .start()
  .catch((error) => {
    process.exitCode = 1
    prettyPrintError(error)
  })
