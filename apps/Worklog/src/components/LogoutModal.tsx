import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Animated,
  Dimensions,
  StatusBar,
} from 'react-native';
import { useNavigation } from '../navigation/NavigationContext';
import { LogoutIcon } from './Icons';

export const LogoutModal: React.FC = () => {
  const { isLogoutModalOpen, closeLogoutModal, logoutUser, currentUser } = useNavigation();
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isLogoutModalOpen) {
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 110,
          friction: 8,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      scaleAnim.setValue(0.9);
      opacityAnim.setValue(0);
    }
  }, [isLogoutModalOpen, scaleAnim, opacityAnim]);

  if (!isLogoutModalOpen) return null;

  const handleConfirm = async () => {
    closeLogoutModal();
    await logoutUser();
  };

  const displayName = currentUser?.name || currentUser?.company || 'User';

  return (
    <Modal
      transparent
      visible={isLogoutModalOpen}
      animationType="none"
      onRequestClose={closeLogoutModal}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <StatusBar barStyle="light-content" />
        <Animated.View
          style={[
            styles.dialogCard,
            {
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          {/* Ambient Corner Glows matching user screenshot */}
          <View style={styles.ambientGlowTopRight} pointerEvents="none" />
          <View style={styles.ambientGlowBottomLeft} pointerEvents="none" />

          {/* Top Header Row: Badges on left, Close cross on right */}
          <View style={styles.cardHeaderRow}>
            <View style={styles.badgeRow}>
              {/* Logout Badge with Arrow Icon */}
              <View style={styles.securityBadge}>
                <LogoutIcon size={12} color="#EF4444" />
                <Text style={styles.securityBadgeText}>LOGOUT</Text>
              </View>

              {/* User Name Badge */}
              <View style={styles.userBadge}>
                <Text style={styles.userIcon}>👤</Text>
                <Text style={styles.userBadgeText} numberOfLines={1}>
                  {displayName}
                </Text>
              </View>
            </View>

            {/* Modal Close Cross Button */}
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={closeLogoutModal}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Title Row */}
          <View style={styles.titleRow}>
            <Text style={styles.titleBlack}>LOG</Text>
            <Text style={styles.titleOrange}>OUT</Text>
          </View>

          {/* Description */}
          <Text style={styles.dialogDescription}>
            Are you sure you want to end your session? You will need your login credentials to sign back in.
          </Text>

          {/* Action Buttons Row */}
          <View style={styles.buttonRow}>
            {/* Cancel Button */}
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={closeLogoutModal}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelButtonText}>CANCEL</Text>
            </TouchableOpacity>

            {/* Confirm Logout Button (Red with Logout text matching image) */}
            <TouchableOpacity
              style={styles.confirmButton}
              onPress={handleConfirm}
              activeOpacity={0.85}
            >
              <LogoutIcon size={16} color="#EF4444" />
              <Text style={styles.confirmButtonText}>Logout</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const { width } = Dimensions.get('window');

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    zIndex: 9999999,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.85)',
    paddingHorizontal: 22,
    paddingVertical: 24,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#451A03',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.16,
    shadowRadius: 28,
    elevation: 16,
  },
  ambientGlowTopRight: {
    position: 'absolute',
    top: -50,
    right: -50,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(251, 146, 60, 0.15)', // Soft warm orange glow
  },
  ambientGlowBottomLeft: {
    position: 'absolute',
    bottom: -50,
    left: -50,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(253, 224, 71, 0.12)', // Soft yellow glow
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  securityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1.2,
    borderColor: '#FECACA',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  keyIcon: {
    fontSize: 14,
    fontWeight: '900',
    color: '#EF4444',
    marginRight: 5,
  },
  securityBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#EF4444',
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
    marginBottom: 12,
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
    color: '#EF4444',
    letterSpacing: 0.3,
  },
  dialogDescription: {
    fontSize: 13,
    fontWeight: '500',
    color: '#64748B',
    lineHeight: 19,
    marginBottom: 22,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  cancelButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.6,
  },
  confirmButton: {
    flex: 1.2,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#FECACA',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  confirmButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#EF4444',
    marginLeft: 8,
    letterSpacing: 0.4,
  },
});
