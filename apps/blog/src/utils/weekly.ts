import weeklyData from '@blog/data/data/weekly.json';

export interface WeeklyRepoItem {
  repo: string;
  url: string;
  description: string;
  language: string;
  total_stars: string;
  period_stars: string;
  homepage: string;
  topics: string[];
  image: string;
  source_image?: string;
  summary: string;
  tags: string[];
}

export interface WeeklyCategory {
  name: string;
  items: WeeklyRepoItem[];
}

export interface WeeklyIssue {
  id: string;
  slug: string;
  title: string;
  source_title: string;
  description: string;
  pub_date: string | null;
  rss_pub_date?: string | null;
  source_url: string;
  raw_url: string;
  report_url?: string;
  source?: string;
  issue?: number | null;
  date?: string;
  report_generated_at?: string | null;
  project_count?: number;
  category_count?: number;
  categories?: WeeklyCategory[];
  body: string;
  images: string[];
  word_count: number;
  reading_time: number;
}

export interface WeeklyData {
  generated_at: string | null;
  feed_url: string;
  last_build_date: string | null;
  items: WeeklyIssue[];
}

export const weekly = weeklyData as WeeklyData;

export const weeklyIssues = [...weekly.items].sort(
  (a, b) =>
    new Date(b.pub_date || 0).getTime() - new Date(a.pub_date || 0).getTime(),
);

export function getWeeklyIssue(slug: string): WeeklyIssue | undefined {
  return weeklyIssues.find((issue) => issue.slug === slug);
}

export function getWeeklyProjectCount(issue: WeeklyIssue): number {
  if (typeof issue.project_count === 'number') return issue.project_count;
  if (issue.categories?.length) {
    return issue.categories.reduce(
      (total, category) => total + category.items.length,
      0,
    );
  }
  return 0;
}

/** 期数；早期数据缺少 issue 字段时从标题「第 N 期」中解析 */
export function getWeeklyIssueNumber(issue: WeeklyIssue): number | undefined {
  if (typeof issue.issue === 'number') return issue.issue;
  const match = /第\s*(\d+)\s*期/.exec(issue.title || issue.source_title);
  return match ? Number(match[1]) : undefined;
}

/** 过滤掉过于宽泛的兜底分类名，避免作为主标题失去区分度 */
const GENERIC_CATEGORY_RE = /^(?:其他项目|其他|综合|未分类)$/;

/** 当期具有区分度的中文主题方向名 */
export function getWeeklyThemes(issue: WeeklyIssue, limit = 3): string[] {
  return (issue.categories ?? [])
    .map((category) => category.name.trim())
    .filter((name) => name && !GENERIC_CATEGORY_RE.test(name))
    .slice(0, limit);
}

/** 当期列表展示信息：用期号前缀 + 主题方向提升扫视效率，项目名放入摘要行 */
export function getWeeklyListItem(issue: WeeklyIssue): {
  prefix: string | undefined;
  title: string;
  description: string;
  projectCount: number;
} {
  const number = getWeeklyIssueNumber(issue);
  const prefix = number ? `No.${String(number).padStart(2, '0')}` : undefined;
  const projectCount = getWeeklyProjectCount(issue);
  const themes = getWeeklyThemes(issue, 3);
  const repos = getWeeklyHighlights(issue, 8);

  if (themes.length > 0) {
    return {
      prefix,
      title: themes.join(' · '),
      description: repos.slice(0, 5).join(' · ') || issue.description,
      projectCount,
    };
  }

  if (repos.length > 0) {
    return {
      prefix,
      title: repos.slice(0, 3).join(' · '),
      description: repos.slice(3, 8).join(' · '),
      projectCount,
    };
  }

  const fallbackTitle = issue.title
    .replace(/\s*[·\-—]\s*第\s*\d+\s*期$/, '')
    .trim();
  const isBareIssueTitle = /^第\s*\d+\s*期$/.test(fallbackTitle);
  return {
    prefix: isBareIssueTitle ? undefined : prefix,
    title: fallbackTitle || (number ? `第 ${number} 期` : issue.title),
    description: issue.description,
    projectCount,
  };
}

/** 首页紧凑标题：期号 + 前 2 个核心方向（缺失时退回代表仓库或原标题） */
export function getWeeklyCompactTitle(issue: WeeklyIssue): string {
  const number = getWeeklyIssueNumber(issue);
  const label = number ? `第 ${number} 期` : issue.title;
  const themes = getWeeklyThemes(issue, 2);
  if (themes.length > 0) return `${label} · ${themes.join('、')}`;

  const repos = getWeeklyHighlights(issue, 2);
  if (repos.length > 0) return `${label} · ${repos.join('、')}`;

  return label;
}

/** 当期前 N 个项目的仓库名（去掉 owner），用于列表摘要 */
export function getWeeklyHighlights(issue: WeeklyIssue, limit = 3): string[] {
  return (issue.categories ?? [])
    .flatMap((category) => category.items)
    .map((item) => item.repo.split('/').filter(Boolean).at(-1) ?? '')
    .filter(Boolean)
    .slice(0, limit);
}

/** 周刊正文自带一级标题，详情页已单独渲染标题，这里去掉避免重复 */
export function getWeeklyBody(issue: WeeklyIssue): string {
  return issue.body.replace(/^\s*#\s+[^\n]*\n+/, '');
}
