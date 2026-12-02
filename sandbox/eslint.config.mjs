import tseslint from 'typescript-eslint';
// In an installed project: './.factory/sensors/eslint-micro-frontends.mjs' and './.factory/sensors/eslint-domain.mjs'.
// The sandbox links the factory's sensors as a file dependency instead.
import { microFrontendRules } from '@factory/sensors/eslint-micro-frontends';
import { domainPurity } from '@factory/sensors/eslint-domain';

// Order matters: domain purity goes LAST, so its stricter list of restricted globals wins on domain files.
export default [
  ...microFrontendRules({ parser: tseslint.parser, root: import.meta.dirname }),
  ...domainPurity({ parser: tseslint.parser, root: import.meta.dirname }),
];
