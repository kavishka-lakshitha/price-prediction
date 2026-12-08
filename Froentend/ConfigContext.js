// ConfigContext.js — gives screens the farmer-service URL from config.js.
// Earlier versions saved a URL in AsyncStorage, which kept an old IP forever
// after the Wi-Fi changed. The URL now always comes from config.js, and any
// old saved value is cleared on start.
import React, { createContext, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FARMER_URL } from "./config";

export const ConfigContext = createContext({ baseUrl: FARMER_URL, setBaseUrl: async () => false, loading: false });

export const ConfigProvider = ({ children }) => {
  useEffect(() => {
    AsyncStorage.removeItem("BASE_URL").catch(() => {});
  }, []);

  return (
    <ConfigContext.Provider value={{ baseUrl: FARMER_URL, setBaseUrl: async () => false, loading: false }}>
      {children}
    </ConfigContext.Provider>
  );
};
