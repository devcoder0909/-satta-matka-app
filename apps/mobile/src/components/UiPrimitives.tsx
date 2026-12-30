import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { CheckCircle2, ChevronDown, X } from 'lucide-react-native';
import { useAppTheme } from '../theme/theme';

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'tonal' | 'success' | 'outline' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();

  const bg =
    variant === 'primary'
      ? colors.primary
      : variant === 'tonal'
      ? colors.primarySoft
      : variant === 'success'
      ? colors.success
      : variant === 'outline'
      ? colors.cardElevated
      : 'transparent';
  const fg =
    variant === 'primary'
      ? colors.onPrimary
      : variant === 'tonal'
      ? colors.onPrimarySoft
      : variant === 'success'
      ? colors.onSuccess
      : variant === 'outline'
      ? colors.inkPrimary
      : colors.accentBlue;
  const borderColor = variant === 'outline' ? colors.border : 'transparent';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      disabled={disabled || loading}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === 'outline' ? 1 : 0,
          opacity: disabled ? 0.45 : pressed ? 0.84 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <>
          {icon}
          <Text style={[styles.buttonText, { color: fg }]} numberOfLines={1}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.borderSubtle }, style]}>
      {children}
    </View>
  );
}

export function StatusBadge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'success' | 'warning' | 'danger' | 'primary' | 'neutral';
}) {
  const { colors } = useAppTheme();
  const bg =
    tone === 'success'
      ? colors.successSoft
      : tone === 'warning'
      ? colors.warningSoft
      : tone === 'danger'
      ? colors.dangerSoft
      : tone === 'primary'
      ? colors.primarySoft
      : colors.cardElevated;
  const fg =
    tone === 'success'
      ? colors.success
      : tone === 'warning'
      ? colors.warning
      : tone === 'danger'
      ? colors.danger
      : tone === 'primary'
      ? colors.onPrimarySoft
      : colors.inkMuted;

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function AppTextField({
  label,
  rightLabel,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  autoCapitalize,
  autoComplete,
  maxLength,
  secureTextEntry,
  prefixText,
  rightAdornment,
  multiline = false,
  inputStyle,
  containerStyle,
}: {
  label?: string;
  rightLabel?: React.ReactNode;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  autoComplete?: any;
  maxLength?: number;
  secureTextEntry?: boolean;
  prefixText?: string;
  rightAdornment?: React.ReactNode;
  multiline?: boolean;
  inputStyle?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.fieldWrap, containerStyle]}>
      {(label || rightLabel) && (
        <View style={styles.labelRow}>
          {label ? <Text style={[styles.fieldLabel, { color: colors.inkBody }]}>{label}</Text> : <View />}
          {rightLabel}
        </View>
      )}
      <View
        style={[
          styles.inputShell,
          {
            backgroundColor: colors.cardElevated,
            borderColor: focused ? colors.accentBlue : colors.border,
            minHeight: multiline ? 88 : 52,
            alignItems: multiline ? 'flex-start' : 'center',
          },
        ]}
      >
        {prefixText && (
          <View style={[styles.prefixSlot, { borderRightColor: colors.borderSubtle }]}>
            <Text style={[styles.prefixTxt, { color: colors.accentBlue }]}>{prefixText}</Text>
          </View>
        )}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.inkMuted}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoComplete={autoComplete}
          maxLength={maxLength}
          secureTextEntry={secureTextEntry}
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            styles.textInput,
            multiline && { paddingTop: 12, textAlignVertical: 'top' },
            { color: colors.inkPrimary },
            inputStyle,
          ]}
        />
        {rightAdornment && <View style={styles.rightSlot}>{rightAdornment}</View>}
      </View>
    </View>
  );
}

export interface SelectOption {
  value: string;
  label: string;
  subtitle?: string;
}

