import { Ionicons } from '@expo/vector-icons';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';
import Button from '@/components/Button';
import Screen from '@/components/Screen';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { font, radius, spacing } from '@/theme/tokens';

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const { colors, isDark, toggleTheme } = useTheme();
  const toast = useToast();

  function confirmLogout() {
    Alert.alert('Sign out', 'Do you want to sign out of this device?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => {
          void logout().then(() => toast.info('Signed out'));
        },
      },
    ]);
  }

  const initial = (user?.name ?? '?').trim().charAt(0).toUpperCase();

  return (
    <Screen scroll contentStyle={styles.content}>
      <Text style={[styles.heading, { color: colors.text }]}>Profile</Text>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
          <Text style={[styles.initial, { color: colors.primary }]}>{initial}</Text>
        </View>
        <Text style={[styles.name, { color: colors.text }]}>{user?.name}</Text>
        <Text style={{ color: colors.textMuted, fontSize: font.sm }}>{user?.email}</Text>
        <View style={[styles.role, { backgroundColor: colors.primarySoft }]}>
          <Text style={{ color: colors.primary, fontSize: font.xs, fontWeight: '700', textTransform: 'uppercase' }}>{user?.role}</Text>
        </View>
      </View>

      <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.rowLeft}>
          <Ionicons name={isDark ? 'moon' : 'sunny'} size={20} color={colors.textMuted} />
          <Text style={{ color: colors.text, fontSize: font.md }}>Dark mode</Text>
        </View>
        <Switch value={isDark} onValueChange={toggleTheme} trackColor={{ true: colors.primary, false: colors.border }} accessibilityLabel="Dark mode" />
      </View>

      <Button title="Sign out" variant="danger" onPress={confirmLogout} style={{ marginTop: spacing.xl }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'flex-start' },
  heading: { fontSize: font.xxl, fontWeight: '700', marginBottom: spacing.xl },
  card: { alignItems: 'center', borderWidth: 1, borderRadius: radius.lg, padding: spacing.xl, marginBottom: spacing.lg },
  avatar: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  initial: { fontSize: font.xxl, fontWeight: '700' },
  name: { fontSize: font.xl, fontWeight: '700', marginBottom: 2 },
  role: { marginTop: spacing.md, paddingHorizontal: spacing.md, paddingVertical: 4, borderRadius: radius.pill },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
