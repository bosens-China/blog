import { getLanguageLabel, isPlainTextLang } from './codeLang';

export interface CodeFenceMeta {
  lang: string;
  title: string;
  displayLabel: string;
  langBadge: string;
}

const TITLE_ATTR_RE = /\btitle=(?:"([^"]+)"|'([^']+)')/;

/** 从围栏 info 中提取语言与可选的 title="..." 文件名标题 */
export function parseCodeFenceMeta(info = ''): CodeFenceMeta {
  const trimmed = info.trim();
  const lang = trimmed.split(/\s+/)[0] || '';
  const match = TITLE_ATTR_RE.exec(trimmed);
  const title = (match?.[1] ?? match?.[2] ?? '').trim();
  const langLabel = getLanguageLabel(lang);
  const titleLower = title.toLowerCase();
  const showLangBadge =
    Boolean(title) &&
    Boolean(lang) &&
    !isPlainTextLang(lang) &&
    titleLower !== langLabel.toLowerCase() &&
    titleLower !== lang.toLowerCase();

  return {
    lang,
    title,
    displayLabel: title || langLabel,
    // 仅在显式写了文件名且与语言名不同时，右侧补充轻量语言标签
    langBadge: showLangBadge ? langLabel : '',
  };
}
