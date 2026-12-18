import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/context/ThemeContext';
import { font, radius, spacing } from '@/theme/tokens';

/** "pending sync" pill shown on scans that are still in the offline queue. */
export default function PendingSyncBadge({ label = 'Pending sync' }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View accessibilityLabel={label} style={[styles.badge, { backgroundColor: colors.warningSoft }]}>
      <Ionicons name="cloud-upload-outline" size={13} color={colors.warning} />
      <Text style={[styles.text, { color: colors.warning }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, alignSelf: 'flex-start' },
  text: { fontSize: font.xs, fontWeight: '600' },
});
