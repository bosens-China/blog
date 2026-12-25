export interface SearchSubResult {
  title: string;
  url: string;
  excerpt: string;
  anchor?: {
    element?: string;
    id?: string;
    text?: string;
    location?: number;
  };
}

export interface SearchPageData {
  url: string;
  excerpt: string;
  meta?: {
    title?: string;
    type?: string;
  };
  sub_results?: SearchSubResult[];
}

export const MAX_SEARCH_RESULTS = 8;
const MAX_SUB_RESULTS = 3;

export const EMPTY_SEARCH_HINT_HTML =
  '<div class="text-center py-10 text-muted text-sm">输入关键词搜索文章、专栏、周刊或分类</div>';

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const highlightText = (text: string, query: string) => {
  const trimmed = query.trim();
  if (!trimmed) return escapeHtml(text);
  // 先在原始文本上切分命中段再分别转义，避免搜索 amp/lt/quot 等词时破坏 HTML 实体
  const pattern = new RegExp(`(${escapeRegExp(trimmed)})`, 'gi');
  return text
    .split(pattern)
    .map((part, index) =>
      index % 2 === 1 ? `<mark>${escapeHtml(part)}</mark>` : escapeHtml(part),
    )
    .join('');
};

export const normalizePathname = (pathname: string) => {
  if (pathname === '/') return '/';
  return pathname.endsWith('/') ? pathname : `${pathname}/`;
};

/** 兼容原始编码 ID 与解码后 ID（markdown-it-anchor 默认对中文与斜杠做 percent-encoding） */
export const findHashTarget = (hash: string): HTMLElement | null => {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!raw) return null;

  const direct = document.getElementById(raw);
  if (direct) return direct;

  try {
    const decoded = decodeURIComponent(raw);
    return (
      document.getElementById(decoded) ??
      document.getElementById(encodeURIComponent(decoded))
    );
  } catch {
    return null;
  }
};

export const scrollToHash = (hash: string, smooth: boolean): boolean => {
  const target = findHashTarget(hash);
  if (!target) return false;
  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  target.scrollIntoView({
    behavior: smooth && !reduceMotion ? 'smooth' : 'auto',
    block: 'start',
  });
  return true;
};

/** 从 Pagefind 返回的 sub_results 中提取去重后的章节锚点列表 */
const extractAnchoredSubs = (data: SearchPageData): SearchSubResult[] => {
  const subResults = Array.isArray(data.sub_results) ? data.sub_results : [];
  const seenUrls = new Set<string>();
  const anchored: SearchSubResult[] = [];

  for (const sub of subResults) {
    if (!sub?.url) continue;
    const hasAnchor = Boolean(sub.anchor?.id || sub.url.includes('#'));
    if (!hasAnchor || seenUrls.has(sub.url)) continue;
    seenUrls.add(sub.url);
    anchored.push(sub);
    if (anchored.length >= MAX_SUB_RESULTS) break;
  }
  return anchored;
};

const stripHeadingHash = (title: string) => title.replace(/^#+\s*/, '').trim();

export const renderSearchResultsHtml = (
  pages: SearchPageData[],
  query: string,
): string => {
  if (pages.length === 0) {
    return '<div class="text-center py-10 text-muted">没有找到相关内容</div>';
  }

  const safeQuery = escapeHtml(query.trim());
  const itemsHtml = pages
    .map((data) => {
      const pageTitle = String(data.meta?.title || data.url || '');
      const pageType = data.meta?.type ? escapeHtml(data.meta.type) : '';
      const anchoredSubs = extractAnchoredSubs(data);
      const firstSub = data.sub_results?.[0];
      const firstSubHasAnchor = Boolean(
        firstSub && (firstSub.anchor?.id || firstSub.url?.includes('#')),
      );
      // 若首个命中点本身就在某个小节内，主链接直接指向该锚点；其余匹配小节在下方单独列出
      const primaryUrl =
        firstSubHasAnchor && firstSub?.url ? firstSub.url : data.url;
      const primaryExcerpt =
        firstSubHasAnchor && firstSub?.excerpt
          ? firstSub.excerpt
          : data.excerpt;
      const primaryAnchorTitle =
        firstSubHasAnchor && firstSub?.title
          ? stripHeadingHash(firstSub.title)
          : '';
      const extraSubs = anchoredSubs.filter((sub) => sub.url !== primaryUrl);

      const safePrimaryUrl = escapeHtml(primaryUrl);
      const safePrimaryExcerpt = escapeHtml(primaryExcerpt);
      const subLinksHtml =
        extraSubs.length > 0
          ? `<div class="mt-1 ml-3 pl-3 border-l border-base-border space-y-1">${extraSubs
              .map((sub) => {
                const safeSubUrl = escapeHtml(sub.url);
                const safeSubExcerpt = escapeHtml(sub.excerpt);
                const cleanSubTitle = stripHeadingHash(sub.title);
                return `<a href="${safeSubUrl}" data-search-link data-search-query="${safeQuery}" data-search-excerpt="${safeSubExcerpt}" data-track="search_result_click" data-track-url="${safeSubUrl}" class="block px-2.5 py-2 rounded-md transition-colors hover:bg-base-hover data-[selected=true]:bg-base-hover">
                  <div class="flex items-center gap-1.5 text-sm font-medium text-base-text">
                    <span class="text-muted shrink-0" aria-hidden="true">#</span>
                    <span class="truncate">${highlightText(cleanSubTitle, query)}</span>
                  </div>
                  <p class="mt-0.5 text-xs text-muted line-clamp-2 text-ellipsis">${sub.excerpt}</p>
                </a>`;
              })
              .join('')}</div>`
          : '';

      return `<li>
        <a href="${safePrimaryUrl}" data-search-link data-search-query="${safeQuery}" data-search-excerpt="${safePrimaryExcerpt}" data-track="search_result_click" data-track-url="${safePrimaryUrl}" class="block p-3 rounded-lg transition-colors hover:bg-base-hover data-[selected=true]:bg-base-hover">
          <div class="flex items-baseline justify-between gap-4 mb-1">
            <span class="min-w-0 text-base font-medium text-base-text">${highlightText(pageTitle, query)}</span>
            ${pageType ? `<span class="shrink-0 text-xs text-muted">${pageType}</span>` : ''}
          </div>
          ${
            primaryAnchorTitle
              ? `<div class="flex items-center gap-1 text-xs text-base-text-light mb-1"><span class="text-muted" aria-hidden="true">#</span><span class="truncate">${highlightText(primaryAnchorTitle, query)}</span></div>`
              : ''
          }
          <p class="text-sm text-muted line-clamp-2 text-ellipsis">${primaryExcerpt}</p>
        </a>
        ${subLinksHtml}
      </li>`;
    })
    .join('');

  return `<ul data-search-list class="space-y-1">${itemsHtml}</ul>`;
};
