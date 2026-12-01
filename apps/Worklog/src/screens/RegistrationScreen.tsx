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
  Modal,
} from 'react-native';
import {
  BuildingIcon,
  UserIcon,
  MailIcon,
  LocationIcon,
  LockIcon,
  EyeIcon,
  BizWorklogLogo,
} from '../components/Icons';
import { DotGridBackground } from '../components/DotGridBackground';
import { CountryCodePickerModal, CountryItem } from '../components/CountryCodePickerModal';
import { isValidEmail, isValidMobile, isValidPassword } from '../utils/validation';
import { useNavigation } from '../navigation/NavigationContext';
import { useSnackbar } from '../context/SnackbarContext';
import { api } from '../services/api';
import { AppFooter } from '../components/AppFooter';

export const RegistrationScreen: React.FC = () => {
  const { navigate, loginUser } = useNavigation();
  const { showSuccess, showError, showWarning, showInfo } = useSnackbar();

  // Form States
  const [companyName, setCompanyName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [country, setCountry] = useState<CountryItem>({
    code: 'IN',
    name: 'India',
    flag: '🇮🇳',
    dialCode: '+91',
  });
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [companyAddress, setCompanyAddress] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [loading, setLoading] = useState(false);

  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const phoneRegex = /^[0-9]{10}$/;

  const validate = () => {
    const newErrors: { [key: string]: string } = {};

    // Company Name
    if (!companyName.trim()) {
      newErrors.companyName = 'Company name is required';
    } else if (companyName.trim().length < 2) {
      newErrors.companyName = 'Company name must be at least 2 characters';
    }

    // Owner Name
    if (!ownerName.trim()) {
      newErrors.ownerName = 'Owner / Admin name is required';
    } else if (ownerName.trim().length < 2) {
      newErrors.ownerName = 'Owner name must be at least 2 characters';
    }

    // Phone Number
    const cleanPhone = phoneNumber.trim();
    if (!cleanPhone) {
      newErrors.phoneNumber = 'Contact number is required';
    } else if (!isValidMobile(cleanPhone, country.dialCode)) {
      if (country.dialCode === '+91') {
        newErrors.phoneNumber = 'Enter a valid 10-digit mobile number starting with 6-9';
      } else {
        newErrors.phoneNumber = 'Enter a valid contact number (7 to 15 digits)';
      }
    }

    // Email
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      newErrors.email = 'Official email address is required';
    } else if (!isValidEmail(cleanEmail)) {
      newErrors.email = 'Enter a valid email (e.g. admin@company.com)';
    }

    // Company Address
    if (!companyAddress.trim()) {
      newErrors.companyAddress = 'Company address is required';
    } else if (companyAddress.trim().length < 5) {
      newErrors.companyAddress = 'Please enter a complete address (minimum 5 characters)';
    }

    // Password
    const passCheck = isValidPassword(password);
    if (!passCheck.isValid) {
      newErrors.password = passCheck.message || 'Password must be between 8 and 128 characters';
    } else if (!passCheck.hasNumber || !passCheck.hasUpperOrSpecial) {
      newErrors.password = 'Include at least one number and an uppercase/special character';
    }

    // Confirm Password
    if (!confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
    } else if (confirmPassword !== password) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    // Terms
    if (!agreeTerms) {
      newErrors.agreeTerms = 'You must agree to the Terms & Privacy Policy to continue';
    }

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {
      const firstKey = Object.keys(newErrors)[0];
      showWarning(newErrors[firstKey], 'VALIDATION ERROR');
      return false;
    }
    return true;
  };

  const handleRegister = async () => {
    if (!validate()) return;

    setLoading(true);
    try {
      const response = await api.register({
        companyName: companyName.trim(),
        ownerName: ownerName.trim(),
        mobile: phoneNumber.trim(),
        email: email.trim(),
        address: companyAddress.trim(),
        password: password,
        countryCode: country.dialCode,
      });

      showSuccess(`Welcome to Worklog Suite, ${companyName.trim()}! Account created successfully.`);

      loginUser({
        name: ownerName.trim(),
        email: email.trim(),
        company: companyName.trim(),
        phone: phoneNumber.trim(),
        role: 'company',
        cid: (response?.user as any)?.cid,
      }, response.token);
    } catch (err: any) {
      showError(err.message || 'Registration failed. Please check your information.', 'REGISTRATION FAILED');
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
        <View style={styles.cardContainer}>
          {/* Logo Header */}
          <View style={styles.logoRow}>
            <BizWorklogLogo height={52} />
          </View>

          <Text style={styles.welcomeSubtitle}>Create your enterprise company account.</Text>

          {/* Heading */}
          <View style={styles.headingRow}>
            <Text style={styles.headingBlack}>Create </Text>
            <Text style={styles.headingOrange}>Account.</Text>
          </View>

          {/* Company Name */}
          <View style={styles.fieldWrapper}>
            <Text style={styles.fieldLabel}>COMPANY NAME</Text>
            <View style={[styles.inputBox, errors.companyName ? styles.inputBoxError : null]}>
              <View style={styles.iconPrefix}><BuildingIcon size={16} /></View>
              <TextInput
                style={styles.textInput}
                placeholder="Acme Corp"
                placeholderTextColor="#94A3B8"
                value={companyName}
                onChangeText={setCompanyName}
              />
            </View>
            {errors.companyName ? <Text style={styles.errorText}>{errors.companyName}</Text> : null}
          </View>

          {/* Owner Name */}
          <View style={styles.fieldWrapper}>
            <Text style={styles.fieldLabel}>OWNER / ADMIN NAME</Text>
            <View style={[styles.inputBox, errors.ownerName ? styles.inputBoxError : null]}>
              <View style={styles.iconPrefix}><UserIcon size={16} /></View>
              <TextInput
                style={styles.textInput}
                placeholder="John Doe"
                placeholderTextColor="#94A3B8"
                value={ownerName}
                onChangeText={setOwnerName}
              />
            </View>
            {errors.ownerName ? <Text style={styles.errorText}>{errors.ownerName}</Text> : null}
          </View>

          {/* Phone Number */}
          <View style={styles.fieldWrapper}>
            <Text style={styles.fieldLabel}>PHONE NUMBER</Text>
            <View style={[styles.inputBox, errors.phoneNumber ? styles.inputBoxError : null]}>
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
                keyboardType="phone-pad"
                value={phoneNumber}
                maxLength={10}
                onChangeText={(t) => {
                  const digits = t.replace(/\D/g, '');
                  if (digits.length >= 10 && phoneNumber.length < 10) {
                    showInfo('Maximum 10 digits reached', 'LIMIT REACHED');
                  }
                  const digitsOnly = digits.slice(0, 10);
                  setPhoneNumber(digitsOnly);
                  if (errors.phoneNumber) {
                    setErrors((prev) => ({ ...prev, phoneNumber: '' }));
                  }
                }}
              />
            </View>
            {errors.phoneNumber ? <Text style={styles.errorText}>{errors.phoneNumber}</Text> : null}
          </View>

          {/* Email */}
          <View style={styles.fieldWrapper}>
            <Text style={styles.fieldLabel}>OFFICIAL EMAIL</Text>
            <View style={[styles.inputBox, errors.email ? styles.inputBoxError : null]}>
              <View style={styles.iconPrefix}><MailIcon size={16} /></View>
              <TextInput
                style={styles.textInput}
                placeholder="admin@company.com"
                placeholderTextColor="#94A3B8"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>
            {errors.email ? <Text style={styles.errorText}>{errors.email}</Text> : null}
          </View>

          {/* Company Address */}
          <View style={styles.fieldWrapper}>
            <Text style={styles.fieldLabel}>COMPANY ADDRESS</Text>
            <View style={[styles.inputBox, errors.companyAddress ? styles.inputBoxError : null]}>
              <View style={styles.iconPrefix}><LocationIcon size={16} /></View>
              <TextInput
                style={styles.textInput}
                placeholder="Suite, Street, City"
                placeholderTextColor="#94A3B8"
                value={companyAddress}
                onChangeText={setCompanyAddress}
              />
            </View>
            {errors.companyAddress ? <Text style={styles.errorText}>{errors.companyAddress}</Text> : null}
          </View>

          {/* Password */}
          <View style={styles.fieldWrapper}>
            <Text style={styles.fieldLabel}>PASSWORD</Text>
            <View style={[styles.inputBox, errors.password ? styles.inputBoxError : null]}>
              <View style={styles.iconPrefix}><LockIcon size={16} /></View>
              <TextInput
                style={styles.textInput}
                placeholder="At least 8 characters"
                placeholderTextColor="#94A3B8"
                secureTextEntry={!showPassword}
                value={password}
                maxLength={128}
                onChangeText={setPassword}
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                <EyeIcon size={16} visible={showPassword} />
              </TouchableOpacity>
            </View>
            {errors.password ? <Text style={styles.errorText}>{errors.password}</Text> : null}
          </View>

          {/* Confirm Password */}
          <View style={styles.fieldWrapper}>
            <Text style={styles.fieldLabel}>CONFIRM PASSWORD</Text>
            <View style={[styles.inputBox, errors.confirmPassword ? styles.inputBoxError : null]}>
              <View style={styles.iconPrefix}><LockIcon size={16} /></View>
              <TextInput
                style={styles.textInput}
                placeholder="Re-enter password"
                placeholderTextColor="#94A3B8"
                secureTextEntry={!showConfirmPassword}
                value={confirmPassword}
                maxLength={128}
                onChangeText={setConfirmPassword}
              />
              <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)} style={styles.eyeBtn}>
                <EyeIcon size={16} visible={showConfirmPassword} />
              </TouchableOpacity>
            </View>
            {errors.confirmPassword ? <Text style={styles.errorText}>{errors.confirmPassword}</Text> : null}
          </View>

          {/* Agree Terms */}
          <TouchableOpacity
            style={styles.termsRow}
            onPress={() => setAgreeTerms(!agreeTerms)}
            activeOpacity={0.8}
          >
            <View style={[styles.checkbox, agreeTerms && styles.checkboxActive]}>
              {agreeTerms && <Text style={styles.checkmark}>✓</Text>}
            </View>
            <Text style={styles.termsText}>
              I agree to the <Text style={styles.termsOrange} onPress={() => setShowTermsModal(true)}>Terms & Conditions</Text>
            </Text>
          </TouchableOpacity>
          {errors.agreeTerms ? <Text style={styles.errorText}>{errors.agreeTerms}</Text> : null}

          {/* Register Button */}
          <TouchableOpacity
            style={[styles.registerBtn, loading && styles.btnDisabled]}
            onPress={handleRegister}
            disabled={loading}
            activeOpacity={0.85}
          >
            <Text style={styles.registerBtnText}>
              {loading ? 'CREATING ACCOUNT...' : 'REGISTER NOW →'}
            </Text>
          </TouchableOpacity>

          {/* Footer */}
          <View style={styles.footerRow}>
            <Text style={styles.footerPrompt}>ALREADY HAVE AN ACCOUNT? </Text>
            <TouchableOpacity onPress={() => navigate('Login')} activeOpacity={0.7}>
              <Text style={styles.loginLink}>LOGIN NOW</Text>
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

        {/* Terms Modal */}
        <Modal visible={showTermsModal} transparent animationType="fade" onRequestClose={() => setShowTermsModal(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Terms & Privacy Policy</Text>
              <ScrollView style={styles.modalScroll}>
                <Text style={styles.modalBody}>
                  By creating an account on BizWorklog, you agree to track accurate work logs, maintain the security of your corporate login credentials, and comply with all enterprise usage policies.
                </Text>
              </ScrollView>
              <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setShowTermsModal(false)}>
                <Text style={styles.modalCloseText}>CLOSE</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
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
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    height: 48,
    paddingHorizontal: 12,
  },
  inputBoxError: {
    borderColor: '#EF4444',
  },
  iconPrefix: {
    marginRight: 8,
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
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 14,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    backgroundColor: '#FFFFFF',
  },
  checkboxActive: {
    backgroundColor: '#F59E0B',
    borderColor: '#F59E0B',
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  termsText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  termsOrange: {
    color: '#F59E0B',
    fontWeight: '700',
  },
  registerBtn: {
    backgroundColor: '#F59E0B',
    borderRadius: 14,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    marginBottom: 18,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  registerBtnText: {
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
  loginLink: {
    fontSize: 11,
    color: '#F59E0B',
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    maxWidth: 400,
    width: '100%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 10,
  },
  modalScroll: {
    maxHeight: 250,
  },
  modalBody: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 20,
  },
  modalCloseBtn: {
    backgroundColor: '#0F172A',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 16,
  },
  modalCloseText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
});
