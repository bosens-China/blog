import { findHashTarget, scrollToHash } from './search';

export interface SearchJumpTarget {
  pathname?: string;
  hash: string;
  query: string;
  excerptHtml: string;
}

interface TextSegment {
  node: Text;
  block: Element | null;
  startOffset: number;
  endOffset: number;
}

interface IndexedText {
  normalized: string;
  normalizedLower: string;
  /** normalized 中每个字符对应的原始 DOM Text 节点与偏移 */
  positions: Array<{ node: Text; offset: number }>;
}

const HIGHLIGHT_NAME = 'search-target';
const HIGHLIGHT_DURATION_MS = 3200;

let highlightTimer: ReturnType<typeof setTimeout> | undefined;
let activeFallbackEl: HTMLElement | null = null;
let dismissListenersBound = false;

export const clearSearchHighlight = () => {
  clearTimeout(highlightTimer);
  highlightTimer = undefined;

  if (typeof CSS !== 'undefined' && 'highlights' in CSS) {
    CSS.highlights.delete(HIGHLIGHT_NAME);
  }
  if (activeFallbackEl) {
    activeFallbackEl.classList.remove('search-target-flash');
    activeFallbackEl = null;
  }
};

const bindAutoDismiss = () => {
  if (dismissListenersBound) return;
  dismissListenersBound = true;
  document.addEventListener('astro:before-swap', clearSearchHighlight);
};

const getHeadingLevel = (el: Element): number | null => {
  const match = /^H([1-6])$/.exec(el.tagName);
  return match ? Number(match[1]) : null;
};

/** 收集目标章节（从锚点标题到下一个同级/更高级标题之间）或整篇正文的节点集合 */
const collectScopeRoots = (heading: HTMLElement | null): Element[] => {
  if (heading && heading.parentElement) {
    const level = getHeadingLevel(heading);
    if (level !== null) {
      const nodes: Element[] = [heading];
      let cursor = heading.nextElementSibling;
      while (cursor) {
        const cursorLevel = getHeadingLevel(cursor);
        if (cursorLevel !== null && cursorLevel <= level) break;
        nodes.push(cursor);
        cursor = cursor.nextElementSibling;
      }
      return nodes;
    }
    return [heading];
  }

  const prose =
    document.querySelector<HTMLElement>('[data-pagefind-body] .prose') ??
    document.querySelector<HTMLElement>('[data-pagefind-body]') ??
    document.querySelector<HTMLElement>('.prose');
  return prose ? [prose] : [];
};

const shouldSkipElement = (el: Element | null): boolean => {
  if (!el) return false;
  return Boolean(
    el.closest(
      'script, style, noscript, template, [data-pagefind-ignore], .anchor-link',
    ),
  );
};

const BLOCK_SELECTOR =
  'p, li, div, h1, h2, h3, h4, h5, h6, blockquote, td, th, dt, dd, pre, figcaption';

/** 将作用域内的文本节点压平为折叠空白后的连续字符串，并保留到原始 DOM 节点的精确映射 */
const buildIndexedText = (roots: Element[]): IndexedText => {
  const segments: TextSegment[] = [];
  for (const root of roots) {
    if (shouldSkipElement(root)) continue;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let current = walker.nextNode();
    while (current) {
      const textNode = current as Text;
      if (
        textNode.nodeValue &&
        !shouldSkipElement(textNode.parentElement) &&
        textNode.nodeValue.trim().length > 0
      ) {
        segments.push({
          node: textNode,
          block: textNode.parentElement?.closest(BLOCK_SELECTOR) ?? root,
          startOffset: 0,
          endOffset: textNode.nodeValue.length,
        });
      }
      current = walker.nextNode();
    }
  }

  const chars: string[] = [];
  const positions: Array<{ node: Text; offset: number }> = [];
  let prevWasSpace = true;
  let prevBlock: Element | null = null;

  for (const seg of segments) {
    // 仅跨块级元素边界时插入分隔空格，同块内行内标签（如 中文<strong>词</strong>）直接相连不插假空格
    if (
      prevBlock &&
      seg.block !== prevBlock &&
      !prevWasSpace &&
      positions.length > 0
    ) {
      chars.push(' ');
      positions.push({ node: seg.node, offset: seg.startOffset });
      prevWasSpace = true;
    }
    prevBlock = seg.block;

    const raw = seg.node.nodeValue ?? '';
    for (let i = seg.startOffset; i < seg.endOffset; i += 1) {
      const ch = raw[i];
      if (!ch) continue;
      if (/\s/.test(ch)) {
        if (!prevWasSpace) {
          chars.push(' ');
          positions.push({ node: seg.node, offset: i });
          prevWasSpace = true;
        }
      } else {
        chars.push(ch);
        positions.push({ node: seg.node, offset: i });
        prevWasSpace = false;
      }
    }
  }

  const normalized = chars.join('').trimEnd();
  return {
    normalized,
    normalizedLower: normalized.toLowerCase(),
    positions: positions.slice(0, normalized.length),
  };
};

