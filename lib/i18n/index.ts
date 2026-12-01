import type { Locale } from "./config";
import { extraAr } from "./messages/extra.ar";
import { extraDa } from "./messages/extra.da";
import { extraEn } from "./messages/extra.en";
import { extraFr } from "./messages/extra.fr";
import protoAr from "./messages/proto.ar.json";
import protoDa from "./messages/proto.da.json";
import protoEn from "./messages/proto.en.json";
import protoFr from "./messages/proto.fr.json";

/**
 * Every user-facing string, per language.
 * `proto.*.json` is the reference prototype's wording, kept verbatim;
 * `extra.*.ts` adds the strings of the real product and adjusts a few.
 */
const build = <P extends object, E extends object>(proto: P, extra: E) => ({ ...proto, ...extra }) as Omit<P, keyof E> & E;

const en = build(protoEn, extraEn);
export type Messages = typeof en;

const dictionaries: Record<Locale, Messages> = {
  en,
  fr: build(protoFr, extraFr) as Messages,
  ar: build(protoAr, extraAr) as Messages,
  da: build(protoDa, extraDa) as Messages,
};

export function getMessages(locale: Locale): Messages {
  return dictionaries[locale];
}

/** Replace {placeholders}. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
}
