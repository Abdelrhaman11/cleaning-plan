import { DarkTheme, DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { useMemo } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import AppNavigator from './AppNavigator';
import AuthNavigator from './AuthNavigator';

/**
 * Route guard. The navigator that is rendered depends ONLY on the verified session:
 *  - loading          -> splash (session is being restored from SecureStore)
 *  - authenticated    -> protected app; the login screens do not exist in the tree, so "back" can never reach them
 *  - unauthenticated  -> auth screens; the protected screens do not exist, so they cannot be opened without a token
 * When the refresh token fails the status flips to "unauthenticated" and the user lands on Login automatically.
 */
export default function RootNavigator() {
  const { status } = useAuth();
  const { colors, isDark } = useTheme();

  const navTheme = useMemo<Theme>(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: { ...base.colors, primary: colors.primary, background: colors.background, card: colors.surface, text: colors.text, border: colors.border },
    };
  }, [colors, isDark]);

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return <NavigationContainer theme={navTheme}>{status === 'authenticated' ? <AppNavigator /> : <AuthNavigator />}</NavigationContainer>;
}