export function AppSelectField({
  label,
  title,
  value,
  options,
  onSelect,
  placeholder = 'Select an option',
  leadingIcon,
  compact = false,
  containerStyle,
}: {
  label?: string;
  title?: string;
  value: string;
  options: SelectOption[];
  onSelect: (val: string) => void;
  placeholder?: string;
  leadingIcon?: React.ReactNode;
  compact?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);

  return (
    <View style={[styles.fieldWrap, containerStyle]}>
      {label ? <Text style={[styles.fieldLabel, { color: colors.inkBody }]}>{label}</Text> : null}
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setOpen(true);
        }}
        style={({ pressed }) => [
          compact ? styles.selectTriggerCompact : styles.selectTrigger,
          {
            backgroundColor: colors.cardElevated,
            borderColor: open ? colors.accentBlue : colors.border,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <View style={styles.selectLeft}>
          {leadingIcon}
          <Text
            style={[
              compact ? styles.selectTextCompact : styles.selectText,
              { color: current ? colors.inkPrimary : colors.inkMuted },
            ]}
            numberOfLines={1}
          >
            {current?.label ?? placeholder}
          </Text>
        </View>
        <ChevronDown color={colors.inkBody} size={compact ? 16 : 18} />
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.sheetBackdrop}>
          <Pressable style={styles.sheetDismissArea} onPress={() => setOpen(false)} />
          <View style={[styles.sheetPanel, { backgroundColor: colors.card, borderTopColor: colors.borderSubtle }]}>
            <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: colors.inkPrimary }]} numberOfLines={1}>
                {title || label || 'Choose an option'}
              </Text>
              <Pressable
                onPress={() => setOpen(false)}
                accessibilityLabel="Close picker"
                style={[styles.sheetCloseBtn, { backgroundColor: colors.cardElevated }]}
              >
                <X color={colors.inkPrimary} size={18} />
              </Pressable>
            </View>

            <FlatList
              data={options}
              keyExtractor={(o) => o.value}
              style={{ maxHeight: 360 }}
              contentContainerStyle={styles.sheetListContent}
              ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
              renderItem={({ item }) => {
                const selected = item.value === value;
                return (
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      onSelect(item.value);
                      setOpen(false);
                    }}
                    style={({ pressed }) => [
                      styles.sheetOption,
                      {
                        backgroundColor: selected ? colors.primarySoft : colors.cardElevated,
                        borderColor: selected ? colors.primaryBorder : 'transparent',
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        style={[
                          styles.sheetOptionLabel,
                          { color: selected ? colors.onPrimarySoft : colors.inkPrimary },
                        ]}
                        numberOfLines={1}
                      >
                        {item.label}
                      </Text>
                      {item.subtitle ? (
                        <Text
                          style={[
                            styles.sheetOptionSub,
                            { color: selected ? colors.onPrimarySoft : colors.inkMuted },
                          ]}
                          numberOfLines={2}
                        >
                          {item.subtitle}
                        </Text>
                      ) : null}
                    </View>
                    {selected && <CheckCircle2 color={colors.accentBlue} size={20} />}
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function SkeletonBlock({
  width = '100%',
  height = 16,
  radius = 10,
  style,
}: {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.9, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.45, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: colors.cardElevated,
          opacity: pulse,
        },
        style,
      ]}
    />
  );
}

export function MarketCardSkeleton() {
  return (
    <Card style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
          <SkeletonBlock width={42} height={42} radius={21} />
          <View style={{ flex: 1, gap: 6 }}>
            <SkeletonBlock width="62%" height={15} radius={8} />
            <SkeletonBlock width="45%" height={11} radius={6} />
          </View>
        </View>
        <SkeletonBlock width={58} height={24} radius={9999} />
      </View>
      <SkeletonBlock width="100%" height={42} radius={16} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <SkeletonBlock width="44%" height={48} radius={9999} />
        <SkeletonBlock width="53%" height={48} radius={9999} />
      </View>
    </Card>
  );
}

export function ChartTableSkeleton({ rows = 7 }: { rows?: number }) {
  return (
    <Card style={{ gap: 12 }}>
      <SkeletonBlock width="100%" height={34} radius={12} />
      {Array.from({ length: rows }).map((_, idx) => (
        <SkeletonBlock key={idx} width="100%" height={46} radius={12} />
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    borderRadius: 9999,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9999,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.35,
  },
  fieldWrap: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  inputShell: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  prefixSlot: {
    paddingHorizontal: 14,
    minHeight: 52,
    justifyContent: 'center',
    borderRightWidth: 1,
  },
  prefixTxt: {
    fontSize: 15,
    fontWeight: '700',
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 14,
    fontSize: 15,
    minHeight: 52,
  },
  rightSlot: {
    justifyContent: 'center',
    paddingRight: 4,
  },
  selectTrigger: {
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectTriggerCompact: {
    minHeight: 42,
    borderRadius: 9999,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  selectLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectText: {
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  selectTextCompact: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  sheetDismissArea: {
    flex: 1,
  },
  sheetPanel: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 14,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
  },
  sheetCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetListContent: {
    paddingBottom: 8,
  },
  sheetOption: {
    minHeight: 56,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sheetOptionLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  sheetOptionSub: {
    fontSize: 12,
    marginTop: 2,
  },
});
