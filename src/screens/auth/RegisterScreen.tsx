import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { AuthStackParamList } from '@/types';
import { useAuthStore } from '@/store/authStore';
import { Button, Input, BrandMark } from '@/components';
import { colors, spacing, typography } from '@/theme';
import { validationUtils } from '@/utils';
import { t } from '@/i18n';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

interface FormState {
  email: string;
  username: string;
  fullName: string;
  password: string;
  confirmPassword: string;
}

export default function RegisterScreen({ navigation }: Props) {
  const { register, loginWithLichess, isLoading, error, clearError } = useAuthStore();

  // Errors from another auth screen shouldn't follow you here
  useFocusEffect(
    useCallback(() => {
      clearError();
    }, [clearError])
  );
  const [form, setForm] = useState<FormState>({
    email: '',
    username: '',
    fullName: '',
    password: '',
    confirmPassword: '',
  });
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof FormState, string>>>({});

  const setField = (key: keyof FormState) => (value: string) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setFieldErrors(prev => ({ ...prev, [key]: undefined }));
  };

  // Which button the shared isLoading belongs to, so only that one spins
  const [viaLichess, setViaLichess] = useState(false);
  const handleLichess = async () => {
    setViaLichess(true);
    await loginWithLichess();
    setViaLichess(false);
  };

  const handleRegister = async () => {
    const errors: typeof fieldErrors = {};
    if (!validationUtils.isValidEmail(form.email)) errors.email = t('auth.invalidEmail');
    if (!validationUtils.isValidUsername(form.username)) errors.username = t('auth.usernameLength');
    if (!validationUtils.isValidPassword(form.password)) errors.password = t('auth.passwordLength');
    if (form.password !== form.confirmPassword) errors.confirmPassword = t('auth.passwordsDontMatch');

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    clearError();
    try {
      await register({
        email: form.email.trim().toLowerCase(),
        username: form.username.trim(),
        password: form.password,
        fullName: form.fullName.trim() || undefined,
      });
    } catch {
      // error surfaced via store
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <BrandMark />
          <Text style={styles.title}>{t('auth.createAccountTitle')}</Text>
          <Text style={styles.subtitle}>{t('auth.registerSubtitle')}</Text>
        </View>

        <View style={styles.form}>
          <Input
            label={t('auth.email')}
            icon="mail-outline"
            placeholder="you@example.com"
            value={form.email}
            onChangeText={setField('email')}
            error={fieldErrors.email}
            keyboardType="email-address"
            autoComplete="email"
          />
          <Input
            label={t('auth.username')}
            icon="person-outline"
            placeholder="chessmaster42"
            value={form.username}
            onChangeText={setField('username')}
            error={fieldErrors.username}
            autoComplete="username"
          />
          <Input
            label={t('auth.fullNameOptional')}
            icon="badge"
            placeholder={t('auth.fullNamePlaceholder')}
            value={form.fullName}
            onChangeText={setField('fullName')}
            autoCapitalize="words"
          />
          <Input
            label={t('auth.password')}
            icon="lock-outline"
            placeholder="••••••••"
            value={form.password}
            onChangeText={setField('password')}
            error={fieldErrors.password}
            isPassword
            // Without these iOS guesses at the form and can cover the keyboard
            // with its strong-password panel
            textContentType="newPassword"
            autoComplete="new-password"
            passwordRules="minlength: 8;"
          />
          <Input
            label={t('auth.confirmPassword')}
            icon="lock-outline"
            placeholder="••••••••"
            value={form.confirmPassword}
            onChangeText={setField('confirmPassword')}
            error={fieldErrors.confirmPassword}
            isPassword
            textContentType="newPassword"
            autoComplete="new-password"
            passwordRules="minlength: 8;"
          />

          {error && <Text style={styles.formError}>{error}</Text>}

          <Button
            title={t('auth.createAccount')}
            onPress={handleRegister}
            loading={isLoading && !viaLichess}
            disabled={isLoading}
          />

          <Text style={styles.or}>{t('common.or')}</Text>
          <Button
            title={t('auth.continueWithLichess')}
            variant="outline"
            icon="chess-knight"
            onPress={handleLichess}
            loading={isLoading && viaLichess}
            disabled={isLoading}
          />

          <TouchableOpacity style={styles.footer} onPress={() => navigation.navigate('Login')}>
            <Text style={styles.footerText}>
              {t('auth.haveAccount')} <Text style={styles.footerLink}>{t('auth.signInLink')}</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: {
    flexGrow: 1,
    padding: spacing.lg,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    ...typography.h1,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  form: {
    width: '100%',
  },
  or: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    marginVertical: spacing.md,
  },
  formError: {
    ...typography.caption,
    color: colors.danger,
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  footer: {
    marginTop: spacing.lg,
    alignItems: 'center',
  },
  footerText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  footerLink: {
    color: colors.primary,
    fontWeight: '700',
  },
});
