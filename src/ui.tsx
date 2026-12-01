import React, { createContext, useContext } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { CircleAlert } from 'lucide-react-native';

export const c = {
  bg: '#F8FAFC',
  ink: '#192F31',
  muted: '#566E70',
  soft: '#697F80',
  border: '#DDE6E5',
  teal: '#087E73',
  pale: '#E2F4EF',
  white: '#FFFFFF',
};
export const fonts = { regular: 'DMRegular', medium: 'DMMedium', strong: 'DMBold' };
export const Settings = createContext({ autoSpeak: true, rate: 1, language: 'en-US' });
export const useSettings = () => useContext(Settings);
export function T({
  size = 15,
  color = c.ink,
  weight = 'regular',
  style,
  ...rest
}: TextProps & { size?: number; color?: string; weight?: keyof typeof fonts }) {
  return (
    <Text
      {...rest}
      style={[
        { fontFamily: fonts[weight], color, fontSize: size, lineHeight: Math.ceil(size * 1.48) },
        style,
      ]}
    />
  );
}
export function Btn({
  label,
  icon: Icon,
  onPress,
  variant = 'neutral',
  disabled,
  small,
  style,
}: {
  label: string;
  icon?: LucideIcon;
  onPress: () => void;
  variant?: 'neutral' | 'main' | 'soft';
  disabled?: boolean;
  small?: boolean;
  style?: ViewStyle;
}) {
  const main = variant === 'main';
  const color = main ? 'white' : variant === 'soft' ? c.teal : c.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        {
          backgroundColor: main ? c.teal : variant === 'soft' ? c.pale : 'white',
          borderColor: variant === 'neutral' ? c.border : 'transparent',
          minHeight: small ? 34 : 43,
          paddingHorizontal: small ? 11 : 16,
          opacity: disabled ? 0.45 : pressed ? 0.72 : 1,
        },
        style,
      ]}
    >
      {Icon && <Icon size={small ? 15 : 18} color={color} strokeWidth={1.8} />}
      <T size={small ? 12 : 14} weight="medium" color={color}>
        {label}
      </T>
    </Pressable>
  );
}
export function IconBtn({
  icon: Icon,
  label,
  onPress,
  active,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.iconBtn,
        { backgroundColor: active ? c.pale : c.white, opacity: pressed || disabled ? 0.55 : 1 },
      ]}
    >
      <Icon size={19} color={active ? c.teal : c.ink} strokeWidth={1.8} />
    </Pressable>
  );
}
export function Segments<TItem extends string>({
  items,
  value,
  onChange,
}: {
  items: readonly TItem[];
  value: TItem;
  onChange: (value: TItem) => void;
}) {
  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 7, paddingVertical: 3 }}
      >
        {items.map((item) => (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: item === value }}
            key={item}
            onPress={() => onChange(item)}
            style={[s.segment, item === value && { backgroundColor: c.ink, borderColor: c.ink }]}
          >
            <T weight="medium" size={13} color={item === value ? 'white' : c.muted}>
              {item}
            </T>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
export function Notice({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        s.row,
        { alignItems: 'flex-start', backgroundColor: '#FFF2E7', borderRadius: 12, padding: 12 },
      ]}
    >
      <CircleAlert size={17} color="#92501D" />
      <T size={13} color="#844719" style={{ flex: 1 }}>
        {message}
      </T>
    </View>
  );
}
export function Busy({ text = 'Đang xử lý…' }: { text?: string }) {
  return (
    <View style={s.row}>
      <ActivityIndicator color={c.teal} size="small" />
      <T size={13} color={c.muted}>
        {text}
      </T>
    </View>
  );
}
export function Field(props: React.ComponentProps<typeof TextInput>) {
  return (
    <TextInput
      {...props}
      placeholderTextColor="#718381"
      style={[
        s.field,
        props.multiline && { minHeight: 100, textAlignVertical: 'top' },
        props.style,
      ]}
    />
  );
}
export function Heading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ gap: 4 }}>
      <T accessibilityRole="header" weight="strong" size={32} style={{ letterSpacing: -1.3 }}>
        {title}
      </T>
      {subtitle && <T color={c.muted}>{subtitle}</T>}
    </View>
  );
}
export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  card: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 20,
    padding: 20,
    gap: 14,
  },
  button: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 5,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segment: {
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 9,
    backgroundColor: 'white',
  },
  field: {
    fontFamily: fonts.regular,
    fontSize: 15,
    color: c.ink,
    borderWidth: 1,
    borderColor: c.border,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: 'white',
  },
});
