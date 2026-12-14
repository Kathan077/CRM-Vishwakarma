import { Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { env } from '../config/env';
import { COLORS, RADII, SPACING } from '../config/theme';
import { useAuth } from '../context/AuthContext';

export default function LoginScreen() {
  const { login } = useAuth();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = async () => {
    const cleanId = loginId.trim();
    if (!cleanId) {
      setErrorMsg('Please enter your Login ID or Email.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      await login({ loginId: cleanId, password });
    } catch (err) {
      setErrorMsg(err?.message || 'Sign in failed. Check credentials & network.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brandBanner}>
            <View style={styles.logoFrame}>
              <Image
                source={require('../../assets/vishwakarma-logo.png')}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>
            <View style={styles.readOnlyPill}>
              <ShieldCheck size={13} color="#ffffff" />
              <Text style={styles.readOnlyPillText}>MOBILE VIEWER · READ-ONLY</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.heading}>Sign In to CRM</Text>
            <Text style={styles.subheading}>
              Live view of Dashboard, Leads, Follow-ups, Quotations &amp; Contacts.
            </Text>

            {Boolean(errorMsg) && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Login ID or Email</Text>
              <View style={styles.inputRow}>
                <User size={18} color={COLORS.textMuted} />
                <TextInput
                  value={loginId}
                  onChangeText={(val) => {
                    setLoginId(val);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="e.g. superadmin or employee ID"
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                  editable={!submitting}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.inputRow}>
                <Lock size={18} color={COLORS.textMuted} />
                <TextInput
                  value={password}
                  onChangeText={(val) => {
                    setPassword(val);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Enter password"
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={handleLogin}
                  editable={!submitting}
                  style={styles.input}
                />
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={10}
                  style={styles.eyeBtn}
                >
                  {showPassword ? (
                    <EyeOff size={18} color={COLORS.textSecondary} />
                  ) : (
                    <Eye size={18} color={COLORS.textSecondary} />
                  )}
                </Pressable>
              </View>
            </View>

            <Pressable
              onPress={handleLogin}
              disabled={submitting}
              style={({ pressed }) => [
                styles.submitBtn,
                submitting && styles.submitBtnDisabled,
                pressed && !submitting && styles.submitBtnPressed
              ]}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={styles.submitBtnText}>Sign In</Text>
              )}
            </Pressable>

            <View style={styles.footerNote}>
              <Text style={styles.footerText}>
                Connected Server: {env.apiBaseUrl.replace(/\/api\/v1$/, '')}
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.brandPrimary
  },
  flex: {
    flex: 1
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: SPACING.xl,
    paddingBottom: 32
  },
  brandBanner: {
    alignItems: 'center',
    marginBottom: SPACING.xl
  },
  logoFrame: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADII.lg,
    marginBottom: SPACING.md,
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4
  },
  logo: {
    width: 170,
    height: 52
  },
  readOnlyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.full,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)'
  },
  readOnlyPillText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6
  },
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 22,
    padding: 22,
    shadowColor: COLORS.brandPrimaryDark,
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 4
  },
  subheading: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
    marginBottom: SPACING.lg
  },
  errorBox: {
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: SPACING.md
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '600'
  },
  fieldGroup: {
    marginBottom: SPACING.md
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.brandPrimary,
    marginBottom: 6,
    letterSpacing: 0.2
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bgMuted
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.textPrimary,
    paddingVertical: 0
  },
  eyeBtn: {
    padding: 4
  },
  submitBtn: {
    height: 50,
    borderRadius: RADII.md,
    backgroundColor: COLORS.brandAccent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    shadowColor: COLORS.brandAccent,
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4
  },
  submitBtnDisabled: {
    opacity: 0.65
  },
  submitBtnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }]
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.3
  },
  footerNote: {
    marginTop: SPACING.lg,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    alignItems: 'center'
  },
  footerText: {
    fontSize: 11,
    color: COLORS.textMuted
  }
});

