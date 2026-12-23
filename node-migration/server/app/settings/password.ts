/** C4 — ‎Hash::make / Hash::check‎ (bcrypt، ‏BCRYPT_ROUNDS=12). الحزمةُ bcryptjs تُضاف إلى server/package.json (PROGRESS-C4 §8) */
type Bcrypt = {
  hash(s: string, rounds: number): Promise<string>
  compare(s: string, h: string): Promise<boolean>
}
const PACKAGE = 'bcryptjs'
let loaded: Promise<Bcrypt> | null = null
const bcrypt = () => (loaded ??= import(PACKAGE))

/** PHP يكتب ‎$2y$‎ وحدها؛ والخوارزميّةُ هي ‎$2b$‎ نفسها */
export async function hashPassword(plain: string): Promise<string> {
  const { hash } = await bcrypt()
  const made = await hash(plain, 12)
  return made.replace(/^\$2[ab]\$/, '$2y$')
}
export async function checkPassword(plain: string, hash: string): Promise<boolean> {
  if (!hash.startsWith('$2')) return false
  const { compare } = await bcrypt()
  return compare(plain, hash.replace(/^\$2y\$/, '$2b$'))
}
