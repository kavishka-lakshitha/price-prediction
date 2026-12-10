// i18n/LanguageContext.js
import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { translations } from "./translations";

export const LanguageContext = createContext();

// The chosen language, readable outside React components (used for Alert texts).
let currentLanguage = "en";
export const getCurrentLanguage = () => currentLanguage;

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState("en"); // "en" | "si"

  useEffect(() => {
    AsyncStorage.getItem("APP_LANGUAGE").then(saved => {
      if (saved === "en" || saved === "si") setLanguageState(saved);
    }).catch(() => {});
  }, []);

  const setLanguage = useCallback((lang) => {
    setLanguageState(lang);
    AsyncStorage.setItem("APP_LANGUAGE", lang).catch(() => {});
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === "en" ? "si" : "en");
  }, [language, setLanguage]);

  currentLanguage = language;

  const t = useCallback((key) => {
    return translations[language]?.[key] ?? translations.en[key] ?? key;
  }, [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used inside a LanguageProvider");
  return ctx;
}
