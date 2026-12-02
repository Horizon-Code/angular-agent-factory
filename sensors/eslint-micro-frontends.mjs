// Layer-4 lint sensors for state between micro-frontends, as an ESLint flat config.
//
//   1. Storage ownership: no direct localStorage / sessionStorage outside the owned
//      wrappers the project declares (a value left in storage and read by another
//      flow is the classic stale-data bug).
//   2. The root shell never subscribes to domain events: it handles platform
//      requests only (e.g. 'shell:toast'). Mezzalira, mfe-skills rule 4.
//
// Declared in factory.federation.json:
//   sourcePaths            globs of all application and library code
//   storageWrappers        files allowed to touch storage (owned, flow-scoped keys)
//   shellPaths             globs of the root shell's code
//   subscribeFunctions     names of functions or methods that subscribe to an event (default: on, subscribe, listen, addEventListener)
//   platformEventPrefixes  event-name prefixes the shell may handle (default: ["shell:"])
//
// Usage in eslint.config.mjs:
//   import { microFrontendRules } from './.factory/sensors/eslint-micro-frontends.mjs';
//   export default [...microFrontendRules({ parser: tseslint.parser, root: import.meta.dirname })];
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const STORAGE = ['localStorage', 'sessionStorage'];
const DEFAULT_SUBSCRIBE = ['on', 'subscribe', 'listen', 'addEventListener'];

/** Reports a subscription whose event name is a string with a namespace that is not a platform prefix. */
export const shellNoDomainEventsRule = {
  meta: {
    type: 'problem',
    docs: { description: 'The root shell subscribes to platform events only, never to domain events.' },
    schema: [
      {
        type: 'object',
        properties: { subscribe: { type: 'array', items: { type: 'string' } }, platformPrefixes: { type: 'array', items: { type: 'string' } } },
        additionalProperties: false,
      },
    ],
    messages: {
      domainEvent: "The shell subscribes to '{{name}}', a domain event. The shell handles platform requests only ({{prefixes}}); domain events are for micro-frontends in the same view.",
    },
  },
  create(context) {
    const subscribe = context.options[0]?.subscribe ?? DEFAULT_SUBSCRIBE;
    const prefixes = context.options[0]?.platformPrefixes ?? ['shell:'];
    const calleeName = (callee) =>
      callee.type === 'Identifier' ? callee.name : callee.type === 'MemberExpression' && callee.property.type === 'Identifier' ? callee.property.name : null;
    const literal = (arg) =>
      arg?.type === 'Literal' && typeof arg.value === 'string' ? arg.value : arg?.type === 'TemplateLiteral' && arg.expressions.length === 0 ? arg.quasis[0].value.cooked : null;
    return {
      CallExpression(node) {
        if (!subscribe.includes(calleeName(node.callee))) return;
        const name = literal(node.arguments[0]);
        if (name && name.includes(':') && !prefixes.some((p) => name.startsWith(p))) {
          context.report({ node, messageId: 'domainEvent', data: { name, prefixes: prefixes.join(', ') } });
        }
      },
    };
  },
};

export function readFederationDeclaration(root = process.cwd()) {
  const file = join(root, 'factory.federation.json');
  let doc;
  try {
    doc = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    throw new Error(`Micro-frontend sensors: cannot read ${file}. Declare sourcePaths, storageWrappers and shellPaths there.`);
  }
  for (const key of ['sourcePaths', 'shellPaths']) {
    if (!Array.isArray(doc[key]) || doc[key].length === 0) throw new Error(`Micro-frontend sensors: factory.federation.json must declare "${key}".`);
  }
  return {
    sourcePaths: doc.sourcePaths,
    storageWrappers: Array.isArray(doc.storageWrappers) ? doc.storageWrappers : [],
    shellPaths: doc.shellPaths,
    subscribeFunctions: Array.isArray(doc.subscribeFunctions) ? doc.subscribeFunctions : DEFAULT_SUBSCRIBE,
    platformEventPrefixes: Array.isArray(doc.platformEventPrefixes) ? doc.platformEventPrefixes : ['shell:'],
  };
}

export function microFrontendRules({ parser, root = process.cwd(), declaration = readFederationDeclaration(root) } = {}) {
  if (!parser) throw new Error('Micro-frontend sensors: pass a TypeScript parser, e.g. microFrontendRules({ parser: tseslint.parser }).');
  const message = (name) => `Direct ${name} access. Use the owned storage wrapper (keys scoped to owner, flow and flow id), or better the URL and the backend.`;
  return [
    {
      name: 'factory/storage-ownership',
      files: declaration.sourcePaths,
      ignores: declaration.storageWrappers,
      languageOptions: { parser, sourceType: 'module' },
      rules: {
        'no-restricted-globals': ['error', ...STORAGE.map((name) => ({ name, message: message(name) }))],
        'no-restricted-properties': [
          'error',
          ...['window', 'globalThis', 'self'].flatMap((object) => STORAGE.map((property) => ({ object, property, message: message(property) }))),
        ],
      },
    },
    {
      name: 'factory/shell-no-domain-events',
      files: declaration.shellPaths,
      languageOptions: { parser, sourceType: 'module' },
      plugins: { factoryMfe: { rules: { 'shell-no-domain-events': shellNoDomainEventsRule } } },
      rules: {
        'factoryMfe/shell-no-domain-events': ['error', { subscribe: declaration.subscribeFunctions, platformPrefixes: declaration.platformEventPrefixes }],
      },
    },
  ];
}
