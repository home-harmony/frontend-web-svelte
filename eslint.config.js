// Thin entry point: the real config (and its dependencies) live in tooling/ — see tooling/README.md.
import { createConfig } from './tooling/eslint.base.js';

export default createConfig(import.meta.dirname);
