import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import react from '@astrojs/react';
import uno from '@unocss/astro';
import { defineConfig, envField } from 'astro/config';
import { loadEnv } from 'vite';

const env = loadEnv(process.env.NODE_ENV, process.cwd(), '');

// https://astro.build/config
export default defineConfig({
  env: {
    schema: {
      PUBLIC_BLOG_API_URL: envField.string({
        context: 'client',
        access: 'public',
        url: true,
        default: 'http://localhost:8000',
      }),
      PUBLIC_LITEPULSE_URL: envField.string({
        context: 'client',
        access: 'public',
        url: true,
        default: 'https://litepulse.xiaowo.live',
      }),
      PUBLIC_LITEPULSE_KEY: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
      }),
    },
  },
  // 从环境变量读取静态网站域名，用于生成正确的 sitemap 和 canonical URL
  site: env.DOGECLOUD_STATIC_DOMAIN,
  image: {
    domains: ['avatars.githubusercontent.com'],
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },
  integrations: [mdx(), sitemap(), react(), uno({ injectReset: true })],
  trailingSlash: 'always',
  vite: {
    build: {
      rollupOptions: {
        external: ['/pagefind/pagefind.js'],
      },
    },
  },
});
