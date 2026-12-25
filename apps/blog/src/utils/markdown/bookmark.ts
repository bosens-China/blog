import type MarkdownIt from 'markdown-it';
import type Token from 'markdown-it/lib/token.mjs';
import { siteMeta, sortedPosts } from '@/utils/data';
import { formatDate } from '@/utils/date';
import { routes } from '@/utils/routes';

interface BookmarkData {
  href: string;
  title: string;
  description: string;
  meta: string;
  external: boolean;
}

const CARD_TITLE_RE = /^card(?::\s*(.*))?$/i;
const INTERNAL_ARTICLE_RE = /^\/articles\/(\d+)\/?$/;

function resolveBookmark(
  href: string,
  linkText: string,
  rawTitle: string,
): BookmarkData | undefined {
  const match = CARD_TITLE_RE.exec(rawTitle.trim());
  if (!match) return undefined;

  const customDesc = (match[1] ?? '').trim();
  const internalMatch = INTERNAL_ARTICLE_RE.exec(href);

  // 站内文章卡片：自动从构建数据补齐真实标题、分类、日期与摘要，零网络依赖
  if (internalMatch) {
    const number = Number(internalMatch[1]);
    const post = sortedPosts.find((item) => item.number === number);
    if (post) {
      const dateStr = formatDate(post.created_at);
      const category = post.labels[0]?.name || '文章';
      const seoDesc = siteMeta.posts_meta[String(post.id)]?.seo?.description;
      return {
        href: routes.article(post.number),
        title: linkText.trim() || post.title,
        description: customDesc || seoDesc || '',
        meta: `${category} · ${dateStr}`,
        external: false,
      };
    }
  }

  let host = href;
  let external = false;
  try {
    const parsed = new URL(href);
    external = parsed.protocol === 'http:' || parsed.protocol === 'https:';
    host = parsed.hostname.replace(/^www\./, '');
  } catch {
    external = false;
  }

  return {
    href,
    title: linkText.trim() || host,
    description: customDesc,
    meta: host,
    external,
  };
}

function matchStandaloneCardLink(inline: Token): BookmarkData | undefined {
  const children = (inline.children ?? []).filter(
    (child) => !(child.type === 'text' && !child.content.trim()),
  );
  if (children.length < 2) return undefined;
  const open = children[0];
  const close = children.at(-1);
  if (open?.type !== 'link_open' || close?.type !== 'link_close') {
    return undefined;
  }
  if (
    children
      .slice(1, -1)
      .some(
        (child) => child.type === 'link_open' || child.type === 'link_close',
      )
  ) {
    return undefined;
  }

  const rawTitle = open.attrGet('title') ?? '';
  if (!rawTitle) return undefined;

  const href = open.attrGet('href') ?? '';
  if (!href) return undefined;

  const innerText = children
    .slice(1, -1)
    .map((child) => child.content)
    .join('');

  return resolveBookmark(href, innerText, rawTitle);
}

/**
 * 极简书签卡片插件：
 * 独占一行的 [标题](url "card") 或 [标题](url "card: 简介") 渲染为统一风格的书签卡片；
 * 在 GitHub Issues 中优雅降级为普通文字链接。
 */
export function bookmarkPlugin(md: MarkdownIt): void {
  md.core.ruler.push('bookmark_card', (state) => {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      const inline = tokens[i + 1];
      if (
        token?.type !== 'paragraph_open' ||
        inline?.type !== 'inline' ||
        tokens[i + 2]?.type !== 'paragraph_close'
      ) {
        continue;
      }

      const card = matchStandaloneCardLink(inline);
      if (!card) continue;

      const escape = md.utils.escapeHtml;
      const attrs = card.external
        ? ' target="_blank" rel="noopener noreferrer"'
        : '';
      const iconClass = card.external
        ? 'i-carbon-arrow-up-right'
        : 'i-carbon-arrow-right';

      const block = new state.Token('html_block', '', 0);
      block.content = `<a href="${escape(card.href)}"${attrs} class="md-bookmark not-prose">
        <span class="md-bookmark-body">
          <span class="md-bookmark-title">${escape(card.title)}</span>
          ${card.description ? `<span class="md-bookmark-desc">${escape(card.description)}</span>` : ''}
          <span class="md-bookmark-meta">${escape(card.meta)}</span>
        </span>
        <span class="md-bookmark-arrow ${iconClass}" aria-hidden="true"></span>
      </a>`;
      tokens.splice(i, 3, block);
    }
  });
}
