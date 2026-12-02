/*
 * 版块索引（flarum/tags 的 /tags）：顶部是全站概览，接着是「正在讨论」
 * 里最新的几条回复，最后按热度排出每个版块——参考 XenForo 的节点列表
 * （图标 / 说明 / 统计 / 最后发表）与 Discourse 的彩色分类框。
 */
import app from 'flarum/forum/app';
import Icon from 'flarum/common/components/Icon';
import Link from 'flarum/common/components/Link';
import type Discussion from 'flarum/common/models/Discussion';
import type Mithril from 'mithril';

import { forumInt, t } from '../utils/settings';
import { categorySymbol, childrenOf, sortTags, tagColorStyle, tagUrl, type LcoyTag } from '../utils/tags';
import { shortAge, fullDate } from '../utils/dates';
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
  date: Date | null;
}

/** 一个版块在页面上的全部信息，热度在这里算好。 */
interface BoardRow {
  tag: LcoyTag;
  children: LcoyTag[];
  latest: LatestInfo | null;
  /** 0–100，按讨论量与最新讨论的活跃度归一化。 */
  heat: number;
  /** 热度最高的两个版块，名称旁显示「热门」。 */
  hot: boolean;
}

/** 版块行里最多显示的子标签数，其余收进「+N」。 */
const BOARD_CHIPS = 5;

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
    date: discussion.lastPostedAt() || null,
  };
}

function avatarView(person: BoardParticipant, zIndex?: number): Mithril.Children {
  const name = person.displayName || person.username || '';

  return (
    <span className="LcoyAvatar" style={zIndex === undefined ? undefined : { zIndex }} aria-hidden="true">
      {person.avatarUrl ? (
        <img className="LcoyAvatar-img" src={person.avatarUrl} alt="" loading="lazy" decoding="async" />
      ) : (
        <span className="LcoyAvatar-initial">{name.slice(0, 1).toUpperCase()}</span>
      )}
    </span>
  );
}

function participantStack(participants: BoardParticipant[], limit: number): Mithril.Children {
  if (!participants.length) return null;

  return <span className="LcoyAvatarStack">{participants.slice(0, limit).map((person, index) => avatarView(person, limit - index))}</span>;
}

/**
 * 讨论量为主、最新讨论的回复与参与为辅：总数决定版块的体量，
 * 回复数说明它此刻是否还在被讨论。
 */
function heatOf(row: { tag: LcoyTag; latest: LatestInfo | null }): number {
  const topics = row.tag.discussionCount();
  const replies = row.latest ? row.latest.discussion.replyCount() : 0;
  const people = row.latest ? row.latest.participants.length : 0;

  return topics * 10 + replies * 2 + people;
}

/**
 * 版块：左侧符号，中间名称 / 简介 / 热度条 / 子标签，右侧统计与
 * 最后一次发表。桌面表现为一行，窄屏时「最新」落到卡片底部。
 */
