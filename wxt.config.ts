import { defineConfig } from 'wxt';
export default defineConfig({ modules: ['@wxt-dev/module-react'], manifest: { name: 'Fast-Trans', description: 'A foundation for reading and translating stories.', permissions: ['storage', 'sidePanel'], action: { default_title: 'Fast-Trans' } } });
