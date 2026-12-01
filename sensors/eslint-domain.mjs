// Domain purity as an ESLint flat config — universal rule 2 of the factory.
//
// The domain holds business rules only (types, validations, calculations). Inside
// the domain paths the project declares in factory.domain.json, this config forbids:
//   - Angular, RxJS and NgRx imports
//   - browser APIs: window, document, localStorage, sessionStorage, fetch, …
//   - any npm package that is not on the project's closed, approved list
// Relative imports and the workspace aliases the project lists are allowed; which
// in-repo modules the domain may reach is Sheriff's job.
//
// Usage in the project's eslint.config.mjs:
//   import tseslint from 'typescript-eslint';
//   import { domainPurity } from './.factory/sensors/eslint-domain.mjs';
//   export default [...domainPurity({ parser: tseslint.parser })];
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const FRAMEWORK_IMPORTS = ['@angular/*', 'rxjs', 'rxjs/*', '@ngrx/*'];
export const BROWSER_GLOBALS = [
  'window',
  'document',
  'localStorage',
  'sessionStorage',
  'fetch',
  'navigator',
  'location',
  'history',
  'XMLHttpRequest',
  'indexedDB',
  'WebSocket',
];

const toRegex = (pattern) => new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
const matchesAny = (specifier, patterns) => patterns.some((p) => toRegex(p).test(specifier) || (!p.includes('*') && specifier.startsWith(`${p}/`)));

/** The ESLint rule: every import in the domain must be relative, a declared alias or an approved package. */
export const domainImportsRule = {
  meta: {
    type: 'problem',
    docs: { description: 'Domain code imports only domain code and approved packages.' },
    schema: [{ type: 'object', properties: { allowed: { type: 'array', items: { type: 'string' } } }, additionalProperties: false }],
    messages: {
      framework: "'{{name}}' is a framework import. The domain is pure: keep Angular, RxJS and NgRx in the application layer.",
      notApproved: "'{{name}}' is not on the domain's approved list (factory.domain.json → allowedImports). Add it there only if the business rule truly needs it.",
    },
  },
  create(context) {
    const allowed = context.options[0]?.allowed ?? [];
    const check = (node, name) => {
      if (typeof name !== 'string' || name.startsWith('.') || name.startsWith('/')) return;
      if (matchesAny(name, FRAMEWORK_IMPORTS)) context.report({ node, messageId: 'framework', data: { name } });
      else if (!matchesAny(name, allowed)) context.report({ node, messageId: 'notApproved', data: { name } });
    };
    return {
      ImportDeclaration: (node) => check(node, node.source.value),
      ExportNamedDeclaration: (node) => node.source && check(node, node.source.value),
      ExportAllDeclaration: (node) => check(node, node.source.value),
      ImportExpression: (node) => node.source.type === 'Literal' && check(node, node.source.value),
      CallExpression: (node) => {
        if (node.callee.type === 'Identifier' && node.callee.name === 'require' && node.arguments[0]?.type === 'Literal') check(node, node.arguments[0].value);
      },
    };
  },
};

/** Reads factory.domain.json: { domainPaths: [globs], allowedImports: [specifiers or prefixes with *] }. */
export function readDomainDeclaration(root = process.cwd()) {
  const file = join(root, 'factory.domain.json');
  let doc;
  try {
    doc = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    throw new Error(`Domain purity: cannot read ${file}. Declare your domain paths and approved packages there.`);
  }
  if (!Array.isArray(doc.domainPaths) || doc.domainPaths.length === 0) {
    throw new Error('Domain purity: factory.domain.json must declare at least one entry in "domainPaths".');
  }
  return { domainPaths: doc.domainPaths, allowedImports: Array.isArray(doc.allowedImports) ? doc.allowedImports : [] };
}

/** Flat-config objects enforcing domain purity on the declared paths. */
export function domainPurity({ parser, root = process.cwd(), declaration = readDomainDeclaration(root) } = {}) {
  if (!parser) throw new Error('Domain purity: pass a TypeScript parser, e.g. domainPurity({ parser: tseslint.parser }).');
  return [
    {
      name: 'factory/domain-purity',
      files: declaration.domainPaths,
      languageOptions: { parser, sourceType: 'module' },
      plugins: { factory: { rules: { 'domain-imports': domainImportsRule } } },
      rules: {
        'factory/domain-imports': ['error', { allowed: declaration.allowedImports }],
        'no-restricted-globals': [
          'error',
          ...BROWSER_GLOBALS.map((name) => ({ name, message: `'${name}' is a browser API. The domain is pure: receive the value as an argument instead.` })),
        ],
        'no-restricted-properties': [
          'error',
          ...['globalThis', 'self'].flatMap((object) =>
            BROWSER_GLOBALS.map((property) => ({ object, property, message: `'${object}.${property}' is a browser API. The domain is pure.` })),
          ),
        ],
      },
    },
  ];
}
