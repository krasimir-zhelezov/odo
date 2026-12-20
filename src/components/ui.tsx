import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t as tr } from '@/lib/i18n';
import { font, MAX_WIDTH, radius, type, useTheme } from '@/lib/theme';

export type IconName = keyof typeof Ionicons.glyphMap;

export const haptic = (kind: 'light' | 'medium' | 'success' | 'warning' = 'light') => {
  if (Platform.OS === 'web') return;
  if (kind === 'success' || kind === 'warning')
    Haptics.notificationAsync(kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
  else Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

// ---------- Text ----------

export function T({
  v = 'body',
  color,
  style,
  children,
  numberOfLines,
}: {
  v?: keyof typeof type;
  color?: string;
  style?: StyleProp<TextStyle>;
  children: React.ReactNode;
  numberOfLines?: number;
}) {
  const t = useTheme();
  return (
    <Text numberOfLines={numberOfLines} style={[type[v], { color: color ?? t.text, fontFamily: font }, style]}>
      {children}
    </Text>
  );
}

// ---------- Screen with iOS-style large title ----------

export function Screen({
  title,
  subtitle,
  right,
  children,
  scroll = true,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  scroll?: boolean;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const header = (
    <View style={styles.largeHeader}>
      <View style={{ flex: 1 }}>
        {subtitle ? (
          <T v="footnote" color={t.text2} style={{ textTransform: 'uppercase', fontWeight: '600', marginBottom: 2 }}>
            {subtitle}
          </T>
        ) : null}
        <T v="largeTitle">{title}</T>
      </View>
      {right ? <View style={styles.headerRight}>{right}</View> : null}
    </View>
  );
  const inner = (
    <View style={[styles.column, { paddingTop: insets.top + 8 }]}>
      {header}
      {children}
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {scroll ? (
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 110 }} keyboardShouldPersistTaps="handled">
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
    </View>
  );
}

/** Sheet-style screen used for forms (Cancel · Title · Save). */
export function Sheet({
  title,
  onSave,
  saveLabel,
  canSave = true,
  children,
}: {
  title: string;
  onSave?: () => void;
  saveLabel?: string;
  canSave?: boolean;
  children: React.ReactNode;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === 'android' ? insets.top : Platform.OS === 'web' ? 0 : 0;
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={[styles.sheetHeader, { paddingTop: topPad + 12, borderBottomColor: t.separator }]}>
        <View style={[styles.column, styles.sheetHeaderInner]}>
          <Pressable onPress={close} hitSlop={10}>
            <T color={t.tint}>{onSave ? tr('Cancel') : tr('Done')}</T>
          </Pressable>
          <T v="headline" numberOfLines={1} style={{ flex: 1, textAlign: 'center', marginHorizontal: 8 }}>
            {title}
          </T>
          {onSave ? (
            <Pressable
              disabled={!canSave}
              onPress={() => {
                haptic('success');
                onSave();
              }}
              hitSlop={10}
            >
              <T v="headline" color={canSave ? t.tint : t.text3}>
                {saveLabel ?? tr('Save')}
              </T>
            </Pressable>
          ) : (
            <View style={{ width: 40 }} />
          )}
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <View style={[styles.column, { paddingTop: 20 }]}>{children}</View>
      </ScrollView>
    </View>
  );
}

// ---------- Grouped sections ----------

export function Section({
  header,
  footer,
  children,
  style,
  right,
}: {
  header?: string;
  footer?: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  right?: React.ReactNode;
}) {
  const t = useTheme();
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={[{ marginBottom: 28, marginHorizontal: 16 }, style]}>
      {header ? (
        <View style={styles.sectionHeader}>
          <T v="footnote" color={t.text2} style={{ textTransform: 'uppercase', flex: 1 }}>
            {header}
          </T>
          {right}
        </View>
      ) : null}
      <View style={[styles.group, { backgroundColor: t.card }]}>
        {items.map((child, i) => (
          <View key={i}>
            {child}
            {i < items.length - 1 ? <View style={[styles.sep, { backgroundColor: t.separator }]} /> : null}
          </View>
        ))}
      </View>
      {footer ? (
        <T v="footnote" color={t.text2} style={{ marginTop: 6, marginHorizontal: 16 }}>
          {footer}
        </T>
      ) : null}
    </View>
  );
}

export function IconBadge({ icon, color, size = 30 }: { icon: IconName; color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.26, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={size * 0.6} color="#fff" />
    </View>
  );
}

export function Row({
  icon,
  iconColor,
  left,
  title,
  subtitle,
  value,
  valueColor,
  onPress,
  chevron = !!onPress,
  destructive,
  right,
}: {
  icon?: IconName;
  iconColor?: string;
  left?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  value?: React.ReactNode;
  valueColor?: string;
  onPress?: () => void;
  chevron?: boolean;
  destructive?: boolean;
  right?: React.ReactNode;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress ? () => (haptic(), onPress()) : undefined}
      style={({ pressed }) => [styles.row, pressed && onPress ? { backgroundColor: t.fill } : null]}
    >
      {left ?? (icon ? <IconBadge icon={icon} color={iconColor ?? t.tint} /> : null)}
      <View style={{ flex: 1, marginLeft: left || icon ? 12 : 0 }}>
        <T color={destructive ? t.red : t.text} numberOfLines={2}>
          {title}
        </T>
        {typeof subtitle === 'string' ? (
          <T v="footnote" color={t.text2} numberOfLines={2} style={{ marginTop: 1 }}>
            {subtitle}
          </T>
        ) : (
          subtitle ?? null
        )}
      </View>
      {value != null ? (
        <T color={valueColor ?? t.text2} style={{ marginLeft: 8, textAlign: 'right' }}>
          {value}
        </T>
      ) : null}
      {right}
      {chevron ? <Ionicons name="chevron-forward" size={18} color={t.text3} style={{ marginLeft: 6 }} /> : null}
    </Pressable>
  );
}

// ---------- Form fields ----------

export function Field({
  label,
  suffix,
  ...props
}: TextInputProps & { label: string; suffix?: string }) {
  const t = useTheme();
  return (
    <View style={styles.row}>
      <T style={{ width: 130 }}>{label}</T>
      <TextInput
        placeholderTextColor={t.text3}
        {...props}
        style={[type.body, { flex: 1, color: t.text, fontFamily: font, textAlign: 'right', paddingVertical: 0 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
      />
      {suffix ? (
        <T color={t.text2} style={{ marginLeft: 6 }}>
          {suffix}
        </T>
      ) : null}
    </View>
  );
}

export function NoteField(props: TextInputProps) {
  const t = useTheme();
  return (
    <TextInput
      placeholder={tr('Notes')}
      placeholderTextColor={t.text3}
      multiline
      {...props}
      style={[type.body, { minHeight: 88, padding: 16, color: t.text, fontFamily: font, textAlignVertical: 'top' }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
    />
  );
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={() => (haptic(), onChange(!value))} style={styles.row}>
      <T style={{ flex: 1 }}>{label}</T>
      <View style={[styles.switch, { backgroundColor: value ? t.green : t.fill }]}>
        <View style={[styles.knob, { transform: [{ translateX: value ? 20 : 0 }] }]} />
      </View>
    </Pressable>
  );
}

// ---------- Controls ----------

export function Segmented<V extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { label: string; value: V }[];
  value: V;
  onChange: (v: V) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: t.fill }, style]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => (haptic(), onChange(o.value))}
            style={[styles.segment, active && { backgroundColor: t.dark ? '#636366' : '#fff', ...styles.segmentShadow }]}
          >
            <T v="footnote" style={{ fontWeight: active ? '600' : '500' }}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chips<V extends string>({
  options,
  value,
  onChange,
  colorFor,
  labelFor,
}: {
  options: V[];
  value: V | undefined;
  onChange: (v: V) => void;
  colorFor?: (v: V) => string;
  labelFor?: (v: V) => string;
}) {
  const t = useTheme();
  // Keep the chosen chip in view, e.g. when a preset picks a category further along the row.
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const xs = useRef(new Map<string, { x: number; w: number }>());
  const width = useRef(0);
  const reveal = (animated: boolean) => {
    const pos = value != null ? xs.current.get(value) : undefined;
    if (pos && width.current) scroll.current?.scrollTo({ x: Math.max(0, pos.x - (width.current - pos.w) / 2), animated });
  };
  const revealRef = useRef(reveal);
  useEffect(() => {
    revealRef.current = reveal;
  });
  useEffect(() => revealRef.current(true), [value]);
  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
      onLayout={(e) => {
        width.current = e.nativeEvent.layout.width;
        reveal(false); // on first show too
      }}
    >
      {options.map((o) => {
        const active = o === value;
        const c = colorFor?.(o) ?? t.tint;
        return (
          <Pressable
            key={o}
            onLayout={(e) => {
              xs.current.set(o, { x: e.nativeEvent.layout.x, w: e.nativeEvent.layout.width });
              if (o === value) reveal(false);
            }}
            onPress={() => (haptic(), onChange(o))}
            style={[styles.chip, { backgroundColor: active ? c : t.card, borderColor: active ? c : t.separator }]}
          >
            <T v="subhead" color={active ? '#fff' : t.text} style={{ fontWeight: '500' }}>
              {labelFor ? labelFor(o) : o}
            </T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Button({
  title,
  onPress,
  icon,
  variant = 'filled',
  color,
  style,
  loading,
  disabled,
}: {
  title: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'filled' | 'tinted' | 'plain';
  color?: string;
  style?: StyleProp<ViewStyle>;
  loading?: boolean;
  disabled?: boolean;
}) {
  const t = useTheme();
  const c = color ?? t.tint;
  const bg = variant === 'filled' ? c : variant === 'tinted' ? c + '22' : 'transparent';
  const fg = variant === 'filled' ? '#fff' : c;
  return (
    <Pressable
      disabled={disabled || loading}
      onPress={() => (haptic('medium'), onPress())}
      style={({ pressed }) => [styles.button, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }, style]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={19} color={fg} style={{ marginRight: 6 }} /> : null}
          <T v="headline" color={fg}>
            {title}
          </T>
        </>
      )}
    </Pressable>
  );
}

export function CircleButton({ icon, onPress, color }: { icon: IconName; onPress: () => void; color?: string }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => (haptic(), onPress())}
      hitSlop={8}
      style={({ pressed }) => [styles.circleBtn, { backgroundColor: t.fill, opacity: pressed ? 0.6 : 1 }]}
    >
      <Ionicons name={icon} size={20} color={color ?? t.tint} />
    </Pressable>
  );
}

// ---------- Cards & stats ----------

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const t = useTheme();
  const body = <View style={[styles.card, { backgroundColor: t.card }, style]}>{children}</View>;
  return onPress ? (
    <Pressable onPress={() => (haptic(), onPress())} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] })}>
      {body}
    </Pressable>
  ) : (
    body
  );
}

