import type MarkdownIt from 'markdown-it';
import type Token from 'markdown-it/lib/token.mjs';
import { alert } from '@mdit/plugin-alert';

const ALERT_META: Record<string, { label: string; icon: string }> = {
  note: { label: '备注', icon: 'i-carbon-information' },
  tip: { label: '提示', icon: 'i-carbon-idea' },
  important: { label: '重要', icon: 'i-carbon-star' },
  warning: { label: '注意', icon: 'i-carbon-warning' },
  caution: { label: '警告', icon: 'i-carbon-warning-alt' },
};

/** GitHub Alerts 插件：将 > [!NOTE] 等原生提示语法渲染为统一极简语义卡片 */
export function alertPlugin(md: MarkdownIt): void {
  md.use(alert, {
    alertNames: Object.keys(ALERT_META),
    deep: true,
    openRenderer: (tokens: Token[], index: number) => {
      const type = tokens[index]?.markup || 'note';
      return `<aside class="md-alert md-alert-${type}" role="note">`;
    },
    titleRenderer: (tokens: Token[], index: number) => {
      const type = tokens[index]?.markup || 'note';
      const meta = ALERT_META[type] ?? ALERT_META.note!;
      return `<p class="md-alert-title"><span class="${meta.icon} w-4 h-4 shrink-0" aria-hidden="true"></span><span>${meta.label}</span></p>`;
    },
    closeRenderer: () => '</aside>',
  });
}
