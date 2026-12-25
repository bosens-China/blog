import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';
import { allPosts, about } from '../data';
import { weeklyIssues, getWeeklyBody } from '../weekly';
import { markdownOptions } from '../markdown/options';
import { getDemoId, parseDemoInfo } from './definition';

export function collectDemos(): Map<string, string> {
  const md = MarkdownIt(markdownOptions);
  const demos = new Map<string, string>();
  const documents = [
    ...allPosts.map((post) => ({ title: post.title, body: post.body })),
    { title: '关于', body: about.content },
    ...weeklyIssues.map((issue) => ({
      title: issue.title,
      body: getWeeklyBody(issue),
    })),
  ];

  // 开发模式下同步收录语法展示文档中的交互演示，生产构建不打包测试演示
  if (import.meta.env.DEV) {
    const showcasePath = fileURLToPath(
      new URL('../../../docs/markdown-syntax.md', import.meta.url),
    );
    if (existsSync(showcasePath)) {
      documents.push({
        title: 'Markdown 语法展示',
        body: readFileSync(showcasePath, 'utf-8'),
      });
    }
  }
  for (const document of documents) {
    try {
      for (const token of md.parse(document.body, {})) {
        if (token.type === 'fence' && parseDemoInfo(token.info)) {
          demos.set(getDemoId(token.content), token.content);
        }
      }
    } catch (error) {
      throw new Error(`文章「${document.title}」的演示配置错误`, {
        cause: error,
      });
    }
  }
  return demos;
}
