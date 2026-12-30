import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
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
  icon: React.ComponentType<{ color?: string; size?: number }>;
  activeBg: string;
  activeColor: string;
  inactiveColor: string;
}) {
  return (
    <View style={[styles.pillWrap, focused && { backgroundColor: activeBg }]}>
      <Icon color={focused ? activeColor : inactiveColor} size={20} />
    </View>
  );
}

function MainTabs() {
  const { colors } = useAppTheme();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.inkPrimary,
        tabBarInactiveTintColor: colors.inkMuted,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.borderSubtle,
          borderTopWidth: 1,
          height: 74,
          paddingBottom: 10,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: 2,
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
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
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
  pillWrap: {
    width: 60,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
