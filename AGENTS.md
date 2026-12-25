# AGENTS.md

这个项目是为了结合 GitHub Issues 而构建一个博客，主要技术栈会包含 Python 3.12 + Astro + Unocss + TypeScript + Langchain + langGraph + pnpm 来组成的。

博客的风格要求是简约、现代化，支持 pc、平板、移动端的访问，同时支持 dark 和 light 模式，受众群体主要是国内读者，这个博客的风格是记录技术文章以及生活随笔相关的主题，所以我们的设计要符合以上的要求。

注意这个项目为 MonoRepo 结构

- apps/blog 是前端的代码，主要是 SSG 博客
- apps/blog-server 是后端 API 服务（FastAPI），负责 AI 问答等动态能力
- packages/blog-core 是后端的代码，主要是用于 CI 时候运行一次，来输出 json 给前端来消费
- packages/blog-data 是构建生成的文章/周刊数据与缓存文件

## 规则

请严格遵守以下规则

1. 代码注释和问答回复使用中文
2. 默认是讨论模式，只有严格指定修改或者执行才允许执行和运行，而且每次修改之后下一次默认就是执行模式
3. 确保书写的代码符合设计模式以及社区规范
4. 优先使用成熟的框架和生态，而不是手动造轮子，此外在初始化的时候读取项目的 package.json 和 pyproject.toml 来确定当前已安装的依赖
5. 默认情况下不需要创建测试文件，除非用户明确指定
6. 每次修改之后，运行 pyright 和 ruff 来检查代码，直到通过为止
7. 默认安装的库没有特殊说明，应当为最新版本
8. 我们在考虑生成文件的时候需要考虑单一原则，每个文件只负责一件事情，不要把太多的功能放到一个文件中，此外文件夹的命名和存放的位置需要符合工程实践

## 前端额外规则

1. unocss优先，而不是写style或者class
2. 定义颜色之类的，不要硬编码而是优先使用主题颜色的定义，除非没有定义
3. 写样式需要考虑light和dark以及多端的适配
4. 视觉设计规范（色板、字体、排版、圆角、动效与对比度约定）见 `apps/blog/DESIGN.md`，新增或修改界面前先对齐该文件
5. 静态构建产物必须保持确定性：禁止在渲染期生成 `randomUUID()` / `Math.random()` 等随机 ID，避免破坏 `_deploy/manifest.json` 增量部署
6. 优先采用现代 Web 原生能力（`<dialog>`、容器查询、`CSS.highlights` 等）；监听输入框 `Enter` 时必须检查 `isComposing`，避免中文输入法选词误触
7. Markdown 扩展语法总览见 `apps/blog/docs/markdown-syntax.md`（本地 `pnpm --filter blog dev` 可在 `/__markdown-showcase/` 实时预览）

## 代码检查

1. 应该先运行 pyright 来检查代码，其次运行 ruff 来检查格式
2. 前端的代码检查应该可以通过运行 astro check 来检查代码
3. 使用 pnpm 来安装依赖
