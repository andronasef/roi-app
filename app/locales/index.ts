import { pick } from '../lib/i18n/language';
import arStrings from './ar.json';
import enStrings from './en.json';

/**
 * Shared UI strings in the app language (see lib/i18n/language.ts).
 * `en.json` must keep exactly the keys of `ar.json` (TypeScript checks it).
 * Feature-specific strings live next to their feature in a `strings.ts` using `pick`.
 */
const L = pick({ ar: arStrings, en: enStrings });
export default L;
