import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
  StatusBar,
  TextInput,
} from 'react-native';
import { LockIcon, EyeIcon, BizWorklogLogo } from '../components/Icons';
import { DotGridBackground } from '../components/DotGridBackground';
import { CountryCodePickerModal, CountryItem } from '../components/CountryCodePickerModal';
import { isValidEmail, isValidMobile, isValidPassword } from '../utils/validation';
import { useNavigation } from '../navigation/NavigationContext';
import { useSnackbar } from '../context/SnackbarContext';
import { api } from '../services/api';
import { AppFooter } from '../components/AppFooter';

export const LoginScreen: React.FC = () => {
  const { navigate, loginUser } = useNavigation();
  const { showSuccess, showError, showWarning, showInfo } = useSnackbar();

  const [country, setCountry] = useState<CountryItem>({
    code: 'IN',
    name: 'India',
    flag: '🇮🇳',
    dialCode: '+91',
  });
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const phoneRegex = /^[0-9]{10}$/;

  const validate = () => {
    const newErrors: { [key: string]: string } = {};
    const cleanId = identifier.trim();

    if (!cleanId) {
      newErrors.identifier = 'Contact number or email is required';
    } else if (cleanId.includes('@')) {
      if (!isValidEmail(cleanId)) {
        newErrors.identifier = 'Please enter a valid email address (e.g. name@domain.com)';
      }
    } else {
      if (!isValidMobile(cleanId, country.dialCode)) {
        if (country.dialCode === '+91') {
          newErrors.identifier = 'Enter a valid 10-digit mobile number starting with 6, 7, 8, or 9';
        } else {
          newErrors.identifier = 'Enter a valid contact number (7 to 15 digits)';
        }
      }
    }

    const passCheck = isValidPassword(password);
    if (!passCheck.isValid) {
      newErrors.password = passCheck.message || 'Password must be 8 to 128 characters';
    }

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {
      const firstErr = newErrors.identifier || newErrors.password;
      showWarning(firstErr, 'VALIDATION ERROR');
      return false;
    }
    return true;
  };

  const handleLogin = async () => {
    if (!validate()) return;

    setLoading(true);
    try {
      const response = await api.login({
        contactInput: identifier.trim(),
        countryCode: country.dialCode,
        passwordInput: password,
      });

      const userName = response.user?.name || (identifier.includes('@') ? identifier.split('@')[0] : 'User');
      showSuccess(`Logged in successfully as ${userName}`, 'WELCOME BACK!');

      loginUser({
        id: response.user?.id,
        name: userName,
        email: response.user?.email || (identifier.includes('@') ? identifier : 'user@worklog.com'),
        company: response.user?.companyName || 'Worklog Workspace',
        phone: response.user?.mobile || (!identifier.includes('@') ? identifier : undefined),
        role: response.user?.role || 'company',
        cid: response.user?.cid,
        sid: response.user?.role === 'staff' ? response.user?.id : undefined,
      }, response.token);
    } catch (err: any) {
      showError(err.message || 'Invalid email/phone or password.', 'LOGIN FAILED');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screenBg}
    >
      <StatusBar barStyle="dark-content" />
      <DotGridBackground dotColor="#84CC16" spacing={24} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Floating Card */}
        <View style={styles.cardContainer}>
          {/* Logo Header */}
          <View style={styles.logoRow}>
            <BizWorklogLogo height={52} />
          </View>

          <Text style={styles.welcomeSubtitle}>Welcome back to your workspace.</Text>

          {/* Heading */}
          <View style={styles.headingRow}>
            <Text style={styles.headingBlack}>Identity </Text>
            <Text style={styles.headingOrange}>Login.</Text>
          </View>

          {/* Phone / Email input */}
          <View style={styles.fieldWrapper}>
            <Text style={styles.fieldLabel}>PHONE NUMBER</Text>
            <View style={[styles.inputBox, errors.identifier ? styles.inputBoxError : null]}>
              <TouchableOpacity
                style={styles.countryBadge}
                onPress={() => setShowCountryPicker(true)}
                activeOpacity={0.7}
              >
                <Text style={styles.flagText}>{country.flag}</Text>
                <Text style={styles.countryCodeText}>{country.dialCode}</Text>
                <Text style={styles.countryDropdownChevron}>▼</Text>
              </TouchableOpacity>
              <TextInput
                style={styles.textInput}
                placeholder="Enter 10-digit number"
                placeholderTextColor="#94A3B8"
                value={identifier}
                keyboardType={country.dialCode === '+91' ? 'phone-pad' : 'default'}
                maxLength={identifier.includes('@') ? 60 : 10}
                onChangeText={(text) => {
                  let clean = text.trim();
                  // If contains no '@', treat strictly as mobile and limit strictly to 10 digits
                  if (!clean.includes('@')) {
                    const digits = clean.replace(/\D/g, '');
                    if (digits.length >= 10 && identifier.length < 10) {
                      showInfo('Maximum 10 digits reached', 'LIMIT REACHED');
                    }
                    clean = digits.slice(0, 10);
                  } else {
                    clean = clean.slice(0, 60);
                  }
                  setIdentifier(clean);
                  if (errors.identifier) {
                    setErrors((prev) => ({ ...prev, identifier: '' }));
                  }
                }}
              />
            </View>
            {errors.identifier ? <Text style={styles.errorText}>{errors.identifier}</Text> : null}
          </View>

          {/* Password input */}
          <View style={styles.fieldWrapper}>
            <View style={styles.passwordLabelRow}>
              <Text style={styles.fieldLabel}>PASSWORD</Text>
              <TouchableOpacity onPress={() => navigate('ForgotPassword')} activeOpacity={0.7}>
                <Text style={styles.forgotLink}>FORGOT?</Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.inputBox, errors.password ? styles.inputBoxError : null]}>
              <View style={styles.iconPrefix}>
                <LockIcon size={16} color="#64748B" />
              </View>
              <TextInput
                style={styles.textInput}
                placeholder="Enter password"
                placeholderTextColor="#94A3B8"
                value={password}
                secureTextEntry={!showPassword}
                maxLength={128}
                onChangeText={(text) => {
                  setPassword(text.slice(0, 128));
                  if (errors.password) {
                    setErrors((prev) => ({ ...prev, password: '' }));
                  }
                }}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeBtn}
                activeOpacity={0.7}
              >
                <EyeIcon size={16} visible={showPassword} />
              </TouchableOpacity>
            </View>
            {errors.password ? <Text style={styles.errorText}>{errors.password}</Text> : null}
          </View>

          {/* Login Button */}
          <TouchableOpacity
            style={[styles.loginBtn, loading && styles.btnDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.85}
          >
            <Text style={styles.loginBtnText}>
              {loading ? 'LOGGING IN...' : 'LOGIN NOW →'}
            </Text>
          </TouchableOpacity>

          {/* Footer link */}
          <View style={styles.footerRow}>
            <Text style={styles.footerPrompt}>DON'T HAVE A COMPANY ACCOUNT? </Text>
            <TouchableOpacity onPress={() => navigate('Register')} activeOpacity={0.7}>
              <Text style={styles.registerLink}>REGISTER NOW</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Global Footer */}
        <AppFooter style={{ width: '100%', maxWidth: 420 }} />

        {/* Country Code Picker Modal */}
        <CountryCodePickerModal
          visible={showCountryPicker}
          onClose={() => setShowCountryPicker(false)}
          onSelect={(c) => setCountry(c)}
          selectedCode={country.dialCode}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  screenBg: {
    flex: 1,
    backgroundColor: '#FEF9C3',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 16,
  },
  cardContainer: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 30,
    paddingHorizontal: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#FEF08A',
  },
  logoRow: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  welcomeSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    fontWeight: '500',
    marginBottom: 12,
  },
  headingRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 26,
  },
  headingBlack: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0F172A',
  },
  headingOrange: {
    fontSize: 26,
    fontWeight: '800',
    color: '#F59E0B',
  },
  fieldWrapper: {
    marginBottom: 18,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  passwordLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  forgotLink: {
    fontSize: 11,
    fontWeight: '800',
    color: '#F59E0B',
    letterSpacing: 0.5,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    height: 50,
    paddingHorizontal: 12,
  },
  inputBoxError: {
    borderColor: '#EF4444',
  },
  countryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 10,
    marginRight: 8,
    borderRightWidth: 1,
    borderRightColor: '#E2E8F0',
  },
  flagText: {
    fontSize: 16,
    marginRight: 4,
  },
  countryCodeText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  countryDropdownChevron: {
    fontSize: 8,
    color: '#64748B',
    marginLeft: 4,
  },
  iconPrefix: {
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    fontWeight: '500',
    paddingVertical: 0,
  },
  eyeBtn: {
    padding: 6,
  },
  errorText: {
    fontSize: 11,
    color: '#EF4444',
    marginTop: 4,
    fontWeight: '600',
  },
  loginBtn: {
    backgroundColor: '#F59E0B',
    borderRadius: 14,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: 20,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  footerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerPrompt: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '700',
  },
  registerLink: {
    fontSize: 11,
    color: '#F59E0B',
    fontWeight: '800',
  },
});
