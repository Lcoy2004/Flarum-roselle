/*
 * `motion/` 各模块共享的动效工具。
 */

/** 要求减少动画的人会立即看到一切（Discourse 会将时长归零）。 */
export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/**
 * 手机（< 768px）：那里的菜单是底部面板，触摸也没有悬停。
 * 结果按断点缓存：列表每一行在每次重绘时都会问一次，
 * 长列表里就是几十次 matchMedia；缓存后只在断点真正变化时更新。
 */
const PHONE_QUERY = '(max-width: 767.98px)';
let phoneMatches: boolean | null = null;

export function isPhone(): boolean {
  if (phoneMatches === null) {
    const query = window.matchMedia?.(PHONE_QUERY);

    if (!query) return false;

    phoneMatches = query.matches;
    query.addEventListener?.('change', (event) => (phoneMatches = event.matches));
  }

  return phoneMatches;
}
