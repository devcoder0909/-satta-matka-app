import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import { RootNavigator } from './src/navigation/RootNavigator';
import { AppThemeProvider } from './src/theme/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const timer = setTimeout(() => {
      SplashScreen.hideAsync()
        .catch(() => {})
        .finally(() => {
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 320,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }).start();
        });
    }, 120);
    return () => clearTimeout(timer);
  }, [fadeAnim]);

  return (
    <View style={{ flex: 1, backgroundColor: '#131314' }}>
      <Animated.View style={{ flex: 1, opacity: fadeAnim, backgroundColor: '#131314' }}>
        <SafeAreaProvider style={{ backgroundColor: '#131314' }}>
          <AppThemeProvider>
            <AuthProvider>
              <StatusBar style="light" />
              <RootNavigator />
            </AuthProvider>
          </AppThemeProvider>
        </SafeAreaProvider>
      </Animated.View>
    </View>
  );
}
