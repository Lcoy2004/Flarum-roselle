/*
 * 话题页顶部阅读进度条：固定在页头下方的一条细线，随滚动
 * 从 0 长到 100%（只改 transform，不触发重排）。离开话题页、
 * 或回到顶部时隐藏；系统开启「减少动态效果」时同样可用，
 * 因为它跟随滚动而不是自动播放。
 */
import app from 'flarum/forum/app';
import DiscussionPage from 'flarum/forum/components/DiscussionPage';
import Page from 'flarum/common/components/Page';
import { extend } from 'flarum/common/extend';

export default function installReadingProgress(): void {
  const bar = document.createElement('div');
  bar.className = 'LcoyReadingProgress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);

  let frame = 0;
  let visible = false;
  let lastProgress = -1;

  const measure = () => {
    frame = 0;

    const isTopic = !!app.current?.matches?.(DiscussionPage);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const progress = isTopic && max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;

    if (progress !== lastProgress) {
      lastProgress = progress;
      bar.style.transform = `scaleX(${progress})`;
    }

    const next = isTopic && progress > 0.005;

    if (next !== visible) {
      visible = next;
      bar.classList.toggle('is-visible', next);
    }
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(measure);
  };

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });

  // 切换页面后立即重算：离开话题页时收起进度条。
  extend(Page.prototype, 'oncreate', schedule);

  schedule();
}
