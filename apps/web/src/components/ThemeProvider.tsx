import * as React from 'react';

interface ThemeContextValue {
  theme: 'dark';
}

const ThemeContext = React.createContext<ThemeContextValue>({ theme: 'dark' });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  React.useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('light');
    root.classList.add('dark');
  }, []);

  return <ThemeContext.Provider value={{ theme: 'dark' }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return React.useContext(ThemeContext);
}
