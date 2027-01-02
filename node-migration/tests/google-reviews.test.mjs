// The reviews of Google Business, by the button and by the hourly command: each is written at its hour in Muscat.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { world } from './kit.mjs'

const w = await world({ connections: 4, settings: { GOOGLE_BUSINESS_CLIENT_ID: 'cid', GOOGLE_BUSINESS_CLIENT_SECRET: 'sec', GOOGLE_BUSINESS_REDIRECT: 'http://x/cb' } }); await w.wholePlan()
const me = await w.as('admin_a'), P = '/admin/integrations/google-business'
// Half past nine in the evening at Greenwich is half past one of the next day here; the second carries an offset of its own
const reviews = ['2026-12-30T21:30:00.123456Z', '2026-12-30T21:30:00+02:00'].map((at, i) => ({ reviewId: 'r' + i, reviewer: { displayName: 'زائر' }, starRating: 'FIVE', comment: 'جميل', createTime: at, updateTime: at }))
w.outside.rules = [
  { url: 'oauth2.googleapis.com/token', answer: { json: { access_token: 'at', refresh_token: 'rt', expires_in: 3599, scope: 'https://www.googleapis.com/auth/business.manage openid' } } },
  { url: '/reviews', answer: { json: { reviews, totalReviewCount: 2, averageRating: 5 } } },
  { url: 'locations', answer: { json: { locations: [{ name: 'locations/77', title: 'محل', metadata: { placeId: 'ChIJabcdefghijklmnopqrst' } }] } } },
  { url: '/accounts', answer: { json: { accounts: [{ name: 'accounts/5', accountName: 'x' }] } } },
]
const at = async () => (await w.q('select reviewed_at::text from google_business_reviews order by review_id')).map((r) => r.reviewed_at), HERE = ['2026-12-31 01:30:00', '2026-12-30 23:30:00']
test('by the button, then by the command', async () => {
  const state = new URL((await me.get(P + '/connect')).location).searchParams.get('state'); await me.get(`${P}/callback?state=${state}&code=zz`)
  await me.post(P + '/locations', {}, { headers: { Accept: 'application/json' } }); await me.post(P + '/branches/1', { location: 'locations/77', account: 'accounts/5' })
  await me.post(P + '/branches/1/sync'); assert.deepEqual(await at(), HERE)
  await w.q("update google_business_reviews set reviewed_at = '2020-01-01'"); const r = await w.command('2027-01-02 10:25:00', 'google:sync-reviews'); assert.equal(r.code, 0, r.out); assert.deepEqual(await at(), HERE)
})
