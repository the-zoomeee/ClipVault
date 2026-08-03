import { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Appearance } from "react-native";

const THEME_KEY = "ClipVault:theme";

const DARK = {
  mode: "dark",
  background: "#0F0F14",
  surface: "#1A1A22",
  surfaceAlt: "#22222C",
  primary: "#7C5CFF",
  primaryDim: "#5A3FE0",
  text: "#F5F5F7",
  textDim: "#9A9AA5",
  success: "#3DDC97",
  error: "#FF5C5C",
  border: "#2A2A35",
};

const LIGHT = {
  mode: "light",
  background: "#F7F7FB",
  surface: "#FFFFFF",
  surfaceAlt: "#F0F0F5",
  primary: "#6A4CF0",
  primaryDim: "#8A72F5",
  text: "#17171C",
  textDim: "#6B6B75",
  success: "#1FA971",
  error: "#E0453F",
  border: "#E4E4EC",
};

const ThemeContext = createContext({
  colors: DARK,
  isDark: true,
  toggleTheme: () => {},
});

export function ThemeProvider({ children }) {
  const [isDark, setIsDark] = useState(Appearance.getColorScheme() !== "light");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem(THEME_KEY);
      if (saved === "light") setIsDark(false);
      if (saved === "dark") setIsDark(true);
      setLoaded(true);
    })();
  }, []);

  const toggleTheme = async () => {
    const next = !isDark;
    setIsDark(next);
    await AsyncStorage.setItem(THEME_KEY, next ? "dark" : "light");
  };

  if (!loaded) return null;

  return (
    <ThemeContext.Provider value={{ colors: isDark ? DARK : LIGHT, isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
