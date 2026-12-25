import { createHash } from 'node:crypto';
import type MarkdownIt from 'markdown-it';
import type { Options as MarkdownItOptions } from 'markdown-it';
import type Token from 'markdown-it/lib/token.mjs';
import { parseCodeFenceMeta } from './codeMeta';

export interface CodeTabsOptions {
  /** 渲染单个代码块主体（Shiki <pre>） */
  renderCode: (
    tokens: Token[],
    idx: number,
    options: MarkdownItOptions,
    env: unknown,
    self: MarkdownIt['renderer'],
  ) => string;
  /** 生成统一工具栏右侧按钮（自动换行 + 复制） */
  renderActions: (lang: string, wrapped: boolean) => string;
}

/**
 * 多标签代码块容器（::: code-group ... :::）
 * - 内部直接写普通 Markdown 代码围栏，在 GitHub Issues 中也能自然降级为顺序代码块
 * - 顶栏与普通代码块完全一致：左侧标签页，右侧自动换行与一键复制
 */
export function codeTabsPlugin(md: MarkdownIt, opts: CodeTabsOptions): void {
  md.block.ruler.before(
    'fence',
    'code_tabs',
    (state, startLine, endLine, silent) => {
      if (state.sCount[startLine]! - state.blkIndent >= 4) return false;
      const lineAt = (line: number) =>
        state.src.slice(
          state.bMarks[line]! + state.tShift[line]!,
          state.eMarks[line],
        );

      if (!/^:::[ \t]*code-group[ \t]*$/.test(lineAt(startLine))) return false;

      let nextLine = startLine + 1;
      let inFence = false;
      let fenceChar = '';
      let fenceLen = 0;

      for (; nextLine < endLine; nextLine++) {
        const line = lineAt(nextLine);
        const fenceMatch = /^(`{3,}|~{3,})/.exec(line.trim());
        if (fenceMatch) {
          const marker = fenceMatch[1]!;
          if (!inFence) {
            inFence = true;
            fenceChar = marker[0]!;
            fenceLen = marker.length;
          } else if (
            marker[0] === fenceChar &&
            marker.length >= fenceLen &&
            line.trim() === fenceChar.repeat(marker.length)
          ) {
            inFence = false;
          }
          continue;
        }
        if (!inFence && /^:::[ \t]*$/.test(line)) break;
      }

      if (nextLine === endLine) return false;

      const innerSrc = state.src.slice(
        state.bMarks[startLine + 1]!,
        state.bMarks[nextLine]!,
      );
      const innerTokens = md
        .parse(innerSrc, state.env)
        .filter((token) => token.type === 'fence');

      if (innerTokens.length < 2) return false;
      if (silent) return true;

      const token = state.push('code_tabs', 'div', 0);
      token.children = innerTokens;
      token.map = [startLine, nextLine + 1];
      state.line = nextLine + 1;
      return true;
    },
    { alt: ['paragraph', 'reference', 'blockquote', 'list'] },
  );

  md.renderer.rules.code_tabs = (tokens, index, options, env, self) => {
    const token = tokens[index]!;
    const fences = (token.children ?? []) as Token[];
    if (fences.length === 0) return '';

    env.hasCodeTabs = true;
    const escape = md.utils.escapeHtml;
    const groupSeed = fences.map((f) => `${f.info}\0${f.content}`).join('\0');
    const groupId = `tabs-${createHash('sha256').update(`${index}\0${groupSeed}`).digest('hex').slice(0, 10)}`;

    const tabsHtml = fences
      .map((fence, tabIndex) => {
        const meta = parseCodeFenceMeta(fence.info);
        const label = escape(meta.displayLabel);
        const tabLang = escape(meta.lang || 'text');
        const active = tabIndex === 0;
        return `<button type="button" role="tab" id="${groupId}-tab-${tabIndex}" aria-selected="${active}" aria-controls="${groupId}-panel-${tabIndex}" tabindex="${active ? '0' : '-1'}" data-code-tab="${tabIndex}" data-code-lang="${tabLang}" class="code-tab-btn${active ? ' is-active' : ''}">${label}</button>`;
      })
      .join('');

    const panelsHtml = fences
      .map((fence, tabIndex) => {
        const active = tabIndex === 0;
        const preHtml = opts.renderCode([fence], 0, options, env, self);
        return `<div role="tabpanel" id="${groupId}-panel-${tabIndex}" aria-labelledby="${groupId}-tab-${tabIndex}" data-code-tab-panel="${tabIndex}"${active ? '' : ' hidden'}>${preHtml}</div>`;
      })
      .join('');

    const firstLang = parseCodeFenceMeta(fences[0]?.info).lang;
    return `<div class="code-container code-tabs not-prose" data-code-tabs>
      <div class="code-header code-tabs-header" data-pagefind-ignore>
        <div class="code-tabs-list" role="tablist" aria-label="代码标签页">${tabsHtml}</div>
        <div class="code-actions">${opts.renderActions(firstLang, false)}</div>
      </div>
      <div class="code-tabs-panels">${panelsHtml}</div>
    </div>`;
  };
}
