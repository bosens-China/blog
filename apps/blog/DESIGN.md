---
version: alpha
name: Xiaowo Minimalist Blog
description: 面向国内技术文章与生活随笔读者的极简黑白灰双态设计系统，仅在正文详情交互与图示处克制使用单一强调蓝。
---

## 设计原则

- **克制、耐读、无装饰噪声**：全站以高对比度黑白灰为基底，不引入花哨渐变、重阴影或高饱和装饰色。
- **单一强调色原则**：强调色只保留 `--c-detail-link`（沉稳蓝），仅用于正文详情链接、目录当前项、引用左框与搜索高亮底纹；**严禁使用浏览器默认荧光黄或随意硬编码色值**。
- **亮暗双态与多端一致**：任何新增组件必须优先使用主题语义变量（`bg-base-bg`、`text-base-text`、`text-base-text-light`、`border-base-border` 等），同时验证 PC、平板、移动端及 `light` / `dark` 两种模式。
- **优先使用现代 Web 平台原生能力**：弹窗优先原生 `<dialog>`、局部响应式优先容器查询（`@aside` / `@center`）、文字标亮优先无侵入 `CSS.highlights` 并提供轻量降级、中文输入框回车提交必须检查 `isComposing` 避免误触输入法选词。

## Colors

色板直接对应 `src/styles/vars.css` 的亮暗 CSS 变量，不要在组件里硬编码具体色值。边框与图示辅助线（`--c-border: #e5e5e5 / #2e2e2e`、`--c-diagram-border: #c2d3f0 / #38598a`、`--c-diagram-line: #6b88bd / #7999cc`）及交互半透明态（`--c-fill-subtle` / `--c-fill-hover`）同样在 `vars.css` 统一维护。

```yaml
colors:
  primary: '#171717'
  light:
    bg: '#ffffff'
    text: '#171717'
    text-muted: '#737373'
    detail-link: '#285abd'
    diagram-fill: '#f1f5fc'
    code-bg: '#f8f8f8'
  dark:
    bg: '#121212'
    text: '#e0e0e0'
    text-muted: '#a0a0a0'
    detail-link: '#4d80d8'
    diagram-fill: '#192436'
    code-bg: '#0a0a0a'
```

## Typography

- macOS / iOS / Android 等系统直接使用系统原生无衬线字体栈；仅 Windows 端由 `PlatformScript.astro` 按需外链加载自托管 `Noto Sans SC Variable`，替代发虚的微软雅黑（且 emoji 字体必须排在其前，防止彩色表情退化为单色字形）。
- 中文正文行高保持宽松（`1.8`），保证长技术文章与周刊的阅读舒适度。

```yaml
typography:
  article-title:
    fontFamily: Noto Sans SC Variable
    fontSize: 1.875rem
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: Noto Sans SC Variable
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.8
  meta:
    fontFamily: Noto Sans SC Variable
    fontSize: 0.75rem
    fontWeight: 400
    lineHeight: 1.5
  code:
    fontFamily: SF Mono
    fontSize: 0.9rem
    fontWeight: 400
    lineHeight: 1.6
```

## Layout & Spacing

- 全站容器统一使用 UnoCSS shortcut `site-container`（`max-w-7xl`，左右自适应内边距），保证 Header、Main、Footer 左右边缘严格对齐。
- 详情页基于容器查询分为单列居中（正文 `50rem`）与双列（正文 `50rem` + 右侧浮动目录 `16.5rem`），锚点跳转统一通过 `html { scroll-padding-top: 5rem }` 避开吸顶导航栏。

```yaml
spacing:
  site-max: 80rem
  article-body: 50rem
  toc-width: 16.5rem
  header-offset: 5rem
```

## Rounded

圆角保持克制统一：文本标记与按键使用小圆角，卡片与输入框使用中等圆角，弹窗使用较大圆角，仅右下角悬浮按钮为全圆。

```yaml
rounded:
  sm: 4px
  md: 6px
  lg: 8px
  xl: 12px
  full: 9999px
```

## Motion

动效以轻快克制为主，所有过渡和滚动行为均尊重 `prefers-reduced-motion: reduce`。

```yaml
motion:
  theme-switch:
    duration: 200ms
    timingFunction: ease-out
  dialog-fade:
    duration: 150ms
    timingFunction: ease-out
```

## Components

核心亮暗模式前景/背景配对均需满足 WCAG AA 对比度要求：

```yaml
components:
  page-light:
    backgroundColor: '{colors.light.bg}'
    textColor: '{colors.light.text}'
    typography: '{typography.body}'
  page-dark:
    backgroundColor: '{colors.dark.bg}'
    textColor: '{colors.dark.text}'
    typography: '{typography.body}'
  muted-text-light:
    backgroundColor: '{colors.light.bg}'
    textColor: '{colors.light.text-muted}'
    typography: '{typography.meta}'
  muted-text-dark:
    backgroundColor: '{colors.dark.bg}'
    textColor: '{colors.dark.text-muted}'
    typography: '{typography.meta}'
  detail-link-light:
    backgroundColor: '{colors.light.bg}'
    textColor: '{colors.light.detail-link}'
  detail-link-dark:
    backgroundColor: '{colors.dark.bg}'
    textColor: '{colors.dark.detail-link}'
  inline-code-light:
    backgroundColor: '{colors.light.diagram-fill}'
    textColor: '{colors.light.text}'
    typography: '{typography.code}'
    rounded: '{rounded.sm}'
  inline-code-dark:
    backgroundColor: '{colors.dark.diagram-fill}'
    textColor: '{colors.dark.text}'
    typography: '{typography.code}'
    rounded: '{rounded.sm}'
  code-block-light:
    backgroundColor: '{colors.light.code-bg}'
    textColor: '{colors.primary}'
    typography: '{typography.code}'
    rounded: '{rounded.lg}'
  code-block-dark:
    backgroundColor: '{colors.dark.code-bg}'
    textColor: '{colors.dark.text}'
    typography: '{typography.code}'
    rounded: '{rounded.lg}'
```
