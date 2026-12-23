import { RuleTester } from 'eslint'
import * as parser from '../src/parser.ts'
import * as rule from '../src/rules/valid-version.ts'
import { defaultMaximumVersion, insecureVersionRule } from '../src/rules/valid-version.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    parser,
  },
})

ruleTester.run('valid-version', rule, {
  invalid: [
    {
      code: '',
      errors: [
        {
          column: 1,
          line: 1,
          messageId: 'invalidVersion',
        },
      ],
    },
    {
      code: 'lts/*',
      errors: [
        {
          column: 1,
          line: 1,
          messageId: 'invalidVersion',
        },
      ],
    },
    {
      code: '20.01.0',
      errors: [
        {
          column: 1,
          line: 1,
          messageId: 'invalidVersion',
        },
      ],
    },
    {
      code: '20.0.0-alpha',
      errors: [
        {
          column: 1,
          line: 1,
          messageId: 'invalidVersion',
        },
      ],
    },
    {
      code: '20.0.0+build',
      errors: [
        {
          column: 1,
          line: 1,
          messageId: 'invalidVersion',
        },
      ],
    },
    {
      code: '19.9.0',
      errors: [
        {
          column: 1,
          line: 1,
          messageId: 'versionTooOld',
        },
      ],
    },
    {
      code: '26.15.2',
      errors: [
        {
          column: 1,
          line: 1,
          messageId: 'versionTooNew',
        },
      ],
    },
    {
      code: '24.16.0',
      errors: [
        {
          column: 1,
          line: 1,
          messageId: 'badVersion',
        },
      ],
    },
    {
      code: '22.1.0',
      errors: [
        {
          column: 1,
          line: 1,
          messageId: 'badVersion',
        },
      ],
      options: [
        {
          badVersions: ['22.1.0'],
        },
      ],
    },
  ],
  valid: [
    {
      code: '20.0.0',
    },
    {
      code: '26.15.1',
    },
    {
      code: 'v24.15.0',
    },
    {
      code: '19.0.0',
      options: [
        {
          minimumVersion: '18.0.0',
        },
      ],
    },
    {
      code: '25.0.0',
      options: [
        {
          maximumVersion: '25.0.0',
        },
      ],
    },
    {
      code: '24.16.0',
      options: [
        {
          badVersions: [],
          maximumVersion: '24.16.0',
        },
      ],
    },
  ],
})

ruleTester.run('insecure-version', insecureVersionRule, {
  invalid: [
    {
      code: '22.23.3',
      errors: [
        { message: '.nvmrc version 22.23.3 is affected by CVE-2026-111497; use a fixed Node.js release (22.23.4, 24.22.1, or 26.12.1) or newer' },
      ],
    },
    { code: '24.22.0', errors: [{ messageId: 'insecureVersion' }] },
    { code: '26.0.0', errors: [{ message: '.nvmrc version 26.0.0 is affected by CVE-2026-143945; use a fixed Node.js release (26.15.1) or newer' }] },
    {
      code: '26.12.0',
      errors: [{ message: '.nvmrc version 26.12.0 is affected by CVE-2026-143945; use a fixed Node.js release (26.15.1) or newer' }],
    },
    { code: 'v26.12.1', errors: [{ messageId: 'insecureVersion' }] },
    { code: 'v26.13.0', errors: [{ messageId: 'insecureVersion' }] },
    { code: ' 26.14.0 ', errors: [{ messageId: 'insecureVersion' }] },
    { code: '26.15.0', errors: [{ messageId: 'insecureVersion' }] },
  ],
  valid: ['22.23.4', '24.22.1', '26.15.1', '26.16.0'].map((code) => ({ code })),
})

// The defaults of both rules must agree: the default maximum has to be a version that insecure-version accepts.
ruleTester.run('default maximum version passes valid-version', rule, {
  invalid: [],
  valid: [{ code: defaultMaximumVersion }],
})

ruleTester.run('default maximum version passes insecure-version', insecureVersionRule, {
  invalid: [],
  valid: [{ code: defaultMaximumVersion }],
})
