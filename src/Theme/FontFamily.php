<?php

declare(strict_types=1);

namespace Lcoy\Roselle\Theme;

/**
 * 主题的字体族，以 `@config-lcoy-font` 传给 LESS。
 *
 * 默认 inherit：不覆盖站点 / 自定义 CSS 的字体，主题完全不强制排版。
 * 管理员显式选择 Inter、Plus Jakarta Sans 或系统字体时，才在 body 上
 * 输出对应的 font-family。LESS 通过在 mixin（less/common/tokens.less）
 * 中匹配标识符来选择字体栈，因此只有已知的标识符能通过。
 */
final class FontFamily
{
    // 新键：旧键 `lcoy.font` 曾强制覆盖字体，不再读取；默认跟随站点。
    public const SETTING = 'lcoy.font_family';

    public const INHERIT = 'inherit';

    public const INTER = 'inter';

    public const JAKARTA = 'jakarta';

    public const SYSTEM = 'system';

    private const KNOWN_FAMILIES = [self::INHERIT, self::INTER, self::JAKARTA, self::SYSTEM];

    public function __invoke(mixed $value): string
    {
        return in_array($value, self::KNOWN_FAMILIES, true) ? $value : self::INHERIT;
    }
}
