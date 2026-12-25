import { navigate } from 'astro:transitions/client';
import {
  EMPTY_SEARCH_HINT_HTML,
  MAX_SEARCH_RESULTS,
  normalizePathname,
  renderSearchResultsHtml,
  scrollToHash,
  type SearchPageData,
} from '@/utils/search';
import {
  locateAndHighlightMatch,
  type SearchJumpTarget,
} from '@/utils/searchHighlight';

let pagefindPromise: Promise<boolean> | null = null;
let pendingJumpTarget: SearchJumpTarget | null = null;
let cleanupSearch: (() => void) | null = null;

const ensurePagefind = async (): Promise<boolean> => {
  if (window.pagefind) return true;
  if (import.meta.env.DEV) return false;

  pagefindPromise ??= (async () => {
    try {
      const pagefindUrl = '/pagefind/pagefind.js';
      const pagefind = await import(/* @vite-ignore */ pagefindUrl);
      window.pagefind = pagefind;
      await window.pagefind?.init?.();
      return Boolean(window.pagefind);
    } catch (error) {
      console.warn('页面查找搜索不可用', error);
      pagefindPromise = null;
      return false;
    }
  })();

  return pagefindPromise;
};

export function initSearch(): void {
  cleanupSearch?.();
  cleanupSearch = null;

  // 跨页跳转完成后校验目标路径，避免导航被中断覆盖后误在无关页面滚动标亮
  if (pendingJumpTarget) {
    const target = pendingJumpTarget;
    pendingJumpTarget = null;
    if (
      !target.pathname ||
      normalizePathname(window.location.pathname) === target.pathname
    ) {
      requestAnimationFrame(() => {
        locateAndHighlightMatch(target, false);
      });
    }
  } else if (window.location.hash && window.scrollY === 0) {
    const hash = window.location.hash;
    requestAnimationFrame(() => {
      scrollToHash(hash, false);
    });
  }

  const trigger = document.querySelector<HTMLButtonElement>(
    '[data-search-trigger]',
  );
  const dialog = document.querySelector<HTMLDialogElement>(
    '[data-search-dialog]',
  );
  const input = document.querySelector<HTMLInputElement>('[data-search-input]');
  const clearBtn = document.querySelector<HTMLButtonElement>(
    '[data-search-clear]',
  );
  const closeBtn = document.querySelector<HTMLButtonElement>(
    '[data-search-close]',
  );
  const loadingEl = document.querySelector<HTMLElement>(
    '[data-search-loading]',
  );
  const bodyEl = document.querySelector<HTMLElement>('[data-search-body]');
  const shortcutEl = document.querySelector<HTMLElement>(
    '[data-search-shortcut]',
  );

  if (!trigger || !dialog || !input || !loadingEl || !bodyEl) return;

  const isMac = /Mac|iPod|iPhone|iPad/i.test(navigator.userAgent);
  const shortcutSymbol = isMac ? '⌘' : 'Ctrl';
  if (shortcutEl) shortcutEl.textContent = `${shortcutSymbol} K`;
  trigger.title = `搜索（${shortcutSymbol} K）`;

  let selectedIndex = -1;
  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  let searchSeq = 0;
  let currentAnimation: Animation | null = null;
  let isClosing = false;

  const getLinks = () => [
    ...bodyEl.querySelectorAll<HTMLAnchorElement>('[data-search-link]'),
  ];

  const setSelected = (nextIndex: number) => {
    const links = getLinks();
    selectedIndex = nextIndex;
    links.forEach((link, idx) => {
      const active = idx === selectedIndex;
      link.dataset.selected = String(active);
      if (active) {
        link.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });
  };

  const syncClearButton = () => {
    if (clearBtn) {
      clearBtn.hidden = input.value.length === 0;
    }
  };

  const resetState = () => {
    searchSeq += 1;
    clearTimeout(searchTimer);
    input.value = '';
    syncClearButton();
    loadingEl.hidden = true;
    selectedIndex = -1;
    bodyEl.innerHTML = EMPTY_SEARCH_HINT_HTML;
  };

  const openDialog = () => {
    isClosing = false;
    currentAnimation?.cancel();
    currentAnimation = null;

    if (!dialog.open) {
      dialog.showModal();
    }
    trigger.setAttribute('aria-expanded', 'true');
    input.focus();
    void ensurePagefind();

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (!reduceMotion) {
      currentAnimation = dialog.animate(
        { opacity: ['0', '1'] },
        { duration: 150, easing: 'ease-out', fill: 'forwards' },
      );
    } else {
      dialog.style.opacity = '1';
    }
  };

  const closeDialog = (immediate = false) => {
    if (!dialog.open) return;
    if (isClosing && !immediate) return;
    isClosing = true;
    currentAnimation?.cancel();
    currentAnimation = null;
    trigger.setAttribute('aria-expanded', 'false');

    const finishClose = () => {
      isClosing = false;
      if (dialog.open) dialog.close();
      dialog.style.opacity = '';
      resetState();
    };

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (immediate || reduceMotion) {
      finishClose();
      return;
    }

    currentAnimation = dialog.animate(
      { opacity: [getComputedStyle(dialog).opacity || '1', '0'] },
      { duration: 150, easing: 'ease-out', fill: 'forwards' },
    );
    currentAnimation.onfinish = finishClose;
  };

  const navigateToLink = (link: HTMLAnchorElement) => {
    const targetUrl = new URL(link.href, window.location.origin);
    const relativeUrl = `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`;
    const targetPathname = normalizePathname(targetUrl.pathname);
    const isSamePage =
      targetPathname === normalizePathname(window.location.pathname);
    const jumpTarget: SearchJumpTarget = {
      pathname: targetPathname,
      hash: targetUrl.hash,
      query: link.dataset.searchQuery ?? input.value.trim(),
      excerptHtml: link.dataset.searchExcerpt ?? '',
    };

    // 先同步关闭弹窗，再执行跳转与精准句子定位，避免顶层 dialog 干扰滚动
    closeDialog(true);

    if (isSamePage) {
      if (targetUrl.hash) {
        history.pushState(history.state, '', relativeUrl);
      }
      locateAndHighlightMatch(jumpTarget, true);
      return;
    }

    pendingJumpTarget = jumpTarget;
    void navigate(relativeUrl);
  };

  const runSearch = async (query: string) => {
    const trimmed = query.trim();
    const seq = ++searchSeq;

    if (!trimmed) {
      loadingEl.hidden = true;
      selectedIndex = -1;
      bodyEl.innerHTML = EMPTY_SEARCH_HINT_HTML;
      return;
    }

    loadingEl.hidden = false;
    try {
      const ready = await ensurePagefind();
      if (seq !== searchSeq) return;

      if (!ready || !window.pagefind) {
        bodyEl.innerHTML = import.meta.env.DEV
          ? '<div class="text-center py-10 text-muted text-sm">开发环境未生成搜索索引，请运行 build / preview 后体验搜索</div>'
          : '<div class="text-center py-10 text-muted text-sm">搜索索引加载失败，请稍后重试</div>';
        return;
      }

      const searchResult = await window.pagefind.search(trimmed);
      const pages = await Promise.all(
        searchResult.results
          .slice(0, MAX_SEARCH_RESULTS)
          .map((item) => item.data() as Promise<SearchPageData>),
      );
      if (seq !== searchSeq) return;

      selectedIndex = -1;
      bodyEl.innerHTML = renderSearchResultsHtml(pages, trimmed);
    } catch (error) {
      if (seq !== searchSeq) return;
      console.error('搜索失败：', error);
      bodyEl.innerHTML =
        '<div class="text-center py-10 text-muted text-sm">搜索出错，请稍后重试</div>';
    } finally {
      if (seq === searchSeq) {
        loadingEl.hidden = true;
      }
    }
  };

  const handleTriggerClick = () => {
    if (dialog.open && !isClosing) closeDialog();
    else openDialog();
  };

  const handleDialogCancel = (event: Event) => {
    event.preventDefault();
    closeDialog();
  };

  const handleDialogClick = (event: MouseEvent) => {
    if (event.target === dialog) {
      closeDialog();
    }
  };

  const handleInput = () => {
    syncClearButton();
    clearTimeout(searchTimer);
    const value = input.value;
    if (!value.trim()) {
      void runSearch('');
      return;
    }
    searchTimer = setTimeout(() => {
      void runSearch(value);
    }, 200);
  };

  const handleClearClick = () => {
    resetState();
    input.focus();
  };

  const handleCloseClick = () => {
    closeDialog();
  };

  const handleBodyClick = (event: MouseEvent) => {
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>(
      '[data-search-link]',
    );
    if (!link) return;
    // 允许用户使用新标签页快捷键（Cmd/Ctrl/Shift/中键）打开结果
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    navigateToLink(link);
  };

  const handleBodyMouseMove = (event: MouseEvent) => {
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>(
      '[data-search-link]',
    );
    if (!link) return;
    const links = getLinks();
    const idx = links.indexOf(link);
    if (idx !== -1 && idx !== selectedIndex) {
      selectedIndex = idx;
      links.forEach((item, i) => {
        item.dataset.selected = String(i === selectedIndex);
      });
    }
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (dialog.open && !isClosing) closeDialog();
      else openDialog();
      return;
    }

    if (!dialog.open) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      closeDialog();
      return;
    }

    const links = getLinks();
    if (links.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelected(selectedIndex + 1 >= links.length ? 0 : selectedIndex + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelected(selectedIndex - 1 < 0 ? links.length - 1 : selectedIndex - 1);
    } else if (event.key === 'Enter') {
      // 中文输入法正在组词时按回车用于确认选词，不触发结果跳转
      if (event.isComposing) return;
      event.preventDefault();
      const activeLink = selectedIndex >= 0 ? links[selectedIndex] : links[0];
      if (activeLink) {
        navigateToLink(activeLink);
      }
    }
  };

  trigger.addEventListener('click', handleTriggerClick);
  dialog.addEventListener('cancel', handleDialogCancel);
  dialog.addEventListener('click', handleDialogClick);
  input.addEventListener('input', handleInput);
  clearBtn?.addEventListener('click', handleClearClick);
  closeBtn?.addEventListener('click', handleCloseClick);
  bodyEl.addEventListener('click', handleBodyClick);
  bodyEl.addEventListener('mousemove', handleBodyMouseMove);
  window.addEventListener('keydown', handleKeyDown);

  cleanupSearch = () => {
    clearTimeout(searchTimer);
    currentAnimation?.cancel();
    trigger.removeEventListener('click', handleTriggerClick);
    dialog.removeEventListener('cancel', handleDialogCancel);
    dialog.removeEventListener('click', handleDialogClick);
    input.removeEventListener('input', handleInput);
    clearBtn?.removeEventListener('click', handleClearClick);
    closeBtn?.removeEventListener('click', handleCloseClick);
    bodyEl.removeEventListener('click', handleBodyClick);
    bodyEl.removeEventListener('mousemove', handleBodyMouseMove);
    window.removeEventListener('keydown', handleKeyDown);
  };
}