function boardRowView(row: BoardRow): Mithril.Children {
  const { tag, children, latest, heat, hot } = row;
  const author = latest ? latest.author : null;
  const date = latest ? latest.date : null;
  const shown = children.slice(0, BOARD_CHIPS);
  const overflow = children.length - shown.length;

  return (
    <li className="LcoyBoardRow" style={tagColorStyle(tag)}>
      <Link className="LcoyBoardRow-icon" href={tagUrl(tag)} tabIndex={-1} aria-hidden="true">
        {categorySymbol(tag)}
      </Link>

      <div className="LcoyBoardRow-main">
        <h3 className="LcoyBoardRow-name">
          <Link href={tagUrl(tag)}>{tag.name()}</Link>
          {hot && (
            <span className="LcoyBoardRow-hot">
              <Icon name="fas fa-fire" /> {t('categories.hot')}
            </span>
          )}
        </h3>

        {tag.description() && <p className="LcoyBoardRow-desc">{tag.description()}</p>}

        <div className="LcoyBoardRow-heat" title={t('categories.heat_value', { value: heat })}>
          <Icon name="fas fa-fire" />
          <span className="LcoyBoardRow-heatBar">
            <span style={{ width: `${heat}%` }} />
          </span>
          <span className="LcoyBoardRow-heatScore">{heat > 0 ? heat : '–'}</span>
        </div>

        {children.length > 0 && (
          <div className="LcoyBoardRow-chips">
            {shown.map((child) => (
              <Link className="LcoyBoardRow-chip" href={tagUrl(child)} title={child.description() || undefined} style={tagColorStyle(child)}>
                {categorySymbol(child)}
                <span className="LcoyBoardRow-chipName">{child.name()}</span>
                <span className="LcoyBoardRow-chipCount">{child.discussionCount()}</span>
              </Link>
            ))}
            {overflow > 0 && (
              <Link className="LcoyBoardRow-chip LcoyBoardRow-chip--more" href={tagUrl(tag)}>
                +{overflow}
              </Link>
            )}
          </div>
        )}
      </div>

      <dl className="LcoyBoardRow-stats">
        <div>
          <dt>{t('categories.topics')}</dt>
          <dd>{tag.discussionCount()}</dd>
        </div>
        {children.length > 0 && (
          <div>
            <dt>{t('categories.subtags')}</dt>
            <dd>{children.length}</dd>
          </div>
        )}
      </dl>

      <div className="LcoyBoardRow-latest">
        {latest ? (
          <>
            <span className="LcoyBoardRow-latestLabel">{t('categories.latest')}</span>
            <Link
              className="LcoyBoardRow-latestTitle"
              href={app.route.discussion(latest.discussion, latest.discussion.lastPostNumber() ?? undefined)}
            >
              {latest.discussion.title()}
            </Link>
            <span className="LcoyBoardRow-latestMeta">
              {participantStack(latest.participants, 2)}
              {author && <span className="LcoyBoardRow-author">{author.displayName || author.username}</span>}
              <span className="LcoyBoardRow-dot" aria-hidden="true">
                ·
              </span>
              <span>{t('categories.replies_count', { count: latest.discussion.replyCount() })}</span>
              {date && (
                <>
                  <span className="LcoyBoardRow-dot" aria-hidden="true">
                    ·
                  </span>
                  <span title={fullDate(date)}>{shortAge(date)}</span>
                </>
              )}
            </span>
          </>
        ) : (
          <span className="LcoyBoardRow-empty">{t('categories.no_discussions')}</span>
        )}
      </div>
    </li>
  );
}

/**
 * 页面只有一层标题：概览、正在讨论、版块列表、其他标签。
 * 调用方传入的只有根标签：一级标签是版块，其余是二级标签。
 */
