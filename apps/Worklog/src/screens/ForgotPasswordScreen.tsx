import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { BizWorklogLogo, MailIcon, LockIcon, EyeIcon } from '../components/Icons';
import { DotGridBackground } from '../components/DotGridBackground';
import { CountryCodePickerModal, CountryItem } from '../components/CountryCodePickerModal';
import { useNavigation } from '../navigation/NavigationContext';
import { useSnackbar } from '../context/SnackbarContext';
import { api } from '../services/api';
import { AppFooter } from '../components/AppFooter';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const ForgotPasswordScreen: React.FC = () => {
  const { navigate, goBack } = useNavigation();
  const { showSuccess, showError, showWarning, showInfo } = useSnackbar();

  // Wizard Steps: 1 = Send OTP, 2 = Verify OTP, 3 = New Password
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Input method and values
  const [recoveryMethod, setRecoveryMethod] = useState<'phone' | 'email'>('phone');
  const [phoneInput, setPhoneInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [country, setCountry] = useState<CountryItem>({
    code: 'IN',
    name: 'India',
    flag: '🇮🇳',
    dialCode: '+91',
  });
  const [showCountryPicker, setShowCountryPicker] = useState(false);

  // Target contact stored from Step 1
  const [targetContact, setTargetContact] = useState('');
  const [maskedContact, setMaskedContact] = useState('');

  // Step 2: OTP State
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [resendTimer, setResendTimer] = useState(30);
  const [canResend, setCanResend] = useState(false);
  const [resetToken, setResetToken] = useState('');

  const otpInputRefs = [
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
  ];

  // Step 3: Password State
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Common UI State
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const phoneRegex = /^[0-9]{10}$/;

  // Timer for Step 2 OTP resend
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (step === 2 && resendTimer > 0) {
      interval = setInterval(() => setResendTimer((prev) => prev - 1), 1000);
    } else if (step === 2 && resendTimer === 0) {
      setCanResend(true);
    }
    return () => clearInterval(interval);
  }, [step, resendTimer]);

  /* =======================================================================
   * STEP 1: Send OTP to Mobile Number or Email
   * ======================================================================= */
  const handleSendOtp = async () => {
    setError('');
    let contactToSend = '';

    if (recoveryMethod === 'phone') {
      const cleanPhone = phoneInput.replace(/\D/g, '');
      if (!phoneRegex.test(cleanPhone)) {
        setError('Please enter a valid 10-digit mobile number');
        showWarning('Please enter a valid 10-digit mobile number', 'INVALID PHONE');
        return;
      }
      contactToSend = cleanPhone;
    } else {
      const cleanEmail = emailInput.trim().toLowerCase();
      if (!emailRegex.test(cleanEmail)) {
        setError('Please enter a valid email address');
        showWarning('Please enter a valid email address', 'INVALID EMAIL');
        return;
      }
      contactToSend = cleanEmail;
    }

    setLoading(true);
    try {
      const res = await api.sendForgotOtp(contactToSend);
      const masked = res?.contact || (recoveryMethod === 'phone' && contactToSend.length >= 10
        ? `${contactToSend.slice(0, 2)}******${contactToSend.slice(-2)}`
        : contactToSend.replace(/(^.{1,2})(.*)(@.*$)/, '$1***$3'));
      const displayContact = masked;
      setTargetContact(contactToSend);
      setMaskedContact(displayContact);

      try {
        await AsyncStorage.setItem('@worklog_forgot_contact', contactToSend);
      } catch {}

      showSuccess(
        recoveryMethod === 'phone'
          ? `6-digit OTP sent to registered email linked to mobile ${displayContact}!`
          : `6-digit OTP sent to ${displayContact}! Please check your email.`,
        'CHECK YOUR EMAIL'
      );

      // Move to Step 2
      setStep(2);
      setResendTimer(30);
      setCanResend(false);
    } catch (err: any) {
      setError(err.message || 'Failed to send verification code. Please check your connection.');
      showError(err.message || 'Failed to send OTP code.', 'REQUEST FAILED');
    } finally {
      setLoading(false);
    }
  };

  /* =======================================================================
   * STEP 2: Verify 6-digit OTP Code
   * ======================================================================= */
  const handleOtpChange = (text: string, index: number) => {
    const val = text.replace(/[^0-9]/g, '');
    const updated = [...otpDigits];
    updated[index] = val;
    setOtpDigits(updated);
    if (error) setError('');

    if (val && index < 5) {
      otpInputRefs[index + 1].current?.focus();
    }
  };

  const handleOtpKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs[index - 1].current?.focus();
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    const fullOtp = otpDigits.join('');
    if (fullOtp.length < 6) {
      setError('Please enter all 6 digits of the OTP code');
      showWarning('Please enter all 6 digits of the code', 'INCOMPLETE OTP');
      return;
    }

    setLoading(true);
    try {
      const res = await api.verifyForgotOtp(fullOtp, targetContact);

      if (!res?.reset_token) {
        throw new Error('Verification succeeded, but no reset token was issued. Please request a new OTP.');
      }

      setResetToken(res.reset_token);
      showSuccess('OTP verified successfully! Please create your new password.', 'OTP VERIFIED');

      // Move to Step 3
      setStep(3);
    } catch (err: any) {
      setError(err.message || 'Invalid or expired OTP code.');
      showError(err.message || 'Invalid or expired OTP code.', 'VERIFICATION FAILED');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!canResend) return;
    try {
      await api.sendForgotOtp(targetContact);
      setOtpDigits(['', '', '', '', '', '']);
      setResendTimer(30);
      setCanResend(false);
      setError('');
      showSuccess('A fresh 6-digit OTP code was sent to your registered Email!', 'CODE RESENT');
      otpInputRefs[0].current?.focus();
    } catch (err: any) {
      showError(err.message || 'Failed to resend OTP code.', 'ERROR');
    }
  };

  /* =======================================================================
   * STEP 3: Reset Password
   * ======================================================================= */
  const handleResetPassword = async () => {
    setError('');
    if (newPassword.length < 8 || newPassword.length > 128) {
      setError('Password must be between 8 and 128 characters');
      showWarning('Password must be between 8 and 128 characters', 'INVALID PASSWORD');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      showWarning('Passwords do not match', 'MISMATCH');
      return;
    }

    setLoading(true);
    try {
      await api.resetPassword(resetToken, newPassword);
      showSuccess('Password reset successfully! You can now log in with your new password.', 'SUCCESS');
      setTimeout(() => {
        navigate('Login');
      }, 1200);
    } catch (err: any) {
      setError(err.message || 'Failed to reset password. Please try again.');
      showError(err.message || 'Failed to reset password.', 'RESET FAILED');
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
          {/* Logo Header matching image */}
          <View style={styles.logoRow}>
            <BizWorklogLogo height={52} />
          </View>

          {/* Stepper Progress Bar matching image */}
          <View style={styles.stepperWrapper}>
            <View style={styles.stepperLine} />

            {/* Step 1 Indicator */}
            <View style={styles.stepNode}>
              <View style={[styles.stepCircle, step >= 1 ? styles.stepCircleActive : styles.stepCircleInactive]}>
                <Text style={[styles.stepNumber, step >= 1 ? styles.stepNumberActive : styles.stepNumberInactive]}>
                  {step > 1 ? '✓' : '1'}
                </Text>
              </View>
              <Text style={[styles.stepLabel, step >= 1 ? styles.stepLabelActive : styles.stepLabelInactive]}>
                PHONE
              </Text>
            </View>

            {/* Step 2 Indicator */}
            <View style={styles.stepNode}>
              <View style={[styles.stepCircle, step >= 2 ? styles.stepCircleActive : styles.stepCircleInactive]}>
                <Text style={[styles.stepNumber, step >= 2 ? styles.stepNumberActive : styles.stepNumberInactive]}>
                  {step > 2 ? '✓' : '2'}
                </Text>
              </View>
              <Text style={[styles.stepLabel, step >= 2 ? styles.stepLabelActive : styles.stepLabelInactive]}>
                VERIFY OTP
              </Text>
            </View>

            {/* Step 3 Indicator */}
            <View style={styles.stepNode}>
              <View style={[styles.stepCircle, step === 3 ? styles.stepCircleActive : styles.stepCircleInactive]}>
                <Text style={[styles.stepNumber, step === 3 ? styles.stepNumberActive : styles.stepNumberInactive]}>
                  3
                </Text>
              </View>
              <Text style={[styles.stepLabel, step === 3 ? styles.stepLabelActive : styles.stepLabelInactive]}>
                NEW PASSWORD
              </Text>
            </View>
          </View>

          {/* Heading */}
          <View style={styles.headingRow}>
            <Text style={styles.headingBlack}>
              {step === 1 && 'Step 1: '}
              {step === 2 && 'Step 2: '}
              {step === 3 && 'Step 3: '}
            </Text>
            <Text style={styles.headingOrange}>
              {step === 1 && 'Send OTP.'}
              {step === 2 && 'Verify OTP.'}
              {step === 3 && 'New Password.'}
            </Text>
          </View>

          {/* Subtitle */}
          <Text style={styles.welcomeSubtitle}>
            {step === 1 && 'Enter your registered mobile number or email address to receive an OTP code.'}
            {step === 2 && 'Please check your registered Email inbox to get the 6-digit OTP code.'}
            {step === 3 && 'Create a new strong password (8-128 characters) for your account.'}
          </Text>

          {/* Inline Error Message */}
          {Boolean(error) && (
            <View style={styles.errorBox}>
              <Text style={styles.errorBoxText}>⚠️ {error}</Text>
            </View>
          )}

          {/* ===================================================================
           * STEP 1: Phone / Email toggle and input
           * =================================================================== */}
          {step === 1 && (
            <View style={styles.stepContent}>
              {/* Toggle Segmented Control: Mobile Number / Email Address */}
              <View style={styles.segmentedControl}>
                <TouchableOpacity
                  style={[styles.segmentBtn, recoveryMethod === 'phone' && styles.segmentBtnActive]}
                  onPress={() => {
                    setRecoveryMethod('phone');
                    setError('');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.segmentText, recoveryMethod === 'phone' && styles.segmentTextActive]}>
                    Mobile Number
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.segmentBtn, recoveryMethod === 'email' && styles.segmentBtnActive]}
                  onPress={() => {
                    setRecoveryMethod('email');
                    setError('');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.segmentText, recoveryMethod === 'email' && styles.segmentTextActive]}>
                    Email Address
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Input for Mobile Number */}
              {recoveryMethod === 'phone' ? (
                <View style={styles.fieldWrapper}>
                  <Text style={styles.fieldLabel}>PHONE NUMBER (10 DIGITS)</Text>
                  <View style={[styles.inputBox, error ? styles.inputBoxError : null]}>
                    <TouchableOpacity
                      style={styles.countryBadge}
                      onPress={() => setShowCountryPicker(true)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.flagText}>{country.flag}</Text>
                      <Text style={styles.dropdownCaret}>▾</Text>
                      <Text style={styles.countryCodeText}>{country.dialCode}</Text>
                    </TouchableOpacity>
                    <TextInput
                      style={styles.textInput}
                      placeholder="10-digit mobile number"
                      placeholderTextColor="#94A3B8"
                      value={phoneInput}
                      keyboardType="phone-pad"
                      maxLength={10}
                      onChangeText={(text) => {
                        const digits = text.replace(/\D/g, '').slice(0, 10);
                        setPhoneInput(digits);
                        if (error) setError('');
                      }}
                    />
                  </View>
                  <Text style={styles.phoneHelperText}>
                    💡 OTP code will be sent to the registered email linked to this mobile number.
                  </Text>
                </View>
              ) : (
                /* Input for Email Address */
                <View style={styles.fieldWrapper}>
                  <Text style={styles.fieldLabel}>REGISTERED EMAIL</Text>
                  <View style={[styles.inputBox, error ? styles.inputBoxError : null]}>
                    <View style={styles.iconWrap}>
                      <MailIcon size={18} color="#94A3B8" />
                    </View>
                    <TextInput
                      style={styles.textInput}
                      placeholder="name@company.com"
                      placeholderTextColor="#94A3B8"
                      value={emailInput}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      onChangeText={(text) => {
                        setEmailInput(text);
                        if (error) setError('');
                      }}
                    />
                  </View>
                </View>
              )}

              {/* Submit Button */}
              <TouchableOpacity
                style={[styles.primaryBtn, loading && styles.btnDisabled]}
                onPress={handleSendOtp}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <View style={styles.btnRow}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>SENDING OTP...</Text>
                  </View>
                ) : (
                  <Text style={styles.primaryBtnText}>SEND OTP CODE →</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* ===================================================================
           * STEP 2: Verify OTP
           * =================================================================== */}
          {step === 2 && (
            <View style={styles.stepContent}>
              {/* Registered Email Notice Card */}
              <View style={styles.emailNoticeCard}>
                <View style={styles.emailNoticeIconWrap}>
                  <MailIcon size={18} color="#D97706" />
                </View>
                <View style={styles.emailNoticeTextWrap}>
                  <Text style={styles.emailNoticeTitle}>Check Your Registered Email</Text>
                  <Text style={styles.emailNoticeSubtitle}>
                    {recoveryMethod === 'phone'
                      ? `The 6-digit OTP code has been sent to the registered email linked to mobile ${maskedContact || targetContact}.`
                      : `The 6-digit OTP code has been sent to ${maskedContact || targetContact}.`}
                  </Text>
                </View>
              </View>

              <View style={styles.otpHeaderRow}>
                <Text style={styles.fieldLabel}>ENTER 6-DIGIT OTP</Text>
                <TouchableOpacity
                  onPress={() => {
                    setStep(1);
                    setError('');
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={styles.changeContactLink}>Change Number / Email</Text>
                </TouchableOpacity>
              </View>

              {/* 6 OTP Input Boxes */}
              <View style={styles.otpBoxesRow}>
                {otpDigits.map((digit, idx) => (
                  <TextInput
                    key={idx}
                    ref={otpInputRefs[idx]}
                    style={[
                      styles.otpSingleBox,
                      digit ? styles.otpSingleBoxFilled : null,
                      error ? styles.otpSingleBoxError : null,
                    ]}
                    value={digit}
                    keyboardType="number-pad"
                    maxLength={1}
                    onChangeText={(text) => handleOtpChange(text, idx)}
                    onKeyPress={(e) => handleOtpKeyPress(e, idx)}
                  />
                ))}
              </View>

              {/* Spam / Junk Folder Hint */}
              <View style={styles.inboxHintWrap}>
                <Text style={styles.inboxHintText}>
                  Didn't receive email? Please check your{' '}
                  <Text style={styles.inboxHintBold}>Spam / Junk folder</Text>.
                </Text>
              </View>

              {/* Resend OTP Timer */}
              <View style={styles.resendRow}>
                {canResend ? (
                  <TouchableOpacity onPress={handleResendOtp} activeOpacity={0.7}>
                    <Text style={styles.resendActiveText}>Resend OTP Code</Text>
                  </TouchableOpacity>
                ) : (
                  <Text style={styles.resendTimerText}>
                    Resend code in <Text style={styles.timerBold}>{resendTimer}s</Text>
                  </Text>
                )}
              </View>

              {/* Verify Button */}
              <TouchableOpacity
                style={[styles.primaryBtn, loading && styles.btnDisabled]}
                onPress={handleVerifyOtp}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <View style={styles.btnRow}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>VERIFYING OTP...</Text>
                  </View>
                ) : (
                  <Text style={styles.primaryBtnText}>VERIFY OTP →</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* ===================================================================
           * STEP 3: Set New Password
           * =================================================================== */}
          {step === 3 && (
            <View style={styles.stepContent}>
              {/* New Password */}
              <View style={styles.fieldWrapper}>
                <Text style={styles.fieldLabel}>NEW PASSWORD (8-128 CHARACTERS)</Text>
                <View style={[styles.inputBox, error ? styles.inputBoxError : null]}>
                  <View style={styles.iconWrap}>
                    <LockIcon size={18} color="#94A3B8" />
                  </View>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Enter new password"
                    placeholderTextColor="#94A3B8"
                    value={newPassword}
                    secureTextEntry={!showNewPassword}
                    maxLength={128}
                    onChangeText={(val) => {
                      setNewPassword(val);
                      if (error) setError('');
                    }}
                  />
                  <TouchableOpacity
                    onPress={() => setShowNewPassword((prev) => !prev)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <EyeIcon size={18} color="#64748B" visible={showNewPassword} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Confirm Password */}
              <View style={styles.fieldWrapper}>
                <Text style={styles.fieldLabel}>CONFIRM PASSWORD</Text>
                <View style={[styles.inputBox, error ? styles.inputBoxError : null]}>
                  <View style={styles.iconWrap}>
                    <LockIcon size={18} color="#94A3B8" />
                  </View>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Re-enter new password"
                    placeholderTextColor="#94A3B8"
                    value={confirmPassword}
                    secureTextEntry={!showConfirmPassword}
                    maxLength={128}
                    onChangeText={(val) => {
                      setConfirmPassword(val);
                      if (error) setError('');
                    }}
                  />
                  <TouchableOpacity
                    onPress={() => setShowConfirmPassword((prev) => !prev)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <EyeIcon size={18} color="#64748B" visible={showConfirmPassword} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Reset Password Button */}
              <TouchableOpacity
                style={[styles.primaryBtn, loading && styles.btnDisabled]}
                onPress={handleResetPassword}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <View style={styles.btnRow}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>RESETTING PASSWORD...</Text>
                  </View>
                ) : (
                  <Text style={styles.primaryBtnText}>RESET PASSWORD →</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* Back to Login */}
          <View style={styles.footerRow}>
            <Text style={styles.footerPrompt}>REMEMBERED YOUR PASSWORD? </Text>
            <TouchableOpacity onPress={goBack} activeOpacity={0.7}>
              <Text style={styles.loginLink}>LOGIN NOW</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Global Footer */}
        <AppFooter style={{ width: '100%', maxWidth: 420 }} />
      </ScrollView>

      {/* Country Code Picker Modal */}
      <CountryCodePickerModal
        visible={showCountryPicker}
        onClose={() => setShowCountryPicker(false)}
        selectedCode={country.dialCode}
        onSelect={(item) => {
          setCountry(item);
          setShowCountryPicker(false);
        }}
      />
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
    paddingVertical: 28,
    paddingHorizontal: 22,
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
    marginBottom: 12,
  },
  stepperWrapper: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 14,
    paddingHorizontal: 16,
    position: 'relative',
  },
  stepperLine: {
    position: 'absolute',
    left: 40,
    right: 40,
    top: 14,
    height: 2,
    backgroundColor: '#E2E8F0',
    zIndex: 0,
  },
  stepNode: {
    alignItems: 'center',
    zIndex: 1,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  stepCircleActive: {
    backgroundColor: '#F59E0B',
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 3,
  },
  stepCircleInactive: {
    backgroundColor: '#F1F5F9',
  },
  stepNumber: {
    fontSize: 12,
    fontWeight: '900',
  },
  stepNumberActive: {
    color: '#FFFFFF',
  },
  stepNumberInactive: {
    color: '#94A3B8',
  },
  stepLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  stepLabelActive: {
    color: '#F59E0B',
  },
  stepLabelInactive: {
    color: '#94A3B8',
  },
  headingRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 6,
  },
  headingBlack: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
  },
  headingOrange: {
    fontSize: 22,
    fontWeight: '900',
    color: '#F59E0B',
  },
  welcomeSubtitle: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    fontWeight: '500',
    lineHeight: 18,
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  errorBoxText: {
    fontSize: 11,
    color: '#DC2626',
    fontWeight: '700',
  },
  stepContent: {
    width: '100%',
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 16,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  segmentBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  segmentTextActive: {
    color: '#0F172A',
    fontWeight: '800',
  },
  fieldWrapper: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#64748B',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    height: 50,
    paddingHorizontal: 14,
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
  dropdownCaret: {
    fontSize: 10,
    color: '#94A3B8',
    marginRight: 6,
  },
  countryCodeText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  iconWrap: {
    marginRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    fontWeight: '600',
    paddingVertical: 0,
  },
  primaryBtn: {
    backgroundColor: '#F59E0B',
    borderRadius: 14,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    marginBottom: 18,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  otpHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  changeContactLink: {
    fontSize: 11,
    fontWeight: '800',
    color: '#F59E0B',
  },
  otpBoxesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 16,
  },
  otpSingleBox: {
    flex: 1,
    height: 48,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
  },
  otpSingleBoxFilled: {
    borderColor: '#F59E0B',
    backgroundColor: '#FFFBEB',
  },
  otpSingleBoxError: {
    borderColor: '#EF4444',
  },
  resendRow: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  resendTimerText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  timerBold: {
    color: '#F59E0B',
    fontWeight: '800',
  },
  resendActiveText: {
    fontSize: 12,
    color: '#F59E0B',
    fontWeight: '800',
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
  phoneHelperText: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 6,
    paddingHorizontal: 4,
    lineHeight: 16,
  },
  emailNoticeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 16,
    gap: 10,
  },
  emailNoticeIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  emailNoticeTextWrap: {
    flex: 1,
  },
  emailNoticeTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#92400E',
    marginBottom: 3,
  },
  emailNoticeSubtitle: {
    fontSize: 12,
    color: '#B45309',
    lineHeight: 17,
    fontWeight: '500',
  },
  inboxHintWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    paddingHorizontal: 8,
  },
  inboxHintText: {
    fontSize: 11,
    color: '#64748B',
    textAlign: 'center',
  },
  inboxHintBold: {
    color: '#0F172A',
    fontWeight: '700',
  },
});
