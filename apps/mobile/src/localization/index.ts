import { getLocales } from "expo-localization";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { esCL } from "./es-CL";

// Idioma inicial: es-CL. Otros idiomas se agregan como recursos adicionales.
const deviceLang = getLocales()[0]?.languageTag ?? "es-CL";

void i18n.use(initReactI18next).init({
  resources: { "es-CL": { translation: esCL } },
  lng: "es-CL",
  fallbackLng: "es-CL",
  interpolation: { escapeValue: false },
  returnNull: false,
});

export const deviceLocale = deviceLang;
export default i18n;