export function Stat({ label, value, unit, color, icon }: { label: string; value: string; unit?: string; color?: string; icon?: IconName }) {
  const t = useTheme();
  return (
    <View style={{ flexBasis: '28%', flexGrow: 1, minWidth: 100 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
        {icon ? <Ionicons name={icon} size={13} color={color ?? t.text2} style={{ marginRight: 4 }} /> : null}
        <T v="footnote" color={color ?? t.text2} style={{ fontWeight: '600' }}>
          {label}
        </T>
      </View>
      <Text style={{ fontFamily: font, color: t.text }}>
        <Text style={[type.title2, { fontVariant: ['tabular-nums'] }]}>{value}</Text>
        {unit ? <Text style={[type.subhead, { color: t.text2, fontWeight: '600' }]}> {unit}</Text> : null}
      </Text>
    </View>
  );
}

export function StatGrid({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 18, columnGap: 12 }}>{children}</View>;
}

export function Empty({ icon, title, message, action }: { icon: IconName; title: string; message: string; action?: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 48, paddingHorizontal: 32 }}>
      <Ionicons name={icon} size={52} color={t.text3} />
      <T v="title3" style={{ marginTop: 14, textAlign: 'center' }}>
        {title}
      </T>
      <T v="subhead" color={t.text2} style={{ marginTop: 6, textAlign: 'center' }}>
        {message}
      </T>
      {action ? <View style={{ marginTop: 20 }}>{action}</View> : null}
    </View>
  );
}

export const styles = StyleSheet.create({
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  largeHeader: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 20, paddingBottom: 16, paddingTop: 8 },
  headerRight: { flexDirection: 'row', gap: 10, marginBottom: 4 },
  sheetHeader: { borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 12 },
  sheetHeaderInner: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginBottom: 7 },
  group: { borderRadius: radius.card, overflow: 'hidden' },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 16, paddingVertical: 10 },
  switch: { width: 51, height: 31, borderRadius: 16, padding: 2, justifyContent: 'center' },
  knob: { width: 27, height: 27, borderRadius: 14, backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  segmented: { flexDirection: 'row', borderRadius: 9, padding: 2 },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 6, borderRadius: 7 },
  segmentShadow: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 50, borderRadius: radius.button, paddingHorizontal: 20 },
  circleBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 20, padding: 18 },
});

/** Dismiss a sheet; falls back to the home tab when there is no history (e.g. a deep link on web). */
export const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
