import { Ionicons } from '@expo/vector-icons';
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
import { hasErrors, validateEmail, validateName, validateNewPassword } from '../validation';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export default function RegisterScreen({ navigation }: Props) {
  const { register } = useAuth();
  const { colors } = useTheme();
  const toast = useToast();
  const emailRef = useRef<TextInputRef>(null);
  const passwordRef = useRef<TextInputRef>(null);
  const confirmRef = useRef<TextInputRef>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);

  async function submit() {
    const next = {
      name: validateName(name),
      email: validateEmail(email),
      password: validateNewPassword(password),
      confirm: confirm === password ? undefined : 'Passwords do not match',
    };
    setErrors(next);
    setFormError(null);
    if (hasErrors(next)) return;

    setLoading(true);
    try {
      const result = await register(name.trim(), email.trim().toLowerCase(), password);
      if (result.needsConfirmation) {
        setConfirmationSent(true);
        toast.success('Account created');
        setLoading(false);
      } else {
        toast.success('Welcome! Your account is ready.');
      }
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not create the account. Please try again.'));
      setLoading(false);
    }
  }

  if (confirmationSent) {
    return (
      <Screen scroll>
        <View style={styles.center}>
          <View style={[styles.mail, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="mail-outline" size={34} color={colors.primary} />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>Check your email</Text>
          <Text style={[styles.text, { color: colors.textMuted }]}>
            We sent a confirmation link to {email.trim().toLowerCase()}. Open it to activate your account, then sign in.
          </Text>
          <Button title="Back to sign in" onPress={() => navigation.navigate('Login')} style={{ alignSelf: 'stretch', marginTop: spacing.xl }} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <AuthHeader title="Create account" subtitle="Join your cleaning team" />
      <FormError message={formError} />

      <TextField
        label="Full name"
        value={name}
        onChangeText={setName}
        error={errors.name}
        placeholder="Sara Ahmed"
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
      />
      <TextField
        ref={emailRef}
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        placeholder="you@company.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <PasswordInput
        ref={passwordRef}
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        hint="At least 8 characters, with a letter and a number"
        textContentType="newPassword"
        autoComplete="new-password"
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
      />
      <PasswordInput
        ref={confirmRef}
        label="Confirm password"
        value={confirm}
        onChangeText={setConfirm}
        error={errors.confirm}
        textContentType="newPassword"
        autoComplete="new-password"
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
      />

      <Button title="Create account" onPress={() => void submit()} loading={loading} />

      <View style={styles.footer}>
        <Text style={{ color: colors.textMuted, fontSize: font.sm }}>Already have an account? </Text>
        <Pressable onPress={() => navigation.navigate('Login')} hitSlop={8}>
          <Text style={{ color: colors.primary, fontSize: font.sm, fontWeight: '600' }}>Sign in</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl },
  center: { alignItems: 'center' },
  mail: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  title: { fontSize: font.xl, fontWeight: '700', marginBottom: spacing.sm },
  text: { fontSize: font.sm, textAlign: 'center', lineHeight: 20 },
});
