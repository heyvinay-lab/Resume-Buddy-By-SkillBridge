import base from '../vitest.qa.config.mjs';

const config = { ...base, test: { ...base.test, include: ['qa/phase3/*.test.ts'] } };

export default config;
