<?php
// C9 — موقعٌ مبنيٌّ للمتجر 1 من باب البنّاء نفسه: نشرتان ثمّ تعديلٌ لم يُنشر؛ وموسمٌ ساري، وصورٌ لها نسخٌ مصغَّرة، ونطاقٌ خاصّ للمتجر 1
use App\Models\{Business as BizS, Category as CatS, Product as PS, Season, Website, WebsiteDomain, WebsiteSection};
use App\Support\Website\{Builder as BuilderS, Domains as DomS, Publisher as PubS};
use App\Support\MarketingSettings as MS5;
use Illuminate\Support\Facades\Storage;
BizS::whereKey(1)->update(['site_slug' => 'shop-a', 'phone' => '99887766', 'email' => 'shop@example.test', 'address' => 'شارع 1', 'city' => 'صحار']);
MS5::save(1, 'website', ['store_about' => 'نبذةُ المتجر أ', 'store_headline' => 'ورودٌ كلّ يوم', 'store_instagram' => '@shop.a']);
$catS = CatS::create(['business_id' => 1, 'name' => 'ورود الموقع', 'name_en' => 'Site roses', 'icon' => 'flower', 'color' => '#ff0000']); $id['sc'] = $catS->id;
// صورٌ حقيقيّة صغيرة: أصلٌ PNG ونسخُه (تُكتب في قرص المرجع مرّةً، وأسماؤها ثابتة)
$png = function (string $path, int $w, int $h, string $fmt = 'png') { if (Storage::disk('public')->exists($path)) return; $im = imagecreatetruecolor($w, $h); imagefill($im, 0, 0, imagecolorallocate($im, 200, 80, 90)); ob_start(); $fmt === 'png' ? imagepng($im) : imagewebp($im); Storage::disk('public')->put($path, ob_get_clean()); };
$png('products/c9/a.png', 900, 700); $png('products/c9/a.png.w1600.webp', 900, 700, 'webp'); $png('products/c9/a.png.w640.webp', 640, 498, 'webp'); $png('products/c9/b.png', 300, 200); $png('website/1/hero.png', 1400, 800); $png('website/1/hero.png.w2560.webp', 1400, 800, 'webp'); $png('website/5/a.jpg', 800, 600); $png('website/5/a.jpg.w640.webp', 640, 480, 'webp'); $png('website/5/tall.png', 1300, 2600); $png('website/5/tall.png.w640.webp', 320, 640, 'webp'); $png('website/5/tall.png.w1280.webp', 640, 1280, 'webp'); $png('website/5/tall.png.w2560.webp', 1280, 2560, 'webp');
foreach ([['وردة الموقع', 'Site rose', 10.5, 15, 4, 'products/c9/a.png'], ['باقة الموقع', null, 25, 0, 0, 'products/c9/b.png'], ['بلا صورة', 'No image', 3.125, 0, 9, null], ['خدمة', 'Service', 5, 33.33, 0, 'https://picsum.photos/seed/x/400/400']] as $k => [$n, $e, $price, $disc, $qty, $img])
    $id["wp$k"] = PS::create(['business_id' => 1, 'category_id' => $catS->id, 'name' => $n, 'name_en' => $e, 'price' => $price, 'discount' => $disc, 'quantity' => $qty, 'image' => $img, 'active' => true, 'published' => true, 'tracks_stock' => $k !== 3, 'description' => "وصف $n\nسطر", 'description_en' => $k ? null : 'Rose description', 'description_web_enabled' => $k !== 2])->id;
$season = Season::create(['business_id' => 1, 'name' => 'موسم الاختبار', 'starts_at' => now()->subDays(5)->toDateString(), 'ends_at' => now()->addDays(20)->toDateString(), 'active' => true, 'show_on_website' => true]);
$season->products()->attach([$id['wp0'], $id['wp1']]);
App\Models\OrderItem::create(['order_id' => $order->id, 'product_id' => $id['wp0'], 'name' => 'وردة الموقع', 'quantity' => 3, 'price' => 10.5, 'total' => 31.5]);
app()->setLocale('ar');
$site = BuilderS::create(BizS::find(1), 'store', 'atelier', $user('admin_a')->id);
$hero = WebsiteSection::where('website_id', $site->id)->where('type', 'hero')->first(); $hero->update(['data' => ['image' => '/storage/website/1/hero.png'] + $hero->data]);
$id['w'] = $site->id; $id['wv1'] = PubS::publish($site->fresh(), $user('admin_a')->id, 'الأولى')->id;
$site->fresh()->update(['name' => 'موقع أ']); $site->fresh()->touchDraft(); $id['wv2'] = PubS::publish($site->fresh(), $user('admin_a')->id)->id; $site->fresh()->touchDraft();
foreach ($site->fresh()->pages as $p) $id['page_'.$p->key] = $p->id;
foreach (WebsiteSection::where('website_id', $site->id)->get() as $s) $id['sec_'.$s->type] ??= $s->id;
DomS::attach(BizS::find(1), 'shop.example.com');
