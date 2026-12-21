// Small design system: text, buttons, cards, chips, inputs and notices
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactElement, ReactNode, Ref } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type RefreshControlProps,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import type { IconName } from '@/lib/icons';
import { cardShadow, colors, MAX_CONTENT_WIDTH, radius } from '@/lib/theme';

// ── Text ──────────────────────────────────────────────────────────────────────────
type TextVariant = 'display' | 'title' | 'heading' | 'body' | 'strong' | 'caption' | 'label';

export function AppText({ variant = 'body', color, style, ...rest }: TextProps & { variant?: TextVariant; color?: string }) {
  return <Text {...rest} style={[textStyles[variant], color ? { color } : null, style]} />;
}

const textStyles = StyleSheet.create({
  display: { fontSize: 30, lineHeight: 36, fontWeight: '800', color: colors.ink, letterSpacing: -0.6 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700', color: colors.ink, letterSpacing: -0.3 },
  heading: { fontSize: 17, lineHeight: 23, fontWeight: '700', color: colors.ink },
  body: { fontSize: 15, lineHeight: 22, color: colors.inkSoft },
  strong: { fontSize: 15, lineHeight: 22, fontWeight: '600', color: colors.ink },
  caption: { fontSize: 13, lineHeight: 18, color: colors.muted },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: colors.muted, letterSpacing: 0.6, textTransform: 'uppercase' },
});

// ── Layout ────────────────────────────────────────────────────────────────────────
export function Screen({
  children,
  scroll = true,
  refreshControl,
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  refreshControl?: ReactElement<RefreshControlProps>;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const content = <View style={[layout.content, contentStyle]}>{children}</View>;
  if (!scroll) return <View style={layout.screen}>{content}</View>;
  return (
    <ScrollView
      style={layout.screen}
      contentContainerStyle={layout.scroll}
      keyboardShouldPersistTaps="handled"
      // Scrolling puts the keyboard away, as people expect on a phone
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      refreshControl={refreshControl}>
      {content}
    </ScrollView>
  );
}

export function Card({
  children,
  onPress,
  style,
  accessibilityLabel,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  if (!onPress) return <View style={[layout.card, style]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [layout.card, pressed && layout.cardPressed, style]}>
      {children}
    </Pressable>
  );
}

export function CenteredState({ children }: { children: ReactNode }) {
  return <View style={layout.centered}>{children}</View>;
}

export function Loading() {
  return (
    <CenteredState>
      <ActivityIndicator color={colors.primary} />
    </CenteredState>
  );
}

const layout = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, paddingBottom: 40 },
  content: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', padding: 20, gap: 16 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 10,
    boxShadow: cardShadow,
  },
  cardPressed: { backgroundColor: colors.surfaceMuted },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12, backgroundColor: colors.background },
});

// ── Buttons ───────────────────────────────────────────────────────────────────────
type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger' | 'light';

const palettes: Record<ButtonVariant, { bg: string; pressed: string; fg: string; border: string }> = {
  primary: { bg: colors.primary, pressed: colors.primaryPressed, fg: colors.onPrimary, border: colors.primary },
  accent: { bg: colors.accent, pressed: colors.accentPressed, fg: '#FFFFFF', border: colors.accent },
  secondary: { bg: colors.surface, pressed: colors.surfaceMuted, fg: colors.ink, border: colors.line },
  ghost: { bg: 'transparent', pressed: colors.surfaceMuted, fg: colors.primary, border: 'transparent' },
  danger: { bg: colors.surface, pressed: colors.dangerSoft, fg: colors.danger, border: colors.line },
  light: { bg: '#FFFFFF', pressed: '#F1EEFF', fg: colors.primary, border: '#FFFFFF' },
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  size = 'md',
  style,
}: {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
}) {
  const palette = palettes[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        buttons.base,
        buttons[size],
        { backgroundColor: pressed ? palette.pressed : palette.bg, borderColor: palette.border },
        inactive && buttons.inactive,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={palette.fg} />
      ) : icon ? (
        <Ionicons name={icon} size={size === 'sm' ? 16 : 18} color={palette.fg} />
      ) : null}
      <Text style={[buttons.label, size === 'sm' && buttons.labelSmall, { color: palette.fg }]} numberOfLines={1}>
        {title}
      </Text>
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  color = colors.inkSoft,
  background = 'transparent',
  size = 20,
  loading = false,
  disabled = false,
  style,
}: {
  icon: IconName;
  onPress?: () => void;
  label: string;
  color?: string;
  background?: string;
  size?: number;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled || loading}
      hitSlop={8}
      style={({ pressed }) => [
        buttons.icon,
        { backgroundColor: pressed ? colors.surfaceMuted : background },
        disabled && buttons.inactive,
        style,
      ]}>
      {loading ? <ActivityIndicator size="small" color={color} /> : <Ionicons name={icon} size={size} color={color} />}
    </Pressable>
  );
}

