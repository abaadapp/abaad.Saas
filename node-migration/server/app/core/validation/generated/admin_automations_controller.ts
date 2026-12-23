/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { automationButtonUrl, automationImage } from '../app_rules.js'
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\AutomationsController@status#1 — app/Http/Controllers/Admin/AutomationsController.php:89 */
export const status = (): RuleSet => ({
  rules: {
    status: ['required', 'in:"published","paused"'],
  },
})

/** Admin\AutomationsController@validated#1 — app/Http/Controllers/Admin/AutomationsController.php:119
 * في المصدر: $this->channel، $request->input، ChannelAutomations::maxButtons، $business->id */
export const validated = (p: { context: 'instagram-comment' | 'instagram' | 'whatsapp'; bid: Id }): RuleSet => {
  switch (p.context) {
    case 'instagram-comment': return {
      rules: {
        name: ['required', 'string', 'max:80'],
        template: ['nullable', 'string', 'max:40'],
        trigger: ['nullable', 'in:"comment","message"'],
        posts: ['nullable', 'array', 'max:20'],
        'posts.*.id': ['required', 'string', 'regex:/^[0-9]{5,40}$/'],
        'posts.*.caption': ['nullable', 'string', 'max:120'],
        public_replies: ['nullable', 'array', 'max:5'],
        'public_replies.*': ['nullable', 'string', 'max:300'],
        match: ['required', 'in:"contains","exact","any"'],
        keywords: ['array', 'max:20'],
        'keywords.*': ['string', 'max:40'],
        excluded: ['nullable', 'array', 'max:20'],
        'excluded.*': ['string', 'max:40'],
        reply_ar: ['nullable', 'string', 'max:900'],
        reply_en: ['nullable', 'string', 'max:900'],
        buttons: ['nullable', 'array', 'max:3'],
        'buttons.*.type': ['required', 'in:"reply","link"'],
        'buttons.*.title': ['required', 'string', 'max:20'],
        'buttons.*.url': ['nullable', 'string', 'max:500', automationButtonUrl],
        attachment: ['prohibited'],
        remove_attachment: ['nullable', 'boolean'],
        product_id: ['nullable', 'integer', `exists:products,id,business_id,"${p.bid}"`],
        cooldown_minutes: ['required', 'integer', 'min:1', 'max:10080'],
        status: ['required', 'in:"draft","published"'],
      },
      attributes: {
        ar: { name: 'اسم الأتمتة', trigger: 'ما يشغّل الأتمتة', posts: 'المنشورات', 'posts.*.id': 'المنشور', 'posts.*.caption': 'المنشور', public_replies: 'الردود العلنية', 'public_replies.*': 'الرد العلني', match: 'طريقة المطابقة', keywords: 'الكلمات', 'keywords.*': 'الكلمة', excluded: 'الكلمات المستثناة', 'excluded.*': 'الكلمة المستثناة', reply_ar: 'نص الرد بالعربية', reply_en: 'نص الرد بالإنجليزية', buttons: 'الأزرار', 'buttons.*.type': 'نوع الزر', 'buttons.*.title': 'عنوان الزر', 'buttons.*.url': 'رابط الزر', attachment: 'المرفق', remove_attachment: 'إزالة المرفق', product_id: 'المنتج', cooldown_minutes: 'مدة الانتظار' },
        en: { name: 'Automation name', trigger: 'Automation trigger', posts: 'Posts', 'posts.*.id': 'Post', 'posts.*.caption': 'Post', public_replies: 'Public replies', 'public_replies.*': 'Public reply', match: 'Match type', keywords: 'Keywords', 'keywords.*': 'Keyword', excluded: 'Excluded words', 'excluded.*': 'Excluded word', reply_ar: 'Reply text in Arabic', reply_en: 'Reply text in English', buttons: 'Buttons', 'buttons.*.type': 'Button type', 'buttons.*.title': 'Button title', 'buttons.*.url': 'Button link', attachment: 'Attachment', remove_attachment: 'Remove attachment', product_id: 'Product', cooldown_minutes: 'Wait time' },
      },
    }
    case 'instagram': return {
      rules: {
        name: ['required', 'string', 'max:80'],
        template: ['nullable', 'string', 'max:40'],
        trigger: ['nullable', 'in:"comment","message"'],
        posts: ['nullable', 'array', 'max:20'],
        'posts.*.id': ['required', 'string', 'regex:/^[0-9]{5,40}$/'],
        'posts.*.caption': ['nullable', 'string', 'max:120'],
        public_replies: ['nullable', 'array', 'max:5'],
        'public_replies.*': ['nullable', 'string', 'max:300'],
        match: ['required', 'in:"contains","exact"'],
        keywords: ['array', 'max:20'],
        'keywords.*': ['string', 'max:40'],
        excluded: ['nullable', 'array', 'max:20'],
        'excluded.*': ['string', 'max:40'],
        reply_ar: ['nullable', 'string', 'max:900'],
        reply_en: ['nullable', 'string', 'max:900'],
        buttons: ['nullable', 'array', 'max:3'],
        'buttons.*.type': ['required', 'in:"reply","link"'],
        'buttons.*.title': ['required', 'string', 'max:20'],
        'buttons.*.url': ['nullable', 'string', 'max:500', automationButtonUrl],
        attachment: ['prohibited'],
        remove_attachment: ['nullable', 'boolean'],
        product_id: ['nullable', 'integer', `exists:products,id,business_id,"${p.bid}"`],
        cooldown_minutes: ['required', 'integer', 'min:1', 'max:10080'],
        status: ['required', 'in:"draft","published"'],
      },
      attributes: {
        ar: { name: 'اسم الأتمتة', trigger: 'ما يشغّل الأتمتة', posts: 'المنشورات', 'posts.*.id': 'المنشور', 'posts.*.caption': 'المنشور', public_replies: 'الردود العلنية', 'public_replies.*': 'الرد العلني', match: 'طريقة المطابقة', keywords: 'الكلمات', 'keywords.*': 'الكلمة', excluded: 'الكلمات المستثناة', 'excluded.*': 'الكلمة المستثناة', reply_ar: 'نص الرد بالعربية', reply_en: 'نص الرد بالإنجليزية', buttons: 'الأزرار', 'buttons.*.type': 'نوع الزر', 'buttons.*.title': 'عنوان الزر', 'buttons.*.url': 'رابط الزر', attachment: 'المرفق', remove_attachment: 'إزالة المرفق', product_id: 'المنتج', cooldown_minutes: 'مدة الانتظار' },
        en: { name: 'Automation name', trigger: 'Automation trigger', posts: 'Posts', 'posts.*.id': 'Post', 'posts.*.caption': 'Post', public_replies: 'Public replies', 'public_replies.*': 'Public reply', match: 'Match type', keywords: 'Keywords', 'keywords.*': 'Keyword', excluded: 'Excluded words', 'excluded.*': 'Excluded word', reply_ar: 'Reply text in Arabic', reply_en: 'Reply text in English', buttons: 'Buttons', 'buttons.*.type': 'Button type', 'buttons.*.title': 'Button title', 'buttons.*.url': 'Button link', attachment: 'Attachment', remove_attachment: 'Remove attachment', product_id: 'Product', cooldown_minutes: 'Wait time' },
      },
    }
    case 'whatsapp': return {
      rules: {
        name: ['required', 'string', 'max:80'],
        template: ['nullable', 'string', 'max:40'],
        trigger: ['nullable', 'in:"keyword"'],
        posts: ['nullable', 'array', 'max:20'],
        'posts.*.id': ['required', 'string', 'regex:/^[0-9]{5,40}$/'],
        'posts.*.caption': ['nullable', 'string', 'max:120'],
        public_replies: ['nullable', 'array', 'max:5'],
        'public_replies.*': ['nullable', 'string', 'max:300'],
        match: ['required', 'in:"contains","exact"'],
        keywords: ['array', 'max:20'],
        'keywords.*': ['string', 'max:40'],
        excluded: ['nullable', 'array', 'max:20'],
        'excluded.*': ['string', 'max:40'],
        reply_ar: ['nullable', 'string', 'max:900'],
        reply_en: ['nullable', 'string', 'max:900'],
        buttons: ['nullable', 'array', 'max:10'],
        'buttons.*.type': ['required', 'in:"reply","link"'],
        'buttons.*.title': ['required', 'string', 'max:20'],
        'buttons.*.url': ['nullable', 'string', 'max:500', automationButtonUrl],
        attachment: ['nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:10240', automationImage],
        remove_attachment: ['nullable', 'boolean'],
        product_id: ['nullable', 'integer', `exists:products,id,business_id,"${p.bid}"`],
        cooldown_minutes: ['required', 'integer', 'min:1', 'max:10080'],
        status: ['required', 'in:"draft","published"'],
      },
      attributes: {
        ar: { name: 'اسم الأتمتة', trigger: 'ما يشغّل الأتمتة', posts: 'المنشورات', 'posts.*.id': 'المنشور', 'posts.*.caption': 'المنشور', public_replies: 'الردود العلنية', 'public_replies.*': 'الرد العلني', match: 'طريقة المطابقة', keywords: 'الكلمات', 'keywords.*': 'الكلمة', excluded: 'الكلمات المستثناة', 'excluded.*': 'الكلمة المستثناة', reply_ar: 'نص الرد بالعربية', reply_en: 'نص الرد بالإنجليزية', buttons: 'الأزرار', 'buttons.*.type': 'نوع الزر', 'buttons.*.title': 'عنوان الزر', 'buttons.*.url': 'رابط الزر', attachment: 'المرفق', remove_attachment: 'إزالة المرفق', product_id: 'المنتج', cooldown_minutes: 'مدة الانتظار' },
        en: { name: 'Automation name', trigger: 'Automation trigger', posts: 'Posts', 'posts.*.id': 'Post', 'posts.*.caption': 'Post', public_replies: 'Public replies', 'public_replies.*': 'Public reply', match: 'Match type', keywords: 'Keywords', 'keywords.*': 'Keyword', excluded: 'Excluded words', 'excluded.*': 'Excluded word', reply_ar: 'Reply text in Arabic', reply_en: 'Reply text in English', buttons: 'Buttons', 'buttons.*.type': 'Button type', 'buttons.*.title': 'Button title', 'buttons.*.url': 'Button link', attachment: 'Attachment', remove_attachment: 'Remove attachment', product_id: 'Product', cooldown_minutes: 'Wait time' },
      },
    }
  }
}
