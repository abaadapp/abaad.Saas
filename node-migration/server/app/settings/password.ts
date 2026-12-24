/** C4 — ‎Hash::make / Hash::check‎: ‏bcrypt بكلفة ‎BCRYPT_ROUNDS=12 */
import { compare, hash } from 'bcryptjs'

/** PHP يكتب ‎$2y$‎ وحدها؛ والخوارزميّةُ هي ‎$2b$‎ نفسها */
export async function hashPassword(plain: string): Promise<string> {
  const made = await hash(plain, 12)
  return made.replace(/^\$2[ab]\$/, '$2y$')
}
export async function checkPassword(plain: string, hashed: string): Promise<boolean> {
  return hashed.startsWith('$2') && (await compare(plain, hashed.replace(/^\$2y\$/, '$2b$')))
}
