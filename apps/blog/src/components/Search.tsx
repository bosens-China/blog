import React, { useState, useEffect, useRef, useCallback } from 'react';

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export default function Search() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1); // 当前选中的结果索引
  const [shortcutSymbol, setShortcutSymbol] = useState('Ctrl');

  const dialogRef = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    // 检测操作系统以显示正确的快捷键符号
    if (typeof navigator !== 'undefined') {
      const isMac = /Mac|iPod|iPhone|iPad/i.test(navigator.userAgent);
      setShortcutSymbol(isMac ? '⌘' : 'Ctrl');
    }
  }, []);

  // 初始化 Pagefind
  const initPagefind = async () => {
    if (window.pagefind) return;
    try {
      // 这里的注释是为了防止 Vite 在构建时尝试解析这个仅在运行时存在的资源
      // @ts-ignore
      const pagefind = await import('/pagefind/pagefind.js');
      window.pagefind = pagefind;
      await window.pagefind?.init?.();
    } catch (e) {
      console.warn('页面查找搜索不可用', e);
    }
  };

  const openSearch = useCallback(() => {
    setIsOpen(true);
    // 原生 dialog 会自动聚焦首个输入框
    void initPagefind();
  }, []);

  const closeSearch = useCallback(() => {
    setIsOpen(false);
  }, []);

  const toggleSearch = useCallback(() => {
    if (isOpen) closeSearch();
    else openSearch();
  }, [closeSearch, isOpen, openSearch]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const wasOpen = dialog.open;
    if (isOpen && !wasOpen) dialog.showModal();
    if (!dialog.open) return;

    // 关闭动画完成后再退出模态，保留焦点约束；重新打开时取消旧动画。
    const animation = dialog.animate(
      {
        opacity: [
          wasOpen ? getComputedStyle(dialog).opacity : '0',
          isOpen ? '1' : '0',
        ],
      },
      {
        duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 0
          : 200,
        easing: 'ease-out',
        fill: 'forwards',
      },
    );
    animation.onfinish = () => {
      if (!isOpen) dialog.close();
    };
    return () => {
      dialog.style.opacity = getComputedStyle(dialog).opacity;
      animation.cancel();
    };
  }, [isOpen]);

  // 处理键盘导航
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 切换搜索框: Meta+K 或 Ctrl+K
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        toggleSearch();
        return;
      }

      if (!isOpen) return;

      if (e.key === 'Escape') {
        closeSearch();
        return;
      }

      // 下箭头：选择下一个
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => {
          const next = prev + 1;
          return next >= results.length ? 0 : next;
        });
      }

      // 上箭头：选择上一个
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => {
          const next = prev - 1;
          return next < 0 ? results.length - 1 : next;
        });
      }

      // 回车：跳转
      if (e.key === 'Enter') {
        e.preventDefault();
        if (selectedIndex >= 0 && results[selectedIndex]) {
          const url = results[selectedIndex].data.url;
          window.location.href = url;
          closeSearch();
        } else if (results.length > 0) {
          // 如果没有选中任何项，默认跳转第一个
          window.location.href = results[0].data.url;
          closeSearch();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [closeSearch, isOpen, toggleSearch, results, selectedIndex]);

  // 当选中项改变时，自动滚动到可见区域
  useEffect(() => {
    if (selectedIndex >= 0 && listRef.current) {
      const activeItem = listRef.current.children[selectedIndex] as HTMLElement;
      if (activeItem) {
        activeItem.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [selectedIndex]);

  // 执行搜索
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setSelectedIndex(-1);
      return;
    }

    // 标记本次 effect 是否已被后续输入取代，丢弃过期响应，避免慢响应覆盖快响应
    let cancelled = false;

    const search = async () => {
      setLoading(true);
      try {
        // 确保搜索引擎已就绪：首次输入可能早于 pagefind 异步加载完成
        await initPagefind();
        if (cancelled || !window.pagefind) return;

        const searchResult = await window.pagefind.search(query);
        // 仅加载前 8 个结果以保证性能
        const processedResults = await Promise.all(
          searchResult.results.slice(0, 8).map(async (r) => {
            const data = await r.data();

            // 手动处理标题高亮：因为 Pagefind 不会自动高亮 meta.title
            const title = escapeHtml(
              String(data.meta?.title || data.url || ''),
            );
            const escapedQuery = escapeHtml(query).replace(
              /[.*+?^${}()|[\]\\]/g,
              '\\$&',
            );
            const regex = new RegExp(`(${escapedQuery})`, 'gi');
            const highlightedTitle = title.replace(regex, '<mark>$1</mark>');

            return {
              ...r,
              data: {
                ...data,
                highlightedTitle, // 将处理后的标题传递给组件
              },
            };
          }),
        );
        if (cancelled) return; // 丢弃过期响应
        setResults(processedResults);
        setSelectedIndex(-1); // 重置选中项
      } catch (e) {
        if (!cancelled) console.error('搜索失败：', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    const timer = setTimeout(search, 300); // 防抖
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const modalContent = (
    <dialog
      ref={dialogRef}
      aria-labelledby="search-dialog-title"
      aria-modal="true"
      className="fixed inset-0 z-[100] m-0 h-full w-full max-h-none max-w-none border-0 bg-black/40 p-0 backdrop-blur-sm dark:bg-black/60"
      onClose={() => {
        setQuery('');
        setResults([]);
        setSelectedIndex(-1);
      }}
      onCancel={(event) => {
        event.preventDefault();
        closeSearch();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeSearch();
      }}
    >
      <h2 id="search-dialog-title" className="sr-only">
        搜索文章
      </h2>
      <div className="mx-auto mt-20 w-[calc(100%-2rem)] max-w-2xl bg-base-bg border border-base-border rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[70vh] animate-zoom-in motion-reduce:animate-none md:mt-[15vh]">
        <div className="flex items-center px-4 border-b border-base-border">
          <div className="i-carbon-search w-5 h-5 text-muted mr-3"></div>
          <input
            type="text"
            aria-label="搜索文章、专栏、周刊"
            className="flex-1 h-14 bg-transparent outline-none text-base sm:text-lg text-base-text placeholder:text-muted"
            placeholder="搜索文章、专栏、周刊……"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {loading && (
            <div className="i-carbon-circle-dash w-5 h-5 animate-spin text-muted"></div>
          )}
        </div>

        <div className="overflow-y-auto p-2 [&_mark]:bg-base-hover [&_mark]:text-inherit [&_mark]:px-0.5 [&_mark]:rounded-sm">
          {results.length > 0 ? (
            <ul ref={listRef} className="space-y-1">
              {results.map((result, index) => (
                <li key={result.id}>
                  <a
                    href={result.data.url}
                    data-track="search_result_click"
                    data-track-url={result.data.url}
                    className={`block p-3 rounded-lg transition-colors group ${
                      index === selectedIndex
                        ? 'bg-base-hover'
                        : 'hover:bg-base-hover'
                    }`}
                    onClick={() => {
                      closeSearch();
                    }}
                    onMouseEnter={() => setSelectedIndex(index)}
                  >
                    <div className="flex items-baseline justify-between gap-4 mb-1">
                      <span
                        className="min-w-0 text-base font-medium text-base-text"
                        dangerouslySetInnerHTML={{
                          __html: result.data.highlightedTitle,
                        }}
                      />
                      {result.data.meta?.type && (
                        <span className="shrink-0 text-xs text-muted">
                          {result.data.meta.type}
                        </span>
                      )}
                    </div>
                    <p
                      className="text-sm text-muted line-clamp-2 text-ellipsis"
                      dangerouslySetInnerHTML={{ __html: result.data.excerpt }}
                    />
                  </a>
                </li>
              ))}
            </ul>
          ) : query ? (
            <div className="text-center py-10 text-muted">
              {loading ? '搜索中...' : '没有找到相关内容'}
            </div>
          ) : (
            <div className="text-center py-10 text-muted text-sm">
              输入关键词搜索文章、专栏、周刊或分类
            </div>
          )}
        </div>

        <div className="px-4 py-2 border-t border-base-border bg-base-fill flex justify-between items-center text-xs text-muted">
          <div className="flex gap-4">
            <span className="flex items-center gap-1">
              <kbd className="font-mono bg-base-bg border border-base-border px-1 rounded">
                ↵
              </kbd>{' '}
              选定
            </span>
            <span className="flex items-center gap-1">
              <kbd className="font-mono bg-base-bg border border-base-border px-1 rounded">
                ↓
              </kbd>{' '}
              <kbd className="font-mono bg-base-bg border border-base-border px-1 rounded">
                ↑
              </kbd>{' '}
              导航
            </span>
            <span className="flex items-center gap-1">
              <kbd className="font-mono bg-base-bg border border-base-border px-1 rounded">
                esc
              </kbd>{' '}
              关闭
            </span>
          </div>
          <div className="opacity-50">Pagefind</div>
        </div>
      </div>
    </dialog>
  );

  return (
    <>
      <button
        type="button"
        data-track="search_open"
        onClick={toggleSearch}
        className="h-8.5 px-2 sm:px-2.5 flex items-center gap-2 rounded-lg text-xs text-base-text-light hover:text-base-text hover:bg-base-fill/50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-text-light cursor-pointer"
        aria-label="搜索"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        title={`搜索（${shortcutSymbol} K）`}
      >
        <span
          className="i-carbon-search w-4 h-4 shrink-0"
          aria-hidden="true"
        ></span>
        <span className="hidden sm:inline-flex font-mono text-[11px] opacity-70 whitespace-nowrap">
          {shortcutSymbol} K
        </span>
      </button>

      {modalContent}
    </>
  );
}