const normalizeQueryText = (value: string) =>
  value
    .replace(/^[#\s]+/, '')
    .replace(/\s+/g, ' ')
    .trim();

/** 从 Pagefind 摘要 HTML 中提取上下文片段与高亮关键词，用于在正文里唯一定位命中的那一句 */
const parseExcerptHints = (excerptHtml: string, fallbackQuery: string) => {
  const doc = new DOMParser().parseFromString(excerptHtml, 'text/html');
  const container = doc.body;

  const markTexts = [...container.querySelectorAll('mark')]
    .map((el) => normalizeQueryText(el.textContent ?? ''))
    .filter((text) => text.length > 0);
  const uniqueMarks = [...new Set(markTexts)].sort(
    (a, b) => b.length - a.length,
  );

  const plain = normalizeQueryText(container.textContent ?? '');
  const firstMark = markTexts[0] ?? normalizeQueryText(fallbackQuery);
  const snippets: string[] = [];

  if (plain && firstMark) {
    const idx = plain.toLowerCase().indexOf(firstMark.toLowerCase());
    if (idx !== -1) {
      // 取命中词前后一小段作为上下文指纹，避开开头/结尾省略号与句点噪声
      const start = Math.max(0, idx - 14);
      const end = Math.min(plain.length, idx + firstMark.length + 14);
      const rawSnippet = plain
        .slice(start, end)
        .replace(/^[….\s#]+|[….\s]+$/g, '')
        .trim();
      if (rawSnippet.length >= firstMark.length + 4) {
        snippets.push(rawSnippet);
      }
    }
  }

  return {
    snippets,
    marks: uniqueMarks,
    query: normalizeQueryText(fallbackQuery),
  };
};

const createRangeFromIndices = (
  indexed: IndexedText,
  startIdx: number,
  endIdx: number,
): Range | null => {
  if (startIdx < 0 || endIdx <= startIdx || endIdx > indexed.positions.length) {
    return null;
  }
  const startPos = indexed.positions[startIdx];
  const endPos = indexed.positions[endIdx - 1];
  if (!startPos || !endPos) return null;

  try {
    const range = document.createRange();
    range.setStart(startPos.node, startPos.offset);
    range.setEnd(endPos.node, Math.min(endPos.offset + 1, endPos.node.length));
    return range;
  } catch {
    return null;
  }
};

const findMatchRangeInIndexed = (
  indexed: IndexedText,
  hints: ReturnType<typeof parseExcerptHints>,
): Range | null => {
  const haystack = indexed.normalizedLower;
  if (!haystack) return null;

  // 1. 优先用上下文指纹精准定位到那一句，再把高亮聚焦到句中的关键词上
  for (const snippet of hints.snippets) {
    const snippetLower = snippet.toLowerCase();
    const ctxIdx = haystack.indexOf(snippetLower);
    if (ctxIdx !== -1) {
      const primaryTerm = hints.marks[0] || hints.query;
      if (primaryTerm) {
        const termOffset = snippetLower.indexOf(primaryTerm.toLowerCase());
        if (termOffset !== -1) {
          return createRangeFromIndices(
            indexed,
            ctxIdx + termOffset,
            ctxIdx + termOffset + primaryTerm.length,
          );
        }
      }
      return createRangeFromIndices(
        indexed,
        ctxIdx,
        ctxIdx + snippetLower.length,
      );
    }
  }

  // 2. 退化到 Pagefind 高亮词或用户输入词
  const candidates = [
    ...hints.marks,
    hints.query,
    ...hints.query.split(/\s+/).filter((token) => token.length >= 2),
  ].filter(Boolean);

  for (const term of candidates) {
    const idx = haystack.indexOf(term.toLowerCase());
    if (idx !== -1) {
      return createRangeFromIndices(indexed, idx, idx + term.length);
    }
  }

  return null;
};

const applyVisualHighlight = (range: Range) => {
  clearSearchHighlight();
  bindAutoDismiss();

  if (
    typeof CSS !== 'undefined' &&
    'highlights' in CSS &&
    typeof Highlight !== 'undefined'
  ) {
    CSS.highlights.set(HIGHLIGHT_NAME, new Highlight(range));
  } else {
    const container =
      range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
        ? (range.commonAncestorContainer as HTMLElement)
        : range.commonAncestorContainer.parentElement;
    const block = container?.closest<HTMLElement>(
      'p, li, blockquote, h1, h2, h3, h4, h5, h6, td, th',
    );
    if (block) {
      block.classList.add('search-target-flash');
      activeFallbackEl = block;
    }
  }

  highlightTimer = setTimeout(clearSearchHighlight, HIGHLIGHT_DURATION_MS);
};

const scrollRangeIntoView = (range: Range, smooth: boolean) => {
  const rect = range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return false;

  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  const preferredOffset = Math.max(120, Math.round(window.innerHeight * 0.28));
  const targetTop = Math.max(0, window.scrollY + rect.top - preferredOffset);

  window.scrollTo({
    top: targetTop,
    behavior: smooth && !reduceMotion ? 'smooth' : 'auto',
  });
  return true;
};

/**
 * 结合章节锚点与搜索摘要，精准滚动并柔和标亮命中的句子或标题。
 * 若正文未能匹配具体片段，则平稳退回章节锚点滚动。
 */
export const locateAndHighlightMatch = (
  target: SearchJumpTarget,
  smooth: boolean,
): boolean => {
  clearSearchHighlight();

  const heading = target.hash ? findHashTarget(target.hash) : null;
  const hints = parseExcerptHints(target.excerptHtml, target.query);

  // 若命中点本身就在目标标题里，优先按标准标题锚点对齐（与右侧目录高亮位置一致），并标亮标题词
  if (heading) {
    const headingIndexed = buildIndexedText([heading]);
    const headingMatch = findMatchRangeInIndexed(headingIndexed, {
      snippets: [],
      marks: hints.marks,
      query: hints.query,
    });
    const headingIsExcerptLead =
      Boolean(headingMatch) &&
      (hints.snippets.length === 0 ||
        hints.snippets.some((s) =>
          headingIndexed.normalizedLower.includes(s.toLowerCase()),
        ));

    if (headingMatch && headingIsExcerptLead) {
      scrollToHash(target.hash, smooth);
      applyVisualHighlight(headingMatch);
      return true;
    }
  }

  // 在目标章节正文里定位命中的那一句；找不到再放宽到整篇正文
  const sectionRoots = collectScopeRoots(heading);
  const bodyRoots = heading ? sectionRoots.slice(1) : sectionRoots;
  let range =
    bodyRoots.length > 0
      ? findMatchRangeInIndexed(buildIndexedText(bodyRoots), hints)
      : null;

  if (!range && heading) {
    range = findMatchRangeInIndexed(
      buildIndexedText(collectScopeRoots(null)),
      hints,
    );
  }

  if (range && scrollRangeIntoView(range, smooth)) {
    applyVisualHighlight(range);
    return true;
  }

  if (target.hash) {
    return scrollToHash(target.hash, smooth);
  }
  return false;
};
