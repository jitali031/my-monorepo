import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
  StatusBar,
} from 'react-native';
import { CustomButton } from '../components/CustomButton';
import { AppLogo, BackArrowIcon } from '../components/Icons';
import { colors } from '../theme/colors';
import { useNavigation } from '../navigation/NavigationContext';
import { useSnackbar } from '../context/SnackbarContext';
import { api } from '../services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const OtpScreen: React.FC = () => {
  const { navigate, goBack, loginUser } = useNavigation();
  const { showSuccess, showError, showWarning, showInfo } = useSnackbar();

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [timer, setTimer] = useState(30);
  const [canResend, setCanResend] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const inputRefs: any = [
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
  ];

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (timer > 0) {
      interval = setInterval(() => setTimer((prev) => prev - 1), 1000);
    } else {
      setCanResend(true);
    }
    return () => clearInterval(interval);
  }, [timer]);

  const handleOtpChange = (text: string, index: number) => {
    const val = text.replace(/[^0-9]/g, '');
    const newOtp = [...otp];
    newOtp[index] = val;
    setOtp(newOtp);
    if (error) setError('');

    // Auto advance to next box
    if (val && index < 5) {
      inputRefs[index + 1].current?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs[index - 1].current?.focus();
    }
  };

  const handleVerify = async () => {
    const fullOtp = otp.join('');
    if (fullOtp.length < 6) {
      setError('Please enter all 6 digits');
      showWarning('Please enter all 6 digits of the code', 'INCOMPLETE OTP');
      return;
    }

    setLoading(true);
    try {
      const savedContact = (await AsyncStorage.getItem('@worklog_forgot_contact')) || undefined;
      await api.verifyForgotOtp(fullOtp, savedContact);
      showSuccess('Your OTP has been verified successfully!', 'VERIFICATION SUCCESSFUL');
      navigate('Login');
    } catch (err: any) {
      setError(err.message || 'Invalid or expired OTP code');
      showError(err.message || 'Invalid or expired OTP code', 'VERIFICATION FAILED');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!canResend) return;
    try {
      const savedContact = (await AsyncStorage.getItem('@worklog_forgot_contact')) || '';
      if (savedContact) {
        await api.sendForgotOtp(savedContact);
      }
      setOtp(['', '', '', '', '', '']);
      setTimer(30);
      setCanResend(false);
      setError('');
      showInfo('A fresh 6-digit verification code was sent to your registered email.', 'CODE RESENT');
      inputRefs[0].current?.focus();
    } catch (err: any) {
      showError(err.message || 'Failed to resend code.', 'ERROR');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <StatusBar barStyle="dark-content" />
      <View style={styles.content}>
        {/* Back Button */}
        <TouchableOpacity style={styles.backButton} onPress={goBack} activeOpacity={0.7}>
          <BackArrowIcon size={20} color="#0F172A" />
        </TouchableOpacity>

        {/* Top Logo */}
        <View style={styles.logoWrapper}>
          <AppLogo size={70} />
        </View>

        {/* Title */}
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <Text style={styles.titleDark}>Verify </Text>
            <Text style={styles.titleAccent}>Code.</Text>
          </View>
          <Text style={styles.subTitle}>
            We have sent a 6-digit verification code to your registered email address.
          </Text>
        </View>

        {/* OTP Input Boxes */}
        <View style={styles.otpRow}>
          {otp.map((digit, idx) => (
            <TextInput
              key={idx}
              ref={inputRefs[idx]}
              style={[
                styles.otpBox,
                digit ? styles.otpBoxFilled : null,
                error ? styles.otpBoxError : null,
              ]}
              value={digit}
              onChangeText={(text) => handleOtpChange(text, idx)}
              onKeyPress={(e) => handleKeyPress(e, idx)}
              keyboardType="number-pad"
              maxLength={1}
              textAlign="center"
              selectTextOnFocus
            />
          ))}
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        {/* Resend Timer */}
        <View style={styles.resendRow}>
          <Text style={styles.resendText}>Didn't receive the code? </Text>
          <TouchableOpacity onPress={handleResend} disabled={!canResend}>
            <Text style={[styles.resendAction, !canResend && styles.resendDisabled]}>
              {canResend ? 'RESEND CODE' : `RESEND IN ${timer}s`}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Action Button */}
        <CustomButton
          title="Verify & Continue"
          onPress={handleVerify}
          loading={loading}
          style={styles.actionBtn}
        />
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: Platform.OS === 'ios' ? 20 : 16,
    justifyContent: 'center',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'absolute',
    top: Platform.OS === 'ios' ? 20 : 16,
    left: 24,
    zIndex: 10,
  },
  logoWrapper: {
    alignSelf: 'center',
    marginBottom: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  titleDark: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0F172A',
  },
  titleAccent: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.primary,
  },
  subTitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    paddingHorizontal: 20,
    lineHeight: 18,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 14,
    marginBottom: 16,
  },
  otpBox: {
    width: 56,
    height: 60,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    fontSize: 24,
    fontWeight: '700',
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  otpBoxFilled: {
    borderColor: colors.primary,
    backgroundColor: '#FFFDF9',
  },
  otpBoxError: {
    borderColor: colors.error,
  },
  errorText: {
    color: colors.error,
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 12,
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 28,
  },
  resendText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  resendAction: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '800',
  },
  resendDisabled: {
    color: '#94A3B8',
  },
  actionBtn: {
    marginBottom: 20,
  },
});
