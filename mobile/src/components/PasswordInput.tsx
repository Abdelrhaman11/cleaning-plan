import { Ionicons } from '@expo/vector-icons';
import { forwardRef, useState } from 'react';
import { Pressable } from 'react-native';
import { useTheme } from '@/context/ThemeContext';
import TextField, { type TextFieldProps, type TextInputRef } from './TextField';

/** Reusable password field with the show / hide eye button - used by Login, Register and Reset password. */
const PasswordInput = forwardRef<TextInputRef, Omit<TextFieldProps, 'right' | 'secureTextEntry'>>(function PasswordInput(props, ref) {
  const { colors } = useTheme();
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      ref={ref}
      autoCapitalize="none"
      autoCorrect={false}
      textContentType="password"
      {...props}
      secureTextEntry={!visible}
      right={
        <Pressable
          onPress={() => setVisible((v) => !v)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}
        >
          <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.textMuted} />
        </Pressable>
      }
    />
  );
});

export default PasswordInput;
