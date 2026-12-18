import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AuthHeader from '@/components/AuthHeader';
import Button from '@/components/Button';
import FormError from '@/components/FormError';
import PasswordInput from '@/components/PasswordInput';
import Screen from '@/components/Screen';
import TextField, { type TextInputRef } from '@/components/TextField';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage } from '@/helpers/errors';
import type { AuthStackParamList } from '@/navigation/types';
import { apiServices } from '@/services';
import { font, spacing } from '@/theme/tokens';
import { hasErrors, validateCode, validateEmail, validateNewPassword } from '../validation';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

/**
 * Two steps, both backed by Supabase Auth through the API:
 *  1) POST /auth/forgot-password  -> Supabase emails a numeric code (max 3 per hour per address)
 *  2) POST /auth/reset-password   -> email + code + new password; all other sessions are revoked
 */
export default function ForgotPasswordScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const toast = useToast();
  const passwordRef = useRef<TextInputRef>(null);

  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState(route.params?.email ?? '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function requestCode() {
    const next = { email: validateEmail(email) };
    setErrors(next);
    setFormError(null);
    if (hasErrors(next)) return;

    setLoading(true);
    try {
      await apiServices.forgotPassword(email.trim().toLowerCase());
      toast.success('If the email exists, a reset code is on its way.');
      setStep('reset');
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not send the code. Please try again.'));
    } finally {
      setLoading(false);
    }
  }

  async function resetPassword() {
    const next = { code: validateCode(code), password: validateNewPassword(password) };
    setErrors(next);
    setFormError(null);
    if (hasErrors(next)) return;

    setLoading(true);
    try {
      await apiServices.resetPassword(email.trim().toLowerCase(), code.trim(), password);
      toast.success('Password updated. Please sign in.');
      navigation.navigate('Login');
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not reset the password. Please try again.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen scroll>
      <AuthHeader
        title={step === 'request' ? 'Forgot password' : 'Reset password'}
        subtitle={step === 'request' ? "We'll email you a reset code" : `Enter the code we sent to ${email.trim().toLowerCase()}`}
      />
      <FormError message={formError} />

      {step === 'request' ? (
        <>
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
            returnKeyType="done"
            onSubmitEditing={() => void requestCode()}
          />
          <Button title="Send reset code" onPress={() => void requestCode()} loading={loading} />
        </>
      ) : (
        <>
          <TextField
            label="Reset code"
            value={code}
            onChangeText={setCode}
            error={errors.code}
            placeholder="123456"
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={10}
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <PasswordInput
            ref={passwordRef}
            label="New password"
            value={password}
            onChangeText={setPassword}
            error={errors.password}
            hint="At least 8 characters, with a letter and a number"
            textContentType="newPassword"
            autoComplete="new-password"
            returnKeyType="done"
            onSubmitEditing={() => void resetPassword()}
          />
          <Button title="Update password" onPress={() => void resetPassword()} loading={loading} />
          <Pressable
            onPress={() => {
              setStep('request');
              setFormError(null);
            }}
            style={styles.link}
            hitSlop={8}
          >
            <Text style={{ color: colors.primary, fontSize: font.sm, fontWeight: '600' }}>Send a new code</Text>
          </Pressable>
        </>
      )}

      <View style={styles.footer}>
        <Pressable onPress={() => navigation.navigate('Login')} hitSlop={8}>
          <Text style={{ color: colors.textMuted, fontSize: font.sm }}>Back to sign in</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: 'center', marginTop: spacing.lg },
  footer: { alignItems: 'center', marginTop: spacing.xl },
});
