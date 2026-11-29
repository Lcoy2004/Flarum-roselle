/*
 * Discourse 风格的分类页面：顶部是导航栏，
 * 分类以方框（或表格，取决于管理员设置）显示，下方是
 * 带主题计数的标签。
 *
 * 启用 Discourse 地址后，/categories 就是这个页面，/tags
 * 变成 Discourse 的标签页（"标签"、"按
 * 计数/名称排序" 以及列表）。未启用时，/tags 兼任两者。
 *
 * TagsPage 来自 flarum/tags；仅当该扩展启用时才从模块注册表中
 * 获取，以免主题依赖它。
 */
import app from 'flarum/forum/app';
import { extend, override } from 'flarum/common/extend';
import Link from 'flarum/common/components/Link';
import type ItemList from 'flarum/common/utils/ItemList';
import type Discussion from 'flarum/common/models/Discussion';
import type Mithril from 'mithril';

import { t } from '../utils/settings';
import { categoryBadge, categorySymbol, isTagsEnabled, separateTagsPage, sortTags, tagSymbol, tagUrl, type LcoyTag } from '../utils/tags';
import { shortAge, fullDate } from '../utils/dates';
import { formatViews } from '../utils/views';
import { discussionViews } from './metrics';
import ListNavigation from './ListNavigation';

type Layout = 'boxes' | 'list';

function layout(): Layout {
  return app.forum.attribute<string>('lcoyCategoriesLayout') === 'list' ? 'list' : 'boxes';
}

function childrenOf(tag: LcoyTag): LcoyTag[] {
  const children = tag.children();

  return Array.isArray(children) ? sortTags(children.filter(Boolean)) : [];
}

function colorStyle(tag: LcoyTag): Record<string, string> | undefined {
  const color = tag.color();

  return color ? { '--category-color': color } : undefined;
}

