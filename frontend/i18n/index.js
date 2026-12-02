import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import * as Localization from "expo-localization";
import AsyncStorage from "@react-native-async-storage/async-storage";

import vi from "./locales/vi.json";
import en from "./locales/en.json";
import zh from "./locales/zh.json";

const LANGUAGE_STORAGE_KEY = "@user_language";

const resources = {
  vi: { translation: vi },
  en: { translation: en },
  zh: { translation: zh },
};

// Lấy ngôn ngữ thiết bị (vd: "vi-VN" -> "vi", "en-US" -> "en", "zh-CN" -> "zh")
const getDeviceLanguage = () => {
  try {
    const locales = Localization.getLocales();
    if (locales && locales.length > 0) {
      const languageCode = locales[0].languageCode;
      if (languageCode === "vi") return "vi";
      if (languageCode === "zh") return "zh";
    }
  } catch (error) {
    console.log("Error getting device language:", error);
  }
  return "en"; // Mặc định tiếng Anh nếu thiết bị dùng ngôn ngữ khác tiếng Việt hoặc tiếng Trung
};

export const initI18n = async () => {
  let savedLanguage = null;
  try {
    savedLanguage = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
  } catch (e) {
    console.log("Error loading saved language:", e);
  }

  const initialLang = savedLanguage || getDeviceLanguage();

  await i18n.use(initReactI18next).init({
    resources,
    lng: initialLang,
    fallbackLng: "vi",
    interpolation: {
      escapeValue: false,
    },
    compatibilityJSON: "v4",
  });

  return i18n;
};

export const changeAppLanguage = async (lng) => {
  try {
    await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, lng);
    await i18n.changeLanguage(lng);
  } catch (e) {
    console.log("Error saving language:", e);
  }
};

export default i18n;
