import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  StatusBar,
  Platform,
  PermissionsAndroid,
  Modal,
  Image,
  useWindowDimensions,
} from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { colors } from '../../theme/colors';
import { useNavigation } from '../../navigation/NavigationContext';
import { useSnackbar } from '../../context/SnackbarContext';
import { api } from '../../services/api';
import { DotGridBackground } from '../../components/DotGridBackground';
import { StaffNavbar } from '../../navbar/staff/staff';
import { CompanyNavbar } from '../../navbar/company/company';
import { BottomNav } from '../../navbar/BottomNav';
import { CountryCodePickerModal, COUNTRIES } from '../../components/CountryCodePickerModal';
import { AppFooter } from '../../components/AppFooter';

export interface ProfileFormState {
  owner_name: string;
  company_name: string;
  name: string;
  email: string;
  countryCode: string;
  contact_no: string;
  address: string;
  staff_company_name: string;
  marital_status: string;
  gender: string;
  profile_pic: string;
}

const INITIAL_PROFILE: ProfileFormState = {
  owner_name: '',
  company_name: '',
  name: '',
  email: '',
  countryCode: '+91',
  contact_no: '',
  address: '',
  staff_company_name: '',
  marital_status: 'single',
  gender: '',
  profile_pic: '',
};

export const ProfileScreen: React.FC = () => {
  const { width } = useWindowDimensions();
  const isNarrow = width < 480;
  const { currentUser, navigate, updateCurrentUser } = useNavigation();
  const { showSuccess, showError, showWarning } = useSnackbar();
  const role = (currentUser?.role || 'company').toLowerCase();
  const isCompany = role === 'company';

  const [formData, setFormData] = useState<ProfileFormState>(INITIAL_PROFILE);
  const [initialData, setInitialData] = useState<ProfileFormState>(INITIAL_PROFILE);
  const [isEditMode, setIsEditMode] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string>('');

  // Staged profile picture (selected locally, not uploaded until "SAVE CHANGES")
  const [pendingImage, setPendingImage] = useState<{ uri: string; base64?: string } | null>(null);

  // Profile Picture Modal
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [customPicUrl, setCustomPicUrl] = useState('');

  // Country Picker Modal
  const [showCountryModal, setShowCountryModal] = useState(false);

  // Parse phone number into countryCode and 10-digit number
  const parsePhone = (rawPhone?: string): { code: string; num: string } => {
    if (!rawPhone) return { code: '+91', num: '' };
    const trimmed = rawPhone.trim();
    for (const c of COUNTRIES) {
      if (trimmed.startsWith(c.dialCode)) {
        const clean = trimmed.slice(c.dialCode.length).replace(/\D/g, '').slice(0, 10);
        return { code: c.dialCode, num: clean };
      }
    }
    const digitsOnly = trimmed.replace(/\D/g, '');
    if (digitsOnly.length > 10 && digitsOnly.startsWith('91')) {
      return { code: '+91', num: digitsOnly.slice(2, 12) };
    }
    return { code: '+91', num: digitsOnly.slice(-10) };
  };

  // Load profile data on mount
  useEffect(() => {
    let isMounted = true;

    const loadProfile = async () => {
      setIsLoading(true);

      const parsedPhone = parsePhone(currentUser?.phone);
      const defaultState: ProfileFormState = {
        owner_name: currentUser?.owner_name || currentUser?.name || '',
        company_name: currentUser?.company || '',
        name: currentUser?.name || '',
        email: currentUser?.email || '',
        countryCode: parsedPhone.code,
        contact_no: parsedPhone.num,
        address: currentUser?.address || '',
        staff_company_name: currentUser?.company || '',
        marital_status: currentUser?.marital_status || 'single',
        gender: currentUser?.gender || '',
        profile_pic: currentUser?.profile_pic || '',
      };

      setFormData(defaultState);
      setInitialData(defaultState);

      try {
        const res = await api.getProfile({
          role,
          email: currentUser?.email,
          cid: currentUser?.cid,
        });

        if (isMounted && res) {
          const owner = res.owner_name || res.ownerName || res.name || currentUser?.name || '';
          const comp = res.company_name || res.companyName || res.staff_company_name || currentUser?.company || '';
          const mail = res.email || currentUser?.email || '';
          const phoneParsed = parsePhone(res.contact_no || res.mobile || currentUser?.phone);
          const addr = res.address || currentUser?.address || '';

          const loaded: ProfileFormState = {
            owner_name: owner,
            company_name: comp,
            name: owner,
            email: mail,
            countryCode: phoneParsed.code,
            contact_no: phoneParsed.num,
            address: addr,
            staff_company_name: comp,
            marital_status: res.marital_status || 'single',
            gender: res.gender || '',
            profile_pic: res.profile_pic || '',
          };

          setFormData(loaded);
          setInitialData(loaded);
        }
      } catch {
        // Fallback to cached currentUser state silently
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadProfile();

    return () => {
      isMounted = false;
    };
  }, [currentUser?.email, currentUser?.cid, role]);

  // Compute initials for orange avatar badge
  const getInitials = () => {
    const raw = isCompany
      ? (formData.company_name || formData.owner_name || 'CO')
      : (formData.name || formData.company_name || 'ST');
    const words = raw.trim().replace(/[^a-zA-Z0-9\s]/g, '').split(/\s+/).filter(Boolean);
    if (words.length === 0) return 'ST';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  };

  const getSelectedCountry = () => {
    return COUNTRIES.find((c) => c.dialCode === formData.countryCode) || COUNTRIES[0];
  };

  const handlePhoneChange = (text: string) => {
    const digitsOnly = text.replace(/[^0-9]/g, '');
    if (digitsOnly.length <= 10) {
      setFormData((prev) => ({ ...prev, contact_no: digitsOnly }));
    }
  };

  // Camera & Storage permission helpers
  const requestCameraPermission = async (): Promise<boolean> => {
    if (Platform.OS !== 'android') return true;
    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.CAMERA,
        {
          title: 'Camera Permission',
          message: 'Worklog requires camera access to take your profile picture.',
          buttonNeutral: 'Ask Me Later',
          buttonNegative: 'Cancel',
          buttonPositive: 'OK',
        }
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } catch (err) {
      console.warn('Camera permission request error:', err);
      return false;
    }
  };

  const requestStoragePermission = async (): Promise<boolean> => {
    if (Platform.OS !== 'android') return true;
    try {
      const permission =
        Number(Platform.Version) >= 33
          ? PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES
          : PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;

      const granted = await PermissionsAndroid.request(permission, {
        title: 'Storage / Photos Permission',
        message: 'Worklog requires access to your storage/photos to choose a profile picture.',
        buttonNeutral: 'Ask Me Later',
        buttonNegative: 'Cancel',
        buttonPositive: 'OK',
      });
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } catch (err) {
      console.warn('Storage permission request error:', err);
      return false;
    }
  };

  const handleChooseCamera = async () => {
    setShowAvatarModal(false);
    const hasPermission = await requestCameraPermission();
    if (!hasPermission) {
      showWarning('Camera permission is required to take a picture.', 'PERMISSION DENIED');
      return;
    }

    try {
      const result = await launchCamera({
        mediaType: 'photo',
        maxWidth: 1024,
        maxHeight: 1024,
        quality: 0.8,
        includeBase64: true,
        saveToPhotos: false,
      });

      if (result.didCancel || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];
      if (asset.uri) {
        const base64Data = asset.base64
          ? `data:${asset.type || 'image/jpeg'};base64,${asset.base64}`
          : undefined;
        setPendingImage({ uri: asset.uri, base64: base64Data });
        setFormData((prev) => ({ ...prev, profile_pic: asset.uri! }));
        setIsEditMode(true);
        showSuccess('Picture selected. Click "SAVE CHANGES" to update on server.', 'PHOTO READY');
      }
    } catch (err: any) {
      showError(err.message || 'Failed to capture photo.', 'ERROR');
    }
  };

  const handleChooseGallery = async () => {
    setShowAvatarModal(false);
    const hasPermission = await requestStoragePermission();
    if (!hasPermission) {
      showWarning('Storage/Media permission is required to select a picture.', 'PERMISSION DENIED');
      return;
    }

    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        maxWidth: 1024,
        maxHeight: 1024,
        quality: 0.8,
        includeBase64: true,
        selectionLimit: 1,
      });

      if (result.didCancel || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];
      if (asset.uri) {
        const base64Data = asset.base64
          ? `data:${asset.type || 'image/jpeg'};base64,${asset.base64}`
          : undefined;
        setPendingImage({ uri: asset.uri, base64: base64Data });
        setFormData((prev) => ({ ...prev, profile_pic: asset.uri! }));
        setIsEditMode(true);
        showSuccess('Picture selected. Click "SAVE CHANGES" to update on server.', 'PHOTO READY');
      }
    } catch (err: any) {
      showError(err.message || 'Failed to select photo from gallery.', 'ERROR');
    }
  };

  const handleRemovePhoto = () => {
    setShowAvatarModal(false);
    setPendingImage({ uri: '', base64: '' });
    setFormData((prev) => ({ ...prev, profile_pic: '' }));
    setIsEditMode(true);
    showSuccess('Picture marked for removal. Click "SAVE CHANGES" to apply.', 'PHOTO REMOVED');
  };

  const handleCancel = () => {
    setFormData(initialData);
    setPendingImage(null);
    setIsEditMode(false);
    setErrorMessage('');
  };

  const handleSave = async () => {
    setErrorMessage('');

    // Check if changes exist (text fields or pendingImage)
    const hasChanges =
      formData.owner_name.trim() !== initialData.owner_name.trim() ||
      formData.company_name.trim() !== initialData.company_name.trim() ||
      formData.contact_no.trim() !== initialData.contact_no.trim() ||
      formData.countryCode !== initialData.countryCode ||
      formData.address.trim() !== initialData.address.trim() ||
      formData.marital_status !== initialData.marital_status ||
      pendingImage !== null;

    if (!hasChanges) {
      showWarning('No changes were made to update.', 'NO CHANGES');
      setIsEditMode(false);
      return;
    }

    if (formData.contact_no.length !== 10) {
      setErrorMessage('Contact number must be exactly 10 digits.');
      showWarning('Contact number must be exactly 10 digits.', 'VALIDATION ERROR');
      return;
    }

    setIsSaving(true);
    try {
      const fullContact = `${formData.countryCode} ${formData.contact_no}`;
      const payload: any = {
        role,
        user_id: currentUser?.cid,
        email: formData.email,
        contact_no: fullContact,
        address: formData.address,
      };

      if (isCompany) {
        payload.owner_name = formData.owner_name.trim();
        payload.company_name = formData.company_name.trim();
        payload.name = formData.owner_name.trim();
      } else {
        payload.name = formData.name.trim();
        payload.marital_status = formData.marital_status;
      }

      // If a pending image was selected, upload/update it on server now!
      if (pendingImage !== null) {
        const picPayload = pendingImage.base64 || pendingImage.uri;
        payload.profile_pic = picPayload;
        try {
          await api.uploadProfileImage({ profile_pic: picPayload, image: picPayload });
        } catch (uploadErr) {
          console.log('uploadProfileImage fallback:', uploadErr);
        }
      }

      await api.updateProfile(payload);

      // Update local storage and context
      updateCurrentUser({
        name: isCompany ? formData.owner_name : formData.name,
        company: isCompany ? formData.company_name : currentUser?.company,
        phone: fullContact,
        address: formData.address,
        owner_name: formData.owner_name,
        marital_status: formData.marital_status,
        profile_pic: formData.profile_pic,
      });

      setInitialData(formData);
      setPendingImage(null);
      setIsEditMode(false);
      showSuccess('Profile updated successfully!', 'PROFILE UPDATED');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to update profile.');
      showError(err.message || 'Failed to update profile.', 'UPDATE FAILED');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Top Header Navbar */}
      {role === 'staff' ? <StaffNavbar /> : <CompanyNavbar />}

      {/* Interactive Dot Grid Ambient Background */}
      <View style={styles.bodyWrap}>
        <DotGridBackground />

        <ScrollView
          style={styles.scrollContent}
          contentContainerStyle={styles.scrollInner}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Main Elevated Card matching image styling */}
          <View style={styles.cardContainer}>
            {/* Top Row: Account Badge & Title on Left, Round Avatar on Right */}
            <View style={styles.cardHeaderRow}>
              <View style={styles.headerLeftCol}>
                {/* Account Type Pill Badge */}
                <View style={styles.accountBadge}>
                  <Text style={styles.accountBadgeIcon}>👤</Text>
                  <Text style={styles.accountBadgeText}>
                    {isCompany ? 'COMPANY ACCOUNT' : 'STAFF MEMBER'}
                  </Text>
                </View>

                {/* Profile Settings Title */}
                <View style={styles.titleRow}>
                  <Text style={styles.titleBlack}>PROFILE </Text>
                  <Text style={styles.titleOrange}>SETTINGS</Text>
                </View>
              </View>

              {/* Elevated Round Gradient Avatar */}
              <TouchableOpacity
                style={styles.avatarGlowCircle}
                onPress={() => setShowAvatarModal(true)}
                activeOpacity={0.8}
              >
                {formData.profile_pic ? (
                  <Image source={{ uri: formData.profile_pic }} style={styles.avatarPhoto} />
                ) : (
                  <Text style={styles.avatarInitialsText}>{getInitials()}</Text>
                )}
                <View style={styles.cameraIconBadge}>
                  <Text style={styles.cameraIconChar}>📷</Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Action Buttons Row */}
            {!isEditMode && (
              <View style={styles.actionButtonsRow}>
                {/* Change Password Button */}
                <TouchableOpacity
                  style={styles.changePasswordBtn}
                  onPress={() => navigate('ChangePassword')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.keyIcon}>🔑</Text>
                  <Text style={styles.changePasswordText}>CHANGE PASSWORD</Text>
                </TouchableOpacity>

                {/* Edit Profile Button */}
                <TouchableOpacity
                  style={styles.editProfileBtn}
                  onPress={() => setIsEditMode(true)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.editPenIcon}>✏️</Text>
                  <Text style={styles.editProfileText}>EDIT PROFILE</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Error Message Banner */}
            {Boolean(errorMessage) && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>⚠️ {errorMessage}</Text>
              </View>
            )}

            {/* Loading Indicator */}
            {isLoading ? (
              <View style={styles.loaderWrap}>
                <ActivityIndicator size="large" color="#F97316" />
                <Text style={styles.loadingText}>Loading profile details...</Text>
              </View>
            ) : (
              <View style={styles.formContent}>
                {/* Row 1: Owner Name / Full Name & Company Name */}
                <View style={[styles.twoColRow, isNarrow && styles.colStacked]}>
                  {/* Left Column: Owner Name */}
                  <View style={[styles.colHalf, isNarrow && styles.colFull]}>
                    <Text style={styles.fieldLabel}>
                      {isCompany ? 'OWNER NAME' : 'FULL NAME'}
                    </Text>
                    <TextInput
                      style={[styles.inputBox, isEditMode && styles.inputEditable]}
                      value={isCompany ? formData.owner_name : formData.name}
                      onChangeText={(val) =>
                        setFormData((prev) => ({
                          ...prev,
                          owner_name: val,
                          name: val,
                        }))
                      }
                      editable={isEditMode}
                      placeholder={isCompany ? 'Owner name' : 'Full name'}
                      placeholderTextColor="#94A3B8"
                    />
                  </View>

                  {/* Right Column: Company Name */}
                  <View style={[styles.colHalf, isNarrow && styles.colFull]}>
                    <Text style={styles.fieldLabel}>COMPANY NAME</Text>
                    <TextInput
                      style={[
                        styles.inputBox,
                        isCompany && isEditMode && styles.inputEditable,
                        !isCompany && styles.inputDisabled,
                      ]}
                      value={isCompany ? formData.company_name : formData.staff_company_name}
                      onChangeText={(val) =>
                        setFormData((prev) => ({ ...prev, company_name: val }))
                      }
                      editable={isCompany && isEditMode}
                      placeholder="Company name"
                      placeholderTextColor="#94A3B8"
                    />
                  </View>
                </View>

                {/* Row 2: Email Address & Contact Number */}
                <View style={[styles.twoColRow, isNarrow && styles.colStacked]}>
                  {/* Email Address (Read-only with Lock Icon) */}
                  <View style={[styles.colHalf, isNarrow && styles.colFull]}>
                    <Text style={styles.fieldLabel}>EMAIL ADDRESS</Text>
                    <View style={styles.inputWithIconWrap}>
                      <TextInput
                        style={[styles.inputBox, styles.inputDisabled, { paddingRight: 32 }]}
                        value={formData.email}
                        editable={false}
                        placeholder="email@example.com"
                        placeholderTextColor="#94A3B8"
                      />
                      <Text style={styles.lockIcon}>🔒</Text>
                    </View>
                  </View>

                  {/* Contact Number with Country Flag Dropdown */}
                  <View style={[styles.colHalf, isNarrow && styles.colFull]}>
                    <Text style={styles.fieldLabel}>CONTACT NUMBER (10 DIGITS)</Text>
                    <View style={[styles.phoneInputWrap, isEditMode && styles.phoneInputEditable]}>
                      {/* Flag and Dial Code Touchable */}
                      <TouchableOpacity
                        style={styles.flagButton}
                        onPress={() => isEditMode && setShowCountryModal(true)}
                        activeOpacity={isEditMode ? 0.7 : 1}
                      >
                        <Text style={styles.countryFlag}>{getSelectedCountry().flag}</Text>
                        {isEditMode && <Text style={styles.caretDown}>▾</Text>}
                        <Text style={styles.dialCodeText}>{getSelectedCountry().dialCode}</Text>
                      </TouchableOpacity>

                      {/* Phone Digits Input */}
                      <TextInput
                        style={styles.phoneTextInput}
                        value={formData.contact_no}
                        onChangeText={handlePhoneChange}
                        editable={isEditMode}
                        keyboardType="phone-pad"
                        maxLength={10}
                        placeholder="9876543210"
                        placeholderTextColor="#94A3B8"
                      />

                      {/* Green Check Mark if valid 10 digits */}
                      {formData.contact_no.length === 10 && (
                        <Text style={styles.checkIcon}>✓</Text>
                      )}
                    </View>
                  </View>
                </View>

                {/* Row 3: Company Address (Company) or Marital Status (Staff) */}
                {isCompany ? (
                  <View style={styles.fullWidthCol}>
                    <Text style={styles.fieldLabel}>COMPANY ADDRESS</Text>
                    <TextInput
                      style={[styles.inputBox, isEditMode && styles.inputEditable]}
                      value={formData.address}
                      onChangeText={(val) => setFormData((prev) => ({ ...prev, address: val }))}
                      editable={isEditMode}
                      placeholder="Company address"
                      placeholderTextColor="#94A3B8"
                    />
                  </View>
                ) : (
                  <View style={[styles.twoColRow, isNarrow && styles.colStacked]}>
                    <View style={[styles.colHalf, isNarrow && styles.colFull]}>
                      <Text style={styles.fieldLabel}>MARITAL STATUS</Text>
                      <TextInput
                        style={[styles.inputBox, isEditMode && styles.inputEditable]}
                        value={formData.marital_status}
                        onChangeText={(val) =>
                          setFormData((prev) => ({ ...prev, marital_status: val }))
                        }
                        editable={isEditMode}
                        placeholder="Single / Married"
                        placeholderTextColor="#94A3B8"
                      />
                    </View>
                    <View style={[styles.colHalf, isNarrow && styles.colFull]}>
                      <Text style={styles.fieldLabel}>COMPANY ADDRESS</Text>
                      <TextInput
                        style={[styles.inputBox, styles.inputDisabled]}
                        value={formData.address || '—'}
                        editable={false}
                        placeholderTextColor="#94A3B8"
                      />
                    </View>
                  </View>
                )}

                {/* Edit Mode Save / Cancel Buttons */}
                {isEditMode && (
                  <View style={styles.editActionRow}>
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={handleCancel}
                      disabled={isSaving}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.cancelBtnText}>CANCEL</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.saveBtn}
                      onPress={handleSave}
                      disabled={isSaving}
                      activeOpacity={0.8}
                    >
                      {isSaving ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.saveBtnText}>SAVE CHANGES</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          </View>
        </ScrollView>
      </View>

      {/* Global Footer */}
      <AppFooter />

      {/* Country Code Picker Modal */}
      <CountryCodePickerModal
        visible={showCountryModal}
        selectedCode={formData.countryCode}
        onSelect={(country) => {
          setFormData((prev) => ({ ...prev, countryCode: country.dialCode }));
          setShowCountryModal(false);
        }}
        onClose={() => setShowCountryModal(false)}
      />

      {/* Profile Picture Modal */}
      <Modal visible={showAvatarModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.avatarModalCard}>
            <View style={styles.avatarModalHeader}>
              <Text style={styles.avatarModalTitle}>Change Profile Photo</Text>
              <TouchableOpacity
                onPress={() => setShowAvatarModal(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={styles.closeCross}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Current preview */}
            <View style={styles.avatarPreviewWrap}>
              {formData.profile_pic ? (
                <Image source={{ uri: formData.profile_pic }} style={styles.largePreviewAvatar} />
              ) : (
                <View style={styles.largeInitialsAvatar}>
                  <Text style={styles.largeInitialsText}>{getInitials()}</Text>
                </View>
              )}
            </View>

            {/* Option 1: Take Photo (Camera with permissions) */}
            <TouchableOpacity
              style={styles.pickerOptionBtnPrimary}
              onPress={handleChooseCamera}
              activeOpacity={0.8}
            >
              <Text style={styles.pickerOptionIcon}>📷</Text>
              <View style={styles.pickerOptionTextWrap}>
                <Text style={styles.pickerOptionTitle}>Take Photo</Text>
                <Text style={styles.pickerOptionSubtitle}>Open camera to take a picture</Text>
              </View>
            </TouchableOpacity>

            {/* Option 2: Choose from Gallery (Storage with permissions) */}
            <TouchableOpacity
              style={styles.pickerOptionBtnSecondary}
              onPress={handleChooseGallery}
              activeOpacity={0.8}
            >
              <Text style={styles.pickerOptionIcon}>🖼️</Text>
              <View style={styles.pickerOptionTextWrap}>
                <Text style={styles.pickerOptionTitle}>Choose from Gallery</Text>
                <Text style={styles.pickerOptionSubtitle}>Pick image from device storage</Text>
              </View>
            </TouchableOpacity>

            {/* Remove picture button */}
            {Boolean(formData.profile_pic) && (
              <TouchableOpacity
                style={styles.removePicBtn}
                onPress={handleRemovePhoto}
                activeOpacity={0.8}
              >
                <Text style={styles.removePicBtnText}>🗑️ Remove Picture</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.pickerCancelBtn}
              onPress={() => setShowAvatarModal(false)}
              activeOpacity={0.8}
            >
              <Text style={styles.pickerCancelBtnText}>CANCEL</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FEF9C3',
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
    paddingTop: 16,
    paddingBottom: 90,
    width: '100%',
    alignItems: 'center',
  },
  cardContainer: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 22,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.08,
        shadowRadius: 16,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  headerLeftCol: {
    flex: 1,
    paddingRight: 10,
  },
  accountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FFEDD5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 14,
    marginBottom: 6,
  },
  accountBadgeIcon: {
    fontSize: 10,
    marginRight: 4,
  },
  accountBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#EA580C',
    letterSpacing: 0.6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleBlack: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 0.3,
  },
  titleOrange: {
    fontSize: 20,
    fontWeight: '900',
    color: '#EA580C',
    letterSpacing: 0.3,
  },
  avatarGlowCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#EA580C',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#FFEDD5',
    ...Platform.select({
      ios: {
        shadowColor: '#EA580C',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  avatarInitialsText: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  avatarPhoto: {
    width: 62,
    height: 62,
    borderRadius: 31,
  },
  cameraIconBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#0F172A',
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  cameraIconChar: {
    fontSize: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  avatarModalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 10,
  },
  avatarModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  closeCross: {
    fontSize: 16,
    fontWeight: '700',
    color: '#64748B',
  },
  avatarPreviewWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  largePreviewAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: '#EA580C',
  },
  largeInitialsAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#EA580C',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFEDD5',
  },
  largeInitialsText: {
    fontSize: 26,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  pickerOptionBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF7ED',
    borderWidth: 1.5,
    borderColor: '#FDBA74',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  pickerOptionBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  pickerOptionIcon: {
    fontSize: 22,
    marginRight: 12,
  },
  pickerOptionTextWrap: {
    flex: 1,
  },
  pickerOptionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  pickerOptionSubtitle: {
    fontSize: 10.5,
    fontWeight: '500',
    color: '#64748B',
  },
  pickerCancelBtn: {
    height: 42,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  pickerCancelBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.5,
  },
  removePicBtn: {
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removePicBtnText: {
    color: '#DC2626',
    fontWeight: '800',
    fontSize: 12,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  changePasswordBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  keyIcon: {
    fontSize: 12,
    marginRight: 6,
  },
  changePasswordText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
    letterSpacing: 0.5,
  },
  editProfileBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF7ED',
    borderRadius: 10,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#FFEDD5',
  },
  editPenIcon: {
    fontSize: 12,
    marginRight: 6,
  },
  editProfileText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#EA580C',
    letterSpacing: 0.5,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 8,
    padding: 10,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 11,
    color: '#DC2626',
    fontWeight: '700',
  },
  loaderWrap: {
    paddingVertical: 36,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  formContent: {
    width: '100%',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  colStacked: {
    flexDirection: 'column',
    gap: 14,
  },
  colHalf: {
    flex: 1,
  },
  colFull: {
    width: '100%',
  },
  fullWidthCol: {
    width: '100%',
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  inputBox: {
    height: 42,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
  },
  inputEditable: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
  },
  inputDisabled: {
    backgroundColor: '#F1F5F9',
    color: '#64748B',
  },
  inputWithIconWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  lockIcon: {
    position: 'absolute',
    right: 12,
    fontSize: 12,
  },
  phoneInputWrap: {
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
  },
  phoneInputEditable: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
  },
  flagButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 6,
    borderRightWidth: 1,
    borderRightColor: '#E2E8F0',
  },
  countryFlag: {
    fontSize: 15,
    marginRight: 2,
  },
  caretDown: {
    fontSize: 9,
    color: '#94A3B8',
    marginRight: 4,
  },
  dialCodeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  phoneTextInput: {
    flex: 1,
    height: 40,
    paddingHorizontal: 8,
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
  },
  checkIcon: {
    fontSize: 13,
    color: '#10B981',
    fontWeight: '900',
    marginLeft: 4,
  },
  editActionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 10,
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.5,
  },
  saveBtn: {
    flex: 2,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#EA580C',
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#EA580C',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.25,
        shadowRadius: 6,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  saveBtnText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.8,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 0.5,
  },
  modalCloseText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#64748B',
  },
  modalErrorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 8,
    padding: 8,
    marginBottom: 12,
  },
  modalErrorText: {
    fontSize: 11,
    color: '#DC2626',
    fontWeight: '700',
  },
  modalField: {
    marginBottom: 12,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  modalCancelBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSaveBtn: {
    flex: 2,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#EA580C',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
