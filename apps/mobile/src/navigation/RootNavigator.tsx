import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, LineChart, ReceiptText, User, Wallet } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../theme/theme';
import { AuthScreen } from '../screens/AuthScreen';
import { ChartDetailScreen, ChartsScreen, NotificationsScreen, WinRatesScreen } from '../screens/ChartsAndInfoScreens';
import { DepositScreen } from '../screens/DepositScreen';
import { GamePickerScreen } from '../screens/GamePickerScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { PlayBidScreen } from '../screens/PlayBidScreen';
import { BankDetailsScreen, ChangeMpinScreen, ProfileScreen } from '../screens/ProfileAndBankScreens';
import { QuickUnlockScreen } from '../screens/QuickUnlockScreen';
import { BidsScreen, WalletScreen } from '../screens/WalletAndBidsScreens';
import { WithdrawScreen } from '../screens/WithdrawScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function NavPillIcon({
  focused,
  icon: Icon,
  activeBg,
  activeColor,
  inactiveColor,
}: {
  focused: boolean;
  icon: React.ComponentType<{ color?: string; size?: number; strokeWidth?: number }>;
  activeBg: string;
  activeColor: string;
  inactiveColor: string;
}) {
  const anim = useRef(new Animated.Value(focused ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: focused ? 1 : 0,
      useNativeDriver: true,
      speed: 22,
      bounciness: 6,
    }).start();
  }, [focused, anim]);

  const pillScaleX = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 1],
  });

  return (
    <View style={styles.pillContainer}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.pillBg,
          {
            backgroundColor: activeBg,
            opacity: anim,
            transform: [{ scaleX: pillScaleX }],
          },
        ]}
      />
      <Icon
        color={focused ? activeColor : inactiveColor}
        size={21}
        strokeWidth={focused ? 2.4 : 1.85}
      />
    </View>
  );
}

function MainTabs() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 10);

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        sceneStyle: { backgroundColor: colors.canvas },
        tabBarActiveTintColor: colors.inkPrimary,
        tabBarInactiveTintColor: colors.inkBody,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.borderSubtle,
          borderTopWidth: StyleSheet.hairlineWidth,
          elevation: 0,
          height: 66 + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: 10,
          paddingHorizontal: 6,
        },
        tabBarItemStyle: {
          minHeight: 52,
          justifyContent: 'center',
          alignItems: 'center',
          paddingVertical: 0,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
          letterSpacing: 0.1,
          marginTop: 4,
          marginBottom: 2,
        },
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => (
            <NavPillIcon
              focused={focused}
              icon={Home}
              activeBg={colors.primarySoft}
              activeColor={colors.onPrimarySoft}
              inactiveColor={colors.inkMuted}
            />
          ),
        }}
      />
      <Tab.Screen
        name="BidsTab"
        component={BidsScreen}
        options={{
          title: 'Activity',
          tabBarIcon: ({ focused }) => (
            <NavPillIcon
              focused={focused}
              icon={ReceiptText}
              activeBg={colors.primarySoft}
              activeColor={colors.onPrimarySoft}
              inactiveColor={colors.inkMuted}
            />
          ),
        }}
      />
      <Tab.Screen
        name="WalletTab"
        component={WalletScreen}
        options={{
          title: 'Money',
          tabBarIcon: ({ focused }) => (
            <NavPillIcon
              focused={focused}
              icon={Wallet}
              activeBg={colors.primarySoft}
              activeColor={colors.onPrimarySoft}
              inactiveColor={colors.inkMuted}
            />
          ),
        }}
      />
      <Tab.Screen
        name="ChartsTab"
        component={ChartsScreen}
        options={{
          title: 'Charts',
          tabBarIcon: ({ focused }) => (
            <NavPillIcon
              focused={focused}
              icon={LineChart}
              activeBg={colors.primarySoft}
              activeColor={colors.onPrimarySoft}
              inactiveColor={colors.inkMuted}
            />
          ),
        }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{
          title: 'You',
          tabBarIcon: ({ focused }) => (
            <NavPillIcon
              focused={focused}
              icon={User}
              activeBg={colors.primarySoft}
              activeColor={colors.onPrimarySoft}
              inactiveColor={colors.inkMuted}
            />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { colors } = useAppTheme();
  const { initializing, locked } = useAuth();

  if (initializing) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.canvas }}>
        <ActivityIndicator color={colors.accentBlue} size="large" />
      </View>
    );
  }

  if (locked) {
    return <QuickUnlockScreen />;
  }

  const navTheme = {
    ...DarkTheme,
    colors: {
      ...DarkTheme.colors,
      primary: colors.accentBlue,
      background: colors.canvas,
      card: colors.card,
      text: colors.inkPrimary,
      border: colors.borderSubtle,
      notification: colors.vividBlue,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: colors.canvas },
        }}
      >
        <Stack.Screen name="Main" component={MainTabs} />
        <Stack.Screen name="Auth" component={AuthScreen} />
        <Stack.Screen name="GamePicker" component={GamePickerScreen} />
        <Stack.Screen name="PlayBid" component={PlayBidScreen} />
        <Stack.Screen name="Deposit" component={DepositScreen} />
        <Stack.Screen name="Withdraw" component={WithdrawScreen} />
        <Stack.Screen name="ChartDetail" component={ChartDetailScreen} />
        <Stack.Screen name="WinRates" component={WinRatesScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="BankDetails" component={BankDetailsScreen} />
        <Stack.Screen name="ChangeMpin" component={ChangeMpinScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  pillContainer: {
    width: 64,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pillBg: {
    ...StyleSheet.absoluteFill,
    borderRadius: 16,
  },
});
