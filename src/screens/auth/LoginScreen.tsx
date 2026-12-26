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
import { USE_MOCK_DATA } from '@/mocks';
import { t } from '@/i18n';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: Props) {
  const { login, loginWithLichess, signInWithDemo, isLoading, error, clearError } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  // Errors from another auth screen shouldn't follow you here
  useFocusEffect(
    useCallback(() => {
      clearError();
    }, [clearError])
  );

  // Which button the shared isLoading belongs to, so only that one spins
  const [viaLichess, setViaLichess] = useState(false);
  const handleLichess = async () => {
    setViaLichess(true);
    await loginWithLichess();
    setViaLichess(false);
  };

  const handleLogin = async () => {
    const errors: typeof fieldErrors = {};
    if (!validationUtils.isValidEmail(email)) errors.email = t('auth.invalidEmail');
    if (!password) errors.password = t('auth.passwordRequired');
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    clearError();
    try {
      await login({ email: email.trim().toLowerCase(), password });
    } catch {
      // error is surfaced via store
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
          <Text style={styles.title}>{t('auth.welcomeBack')}</Text>
          <Text style={styles.subtitle}>{t('auth.signInSubtitle')}</Text>
        </View>

        <View style={styles.form}>
          <Input
            label={t('auth.email')}
            icon="mail-outline"
            placeholder="you@example.com"
            value={email}
            onChangeText={text => {
              setEmail(text);
              setFieldErrors(prev => ({ ...prev, email: undefined }));
            }}
            error={fieldErrors.email}
            keyboardType="email-address"
            autoComplete="email"
          />
          <Input
            label={t('auth.password')}
            icon="lock-outline"
            placeholder="••••••••"
            value={password}
            onChangeText={text => {
              setPassword(text);
              setFieldErrors(prev => ({ ...prev, password: undefined }));
            }}
            error={fieldErrors.password}
            isPassword
            autoComplete="password"
            textContentType="password"
          />

          {error && <Text style={styles.formError}>{error}</Text>}

          <Button
            title={t('auth.signIn')}
            onPress={handleLogin}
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

          {USE_MOCK_DATA && (
            <Button
              title={t('auth.tryDemo')}
              variant="ghost"
              onPress={signInWithDemo}
              style={styles.demo}
            />
          )}

          <TouchableOpacity style={styles.footer} onPress={() => navigation.navigate('Register')}>
            <Text style={styles.footerText}>
              {t('auth.noAccount')} <Text style={styles.footerLink}>{t('auth.signUp')}</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  demo: { marginTop: spacing.sm },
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
