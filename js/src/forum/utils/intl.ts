/*
 * Intl 构造器缓存。
 *
 * `new Intl.NumberFormat` / `Intl.DateTimeFormat` 的构造比格式化本身贵得多，
 * 而讨论列表的浏览数和帖子正文里的本地日期会在每次重绘时反复格式化。
 * 这里按「语言 + 选项」缓存实例，让高频渲染路径只构造一次。
 */

const dateFormats = new Map<string, Intl.DateTimeFormat>();
const numberFormats = new Map<string, Intl.NumberFormat>();

function keyOf(locale: string | null | undefined, options: object): string {
  return `${locale || ''}|${JSON.stringify(options)}`;
}

export function cachedDateTimeFormat(locale: string | null | undefined, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = keyOf(locale, options);
  let formatter = dateFormats.get(key);

  if (!formatter) {
    try {
      formatter = new Intl.DateTimeFormat(locale || undefined, options);
    } catch {
      // 浏览器不认识的语言代码：使用系统格式。
      formatter = new Intl.DateTimeFormat(undefined, options);
    }

    dateFormats.set(key, formatter);
  }

  return formatter;
}

export function cachedNumberFormat(locale: string | null | undefined, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = keyOf(locale, options);
  let formatter = numberFormats.get(key);

  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat(locale || undefined, options);
    } catch {
      formatter = new Intl.NumberFormat(undefined, options);
    }

    numberFormats.set(key, formatter);
  }

  return formatter;
}
