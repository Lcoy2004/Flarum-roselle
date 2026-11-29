/*
 * 标签云：一格格可点击的标签卡片（符号、名称、主题数）。
 * 分类页底部的二级标签区与 /tags 的「其他标签」共用它。
 */
import Link from 'flarum/common/components/Link';
import type Mithril from 'mithril';

import { tagSymbol, tagUrl, type LcoyTag } from '../utils/tags';

export default function tagCloudView(labels: LcoyTag[], title?: string): Mithril.Children {
  return (
    <section className="LcoyTagCloud">
      {title && (
        <h2 className="LcoyTagCloud-title">
          <span>{title}</span>
          <span className="LcoyTagCloud-titleCount">{labels.length}</span>
        </h2>
      )}
      <ul className="LcoyTagCloud-list">
        {labels.map((tag) => (
          <li className="LcoyTagCloud-item">
            <Link
              className="LcoyTagCloud-tag"
              href={tagUrl(tag)}
              title={tag.description() || undefined}
              style={tag.color() ? { '--tag-color': tag.color() } : undefined}
            >
              {tagSymbol(tag)}
              <span className="LcoyTagCloud-name">{tag.name()}</span>
              <span className="LcoyTagCloud-count">{tag.discussionCount()}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
