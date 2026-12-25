import type MarkdownIt from 'markdown-it';
import type Token from 'markdown-it/lib/token.mjs';
import { generateResponsiveImageAttrs } from '../image';

const MEANINGLESS_ALT_RE = /^(?:image|img|pic|picture|photo|untitled)$/i;

/**
 * 并排图片画廊（::: gallery [标题] ... :::）
 * - 支持 2～3 张图并排展示，窄屏自动单列回退
 * - 每张图接入站点统一灯箱缩放（data-gallery-src）
 */
export function galleryPlugin(md: MarkdownIt): void {
  md.block.ruler.before(
    'fence',
    'image_gallery',
    (state, startLine, endLine, silent) => {
      if (state.sCount[startLine]! - state.blkIndent >= 4) return false;
      const lineAt = (line: number) =>
        state.src.slice(
          state.bMarks[line]! + state.tShift[line]!,
          state.eMarks[line],
        );

      const opening = /^:::[ \t]*gallery(?:[ \t]+(.*))?$/.exec(
        lineAt(startLine),
      );
      if (!opening) return false;

      const images: Token[] = [];
      let nextLine = startLine + 1;
      for (; nextLine < endLine; nextLine++) {
        const line = lineAt(nextLine);
        if (!line.trim()) continue;
        if (
          state.sCount[nextLine]! < state.blkIndent ||
          state.sCount[nextLine]! - state.blkIndent >= 4
        ) {
          return false;
        }
        if (/^:::[ \t]*$/.test(line)) break;

        const children =
          md.parseInline(line.trim(), state.env)[0]?.children ?? [];
        if (children.length !== 1 || children[0]?.type !== 'image') {
          return false;
        }
        images.push(children[0]);
      }

      if (nextLine === endLine || images.length < 2) return false;
      if (silent) return true;

      const token = state.push('image_gallery', 'figure', 0);
      token.content = opening[1]?.trim() ?? '';
      token.children = images;
      token.map = [startLine, nextLine + 1];
      state.line = nextLine + 1;
      return true;
    },
    { alt: ['paragraph', 'reference', 'blockquote', 'list'] },
  );

  md.renderer.rules.image_gallery = (tokens, index, _options, env) => {
    const token = tokens[index]!;
    const images = token.children ?? [];
    const escape = md.utils.escapeHtml;
    const groupTitle = escape(token.content);
    const colsClass =
      images.length === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3';

    const itemsHtml = images
      .map((image) => {
        const original = image.attrGet('src') ?? '';
        const rawCaption = md.renderer
          .renderInlineAsText(image.children ?? [], md.options, env)
          .trim();
        const caption =
          rawCaption && !MEANINGLESS_ALT_RE.test(rawCaption) ? rawCaption : '';
        const safeAlt = escape(caption);
        const safeOriginal = escape(original);
        const { src, srcset, webpSrcset, sizes } = generateResponsiveImageAttrs(
          original,
          480,
          'fit',
        );
        const imgTag = srcset
          ? `<picture class="block"><source srcset="${escape(webpSrcset ?? '')}" sizes="${escape(sizes ?? '')}" type="image/webp"><source srcset="${escape(srcset)}" sizes="${escape(sizes ?? '')}" type="image/jpeg"><img src="${escape(src)}" srcset="${escape(srcset)}" sizes="${escape(sizes ?? '')}" data-gallery-src="${safeOriginal}" alt="${safeAlt}" loading="lazy" class="md-gallery-img"></picture>`
          : `<img src="${safeOriginal}" data-gallery-src="${safeOriginal}" alt="${safeAlt}" loading="lazy" class="md-gallery-img">`;

        return `<figure class="m-0 flex flex-col gap-1.5">
          ${imgTag}
          ${safeAlt ? `<figcaption class="text-xs text-center text-base-text-light leading-relaxed">${safeAlt}</figcaption>` : ''}
        </figure>`;
      })
      .join('');

    return `<figure class="md-gallery not-prose my-7">
      <div class="grid gap-3 ${colsClass}">${itemsHtml}</div>
      ${groupTitle ? `<figcaption class="mt-2.5 text-center text-xs text-base-text-light">${groupTitle}</figcaption>` : ''}
    </figure>`;
  };
}
