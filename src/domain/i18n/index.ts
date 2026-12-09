import type { UiLang } from '../types';
import { pl, type MsgKey } from './pl';
import { en } from './en';
import { uk } from './uk';
import { es } from './es';
import { it } from './it';
import { de } from './de';
import { ru } from './ru';

export type { MsgKey };

export const MESSAGES: Record<UiLang, Record<MsgKey, string>> = { pl, en, uk, es, it, de, ru };

export function translate(lang: UiLang, key: MsgKey): string {
  return MESSAGES[lang][key];
}
