/*
 * 把 flarum/tags 的 /tags 索引页换成版块视图：顶部横幅、版块卡片
 * 与「其他标签」。不再有单独的 /categories 页面。
 */
import { extend, override } from 'flarum/common/extend';
import type ItemList from 'flarum/common/utils/ItemList';
import type Mithril from 'mithril';

import { isTagsEnabled, type LcoyTag } from '../utils/tags';
import tagsIndexView from './tagsIndex';

export default function installTagsPage(): void {
  if (!isTagsEnabled()) return;

  const TagsPage = flarum.reg.checkModule('flarum-tags', 'forum/components/TagsPage');

  if (!TagsPage) return;

  // 页头已经由主题的横幅承担，核心的欢迎横幅只会把内容向下推。
  override(TagsPage.prototype, 'hero', function () {
    return null;
  });

  extend(TagsPage.prototype, 'contentItems', function (this: any, items: ItemList<Mithril.Children>) {
    if (this.loading) return;

    const tags: LcoyTag[] = this.tags || [];

    items.remove('tagTiles');
    items.remove('cloud');
    items.add('lcoyTagsPage', tagsIndexView(tags), 100);
  });
}
