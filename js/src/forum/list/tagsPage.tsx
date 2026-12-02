/*
 * 把 flarum/tags 的 /tags 索引页换成版块视图：顶部横幅、版块卡片
 * 与「其他标签」。不再有单独的 /categories 页面。
 */
import app from 'flarum/forum/app';
import { extend, override } from 'flarum/common/extend';
import type ItemList from 'flarum/common/utils/ItemList';
import type Mithril from 'mithril';

import { isTagsEnabled, type LcoyTag } from '../utils/tags';
import tagsIndexView from './tagsIndex';

/** 版块视图需要的标签关系；与核心 TagsPage 首次加载时一致。 */
const TAGS_INCLUDES = ['children', 'lastPostedDiscussion', 'parent'];

/** 两次后台刷新之间的最小间隔：快速往返或反复切换标签页时不重复请求。 */
const REFRESH_COOLDOWN_MS = 30_000;

let refreshing = false;
let lastRefresh = 0;

/**
 * 核心只在第一次进入 /tags 时请求标签；之后的站内返回会直接读 store，
 * 「正在讨论」与版块最新帖可能已经过时。这里在缓存命中时补一次后台刷新。
 */
function includesCached(): boolean {
  const loaded = (app as any).tagList?.loadedIncludes as Set<string> | undefined;

  return !!loaded && TAGS_INCLUDES.every((include) => loaded.has(include));
}

function refreshTags(): void {
  const tagList = (app as any).tagList;

  if (!tagList || refreshing) return;

  const now = Date.now();

  if (now - lastRefresh < REFRESH_COOLDOWN_MS) return;

  refreshing = true;
  lastRefresh = now;

  // 失败时保留 store 里的旧数据，页面不会因此变空。
  Promise.resolve(tagList.query(TAGS_INCLUDES))
    .then(() => m.redraw())
    .catch(() => {})
    .finally(() => {
      refreshing = false;
    });
}

function onTagsRoute(): boolean {
  return app.current?.get?.('routeName') === 'tags';
}

export default function installTagsPage(): void {
  if (!isTagsEnabled()) return;

  const TagsPage = flarum.reg.checkModule('flarum-tags', 'forum/components/TagsPage');

  if (!TagsPage) return;

  // 页头已经由主题的横幅承担，核心的欢迎横幅只会把内容向下推。
  override(TagsPage.prototype, 'hero', function () {
    return null;
  });

  // 进入页面时 includes 已缓存，说明核心不会再发请求：后台补一次。
  override(TagsPage.prototype, 'oninit', function (this: any, original: any, vnode: any) {
    const cached = includesCached();

    original(vnode);

    if (cached) refreshTags();
  });

  // 标签页在后台放久了，重新切回来时再刷新一次。
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && onTagsRoute()) refreshTags();
  });

  extend(TagsPage.prototype, 'contentItems', function (this: any, items: ItemList<Mithril.Children>) {
    if (this.loading) return;

    const tags: LcoyTag[] = this.tags || [];

    items.remove('tagTiles');
    items.remove('cloud');
    items.add('lcoyTagsPage', tagsIndexView(tags), 100);
  });
}
