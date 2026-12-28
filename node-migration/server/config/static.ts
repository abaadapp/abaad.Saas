import { defineConfig } from '@adonisjs/static'

/**
 * Configuration options to tweak the static files middleware.
 * The complete set of options are documented on the
 * official documentation website.
 *
 * https://docs.adonisjs.com/guides/basics/static-file-server
 */
const staticServerConfig = defineConfig({
  /**
   * Enable or disable static file serving middleware.
   */
  enabled: true,

  /**
   * URL paths to look up in the "public" directory. Any other request
   * skips the filesystem and goes to your routes. Add the path of each
   * file or folder that you put in the "public" directory.
   */
  prefixes: ['/assets', '/favicon.ico', '/robots.txt', '/brand', '/fonts'],

  /**
   * Generate ETag headers for client/proxy caching.
   */
  etag: true,

  /**
   * Include Last-Modified headers for conditional requests.
   */
  lastModified: true,

  /**
   * Policy for files starting with a dot.
   */
  dotFiles: 'ignore',

  /** ملفّاتُ Vite أسماؤها ببصمتها فلا تتبدّل: لا تُسأل من جديدٍ مع كلّ فتح (وnginx يقدّمها قبل Node: deploy/production/nginx/switch.sh) */
  headers: (path) => (/[\\/]assets[\\/][^\\/]+-[\w-]{8}\.\w+$/.test(path) ? { 'Cache-Control': 'public, max-age=31536000, immutable' } : {}) as Record<string, string>,
})

export default staticServerConfig
