import { Text } from 'react-native';
import Screen from '@/components/Screen';
import { EmptyState } from '@/components/States';
import { useTheme } from '@/context/ThemeContext';
import { font, spacing } from '@/theme/tokens';

/** Phase-1 shell: the real paginated history (incl. pending-sync scans) is built in phase 2. */
export default function ScanHistoryScreen() {
  const { colors } = useTheme();
  return (
    <Screen contentStyle={{ padding: spacing.xl }}>
      <Text style={{ color: colors.text, fontSize: font.xxl, fontWeight: '700' }}>Scan history</Text>
      <EmptyState icon="time-outline" title="Your cleanings will appear here" message="This screen is completed in phase 2 of the mobile build." />
    </Screen>
  );
}
