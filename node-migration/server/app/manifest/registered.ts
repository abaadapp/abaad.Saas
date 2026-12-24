/** ما سُجّل من المانيفست. وحدَه بلا موجّه Adonis: يقرؤه حارسُ المعدّل، ومن ورائه مهامُّ الطابور التي تعمل خارج خادم الويب */
export type Registered = { name: string; method: string; pattern: string; laravelMiddleware: string[]; nodeEquivalent: Record<string, string> }
export const audit: Registered[] = []
export const registeredFromManifest = () => audit.slice()
