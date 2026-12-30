/*
 * 列表的无限滚动，与 Discourse 相同：当列表底部接近屏幕时，
 * 下一页会自动加载。核心的 "加载更多" 按钮仍然保留 —— 它是
 * 没有 IntersectionObserver 时显示的内容，也是键盘可以触达的内容。
 */
import { extend, override } from 'flarum/common/extend';
import DiscussionList from 'flarum/forum/components/DiscussionList';
import DiscussionListState from 'flarum/forum/states/DiscussionListState';

import { forumBool } from '../utils/settings';
import { prefersReducedMotion } from '../motion/motionUtils';

interface Watched {
  lcoyObserver?: IntersectionObserver;
  lcoyTarget?: Element | null;
}

interface RevealState extends DiscussionListState {
  lcoySeenIds?: Set<string>;
  lcoyRevealPending?: boolean;
}

function stateOf(list: DiscussionList): DiscussionListState | undefined {
  return (list as any).attrs?.state;
}

/**
 * 仅读者正在查看的列表：讨论页侧栏中的副本
 * （`.DiscussionPage-list`）或隐藏的列表不会自行加载
 * 页面。
 */
function visible(list: DiscussionList): boolean {
  const element = list.element as HTMLElement | undefined;

  if (!element || element.closest('.DiscussionPage-list')) return false;

  const rect = element.getBoundingClientRect();

  return rect.width > 0 && rect.height > 0 && element.offsetParent !== null;
}

function maybeLoad(list: DiscussionList): void {
  const state = stateOf(list);

  if (!visible(list)) return;

  if (!state || !state.hasNext() || state.isInitialLoading() || state.isLoadingNext()) return;

  state.loadNext();
}

/**
 * 观察当前的 `.DiscussionList-loadMore`。当列表变空又恢复时
 * （核心会用 Placeholder 替换整棵树），元素会变化，因此每次
 * 重绘时都检查是否仍是同一个。
 */
function watch(list: DiscussionList & Watched): void {
  if (typeof IntersectionObserver === 'undefined' || !forumBool('lcoyListInfiniteScroll', true)) return;

  const target = list.element?.querySelector('.DiscussionList-loadMore') ?? null;

  if (target === list.lcoyTarget) return;

  list.lcoyObserver?.disconnect();
  list.lcoyTarget = target;

  if (!target) return;

  // 600px 余量：下一行在读者看到末尾之前就已到达。
  list.lcoyObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) maybeLoad(list);
    },
    { rootMargin: '0px 0px 600px 0px' }
  );

  list.lcoyObserver.observe(target);
}

/**
 * 无限滚动 / “加载更多”追加的新行：只给本次新增的行播放一次轻微上移淡入，
 * 避免与页面进入时的整页动画重复。
 */
function revealAppended(list: DiscussionList & Watched): void {
  const element = list.element as HTMLElement | undefined;
  const state = stateOf(list) as RevealState | undefined;

  if (!element || !state) return;

  const rows = Array.from(element.querySelectorAll<HTMLElement>('li[data-id]'));
  const ids = new Set(rows.map((row) => row.dataset.id || '').filter(Boolean));

  if (!state.lcoyRevealPending || !state.lcoySeenIds) {
    state.lcoySeenIds = ids;
    return;
  }

  const seen = state.lcoySeenIds;
  const fresh = rows.filter((row) => {
    const id = row.dataset.id || '';

    return id !== '' && !seen.has(id);
  });

  if (!fresh.length) {
    state.lcoySeenIds = ids;

    // 加载中的重绘（例如翻页骨架行）不应提前消费 pending；
    // 加载结束后仍没有新行时才清理。
    if (!state.isLoadingNext?.()) state.lcoyRevealPending = false;

    return;
  }

  state.lcoySeenIds = ids;
  state.lcoyRevealPending = false;

  if (prefersReducedMotion()) return;

  fresh.forEach((row, index) => {
    const item = row.querySelector<HTMLElement>('.DiscussionListItem');

    if (!item) return;

    item.style.animationDelay = `${Math.min(index, 5) * 28}ms`;
    item.classList.add('LcoyListItem--appended');

    let timer = 0;

    const clear = () => {
      window.clearTimeout(timer);
      item.classList.remove('LcoyListItem--appended');
      item.style.animationDelay = '';
    };

    item.addEventListener('animationend', clear, { once: true });
    // 动画未运行（例如标签页在后台）时也清理，避免样式残留。
    timer = window.setTimeout(clear, 700);
  });
}

export default function installInfiniteScroll(): void {
  // 记录本次 loadNext 需要给追加的新行做入场，手动“加载更多”同样覆盖。
  override(DiscussionListState.prototype, 'loadNext', function (this: RevealState, original: () => Promise<void>) {
    if (this.isLoadingNext?.()) return original();

    this.lcoyRevealPending = true;

    const result = original();

    // 核心只在响应到达后重绘；主动重绘一次，让加载中的骨架行立即出现。
    m.redraw();

    Promise.resolve(result).catch(() => {
      this.lcoyRevealPending = false;
    });

    return result;
  });

  // 切换筛选/排序等会重置列表：清除上一次加载遗留的 pending，避免
  // 新列表的整批行被误判为“追加”而播放动画。
  override(DiscussionListState.prototype, 'refresh', function (this: RevealState, original: (...args: any[]) => Promise<void>, ...args: any[]) {
    this.lcoyRevealPending = false;
    this.lcoySeenIds = undefined;

    return original(...args);
  });

  extend(DiscussionList.prototype, 'oncreate', function (this: DiscussionList & Watched) {
    const state = stateOf(this) as RevealState | undefined;

    if (state) state.lcoyRevealPending = false;

    watch(this);
    revealAppended(this);
  });

  extend(DiscussionList.prototype, 'onupdate', function (this: DiscussionList & Watched) {
    watch(this);
    revealAppended(this);

    // 较短的页面可能在末尾仍可见时就加载完毕：没有交叉变化时
    // 观察器不会再次触发，所以这里主动检查。
    const target = this.lcoyTarget;

    if (target && forumBool('lcoyListInfiniteScroll', true)) {
      const rect = target.getBoundingClientRect();

      if (rect.top < window.innerHeight + 600) maybeLoad(this);
    }
  });

  extend(DiscussionList.prototype, 'onremove', function (this: DiscussionList & Watched) {
    this.lcoyObserver?.disconnect();
    this.lcoyObserver = undefined;
    this.lcoyTarget = null;

    const state = stateOf(this) as RevealState | undefined;

    if (state) {
      state.lcoySeenIds = undefined;
      state.lcoyRevealPending = false;
    }
  });
}
