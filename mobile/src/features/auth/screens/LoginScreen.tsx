import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AuthHeader from '@/components/AuthHeader';
import Button from '@/components/Button';
import FormError from '@/components/FormError';
import PasswordInput from '@/components/PasswordInput';
import Screen from '@/components/Screen';
import TextField, { type TextInputRef } from '@/components/TextField';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage } from '@/helpers/errors';
import type { AuthStackParamList } from '@/navigation/types';
import { font, spacing } from '@/theme/tokens';
import { hasErrors, validateEmail } from '../validation';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: Props) {
  const { login } = useAuth();
  const { colors } = useTheme();
  const toast = useToast();
  const passwordRef = useRef<TextInputRef>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    const next = { email: validateEmail(email), password: password ? undefined : 'Password is required' };
    setErrors(next);
    setFormError(null);
    if (hasErrors(next)) return;

    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
      toast.success('Welcome back!');
      // no navigation call: the root navigator swaps to the protected app as soon as the session exists
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not sign in. Please try again.'));
      setPassword('');
      setLoading(false);
    }
  }

  return (
    <Screen scroll>
      <AuthHeader title="Cleaning Plan" subtitle="Sign in to see today's rooms" />
      <FormError message={formError} />

      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        placeholder="you@company.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="username"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <PasswordInput
        ref={passwordRef}
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        placeholder="••••••••"
        autoComplete="current-password"
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
      />

      <Pressable onPress={() => navigation.navigate('ForgotPassword', { email: email.trim() || undefined })} style={styles.forgot} hitSlop={8}>
        <Text style={{ color: colors.primary, fontSize: font.sm, fontWeight: '600' }}>Forgot password?</Text>
      </Pressable>

      <Button title="Sign in" onPress={() => void submit()} loading={loading} />

      <View style={styles.footer}>
        <Text style={{ color: colors.textMuted, fontSize: font.sm }}>New here? </Text>
        <Pressable onPress={() => navigation.navigate('Register')} hitSlop={8}>
          <Text style={{ color: colors.primary, fontSize: font.sm, fontWeight: '600' }}>Create an account</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  forgot: { alignSelf: 'flex-end', marginBottom: spacing.lg, marginTop: -spacing.sm },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl },
});
