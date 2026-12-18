import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/context/ThemeContext';
import { font, spacing } from '@/theme/tokens';
import Button from './Button';

type IconName = ComponentProps<typeof Ionicons>['name'];

interface StateProps {
  title: string;
  message?: string;
  icon?: IconName;
  actionLabel?: string;
  onAction?: () => void;
}

function State({ title, message, icon, actionLabel, onAction, tone }: StateProps & { tone: 'neutral' | 'danger' }) {
  const { colors } = useTheme();
  const bg = tone === 'danger' ? colors.dangerSoft : colors.surfaceMuted;
  const fg = tone === 'danger' ? colors.danger : colors.textMuted;
  return (
    <View style={styles.wrap} accessibilityRole={tone === 'danger' ? 'alert' : undefined}>
      <View style={[styles.iconWrap, { backgroundColor: bg }]}>
        <Ionicons name={icon ?? (tone === 'danger' ? 'warning-outline' : 'file-tray-outline')} size={30} color={fg} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      {message ? <Text style={[styles.message, { color: colors.textMuted }]}>{message}</Text> : null}
      {actionLabel && onAction ? <Button title={actionLabel} variant="secondary" onPress={onAction} style={styles.action} /> : null}
    </View>
  );
}

export const EmptyState = (p: StateProps) => <State {...p} tone="neutral" />;
export const ErrorState = ({ title = 'Something went wrong', ...p }: Omit<StateProps, 'title'> & { title?: string }) => (
  <State title={title} actionLabel={p.actionLabel ?? 'Try again'} {...p} tone="danger" />
);

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xxl, paddingHorizontal: spacing.xl },
  iconWrap: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  title: { fontSize: font.lg, fontWeight: '600', textAlign: 'center' },
  message: { fontSize: font.sm, textAlign: 'center', marginTop: spacing.xs, maxWidth: 320 },
  action: { marginTop: spacing.lg, alignSelf: 'stretch', maxWidth: 220 },
});
