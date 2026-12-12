"use client";

import { App as AntdApp, ConfigProvider } from "antd";
import viVN from "antd/locale/vi_VN";
import dayjs from "dayjs";
import "dayjs/locale/vi";
import enUS from "antd/locale/en_US";
import zhCN from "antd/locale/zh_CN";
import "dayjs/locale/zh-cn";
import { LanguageContext, type Language } from "../lib/ui-language";
import { useEffect, useState, type ReactNode } from "react";

import "./design-system/runtime-overrides.css";
import { createCmpAntdTheme } from "./design-system/theme";
import { PLATFORM_BRANDING } from "../lib/platform-branding";

function initialLanguage(): Language {
  try {
    const value = localStorage.getItem("cmp.ui.language");
    if (value === "en" || value === "zh-CN") return value;
  } catch { /* Session-only preference when storage is unavailable. */ }
  return "vi";
}

export function UiRuntime({ children }: { children: ReactNode }) {
  const [language, change] = useState(initialLanguage);
  useEffect(() => {
    document.documentElement.lang = language;
    dayjs.locale(language.toLowerCase());
    try { localStorage.setItem("cmp.ui.language", language); } catch { /* Session only. */ }
  }, [language]);

  return (
    <LanguageContext.Provider value={{ language, change }}>
      <ConfigProvider locale={{ vi: viVN, en: enUS, "zh-CN": zhCN }[language]} theme={createCmpAntdTheme(PLATFORM_BRANDING)}>
        <AntdApp>{children}</AntdApp>
      </ConfigProvider>
    </LanguageContext.Provider>
  );
}
