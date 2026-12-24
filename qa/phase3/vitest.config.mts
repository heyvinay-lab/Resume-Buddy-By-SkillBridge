import base from '../vitest.qa.config.mjs'
export default {...base,test:{...base.test,include:['qa/phase3/*.test.ts']}}
