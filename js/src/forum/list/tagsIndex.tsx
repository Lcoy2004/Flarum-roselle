/*
 * /tags 的版块页：一级标签作为传统论坛的版块，二级标签收在各版块
 * 里，没有归入版块的放在末尾「其他标签」。
 */
import app from 'flarum/forum/app';
import Link from 'flarum/common/components/Link';
import type Discussion from 'flarum/common/models/Discussion';
import type Mithril from 'mithril';

import { forumInt, t } from '../utils/settings';
import { categorySymbol, childrenOf, sortTags, tagColorStyle, tagUrl, type LcoyTag } from '../utils/tags';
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

/** 热门卡片只展示前几个子标签，其余收进「+N」。 */
const FEATURED_CHILDREN = 4;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/**
 * 新鲜度：一天内为 hot，一周内为 new。只用于着色与角标，
 * 数据仍来自已经下发的 lastPostedAt。
 */
type Freshness = 'hot' | 'new' | null;

function freshness(date: Date | null): Freshness {
  if (!date) return null;

  const age = Date.now() - date.getTime();

  if (age <= DAY) return 'hot';
  if (age <= 7 * DAY) return 'new';

  return null;
}

/**
 * 传统论坛的“版块”：彩色标识、版块名与简介、主题与子标签计数，
 * 下方是子标签胶囊，最后是最新一条讨论（参与者头像、标题、
 * 作者、回复、浏览、时间）。
 *
 * `featured` 为真时是热门版块：头部换成版块色的深色底，
 * 子标签收窄到四个，视觉上作为页面的重心。
 */
