// C9 — ردودُ Google الاصطناعيّة
export const PLACE = { id: 'x', displayName: { text: 'ورد التجربة' }, rating: 4.25, userRatingCount: 31, googleMapsUri: 'https://maps.google.com/?cid=9', reviews: [
  { name: 'places/x/reviews/1', authorAttribution: { displayName: 'سعيد', photoUri: 'https://img.example.test/1.png' }, rating: 5, text: { text: '  ممتاز  ' }, relativePublishTimeDescription: 'قبل يومين', publishTime: '2026-12-01T10:00:00Z' },
  { rating: 3, originalText: { text: 'okay' } }, {}] }
export const HTML = (title, desc, more = '') => `<!doctype html><html lang="ar"><head><title>${title}</title><meta name="description" content="${desc}"><meta name="viewport" content="width=device-width">${more}</head><body>x</body></html>`
export const GOOGLE = [
  { url: 'places.googleapis.com/v1/places:searchText', json: { places: [PLACE, { displayName: { text: 'بلا معرّف' } }, { id: 'y' }] } },
  { url: 'places.googleapis.com/v1/places/', json: PLACE },
  { url: 'oauth2.googleapis.com/token', json: { access_token: 'new-access', expires_in: 3600, refresh_token: 'new-refresh', scope: 'openid https://www.googleapis.com/auth/business.manage', email: 'new@example.test' } },
  { url: 'oauth2.googleapis.com/revoke', json: {} },
  { url: 'mybusinessaccountmanagement.googleapis.com/v1/accounts', json: { accounts: [{ name: 'accounts/1', accountName: 'حسابي' }, { name: '' }, { name: 'accounts/2' }] } },
  { url: 'accounts/1/locations', json: { locations: [{ name: 'locations/11', title: 'الفرع', storefrontAddress: { addressLines: ['شارع 1', '', 'حي 2'], locality: 'مسقط' }, metadata: { placeId: 'ChIJc9placeAAAAAAAAAAAA1' } }, { name: 'locations/12', storefrontAddress: { locality: 'صحار' } }, { title: 'بلا اسم' }] } },
  { url: 'accounts/2/locations', json: {} },
  { url: '/reviews', method: 'GET', json: { totalReviewCount: 3, reviews: [
    { reviewId: 'rev-g1', starRating: 'FOUR', comment: 'تبدّل', reviewer: { displayName: 'كاتب جديد', profilePhotoUrl: 'https://img.example.test/2.png' }, createTime: '2026-12-01T10:00:00.123456Z', updateTime: '2026-12-02T10:00:00+04:00', reviewReply: { comment: 'شكرًا', updateTime: '2026-12-03T00:00:00Z' } },
    { name: 'accounts/1/locations/11/reviews/n1', starRating: 'FIVE', createTime: '2026-12-05T23:30:00Z' }, { reviewId: 'rev-g5', starRating: 'ONE' }] } },
  { url: '/reply', method: 'PUT', json: { comment: 'ردّ كما حفظته Google', updateTime: '2026-12-20T08:00:00Z' } },
]
