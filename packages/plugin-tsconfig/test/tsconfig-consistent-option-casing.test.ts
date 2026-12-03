import json from '@eslint/json'
import { RuleTester } from 'eslint'
import * as rule from '../src/tsconfig-consistent-option-casing.ts'

const ruleTester = new RuleTester({
  language: 'json/json',
  plugins: {
    json,
  },
})

ruleTester.run('consistent-option-casing', rule, {
  invalid: [
    {
      code: '{"compilerOptions": { "module": "NodeNext", "moduleResolution": "NodeNext" }}',
      errors: [
        { data: { actual: 'NodeNext', expected: 'nodenext', option: 'module' }, messageId: 'consistentOptionCasing' },
        { data: { actual: 'NodeNext', expected: 'nodenext', option: 'moduleResolution' }, messageId: 'consistentOptionCasing' },
      ],
      output: '{"compilerOptions": { "module": "nodenext", "moduleResolution": "nodenext" }}',
    },
    {
      code: '{"compilerOptions": { "lib": ["esnext", "WebWorker", "DOM.Iterable"] }}',
      errors: [
        { data: { actual: 'WebWorker', expected: 'webworker', option: 'lib' }, messageId: 'consistentOptionCasing' },
        { data: { actual: 'DOM.Iterable', expected: 'dom.iterable', option: 'lib' }, messageId: 'consistentOptionCasing' },
      ],
      output: '{"compilerOptions": { "lib": ["esnext", "webworker", "dom.iterable"] }}',
    },
    {
      code: '{\n  // comment\n  "compilerOptions": { "target": "ESNext", "jsx": "React-JSX", },\n}',
      errors: [
        { line: 3, messageId: 'consistentOptionCasing' },
        { line: 3, messageId: 'consistentOptionCasing' },
      ],
      language: 'json/jsonc',
      languageOptions: { allowTrailingCommas: true },
      output: '{\n  // comment\n  "compilerOptions": { "target": "esnext", "jsx": "react-jsx", },\n}',
    },
  ],
  valid: [
    {
      code: '{"compilerOptions": { "target": "esnext", "module": "nodenext", "lib": ["esnext", "webworker"] }}',
    },
    {
      code: '{"compilerOptions": { "outDir": "Dist", "rootDir": "Src", "types": ["Node"] }}',
    },
    {
      code: '{"target": "ESNext", "references": [{ "path": "Packages/A" }]}',
    },
    {
      code: '{"compilerOptions": { "lib": [], "paths": { "@App/*": ["./Src/*"] } }}',
    },
  ],
})
