# Markdown 扩展语法总览

本文档汇总本博客支持的所有 Markdown 扩展语法，兼容 GitHub Issues 写作习惯；在本地运行 `pnpm --filter blog dev` 后可访问 `/__markdown-showcase/` 实时预览全部渲染效果。

## 1. GitHub Alerts 提示框

原生 GitHub Issues 语法，支持 `NOTE`、`TIP`、`IMPORTANT`、`WARNING`、`CAUTION` 五种语义：

> [!NOTE]
> 这是普通补充备注，适合放背景说明或延伸信息。

> [!TIP]
> 写代码时优先使用站点主题变量，亮暗双态会自动同步。

> [!IMPORTANT]
> 生产构建会自动跳过本展示页，不会进入静态产物或搜索索引。

> [!WARNING]
> 跨国单流上传超过 5 MB 的大文件容易超时，建议使用分片上传。

> [!CAUTION]
> 永远不要把永久 AccessKey 或 SecretKey 提交进 Git 仓库。

## 2. 代码块增强：文件名、行高亮与 Diff

### 文件名 + 指定行高亮

在语言名后使用 `title="文件名"` 设置标题，用 `{行号}` 或 `// [!code highlight]` 高亮重点行：

```ts title="apps/blog/src/utils/example.ts" {2,5-6}
export function greet(name: string) {
  const safeName = name.trim() || '朋友'; // 重点行通过 {2} 高亮
  const hour = new Date().getHours();

  const period = hour < 12 ? '早安' : '你好';
  return `${period}，${safeName}！`;
}
```

### Diff 增删对比

在代码行尾添加 `// [!code --]` 与 `// [!code ++]` 标注变更：

```ts title="packages/config.ts"
export const deployConfig = {
  workers: 16,
  usePublicProxyPool: true, // [!code --]
  directConnection: true, // [!code ++]
  tcpKeepAlive: true, // [!code ++]
};
```

## 3. 多标签代码块（Code Tabs）

使用 `::: code-group` 包裹多个普通代码块（在 GitHub Issues 中优雅降级为顺序代码块）：

::: code-group

```bash title="pnpm"
pnpm --filter blog dev
```

```bash title="npm"
npm run dev --workspace=blog
```

```bash title="yarn"
yarn workspace blog dev
```

:::

## 4. 脚注（Footnotes）

支持 GitHub 原生脚注语法：在正文里写上标引用[^1]，也可以补充一句生活随笔式的画外音[^2]，点击编号与文末 `↩` 可来回跳转。

[^1]: 脚注采用 `@mdit/plugin-footnote` 解析，跳转时自动避开吸顶导航栏。

[^2]: 写文章时不想打断正文节奏的小吐槽，放在脚注里刚刚好。

## 5. 极简书签卡片

独占一行的链接加上 `"card"` 或 `"card: 简介"` 标题属性即可升级为极简卡片（在 GitHub Issues 中显示为普通链接）：

- 站内文章卡片（自动补齐标题、分类、日期与摘要）：

[](/articles/151/ 'card')

- 外部链接卡片（支持自定义简介）：

[Astro 官方文档](https://docs.astro.build/ 'card: 面向内容驱动型网站的现代静态与混合 Web 框架')

## 6. 并排图片画廊（Gallery）

使用 `::: gallery [标题]` 将 2～3 张图片并排展示，窄屏自动回退单列，点击任意图片可呼出灯箱缩放：

::: gallery 博客图标与深色占位图并排示例

![站点图标](/favicon.svg)

![深色占位图](/error-dark.svg)

:::

## 7. 分步图解轮播（Image Steps）

使用 `::: steps [标题]` 展示逐步演进的图解（与代码块、图表共享统一顶栏风格），支持点击图片、按钮及左右方向键切换：

::: steps 图解切换演示

![第一步：初始化状态](/error.svg)

![第二步：切换深色态](/error-dark.svg)

:::

## 8. Mermaid 图表

支持亮暗双态自动重绘、放大/缩小/拖拽平移，以及图表与源码一键切换：

```mermaid
flowchart LR
  Issue[GitHub Issue] --> Core[blog-core 数据处理]
  Core --> Astro[Astro 静态构建]
  Astro --> OSS[多吉云 OSS 增量部署]
```

## 9. TSX 交互式演示

代码块添加 `tsx demo title="..." height=...` 即可在沙箱中实时运行单文件 React 组件，并自动同步博客亮暗主题变量：

```tsx demo title="极简主题计数器" height=200
import { useState } from 'react';

export default function App() {
  const [count, setCount] = useState(0);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '12px',
        height: '100%',
        fontFamily: 'var(--font-sans)',
        color: 'var(--c-text)',
      }}
    >
      <div style={{ fontSize: '14px', color: 'var(--c-text-light)' }}>
        当前计数：<strong style={{ color: 'var(--c-text)' }}>{count}</strong>
      </div>
      <div style={{ display: 'flex', gap: '8px' }}>
        <button
          type="button"
          onClick={() => setCount((v) => v + 1)}
          style={{
            padding: '6px 14px',
            borderRadius: '6px',
            border: '1px solid var(--c-border)',
            background: 'var(--c-diagram-fill)',
            color: 'var(--c-detail-link)',
            cursor: 'pointer',
            fontSize: '13px',
          }}
        >
          点我 +1
        </button>
        <button
          type="button"
          onClick={() => setCount(0)}
          style={{
            padding: '6px 14px',
            borderRadius: '6px',
            border: '1px solid var(--c-border)',
            background: 'transparent',
            color: 'var(--c-text-light)',
            cursor: 'pointer',
            fontSize: '13px',
          }}
        >
          重置
        </button>
      </div>
    </div>
  );
}
```

## 10. 数学公式（KaTeX）、表格、任务清单与折叠块

行内公式 $E = mc^2$ 与块级公式：

$$
\text{Speedup} = \frac{T_{\text{proxy}}}{T_{\text{direct}}} \approx 10\times
$$

| 能力            | 语法                        | GitHub 兼容 |
| --------------- | --------------------------- | ----------- |
| Alerts 提示框   | `> [!NOTE]`                 | 原生支持    |
| 脚注            | `[^1]`                      | 原生支持    |
| 代码文件名/高亮 | ` ```ts title="..." {2} `   | 优雅降级    |
| 多标签代码块    | `::: code-group`            | 优雅降级    |
| 图片画廊 / 图解 | `::: gallery` / `::: steps` | 优雅降级    |
| 书签卡片        | `[标题](url "card")`        | 优雅降级    |

- [x] 统一代码块、Code Tabs、Mermaid、TSX Demo 与分步图解顶栏样式
- [x] 支持亮暗双态与移动端响应式适配
- [ ] 在真实文章里按需克制使用

<details>
<summary>点击展开原生折叠块与 GPT 链接自动修复示例</summary>

这里演示原生 `<details>` 折叠块，以及从 ChatGPT 复制时常见的嵌套链接 [[Astro 官网](https://astro.build)](https://astro.build) 自动还原为单层链接。

</details>
