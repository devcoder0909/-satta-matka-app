import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, NavigationContainer, useNavigation } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, Play, ReceiptText, User, Wallet } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../theme/theme';
import { AuthScreen } from '../screens/AuthScreen';
import { NotificationsScreen, WinRatesScreen } from '../screens/ChartsAndInfoScreens';
import { DepositScreen } from '../screens/DepositScreen';
import { GamePickerScreen } from '../screens/GamePickerScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { PlayBidScreen } from '../screens/PlayBidScreen';
import { ProfileScreen, BankDetailsScreen, ChangeMpinScreen } from '../screens/ProfileAndBankScreens';
import { QuickUnlockScreen } from '../screens/QuickUnlockScreen';
import { SearchScreen } from '../screens/SearchScreen';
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

function DummyPlayScreen() {
  return null;
}

function CenterPlayTabButton() {
  const { colors } = useAppTheme();
  const { user, markets } = useAuth();
  const navigation = useNavigation<any>();
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const pressScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1400,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 1400,
          easing: Easing.in(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  const haloScale = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.32] });
  const haloOpacity = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.42, 0] });

  function handlePress() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (!user) {
      navigation.navigate('Auth');
      return;
    }
    const first =
      markets.find((m) => m.status === 'running' && (m.availability.openAllowed || m.availability.closeAllowed)) ??
      markets[0];
    if (first) {
      navigation.navigate('GamePicker', { market: first });
    } else {
      navigation.navigate('HomeTab');
    }
  }

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={() =>
        Animated.spring(pressScale, { toValue: 0.9, useNativeDriver: true, speed: 30, bounciness: 6 }).start()
      }
      onPressOut={() =>
        Animated.spring(pressScale, { toValue: 1, useNativeDriver: true, speed: 24, bounciness: 8 }).start()
      }
      accessibilityLabel="Play Market Now"
      style={styles.centerTabSlot}
    >
      <View style={styles.centerPlayWrap}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.centerPlayHalo,
            {
              backgroundColor: colors.primary,
              opacity: haloOpacity,
              transform: [{ scale: haloScale }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.centerPlayCircle,
            {
              backgroundColor: colors.primary,
              borderColor: colors.canvas,
              transform: [{ scale: pressScale }],
            },
          ]}
        >
          <Play color={colors.onPrimary} size={23} fill={colors.onPrimary} />
        </Animated.View>
      </View>
      <Text style={[styles.centerPlayLabel, { color: colors.accentBlue }]}>Play</Text>
    </Pressable>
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
        name="PlayActionTab"
        component={DummyPlayScreen}
        options={{
          title: 'Play',
          tabBarButton: () => <CenterPlayTabButton />,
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
        <Stack.Screen name="Search" component={SearchScreen} options={{ animation: 'fade' }} />
        <Stack.Screen name="Auth" component={AuthScreen} />
        <Stack.Screen name="GamePicker" component={GamePickerScreen} />
        <Stack.Screen name="PlayBid" component={PlayBidScreen} />
        <Stack.Screen name="Deposit" component={DepositScreen} />
        <Stack.Screen name="Withdraw" component={WithdrawScreen} />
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
  centerTabSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: -22,
    paddingBottom: 2,
  },
  centerPlayWrap: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerPlayHalo: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  centerPlayCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 3.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
    elevation: 6,
    shadowColor: '#4285F4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  centerPlayLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.2,
    marginTop: 1,
  },
});
