// i18n/autoTranslate.js — shows the whole app in Sinhala when Sinhala is selected.
//
// Screens import Text / TextInput / Alert from here instead of "react-native".
// These wrappers only change the DISPLAYED words (via i18n/siDictionary.js):
//   • Text       → its string children
//   • TextInput  → only the placeholder (never the typed value)
//   • Alert      → title, message and button labels
// Nothing else changes (logic, values sent to the server, navigation). A text that is not
// in the dictionary is shown in English, so a missing translation can never break a screen.
import React, { forwardRef, useContext } from "react";
import { Text as RNText, TextInput as RNTextInput, Alert as RNAlert } from "react-native";
import { LanguageContext, getCurrentLanguage } from "./LanguageContext";
import { SI, SI_PATTERNS } from "./siDictionary";

// normalised lookup table: spaces collapsed, trimmed
const norm = (s) => s.replace(/\s+/g, " ").trim();
const TABLE = new Map(Object.entries(SI).map(([en, si]) => [norm(en), si]));

/** English text → Sinhala (or the same text when there is no translation). */
export function translateText(text, language) {
  if ((language || getCurrentLanguage()) !== "si" || typeof text !== "string") return text;
  const key = norm(text);
  if (!key || !/[A-Za-z]/.test(key)) return text;
  let out = TABLE.get(key);
  if (out == null) {
    for (const [rx, rep] of SI_PATTERNS) {
      if (rx.test(key)) { out = key.replace(rx, rep); break; }
    }
  }
  if (out == null) {
    // remember texts that have no Sinhala yet (memory only, max 3000) — helps add them to the dictionary
    const miss = (globalThis.__freshlankaMissingSi = globalThis.__freshlankaMissingSi || new Set());
    if (miss.size < 3000) miss.add(key);
    return text;
  }
  // keep the spaces that were around the text (e.g. "Hello " + name)
  const lead = text.match(/^\s*/)[0], trail = text.match(/\s*$/)[0];
  return lead + out + trail;
}

const useLang = () => useContext(LanguageContext)?.language || "en";

const translateChildren = (children, lang) => {
  if (lang !== "si") return null; // nothing to change
  if (typeof children === "string") return [translateText(children, lang)];
  if (Array.isArray(children)) return children.map((c) => (typeof c === "string" ? translateText(c, lang) : c));
  return null;
};

export const Text = forwardRef(function Text({ children, ...props }, ref) {
  const lang = useLang();
  const tr = translateChildren(children, lang);
  // spread as separate children so React does not ask for keys
  return tr ? React.createElement(RNText, { ...props, ref }, ...tr) : React.createElement(RNText, { ...props, ref }, children);
});

export const TextInput = forwardRef(function TextInput(props, ref) {
  const lang = useLang();
  if (lang !== "si" || typeof props.placeholder !== "string") return <RNTextInput {...props} ref={ref} />;
  return <RNTextInput {...props} placeholder={translateText(props.placeholder, lang)} ref={ref} />;
});

export const Alert = {
  ...RNAlert,
  alert(title, message, buttons, options) {
    const b = Array.isArray(buttons) ? buttons.map((x) => (x && typeof x.text === "string" ? { ...x, text: translateText(x.text) } : x)) : buttons;
    return RNAlert.alert(translateText(title), translateText(message), b, options);
  },
};
