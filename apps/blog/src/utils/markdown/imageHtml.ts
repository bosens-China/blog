import type MarkdownIt from 'markdown-it';
import { generateResponsiveImageAttrs } from '@/utils/image';

const MEANINGLESS_ALT_RE = /^(?:image|img|pic|picture|photo|untitled)$/i;

/** 仅当作者填写了有意义的描述时才展示图注，避免把内部文件名暴露给读者 */
export const resolveImageCaption = (alt: string): string => {
  const trimmedAlt = alt.trim();
  return trimmedAlt && !MEANINGLESS_ALT_RE.test(trimmedAlt) ? trimmedAlt : '';
};

/** 后处理 Markdown 中直接书写的原始 HTML <img> 标签，补齐响应式 srcset、灯箱属性与题注 */
export function enhanceHtmlImages(html: string, md: MarkdownIt): string {
  return html.replace(
    /<img\s+([^>]*?(?:^|\s))src=(["'])([^"']+)\2([^>]*?)>/gi,
    (
      match,
      beforeSrc: string,
      _quote: string,
      src: string,
      afterSrc: string,
    ) => {
      if (/\sdata-gallery-src\s*=/i.test(match)) return match;

      const rawAlt = /(?:^|\s)alt\s*=\s*(["'])(.*?)\1/i.exec(match)?.[2] || '';
      const resolvedAlt = resolveImageCaption(md.utils.unescapeAll(rawAlt));
      const caption = md.utils.escapeHtml(resolvedAlt);
      const unescapedSrc = md.utils.unescapeAll(src);
      const safeSrc = md.utils.escapeHtml(unescapedSrc);
      const captionHtml = caption
        ? `<span class="article-image-caption">${caption}</span>`
        : '';
      const wrapImage = (image: string) =>
        `<span class="article-image block my-8">${image}${captionHtml}</span>`;

      if (/\ssrcset\s*=/i.test(match)) return wrapImage(match);

      const {
        src: newSrc,
        srcset,
        webpSrcset,
        sizes,
      } = generateResponsiveImageAttrs(unescapedSrc, 768, 'fit');
      const isError = unescapedSrc === '/error.svg';
      const loadingAttr = /\sloading\s*=/i.test(match) ? '' : ' loading="lazy"';
      const classAttr = /\sclass\s*=/i.test(match)
        ? ''
        : ' class="max-w-full h-auto rounded-lg"';

      const cleanAfter = afterSrc.replace(/\s*\/\s*$/, '');
      const stripAttr = (attrs: string, name: string) =>
        attrs.replace(
          new RegExp(`(^|\\s)${name}\\s*=\\s*(["']).*?\\2`, 'gi'),
          '$1',
        );

      let finalBeforeSrc = stripAttr(beforeSrc, 'alt');
      let finalAfterSrc = stripAttr(cleanAfter, 'alt');

      if (isError) {
        finalBeforeSrc = stripAttr(finalBeforeSrc, 'title');
        finalAfterSrc = stripAttr(finalAfterSrc, 'title');
        finalBeforeSrc += ' alt="图片加载失败" title="图片加载失败" ';
        return `<img ${finalBeforeSrc} src="${safeSrc}" ${finalAfterSrc} ${loadingAttr} ${classAttr}>`;
      }

      finalBeforeSrc += ` alt="${caption}"`;
      if (!srcset) {
        return wrapImage(
          `<img ${finalBeforeSrc} src="${safeSrc}" data-gallery-src="${safeSrc}" ${finalAfterSrc} ${loadingAttr} ${classAttr}>`,
        );
      }

      const escape = md.utils.escapeHtml;
      const safeNewSrc = escape(newSrc);
      const safeSrcset = escape(srcset);
      const safeWebpSrcset = escape(webpSrcset);
      const safeSizes = escape(sizes);

      return wrapImage(`
        <picture>
          <source srcset="${safeWebpSrcset}" sizes="${safeSizes}" type="image/webp">
          <source srcset="${safeSrcset}" sizes="${safeSizes}" type="image/jpeg">
          <img ${finalBeforeSrc} src="${safeNewSrc}" srcset="${safeSrcset}" sizes="${safeSizes}" data-gallery-src="${safeSrc}" ${finalAfterSrc} ${loadingAttr} ${classAttr}>
        </picture>
      `);
    },
  );
}
