import { defineConfig } from '@adonisjs/inertia'

const inertiaConfig = defineConfig({
  /** كما في config/inertia.php في أبعاد: history.encrypt = true */
  encryptHistory: true,

  /**
   * Server-side rendering options.
   */
  ssr: {
    /**
     * Toggle SSR mode for Inertia pages.
     */
    enabled: false,

    /**
     * Entry file used by the SSR server build.
     */
    entrypoint: 'inertia/ssr.tsx',
  },
})

export default inertiaConfig
