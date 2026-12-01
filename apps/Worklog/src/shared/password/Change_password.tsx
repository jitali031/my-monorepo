import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  StatusBar,
  Platform,
  Modal,
} from 'react-native';
import { useNavigation } from '../../navigation/NavigationContext';
import { useSnackbar } from '../../context/SnackbarContext';
import { api } from '../../services/api';
import { DotGridBackground } from '../../components/DotGridBackground';
import { StaffNavbar } from '../../navbar/staff/staff';
import { CompanyNavbar } from '../../navbar/company/company';
import { BottomNav } from '../../navbar/BottomNav';
import { LockIcon, EyeIcon, ShieldCheckIcon, BackArrowIcon } from '../../components/Icons';

interface ChangePasswordProps {
  isModal?: boolean;
  isOpen?: boolean;
  onClose?: () => void;
}

export const ChangePasswordComponent: React.FC<ChangePasswordProps> = ({
  isModal = false,
  isOpen = true,
  onClose,
}) => {
  const { currentUser, openErrorDialog, navigate } = useNavigation();
  const { showSuccess, showError, showWarning } = useSnackbar();

  const handleBack = () => {
    if (onClose) onClose();
    navigate('Profile');
  };

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const role = (currentUser?.role || 'company').toLowerCase();
  const userName = currentUser?.name || currentUser?.company || 'User';

  const handleSubmit = async () => {
    setErrorMsg('');

    if (!oldPassword) {
      const msg = 'Please enter your current password.';
      setErrorMsg(msg);
      showWarning(msg, 'REQUIRED');
      return;
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      const msg = 'New password must be between 8 and 128 characters.';
      setErrorMsg(msg);
      showWarning(msg, 'VALIDATION');
      return;
    }

    if (confirmPassword.length < 8 || confirmPassword.length > 128) {
      const msg = 'Confirm password must be between 8 and 128 characters.';
      setErrorMsg(msg);
      showWarning(msg, 'VALIDATION');
      return;
    }

    if (newPassword !== confirmPassword) {
      const msg = 'New password and confirm password do not match.';
      setErrorMsg(msg);
      showWarning(msg, 'MISMATCH');
      return;
    }

    setIsLoading(true);
    try {
      await api.changePassword({
        role,
        email: currentUser?.email,
        user_id: currentUser?.cid,
        old_password: oldPassword,
        new_password: newPassword,
        new_password_confirmation: confirmPassword,
      });

      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showSuccess('Password changed successfully!', 'SUCCESS');
      if (onClose) {
        onClose();
      }
      navigate('Profile');
    } catch (err: any) {
      const msg = err.message || 'Failed to update password. Please check current password.';
      setErrorMsg(msg);
      showError(msg, 'ERROR');
      openErrorDialog(msg, 'ERROR');
    } finally {
      setIsLoading(false);
    }
  };

  const cardContent = (
    <View style={styles.cardContainer}>
      {/* Ambient Corner Glows matching user screenshot */}
      <View style={styles.ambientGlowTopRight} pointerEvents="none" />
      <View style={styles.ambientGlowBottomLeft} pointerEvents="none" />

      {/* Header Top Row: Badges on left, Close cross on right */}
      <View style={styles.cardHeaderRow}>
        <View style={styles.badgeRow}>
          {/* Security Pill Badge */}
          <View style={styles.securityBadge}>
            <Text style={styles.keyIcon}>🔑</Text>
            <Text style={styles.securityBadgeText}>SECURITY</Text>
          </View>

          {/* User Name Pill Badge */}
          <View style={styles.userBadge}>
            <Text style={styles.userIcon}>👤</Text>
            <Text style={styles.userBadgeText} numberOfLines={1}>
              {userName}
            </Text>
          </View>
        </View>
      </View>

      {/* Title Row: CHANGE (Black) PASSWORD (Orange) */}
      <View style={styles.titleRow}>
        <Text style={styles.titleBlack}>CHANGE </Text>
        <Text style={styles.titleOrange}>PASSWORD</Text>
      </View>

      {/* Error Message Banner */}
      {Boolean(errorMsg) && (
        <View style={styles.errorBox}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.errorText}>{errorMsg}</Text>
          <TouchableOpacity onPress={() => setErrorMsg('')} style={styles.errorDismissBtn}>
            <Text style={styles.errorDismissText}>✕</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Form Fields Container */}
      <View style={styles.formContainer}>
        {/* 1. Current Password (Full Width) */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Current Password</Text>
          <View style={styles.inputWrap}>
            <View style={styles.iconPrefix}>
              <LockIcon size={16} color="#94A3B8" />
            </View>
            <TextInput
              style={styles.textInput}
              value={oldPassword}
              onChangeText={setOldPassword}
              secureTextEntry={!showOld}
              placeholder=""
              placeholderTextColor="#94A3B8"
              maxLength={128}
            />
            <TouchableOpacity
              style={styles.eyeBtn}
              onPress={() => setShowOld(!showOld)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <EyeIcon size={16} visible={showOld} color="#94A3B8" />
            </TouchableOpacity>
          </View>
        </View>

        {/* 2. New Password (Full Width) */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>New Password (8-128)</Text>
          <View style={styles.inputWrap}>
            <View style={styles.iconPrefix}>
              <LockIcon size={16} color="#94A3B8" />
            </View>
            <TextInput
              style={styles.textInput}
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry={!showNew}
              placeholder=""
              placeholderTextColor="#94A3B8"
              maxLength={128}
            />
            <TouchableOpacity
              style={styles.eyeBtn}
              onPress={() => setShowNew(!showNew)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <EyeIcon size={16} visible={showNew} color="#94A3B8" />
            </TouchableOpacity>
          </View>
        </View>

        {/* 3. Confirm Password (Full Width) */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Confirm Password (8-128)</Text>
          <View style={styles.inputWrap}>
            <View style={styles.iconPrefix}>
              <LockIcon size={16} color="#94A3B8" />
            </View>
            <TextInput
              style={styles.textInput}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showConfirm}
              placeholder=""
              placeholderTextColor="#94A3B8"
              maxLength={128}
            />
            <TouchableOpacity
              style={styles.eyeBtn}
              onPress={() => setShowConfirm(!showConfirm)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <EyeIcon size={16} visible={showConfirm} color="#94A3B8" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Password Requirement Hint with Green Shield Check Icon */}
        <View style={styles.hintRow}>
          <ShieldCheckIcon size={16} color="#10B981" />
          <Text style={styles.hintText}>Password must contain 8 to 128 characters</Text>
        </View>

        {/* Save New Password Button (Dark Slate as in Image) */}
        <TouchableOpacity
          style={styles.savePasswordBtn}
          onPress={handleSubmit}
          disabled={isLoading}
          activeOpacity={0.85}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <View style={styles.btnContentRow}>
              <Text style={styles.saveIcon}>💾</Text>
              <Text style={styles.saveBtnText}>SAVE NEW PASSWORD</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );

  if (isModal) {
    if (!isOpen) return null;
    return (
      <Modal
        visible={isOpen}
        transparent
        animationType="fade"
        onRequestClose={onClose}
        statusBarTranslucent
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContentWrap}>{cardContent}</View>
        </View>
      </Modal>
    );
  }

  // Standalone Full Screen with Citrus Yellow Background & Dotted Grid
  return (
    <View style={styles.fullScreenContainer}>
      <StatusBar barStyle="dark-content" />

      {/* Top Navbar */}
      {role === 'staff' ? <StaffNavbar /> : <CompanyNavbar />}

      {/* Body with Citrus Background and Dot Grid */}
      <View style={styles.bodyWrap}>
        <DotGridBackground />

        <ScrollView
          style={styles.scrollContent}
          contentContainerStyle={styles.scrollInner}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Back to Profile Button */}
          <View style={styles.backRow}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBack}
              activeOpacity={0.7}
            >
              <BackArrowIcon size={16} color="#0F172A" />
              <Text style={styles.backButtonText}>Back to Profile</Text>
            </TouchableOpacity>
          </View>

          {cardContent}
        </ScrollView>
      </View>

      {/* Bottom Nav */}
      <BottomNav currentScreen="ChangePassword" />
    </View>
  );
};

export const ChangePasswordScreen = ChangePasswordComponent;
export default ChangePasswordComponent;

const styles = StyleSheet.create({
  fullScreenContainer: {
    flex: 1,
    backgroundColor: '#FEF9C3',
  },
  backRow: {
    width: '100%',
    maxWidth: 580,
    marginBottom: 14,
    alignSelf: 'center',
    flexDirection: 'row',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  backButtonText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
    marginLeft: 6,
  },
  bodyWrap: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#FEF9C3',
  },
  scrollContent: {
    flex: 1,
  },
  scrollInner: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 90,
    width: '100%',
    alignItems: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  modalContentWrap: {
    width: '100%',
    maxWidth: 540,
  },
  cardContainer: {
    width: '100%',
    maxWidth: 540,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    paddingHorizontal: 22,
    paddingVertical: 24,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.85)',
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#451A03',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.14,
    shadowRadius: 28,
    elevation: 14,
  },
  ambientGlowTopRight: {
    position: 'absolute',
    top: -50,
    right: -50,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(251, 146, 60, 0.14)', // Soft peachy warm glow
  },
  ambientGlowBottomLeft: {
    position: 'absolute',
    bottom: -50,
    left: -50,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(253, 224, 71, 0.10)', // Soft amber yellow glow
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  securityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF7ED',
    borderWidth: 1.2,
    borderColor: '#FED7AA',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  keyIcon: {
    fontSize: 10.5,
    marginRight: 4,
  },
  securityBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#EA580C',
    letterSpacing: 0.6,
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFDF5',
    borderWidth: 1.2,
    borderColor: '#FEF08A',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    maxWidth: 160,
  },
  userIcon: {
    fontSize: 10.5,
    marginRight: 4,
  },
  userBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#1E293B',
    letterSpacing: 0.3,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 12,
  },
  closeBtnText: {
    fontSize: 16,
    color: '#94A3B8',
    fontWeight: '700',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  titleBlack: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 0.3,
  },
  titleOrange: {
    fontSize: 22,
    fontWeight: '900',
    color: '#EA580C',
    letterSpacing: 0.3,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1.2,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 14,
  },
  errorIcon: {
    fontSize: 12,
    marginRight: 6,
  },
  errorText: {
    flex: 1,
    fontSize: 11.5,
    color: '#DC2626',
    fontWeight: '700',
  },
  errorDismissBtn: {
    padding: 4,
    marginLeft: 6,
  },
  errorDismissText: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '800',
  },
  formContainer: {
    width: '100%',
  },
  fieldGroup: {
    marginBottom: 14,
    width: '100%',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
    width: '100%',
  },
  colHalf: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 6,
    marginLeft: 2,
  },
  inputWrap: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
  },
  iconPrefix: {
    width: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    height: 48,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
    paddingVertical: 0,
  },
  eyeBtn: {
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: 20,
    paddingHorizontal: 2,
  },
  hintText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
    marginLeft: 6,
  },
  savePasswordBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  btnContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveIcon: {
    fontSize: 14,
    color: '#FFFFFF',
    marginRight: 8,
  },
  saveBtnText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.8,
  },
});
