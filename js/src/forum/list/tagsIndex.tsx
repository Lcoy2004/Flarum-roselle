/*
 * /tags 的版块页：一级标签作为传统论坛的版块，二级标签收在各版块
 * 里，没有归入版块的放在末尾「其他标签」。
 */
import app from 'flarum/forum/app';
import Link from 'flarum/common/components/Link';
import type Discussion from 'flarum/common/models/Discussion';
import type Mithril from 'mithril';

import { t } from '../utils/settings';
import { categorySymbol, childrenOf, sortTags, tagUrl, type LcoyTag } from '../utils/tags';
import { shortAge, fullDate } from '../utils/dates';
import { formatViews } from '../utils/views';
import { discussionViews } from './metrics';
import tagCloudView from './tagCloud';

/** 主题列表里预取的参与者（作者在首位，其余按最近发言排序）。 */
interface BoardParticipant {
  id?: string;
  displayName?: string | null;
  username?: string;
  avatarUrl?: string | null;
}

/** 版块「最新」所需的全部字段，按标签算一次供计数与卡片共用。 */
interface LatestInfo {
  discussion: Discussion;
  participants: BoardParticipant[];
  author: BoardParticipant | null;
  views: number | null;
  date: Date | null;
}

function participantsOf(discussion: Discussion): BoardParticipant[] {
  const participants = discussion.attribute<BoardParticipant[]>('lcoyParticipants');

  return Array.isArray(participants) ? participants.filter(Boolean) : [];
}

function latestInfo(tag: LcoyTag): LatestInfo | null {
  const discussion = tag.lastPostedDiscussion() as Discussion | null | false | undefined;

  if (!discussion) return null;

  const participants = participantsOf(discussion);

  return {
    discussion,
    participants,
    author: participants[0] || null,
    views: discussionViews(discussion),
    date: discussion.lastPostedAt() || null,
  };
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
function boardView(tag: LcoyTag, children: LcoyTag[], latest: LatestInfo | null): Mithril.Children {
  const participants = latest ? latest.participants : [];
  const author = latest ? latest.author : null;
  const views = latest ? latest.views : null;
  const date = latest ? latest.date : null;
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
              <Link className="LcoyBoard-latestTitle" href={app.route.discussion(latest.discussion, latest.discussion.lastPostNumber() ?? undefined)}>
                {latest.discussion.title()}
              </Link>
              <span className="LcoyBoard-latestMeta">
                {author && <span className="LcoyBoard-latestAuthor">{author.displayName || author.username}</span>}
                {author && (
                  <span className="LcoyBoard-latestDot" aria-hidden="true">
                    ·
                  </span>
                )}
                <span>{t('categories.replies_count', { count: latest.discussion.replyCount() })}</span>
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

/** 论坛属性里的计数；缺失或非法时为 null，便于直接隐藏。 */
function countAttribute(name: string): number | null {
  const raw = app.forum.attribute<unknown>(name);

  if (raw === undefined || raw === null) return null;

  const value = Number(raw);

  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;
}

/**
 * 页面只有一层标题，标签在版块内与「其他标签」中各出现一次。
 * 调用方传入的只有根标签：一级标签是版块，其余是二级标签。
 */
export default function tagsIndexView(tags: LcoyTag[]): Mithril.Children {
  const boards = sortTags(tags.filter((tag) => tag.position() !== null));
  const others = tags.filter((tag) => tag.position() === null).sort((a, b) => b.discussionCount() - a.discussionCount());

  // 每个版块的子标签与「最新」只算一次，计数与卡片共用。
  const boardRows = boards.map((tag) => ({ tag, children: childrenOf(tag), latest: latestInfo(tag) }));
  const otherLatest = others.map((tag) => latestInfo(tag));
  const childCount = boardRows.reduce((count, row) => count + row.children.length, 0);
  const total = boards.length + others.length + childCount;

  // 热度来自已经下发的 lastPostedDiscussion，不再额外请求。
  const people = new Set<string>();
  const collect = (latest: LatestInfo | null) => {
    if (!latest) return;

    for (const participant of latest.participants) {
      if (participant.id != null) people.add(String(participant.id));
    }
  };

  for (const row of boardRows) collect(row.latest);
  for (const latest of otherLatest) collect(latest);

  const activePeople = people.size;
  const activeBoards = boardRows.reduce((count, row) => count + (row.tag.discussionCount() > 0 ? 1 : 0), 0);
  const onlineCount = countAttribute('totalOnlineUsers');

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
          <div className="LcoyTagsHero-activity">
            {onlineCount !== null && onlineCount > 0 && (
              <span className="LcoyTagsHero-activityItem LcoyTagsHero-activityItem--online">
                <span className="LcoyTagsHero-liveDot" aria-hidden="true" />
                {t('categories.online_count', { count: onlineCount })}
              </span>
            )}
            <span className="LcoyTagsHero-activityItem">{t('categories.active_boards', { count: activeBoards, total: boards.length })}</span>
            {lastActive && (
              <span className="LcoyTagsHero-activityItem">
                {t('categories.last_activity')} <span title={fullDate(lastActive)}>{shortAge(lastActive)}</span>
              </span>
            )}
          </div>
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
          <div className="LcoyTagsHero-stat" title={t('categories.active_people_hint')}>
            <dt>{t('categories.active_people')}</dt>
            <dd>{activePeople}</dd>
          </div>
        </dl>
      </header>

      {boardRows.length > 0 && <ul className="LcoyBoards">{boardRows.map(({ tag, children, latest }) => boardView(tag, children, latest))}</ul>}

      {others.length > 0 && tagCloudView(others, t('categories.other_tags'))}

      {!boardRows.length && !others.length && <p className="LcoyTagsPage-empty">{t('categories.tags_none')}</p>}
    </div>
  );
}
