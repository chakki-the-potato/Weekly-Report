import type { Locale } from './locale';
import { en } from './messages-en';
import { ko } from './messages-ko';

export type MessageKey = keyof typeof ko;
export type MessageParams = Readonly<Record<string, string | number>>;

const TABLES: Readonly<Record<Locale, Readonly<Record<MessageKey, string>>>> = { ko, en };
const PLACEHOLDER = /\{(\w+)\}/g;

export function isMessageKey(value: string): value is MessageKey {
  return Object.hasOwn(ko, value);
}

export function translate(locale: Locale, key: MessageKey, params: MessageParams = {}): string {
  return TABLES[locale][key].replace(PLACEHOLDER, (_: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Message "${key}" needs a value for {${name}}. Pass it in the params argument.`);
    }
    return String(value);
  });
}
