import tseslint from 'typescript-eslint';
export default tseslint.config(...tseslint.configs.recommended, { ignores: ['.output/**', '.wxt/**', 'node_modules/**'] });