export default function tagsIndexView(tags: LcoyTag[]): Mithril.Children {
  const boards = sortTags(tags.filter((tag) => tag.position() !== null));
  const others = tags.filter((tag) => tag.position() === null).sort((a, b) => b.discussionCount() - a.discussionCount());

  const boardRows: BoardRow[] = boards.map((tag) => ({ tag, children: childrenOf(tag), latest: latestInfo(tag), heat: 0, hot: false }));
  const otherLatest = others.map((tag) => latestInfo(tag));
  const childCount = boardRows.reduce((count, row) => count + row.children.length, 0);
  const total = boards.length + others.length + childCount;

  // 归一化热度：开平方让中小版块之间的差距看得出来，
  // 否则 15 帖的版块在 112 帖旁边只剩一条细线。
  let maxHeat = 1;

  for (const row of boardRows) maxHeat = Math.max(maxHeat, heatOf(row));

  for (const row of boardRows) {
    const ratio = heatOf(row) / maxHeat;
    row.heat = ratio > 0 ? Math.round(Math.sqrt(ratio) * 100) : 0;
  }

  // 热度优先，同热度保持管理员的排列；前两名标为「热门」。
  const ranked = boardRows.slice().sort((a, b) => b.heat - a.heat);

  ranked.forEach((row, index) => {
    row.hot = index < 2 && row.heat > 0;
  });

  // 正在讨论：各版块「最后发表」里去重后最新的三条，不额外请求。
  const seen = new Set<string>();
  const nowDiscussing: { board: LcoyTag; info: LatestInfo }[] = [];

  const collectThread = (board: LcoyTag, info: LatestInfo | null) => {
    if (!info || !info.date) return;

    const key = String(info.discussion.id());

    if (seen.has(key)) return;

    seen.add(key);
    nowDiscussing.push({ board, info });
  };

  for (const row of boardRows) collectThread(row.tag, row.latest);
  others.forEach((tag, index) => collectThread(tag, otherLatest[index]));

  nowDiscussing.sort((a, b) => (b.info.date as Date).getTime() - (a.info.date as Date).getTime());

  const latestThreads = nowDiscussing.slice(0, 3);

  // 概览：参与者去重，前五个头像。
  const people = new Set<string>();
  const speakers: BoardParticipant[] = [];

  for (const entry of nowDiscussing) {
    for (const person of entry.info.participants) {
      const key = person.id != null ? String(person.id) : person.username;

      if (!key || people.has(key)) continue;

      people.add(key);

      if (speakers.length < 5) speakers.push(person);
    }
  }

  const activeBoards = boardRows.reduce((count, row) => count + (row.tag.discussionCount() > 0 ? 1 : 0), 0);
  const onlineCount = forumInt('totalOnlineUsers', 0);
  const lastActive = nowDiscussing.length ? nowDiscussing[0].info.date : null;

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
                {t('categories.last_activity')} <span title={fullDate(lastActive)}>{shortAge(lastActive)}</span>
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
              <dd>{people.size}</dd>
            </div>
          </dl>
          {speakers.length > 0 && (
            <div className="LcoyTagsHero-people">
              {participantStack(speakers, 5)}
              <span className="LcoyTagsHero-peopleLabel">{t('categories.recent_speakers')}</span>
            </div>
          )}
        </div>
      </header>

      {latestThreads.length > 0 && (
        <section className="LcoyNow">
          <header className="LcoyNow-head">
            <h2 className="LcoyNow-title">
              <span className="LcoyNow-live" aria-hidden="true" />
              {t('categories.now_discussing')}
            </h2>
            <span className="LcoyNow-hint">{t('categories.now_discussing_hint')}</span>
          </header>
          <ul className="LcoyNow-list">
            {latestThreads.map(({ board, info }) => (
              <li className="LcoyNow-item" style={tagColorStyle(board)}>
                <Link className="LcoyNow-board" href={tagUrl(board)}>
                  {categorySymbol(board)}
                  <span>{board.name()}</span>
                </Link>
                <Link className="LcoyNow-thread" href={app.route.discussion(info.discussion, info.discussion.lastPostNumber() ?? undefined)}>
                  {info.discussion.title()}
                </Link>
                <span className="LcoyNow-meta">
                  {participantStack(info.participants, 3)}
                  <span>{t('categories.replies_count', { count: info.discussion.replyCount() })}</span>
                  {info.date && (
                    <>
                      <span className="LcoyNow-dot" aria-hidden="true">
                        ·
                      </span>
                      <span title={fullDate(info.date)}>{shortAge(info.date)}</span>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {ranked.length > 0 && (
        <section className="LcoyBoardList-section">
          <header className="LcoyBoardList-head">
            <h2 className="LcoyBoardList-title">{t('categories.boards')}</h2>
            <span className="LcoyBoardList-hint">{t('categories.boards_hint')}</span>
          </header>
          <ul className="LcoyBoardList">{ranked.map((row) => boardRowView(row))}</ul>
        </section>
      )}

      {others.length > 0 && tagCloudView(others, t('categories.other_tags'))}

      {!boardRows.length && !others.length && <p className="LcoyTagsPage-empty">{t('categories.tags_none')}</p>}
    </div>
  );
}
