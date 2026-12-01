import tseslint from 'typescript-eslint';
// In an installed project: import { domainPurity } from './.factory/sensors/eslint-domain.mjs';
// The sandbox links the factory's sensors as a file dependency instead.
import { domainPurity } from '@factory/sensors/eslint-domain';

export default [...domainPurity({ parser: tseslint.parser, root: import.meta.dirname })];
