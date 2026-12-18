import { Text } from 'react-native';
import Screen from '@/components/Screen';
import { EmptyState } from '@/components/States';
import { useTheme } from '@/context/ThemeContext';
import { font, spacing } from '@/theme/tokens';

/** Phase-1 shell: the real list (search, filters, status, pull-to-refresh) is built in phase 2. */
export default function RoomsScreen() {
  const { colors } = useTheme();
  return (
    <Screen contentStyle={{ padding: spacing.xl }}>
      <Text style={{ color: colors.text, fontSize: font.xxl, fontWeight: '700' }}>Today&apos;s rooms</Text>
      <EmptyState icon="business-outline" title="Your rooms will appear here" message="This screen is completed in phase 2 of the mobile build." />
    </Screen>
  );
}
