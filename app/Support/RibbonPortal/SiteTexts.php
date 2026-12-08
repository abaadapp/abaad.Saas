<?php

namespace App\Support\RibbonPortal;

use ArrayAccess;
use LogicException;

/**
 * نصوصُ الصفحة حين تُرسم البوابةُ داخل واجهة المتجر.
 *
 * قالبُ المتجر يقرأ نصوصَه مصفوفةً (`$t['cart']` — `Store\RibbonTexts`)، وصفحاتُ البوابة
 * تسألها بدالّة (`$t('title')` — `RibbonPortal\Texts::say`). والاسمُ في القالبين واحد،
 * فهذا الصنفُ يجيب الاثنين: بالمفتاح نصُّ المتجر، وبالنداء نصُّ البوابة. ولا يُكتب فيه.
 *
 * @implements ArrayAccess<string, mixed>
 */
final class SiteTexts implements ArrayAccess
{
    /** @param  array<string, mixed>  $store */
    public function __construct(private readonly array $store, private readonly string $lang) {}

    /** @param  array<string, scalar>  $with */
    public function __invoke(string $key, array $with = []): string
    {
        return Texts::say($this->lang, $key, $with);
    }

    /** @return array<string, mixed> نصوصُ المتجر كما هي — لمن يحتاج المصفوفة */
    public function store(): array
    {
        return $this->store;
    }

    public function offsetExists(mixed $offset): bool
    {
        return isset($this->store[$offset]);
    }

    public function offsetGet(mixed $offset): mixed
    {
        return $this->store[$offset] ?? null;
    }

    public function offsetSet(mixed $offset, mixed $value): void
    {
        throw new LogicException('SiteTexts is read-only');
    }

    public function offsetUnset(mixed $offset): void
    {
        throw new LogicException('SiteTexts is read-only');
    }
}