const buttons = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  sm: { minHeight: 34, paddingHorizontal: 14 },
  md: { minHeight: 46, paddingHorizontal: 20 },
  lg: { minHeight: 54, paddingHorizontal: 24 },
  label: { fontSize: 15, fontWeight: '700' },
  labelSmall: { fontSize: 13 },
  inactive: { opacity: 0.5 },
  icon: { width: 38, height: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});

// ── Chips and segmented control ──────────────────────────────────────────────────
export function Chip({
  label,
  selected = false,
  onPress,
  icon,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        chips.chip,
        selected ? chips.selected : pressed && chips.pressed,
      ]}>
      {icon ? <Ionicons name={icon} size={15} color={selected ? colors.primary : colors.inkSoft} /> : null}
      <Text style={[chips.label, selected && chips.labelSelected]}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={chips.segmented} accessibilityRole="tablist">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[chips.segment, selected && chips.segmentSelected]}>
            <Text style={[chips.segmentLabel, selected && chips.segmentLabelSelected]} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const chips = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    minHeight: 36,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  pressed: { backgroundColor: colors.surfaceMuted },
  selected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  label: { fontSize: 14, fontWeight: '600', color: colors.inkSoft },
  labelSelected: { color: colors.primary },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    padding: 4,
    gap: 4,
  },
  segment: { flex: 1, minHeight: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  segmentSelected: { backgroundColor: colors.surface, boxShadow: '0px 1px 3px rgba(22, 19, 31, 0.12)' },
  segmentLabel: { fontSize: 14, fontWeight: '600', color: colors.muted },
  segmentLabelSelected: { color: colors.ink },
});

// ── Inputs ────────────────────────────────────────────────────────────────────────
export function Field({
  label,
  hint,
  style,
  inputStyle,
  ref,
  ...input
}: Omit<TextInputProps, 'style'> & {
  label?: string;
  hint?: string;
  style?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  ref?: Ref<TextInputInstance>;
}) {
  return (
    <View style={[fields.wrap, style]}>
      {label ? <Text style={fields.label}>{label}</Text> : null}
      <TextInput
        ref={ref}
        placeholderTextColor={colors.muted}
        {...input}
        style={[fields.input, input.multiline && fields.multiline, inputStyle]}
      />
      {hint ? <Text style={fields.hint}>{hint}</Text> : null}
    </View>
  );
}

const fields = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600', color: colors.ink },
  input: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.ink,
  },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  hint: { fontSize: 13, color: colors.muted },
});

// ── Feedback ──────────────────────────────────────────────────────────────────────
const tones = {
  info: { bg: colors.primarySoft, fg: colors.primary, icon: 'information-circle' },
  success: { bg: colors.successSoft, fg: colors.success, icon: 'checkmark-circle' },
  warn: { bg: colors.warnSoft, fg: colors.warn, icon: 'alert-circle' },
  error: { bg: colors.dangerSoft, fg: colors.danger, icon: 'alert-circle' },
} as const;

export function Notice({
  tone = 'info',
  message,
  action,
}: {
  tone?: keyof typeof tones;
  message: string;
  action?: { label: string; onPress: () => void };
}) {
  const palette = tones[tone];
  return (
    <View style={[feedback.notice, { backgroundColor: palette.bg }]} accessibilityRole={tone === 'error' ? 'alert' : undefined}>
      <Ionicons name={palette.icon} size={18} color={palette.fg} style={feedback.noticeIcon} />
      <Text style={[feedback.noticeText, { color: palette.fg }]}>{message}</Text>
      {action ? (
        <Pressable accessibilityRole="button" onPress={action.onPress} hitSlop={8}>
          <Text style={[feedback.noticeAction, { color: palette.fg }]}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: IconName;
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <View style={feedback.empty}>
      <View style={feedback.emptyIcon}>
        <Ionicons name={icon} size={26} color={colors.primary} />
      </View>
      <AppText variant="heading" style={feedback.center}>
        {title}
      </AppText>
      <AppText variant="body" style={feedback.center}>
        {message}
      </AppText>
      {action}
    </View>
  );
}

const badgeTones = {
  neutral: { bg: colors.surfaceMuted, fg: colors.inkSoft },
  primary: { bg: colors.primarySoft, fg: colors.primary },
  success: { bg: colors.successSoft, fg: colors.success },
  warn: { bg: colors.warnSoft, fg: colors.warn },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
} as const;

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: keyof typeof badgeTones }) {
  const palette = badgeTones[tone];
  return (
    <View style={[feedback.badge, { backgroundColor: palette.bg }]}>
      <Text style={[feedback.badgeText, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

const feedback = StyleSheet.create({
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: radius.md, padding: 12 },
  noticeIcon: { marginTop: 1 },
  noticeText: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '500' },
  noticeAction: { fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 32, paddingHorizontal: 12 },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center', maxWidth: 420 },
  badge: { borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '700' },
});