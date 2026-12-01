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

export const ErrorModal: React.FC = () => {
  const { errorDialog, closeErrorDialog, currentUser } = useNavigation();
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (errorDialog.isOpen) {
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
  }, [errorDialog.isOpen, scaleAnim, opacityAnim]);

  if (!errorDialog.isOpen) return null;

  const displayName = currentUser?.name || currentUser?.company || 'User';

  return (
    <Modal
      transparent
      visible={errorDialog.isOpen}
      animationType="none"
      onRequestClose={closeErrorDialog}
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
              {/* Alert Badge */}
              <View style={styles.alertBadge}>
                <Text style={styles.alertIcon}>⚠️</Text>
                <Text style={styles.alertBadgeText}>ALERT</Text>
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
              onPress={closeErrorDialog}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Title Row */}
          <View style={styles.titleRow}>
            <Text style={styles.titleBlack}>ACTION </Text>
            <Text style={styles.titleOrange}>FAILED</Text>
          </View>

          {/* Error Description Message */}
          <View style={styles.msgContainer}>
            <Text style={styles.dialogDescription}>
              {errorDialog.message || 'An unexpected error occurred. Please try again.'}
            </Text>
          </View>

          {/* Action Button matching dark slate button */}
          <TouchableOpacity
            style={styles.dismissBtn}
            onPress={closeErrorDialog}
            activeOpacity={0.85}
          >
            <Text style={styles.dismissBtnText}>DISMISS</Text>
          </TouchableOpacity>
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
    backgroundColor: 'rgba(254, 202, 202, 0.35)', // Soft coral glow
  },
  ambientGlowBottomLeft: {
    position: 'absolute',
    bottom: -50,
    left: -50,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(254, 240, 138, 0.25)', // Soft warm yellow glow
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
  alertBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1.2,
    borderColor: '#FECACA',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  alertIcon: {
    fontSize: 10.5,
    marginRight: 4,
  },
  alertBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#DC2626',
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
    marginBottom: 14,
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
  msgContainer: {
    backgroundColor: '#FFF8F6',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FEE2E2',
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 20,
  },
  dialogDescription: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
    lineHeight: 19,
  },
  dismissBtn: {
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
  dismissBtnText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.8,
  },
});
