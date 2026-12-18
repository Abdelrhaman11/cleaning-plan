import { forwardRef, useState, type ElementRef, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useTheme } from '@/context/ThemeContext';
import { font, radius, spacing } from '@/theme/tokens';

export interface TextFieldProps extends TextInputProps {
  label?: string;
  error?: string;
  hint?: string;
  /** element rendered inside the field on the right (e.g. the password eye) */
  right?: ReactNode;
}

/** Ref type of the underlying input (has focus(), blur(), ...) */
export type TextInputRef = ElementRef<typeof TextInput>;

const TextField = forwardRef<TextInputRef, TextFieldProps>(function TextField({ label, error, hint, right, style, onFocus, onBlur, ...rest }, ref) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      {label ? <Text style={[styles.label, { color: colors.text }]}>{label}</Text> : null}
      <View
        style={[
          styles.field,
          { backgroundColor: colors.inputBackground, borderColor: error ? colors.danger : focused ? colors.primary : colors.border },
        ]}
      >
        <TextInput
          ref={ref}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={label}
          style={[styles.input, { color: colors.text }, style]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />
        {right}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={[styles.help, { color: colors.danger }]}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={[styles.help, { color: colors.textMuted }]}>{hint}</Text>
      ) : null}
    </View>
  );
});

export default TextField;

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  label: { fontSize: font.sm, fontWeight: '600', marginBottom: spacing.xs },
  field: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md, minHeight: 48, paddingHorizontal: spacing.md },
  input: { flex: 1, fontSize: font.md, paddingVertical: spacing.sm },
  help: { fontSize: font.xs, marginTop: spacing.xs },
});
