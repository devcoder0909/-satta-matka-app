import React, { createContext, useContext } from 'react';
import { BRAND_TOKENS } from '@matka-king/shared';

type Palette = typeof BRAND_TOKENS.colors;

interface ThemeContextValue {
  colors: Palette;
}

const ThemeContext = createContext<ThemeContextValue>({
  colors: BRAND_TOKENS.colors,
});

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  return <ThemeContext.Provider value={{ colors: BRAND_TOKENS.colors }}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  return useContext(ThemeContext);
}