function boardView(tag: LcoyTag, children: LcoyTag[], latest: LatestInfo | null, featured = false): Mithril.Children {
  const participants = latest ? latest.participants : [];
  const author = latest ? latest.author : null;
  const views = latest ? latest.views : null;
  const date = latest ? latest.date : null;
  const shown = featured ? children.slice(0, FEATURED_CHILDREN) : children;
  const overflow = children.length - shown.length;
  const fresh = latest ? freshness(latest.date) : null;

  return (
    <li className={featured ? 'LcoyBoard LcoyBoard--featured' : 'LcoyBoard'} style={tagColorStyle(tag)}>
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
            {shown.map((child) => (
              <Link className="LcoyBoard-child" href={tagUrl(child)} title={child.description() || undefined} style={tagColorStyle(child)}>
                {categorySymbol(child)}
                <span className="LcoyBoard-childName">{child.name()}</span>
                <span className="LcoyBoard-childCount">{child.discussionCount()}</span>
              </Link>
            ))}
            {overflow > 0 && (
              <Link className="LcoyBoard-child LcoyBoard-child--more" href={tagUrl(tag)}>
                +{overflow}
              </Link>
            )}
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
                    <span className={fresh ? 'LcoyBoard-latestAge LcoyBoard-latestAge--fresh' : 'LcoyBoard-latestAge'} title={fullDate(date)}>
                      {shortAge(date)}
                    </span>
                    {fresh === 'hot' && <span className="LcoyBoard-latestHot">{t('categories.hot_badge')}</span>}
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

  // 热门版块：讨论最多的两个（只取有讨论的），作为页面的视觉重点；
  // 其余版块保持管理员的排列。
  const hotIds = new Set(
    boardRows
      .filter((row) => row.tag.discussionCount() > 0)
      .sort((a, b) => b.tag.discussionCount() - a.tag.discussionCount())
      .slice(0, 2)
      .map((row) => row.tag.id())
  );

  const featured = boardRows.filter((row) => hotIds.has(row.tag.id()));
  const rest = boardRows.filter((row) => !hotIds.has(row.tag.id()));

  // 全站最新的几条讨论：版块与「其他标签」的最新帖合并后按时间排序，
  // 标题、参与者、回复与浏览都在已下发的数据里。
  const latestRows = boardRows
    .map((row) => ({ tag: row.tag, latest: row.latest }))
    .concat(others.map((tag, index) => ({ tag, latest: otherLatest[index] })))
    .filter((row): row is { tag: LcoyTag; latest: LatestInfo } => row.latest !== null)
    .sort((a, b) => (b.latest.date?.getTime() ?? 0) - (a.latest.date?.getTime() ?? 0))
    .slice(0, 5);

  // 热度来自已经下发的 lastPostedDiscussion，不再额外请求。
  const people = new Set<string>();
  const speakers: BoardParticipant[] = [];
  const collect = (latest: LatestInfo | null) => {
    if (!latest) return;

    for (const participant of latest.participants) {
      const key = participant.id != null ? String(participant.id) : participant.username;

      if (!key || people.has(key)) continue;

      people.add(key);

      if (speakers.length < 5) speakers.push(participant);
    }
  };

  for (const row of boardRows) collect(row.latest);
  for (const latest of otherLatest) collect(latest);

  const activePeople = people.size;
  const activeBoards = boardRows.reduce((count, row) => count + (row.tag.discussionCount() > 0 ? 1 : 0), 0);
  const onlineCount = forumInt('totalOnlineUsers', 0);

  // 全站最近一次发帖：已解析的 latest 里取最大日期，不再重复读取标签属性。
  const lastActive = boardRows
    .map((row) => row.latest)
    .concat(otherLatest)
    .reduce<Date | null>((latest, info) => {
      const date = info?.date ?? null;

      return date && (!latest || date > latest) ? date : latest;
    }, null);

  return (
    <div className="LcoyTagsPage">
      <header className="LcoyTagsHero">
        <div className="LcoyTagsHero-copy">
          <h1 className="LcoyTagsHero-title">{t('categories.tags_title')}</h1>
          <p className="LcoyTagsHero-description">{t('categories.tags_index_description')}</p>
          <div className="LcoyTagsHero-activity">
            {onlineCount > 0 && (
              <span className="LcoyTagsHero-activityItem">
                <span className="LcoyTagsHero-liveDot" aria-hidden="true" />
                {t('categories.online_count', { count: onlineCount })}
              </span>
            )}
            <span className="LcoyTagsHero-activityItem">{t('categories.active_boards', { count: activeBoards, total: boards.length })}</span>
            {lastActive && (
              <span className="LcoyTagsHero-activityItem">
                {t('categories.last_activity')}{' '}
                <span
                  className={freshness(lastActive) ? 'LcoyTagsHero-age LcoyTagsHero-age--fresh' : 'LcoyTagsHero-age'}
                  title={fullDate(lastActive)}
                >
                  {shortAge(lastActive)}
                </span>
              </span>
            )}
          </div>
        </div>
        <div className="LcoyTagsHero-aside">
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
          {speakers.length > 0 && (
            <div className="LcoyTagsHero-people">
              <span className="LcoyTagsHero-peopleStack" aria-hidden="true">
                {speakers.map((participant, index) => (
                  <span className="LcoyTagsHero-person" style={{ zIndex: 5 - index }}>
                    {avatarView(participant)}
                  </span>
                ))}
              </span>
              <span className="LcoyTagsHero-peopleLabel">{t('categories.recent_speakers')}</span>
            </div>
          )}
        </div>
      </header>

      {latestRows.length > 0 && (
        <section className="LcoyLatest">
          <header className="LcoyBoardSection-head">
            <h2 className="LcoyBoardSection-title LcoyBoardSection-title--live">
              <span className="LcoyLatest-pulse" aria-hidden="true" />
              {t('categories.latest_discussions')}
            </h2>
            <span className="LcoyBoardSection-hint">{t('categories.latest_hint')}</span>
          </header>
          <ul className="LcoyLatest-list">
            {latestRows.map(({ tag, latest }) => {
              const fresh = freshness(latest.date);

              return (
                <li className={`LcoyLatest-item${fresh ? ` LcoyLatest-item--${fresh}` : ''}`} style={tagColorStyle(tag)}>
                  <div className="LcoyLatest-top">
                    <Link className="LcoyLatest-board" href={tagUrl(tag)}>
                      {categorySymbol(tag)}
                      <span>{tag.name()}</span>
                    </Link>
                    <span className="LcoyLatest-side">
                      {fresh === 'hot' && <span className="LcoyLatest-badge">{t('categories.hot_badge')}</span>}
                      {latest.date && (
                        <span className={fresh ? 'LcoyLatest-age LcoyLatest-age--fresh' : 'LcoyLatest-age'} title={fullDate(latest.date)}>
                          {shortAge(latest.date)}
                        </span>
                      )}
                    </span>
                  </div>
                  <Link className="LcoyLatest-title" href={app.route.discussion(latest.discussion, latest.discussion.lastPostNumber() ?? undefined)}>
                    {latest.discussion.title()}
                  </Link>
                  <div className="LcoyLatest-meta">
                    <span className="LcoyLatest-avatars" aria-hidden="true">
                      {latest.participants.slice(0, 2).map((participant, index) => (
                        <span className="LcoyLatest-avatar" style={{ zIndex: 2 - index }}>
                          {avatarView(participant)}
                        </span>
                      ))}
                    </span>
                    <span>{t('categories.replies_count', { count: latest.discussion.replyCount() })}</span>
                    {latest.views !== null && latest.views > 0 && (
                      <span className="LcoyLatest-views">
                        {formatViews(latest.views)} {t('categories.views')}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {featured.length > 0 && (
        <section className="LcoyBoardSection LcoyBoardSection--hot">
          <header className="LcoyBoardSection-head">
            <h2 className="LcoyBoardSection-title">{t('categories.hot_boards')}</h2>
            <span className="LcoyBoardSection-hint">{t('categories.hot_boards_hint')}</span>
          </header>
          <ul className="LcoyBoards LcoyBoards--featured">{featured.map(({ tag, children, latest }) => boardView(tag, children, latest, true))}</ul>
        </section>
      )}

      {rest.length > 0 && (
        <section className="LcoyBoardSection">
          <header className="LcoyBoardSection-head">
            <h2 className="LcoyBoardSection-title">{featured.length > 0 ? t('categories.more_boards') : t('categories.all_boards')}</h2>
            <span className="LcoyBoardSection-hint">{rest.length}</span>
          </header>
          <ul className="LcoyBoards">{rest.map(({ tag, children, latest }) => boardView(tag, children, latest))}</ul>
        </section>
      )}

      {others.length > 0 && tagCloudView(others, t('categories.other_tags'))}

      {!boardRows.length && !others.length && <p className="LcoyTagsPage-empty">{t('categories.tags_none')}</p>}
    </div>
  );
}