function boxesView(categories: LcoyTag[]): Mithril.Children {
  return (
    <ul className="LcoyCategoryBoxes">
      {categories.map((tag) => {
        const children = childrenOf(tag);

        return (
          <li className="LcoyCategoryBox" style={colorStyle(tag)}>
            <h3 className="LcoyCategoryBox-title">
              {/* 标题链接会通过 ::after 延伸到整个方框；
                  子标签的链接位于其上方。 */}
              <Link className="LcoyCategoryBox-link" href={tagUrl(tag)}>
                {categorySymbol(tag)}
                <span className="LcoyCategoryBox-name">{tag.name()}</span>
              </Link>
            </h3>
            {tag.description() && <p className="LcoyCategoryBox-description">{tag.description()}</p>}
            {children.length > 0 && (
              <ul className="LcoyCategoryBox-children">
                {children.map((child) => (
                  <li>{categoryBadge(child)}</li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const skeletonLine = (width: string) => <span className="LcoySkeleton LcoySkeleton--line" style={{ width }} />;

/** 加载中的方框：名称、两行描述以及子标签一排。 */
function boxesSkeleton(): Mithril.Children {
  return (
    <ul className="LcoyCategoryBoxes LcoyCategoryBoxes--loading" aria-busy="true">
      {['48%', '36%', '56%', '42%', '30%', '52%'].map((width) => (
        <li className="LcoyCategoryBox">
          <h3 className="LcoyCategoryBox-title">{skeletonLine(width)}</h3>
          <p className="LcoyCategoryBox-description">
            {skeletonLine('92%')}
            {skeletonLine('60%')}
          </p>
          <ul className="LcoyCategoryBox-children">
            {['4.5em', '6em', '5em'].map((child) => (
              <li>{skeletonLine(child)}</li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

/** 加载中的表格：真实的表头以及带占位条的行。 */
function listSkeleton(): Mithril.Children {
  return (
    <table className="LcoyCategoryTable LcoyCategoryTable--loading" aria-busy="true">
      <thead>
        <tr>
          <th className="LcoyCategoryTable-category">{t('categories.category')}</th>
          <th className="LcoyCategoryTable-topics">{t('categories.topics')}</th>
          <th className="LcoyCategoryTable-latest">{t('categories.latest')}</th>
        </tr>
      </thead>
      <tbody>
        {['30%', '22%', '36%', '26%', '18%'].map((width) => (
          <tr>
            <td className="LcoyCategoryTable-category">
              <h3 className="LcoyCategoryTable-name">{skeletonLine(width)}</h3>
              <p className="LcoyCategoryTable-description">{skeletonLine('70%')}</p>
            </td>
            <td className="LcoyCategoryTable-topics">
              <span className="LcoySkeleton LcoySkeleton--word" style={{ width: '1.5em' }} />
            </td>
            <td className="LcoyCategoryTable-latest">
              <div className="LcoyCategoryTable-latestInner">{skeletonLine('80%')}</div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function latestView(tag: LcoyTag): Mithril.Children {
  const discussion = tag.lastPostedDiscussion() as Discussion | null | false | undefined;

  if (!discussion) return <span className="LcoyCategoryTable-none">-</span>;

  const date = discussion.lastPostedAt();

  return (
    <div className="LcoyCategoryTable-latestInner">
      <Link className="LcoyCategoryTable-latestTitle" href={app.route.discussion(discussion, discussion.lastPostNumber() ?? undefined)}>
        {discussion.title()}
      </Link>
      {date && (
        <span className="LcoyCategoryTable-latestAge" title={fullDate(date)}>
          {shortAge(date)}
        </span>
      )}
    </div>
  );
}

function listView(categories: LcoyTag[]): Mithril.Children {
  return (
    <table className="LcoyCategoryTable">
      <thead>
        <tr>
          <th className="LcoyCategoryTable-category">{t('categories.category')}</th>
          <th className="LcoyCategoryTable-topics">{t('categories.topics')}</th>
          <th className="LcoyCategoryTable-latest">{t('categories.latest')}</th>
        </tr>
      </thead>
      <tbody>
        {categories.map((tag) => {
          const children = childrenOf(tag);

          return (
            <tr style={colorStyle(tag)}>
              <td className="LcoyCategoryTable-category">
                <h3 className="LcoyCategoryTable-name">
                  <Link href={tagUrl(tag)}>
                    {categorySymbol(tag)}
                    <span>{tag.name()}</span>
                  </Link>
                </h3>
                {tag.description() && <p className="LcoyCategoryTable-description">{tag.description()}</p>}
                {children.length > 0 && <div className="LcoyCategoryTable-children">{children.map((child) => categoryBadge(child))}</div>}
              </td>
              <td className="LcoyCategoryTable-topics">{tag.discussionCount()}</td>
              <td className="LcoyCategoryTable-latest">{latestView(tag)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function tagsView(labels: LcoyTag[], title?: string): Mithril.Children {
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

/** 主题列表里预取的参与者（作者在首位，其余按最近发言排序）。 */
interface BoardParticipant {
  displayName?: string | null;
  username?: string;
  avatarUrl?: string | null;
}

function participantsOf(discussion: Discussion): BoardParticipant[] {
  const participants = discussion.attribute<BoardParticipant[]>('lcoyParticipants');

  return Array.isArray(participants) ? participants.filter(Boolean) : [];
}

function avatarView(author: BoardParticipant): Mithril.Children {
  if (author.avatarUrl) {
    return <img className="LcoyBoard-avatarImage" src={author.avatarUrl} alt="" loading="lazy" decoding="async" />;
  }

  const name = author.displayName || author.username || '';

  return <span className="LcoyBoard-avatarInitial">{name.slice(0, 1).toUpperCase()}</span>;
}

/**
 * 传统论坛的“版块”：彩色标识、版块名与简介、主题与子标签计数，
 * 下方是子标签胶囊，最后是最新一条讨论（参与者头像、标题、
 * 作者、回复、浏览、时间）。
 */
function boardView(tag: LcoyTag): Mithril.Children {
  const children = childrenOf(tag);
  const latest = tag.lastPostedDiscussion() as Discussion | null | false | undefined;
  const participants = latest ? participantsOf(latest) : [];
  const author = participants[0] || null;
  const views = latest ? discussionViews(latest) : null;
  const date = latest ? latest.lastPostedAt() : null;
  const color = tag.color();

  return (
    <li className="LcoyBoard" style={color ? { '--tag-color': color } : undefined}>
      <div className="LcoyBoard-head">
        <Link className="LcoyBoard-symbol" href={tagUrl(tag)} tabIndex={-1} aria-hidden="true">
          {categorySymbol(tag)}
        </Link>
        <div className="LcoyBoard-main">
          <h2 className="LcoyBoard-name">
            <Link href={tagUrl(tag)}>{tag.name()}</Link>
          </h2>
          {tag.description() && <p className="LcoyBoard-description">{tag.description()}</p>}
        </div>
        <div className="LcoyBoard-stats">
          <span className="LcoyBoard-stat">
            <strong>{tag.discussionCount()}</strong>
            <span>{t('categories.topics')}</span>
          </span>
          {children.length > 0 && (
            <span className="LcoyBoard-stat">
              <strong>{children.length}</strong>
              <span>{t('categories.subtags')}</span>
            </span>
          )}
        </div>
      </div>

      {children.length > 0 && (
        <div className="LcoyBoard-tags">
          <span className="LcoyBoard-tagsLabel">{t('categories.subtags')}</span>
          <div className="LcoyBoard-children">
            {children.map((child) => (
              <Link
                className="LcoyBoard-child"
                href={tagUrl(child)}
                title={child.description() || undefined}
                style={child.color() ? { '--tag-color': child.color() } : undefined}
              >
                {categorySymbol(child)}
                <span className="LcoyBoard-childName">{child.name()}</span>
                <span className="LcoyBoard-childCount">{child.discussionCount()}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="LcoyBoard-latest">
        <span className="LcoyBoard-latestLabel">{t('categories.latest')}</span>
        {latest ? (
          <div className="LcoyBoard-latestRow">
            <span className="LcoyBoard-avatars" aria-hidden="true">
              {participants.slice(0, 3).map((participant, index) => (
                <span className="LcoyBoard-avatar" style={{ zIndex: 3 - index }}>
                  {avatarView(participant)}
                </span>
              ))}
            </span>
            <div className="LcoyBoard-latestBody">
              <Link className="LcoyBoard-latestTitle" href={app.route.discussion(latest, latest.lastPostNumber() ?? undefined)}>
                {latest.title()}
              </Link>
              <span className="LcoyBoard-latestMeta">
                {author && <span className="LcoyBoard-latestAuthor">{author.displayName || author.username}</span>}
                {author && (
                  <span className="LcoyBoard-latestDot" aria-hidden="true">
                    ·
                  </span>
                )}
                <span>{t('categories.replies_count', { count: latest.replyCount() })}</span>
                {views !== null && views > 0 && (
                  <>
                    <span className="LcoyBoard-latestDot" aria-hidden="true">
                      ·
                    </span>
                    <span className="LcoyBoard-latestViews">
                      {formatViews(views)} {t('categories.views')}
                    </span>
                  </>
                )}
                {date && (
                  <>
                    <span className="LcoyBoard-latestDot" aria-hidden="true">
                      ·
                    </span>
                    <span title={fullDate(date)}>{shortAge(date)}</span>
                  </>
                )}
              </span>
            </div>
          </div>
        ) : (
          <span className="LcoyBoard-latestNone">{t('categories.no_discussions')}</span>
        )}
      </div>
    </li>
  );
}

/**
 * Discourse 的 /tags 页面（`.tags-index`），按传统论坛的版块组织：
 *
 *   一级标签 = 版块（带简介、主题数、子标签、最后发表）
 *   没有归入版块的二级标签放在末尾的「其他标签」里
 *
 * 页面只有一层标题，标签在版块内与「其他标签」中各出现一次。
 */
function tagsPageView(tags: LcoyTag[]): Mithril.Children {
  const boards = sortTags(tags.filter((tag) => tag.position() !== null && !tag.isChild()));
  const others = tags.filter((tag) => tag.position() === null && !tag.isChild()).sort((a, b) => b.discussionCount() - a.discussionCount());

  // `tags` 只包含根标签，子标签挂在各自的 `children()` 上：
  // 副标题要数全部标签，而不是根标签的数量。
  const childCount = boards.reduce((count, board) => count + childrenOf(board).length, 0);
  const total = boards.length + others.length + childCount;

  // 全站最近一次发帖：所有版块与「其他标签」里最新的 lastPostedAt。
  const lastActive = boards.concat(others).reduce<Date | null>((latest, tag) => {
    const date = tag.lastPostedAt();

    return date && (!latest || date > latest) ? date : latest;
  }, null);

  return (
    <div className="LcoyTagsPage">
      <header className="LcoyTagsHero">
        <div className="LcoyTagsHero-copy">
          <h1 className="LcoyTagsHero-title">{t('categories.tags_title')}</h1>
          <p className="LcoyTagsHero-description">{t('categories.tags_index_description')}</p>
          {lastActive && (
            <p className="LcoyTagsHero-updated">
              <span className="LcoyTagsHero-dot" aria-hidden="true" />
              {t('categories.last_activity')} · <span title={fullDate(lastActive)}>{shortAge(lastActive)}</span>
            </p>
          )}
        </div>
        <dl className="LcoyTagsHero-stats">
          <div className="LcoyTagsHero-stat">
            <dt>{t('categories.boards')}</dt>
            <dd>{boards.length}</dd>
          </div>
          <div className="LcoyTagsHero-stat">
            <dt>{t('categories.tags')}</dt>
            <dd>{total}</dd>
          </div>
        </dl>
      </header>

      {boards.length > 0 && <ul className="LcoyBoards">{boards.map((tag) => boardView(tag))}</ul>}

      {others.length > 0 && tagsView(others, t('categories.other_tags'))}

      {!boards.length && !others.length && <p className="LcoyTagsPage-empty">{t('categories.tags_none')}</p>}
    </div>
  );
}

function onTagsPage(): boolean {
  return separateTagsPage() && app.current.get('routeName') === 'tags';
}

export default function installCategoriesPage(): void {
  if (!isTagsEnabled()) return;

  const TagsPage = flarum.reg.checkModule('flarum-tags', 'forum/components/TagsPage');

  if (!TagsPage) return;

  // 在分类上方重复的 WelcomeHero 只会把网格向下推；
  // 导航栏中激活的 "分类" 标签已经表明读者所在的位置。
  override(TagsPage.prototype, 'hero', function () {
    return null;
  });

  extend(TagsPage.prototype, 'contentItems', function (this: any, items: ItemList<Mithril.Children>) {
    const tagsPage = onTagsPage();

    // Discourse 的标签页没有导航栏。
    if (!tagsPage) items.add('lcoyNav', <ListNavigation />, 200);

    if (this.loading) {
      // 取代加载动画，使用分类的方框（或表格）并带上
      // 真实元素的类名：它们会出现在骨架屏所在的位置。
      if (!tagsPage) {
        items.remove('loading');
        items.add('lcoyCategories', layout() === 'list' ? listSkeleton() : boxesSkeleton(), 100);
      }

      return;
    }

    const tags: LcoyTag[] = this.tags || [];
    const categories = sortTags(tags.filter((tag) => tag.position() !== null && !tag.isChild()));
    const labels = tags.filter((tag) => tag.position() === null).sort((a, b) => b.discussionCount() - a.discussionCount());

    items.remove('tagTiles');
    items.remove('cloud');

    if (tagsPage) {
      items.add('lcoyTagsPage', tagsPageView(tags), 100);

      return;
    }

    if (categories.length) {
      items.add('lcoyCategories', layout() === 'list' ? listView(categories) : boxesView(categories), 100);
    }

    if (labels.length) {
      // 分类页上仍需要一个小标题，把二级标签与上方的分类方框分开。
      items.add('lcoyTags', tagsView(labels, t('categories.tags_title')), 10);
    }
  });
}
