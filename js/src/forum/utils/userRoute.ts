/*
 * 资料入口地址：按后台“个人资料默认标签页”直接生成摘要
 *（`/u/:username/summary`）或讨论页地址，不再先跳到
 * `/u/:username` 再由前端重定向。
 */
import app from 'flarum/forum/app';

import { forumBool } from './settings';

/** 由用户名（或 slug）生成资料入口链接。 */
export function userRoute(username: string): string {
  const summary = !!app.forum && forumBool('lcoyUserSummary', true) && app.forum.attribute('lcoyUserDefaultTab') === 'summary';

  return app.route(summary ? 'user.summary' : 'user.discussions', { username });
}
