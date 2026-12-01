import React, { createContext, useContext, useState, useRef, useCallback, ReactNode } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  Dimensions,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type SnackbarType = 'success' | 'error' | 'warning' | 'info';

export interface SnackbarAction {
  label: string;
  onPress: () => void;
}

export interface SnackbarOptions {
  title?: string;
  description: string;
  type?: SnackbarType;
  duration?: number;
  action?: SnackbarAction;
}

export interface SnackbarContextType {
  showSnackbar: (options: SnackbarOptions | string) => void;
  showSuccess: (description: string, title?: string, action?: SnackbarAction) => void;
  showError: (description: string, title?: string, action?: SnackbarAction) => void;
  showWarning: (description: string, title?: string, action?: SnackbarAction) => void;
  showInfo: (description: string, title?: string, action?: SnackbarAction) => void;
  hideSnackbar: () => void;
}

const SnackbarContext = createContext<SnackbarContextType | undefined>(undefined);

// Global ref for non-hook call sites (e.g. API interceptors, navigation helpers)
let globalSnackbarHandler: ((opts: SnackbarOptions) => void) | null = null;

export const toast = {
  show: (options: SnackbarOptions | string) => {
    const opts: SnackbarOptions =
      typeof options === 'string'
        ? { description: options, type: 'info' }
        : { ...options };
    if (globalSnackbarHandler) {
      globalSnackbarHandler(opts);
    }
  },
  success: (description: string, title = 'SUCCESS', action?: SnackbarAction) => {
    toast.show({ description, title, type: 'success', action });
  },
  error: (description: string, title = 'ERROR', action?: SnackbarAction) => {
    toast.show({ description, title, type: 'error', action });
  },
  warning: (description: string, title = 'ALERT', action?: SnackbarAction) => {
    toast.show({ description, title, type: 'warning', action });
  },
  info: (description: string, title = 'INFO', action?: SnackbarAction) => {
    toast.show({ description, title, type: 'info', action });
  },
};

interface SnackbarProviderProps {
  children: ReactNode;
  bottomOffset?: number;
}

export const SnackbarProvider: React.FC<SnackbarProviderProps> = ({
  children,
  bottomOffset: customBottomOffset,
}) => {
  const insets = useSafeAreaInsets();
  const [currentToast, setCurrentToast] = useState<SnackbarOptions | null>(null);

  // Animate from bottom side: starts pushed down, slides up into view
  const translateY = useRef(new Animated.Value(140)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const dismissTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hideSnackbar = useCallback(() => {
    if (dismissTimer.current) {
      clearTimeout(dismissTimer.current);
      dismissTimer.current = null;
    }
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 140,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setCurrentToast(null);
    });
  }, [translateY, opacity]);

  const showSnackbar = useCallback(
    (options: SnackbarOptions | string) => {
      const opts: SnackbarOptions =
        typeof options === 'string'
          ? { description: options, type: 'info' }
          : { ...options };

      if (dismissTimer.current) {
        clearTimeout(dismissTimer.current);
        dismissTimer.current = null;
      }

      setCurrentToast(opts);

      // Start animation sliding up from bottom
      translateY.setValue(140);
      opacity.setValue(0);

      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          tension: 75,
          friction: 9,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start();

      const duration = opts.duration ?? 3500;
      dismissTimer.current = setTimeout(() => {
        hideSnackbar();
      }, duration);
    },
    [translateY, opacity, hideSnackbar]
  );

  // Bind global handler
  React.useEffect(() => {
    globalSnackbarHandler = (opts: SnackbarOptions) => {
      showSnackbar(opts);
    };
    return () => {
      globalSnackbarHandler = null;
    };
  }, [showSnackbar]);

  const showSuccess = useCallback(
    (description: string, title = 'SUCCESS', action?: SnackbarAction) => {
      showSnackbar({ description, title, type: 'success', action });
    },
    [showSnackbar]
  );

  const showError = useCallback(
    (description: string, title = 'ERROR', action?: SnackbarAction) => {
      showSnackbar({ description, title, type: 'error', action });
    },
    [showSnackbar]
  );

  const showWarning = useCallback(
    (description: string, title = 'ALERT', action?: SnackbarAction) => {
      showSnackbar({ description, title, type: 'warning', action });
    },
    [showSnackbar]
  );

  const showInfo = useCallback(
    (description: string, title = 'INFO', action?: SnackbarAction) => {
      showSnackbar({ description, title, type: 'info', action });
    },
    [showSnackbar]
  );

  const type = currentToast?.type || 'info';

  const getTypeStyles = () => {
    switch (type) {
      case 'success':
        return {
          borderColor: '#FEF08A',
          iconBg: '#ECFDF5',
          iconBorder: '#A7F3D0',
          iconColor: '#059669',
          iconSymbol: '✓',
          defaultTitle: 'SUCCESS',
        };
      case 'error':
        return {
          borderColor: '#FECACA',
          iconBg: '#FEF2F2',
          iconBorder: '#FECACA',
          iconColor: '#DC2626',
          iconSymbol: '✕',
          defaultTitle: 'ERROR',
        };
      case 'warning':
        return {
          borderColor: '#FEF08A',
          iconBg: '#FFFBEB',
          iconBorder: '#FDE68A',
          iconColor: '#D97706',
          iconSymbol: '⚠️',
          defaultTitle: 'ALERT',
        };
      case 'info':
      default:
        return {
          borderColor: '#FEF08A',
          iconBg: '#EFF6FF',
          iconBorder: '#BFDBFE',
          iconColor: '#2563EB',
          iconSymbol: 'ℹ',
          defaultTitle: 'INFO',
        };
    }
  };

  const styleConfig = getTypeStyles();

  // Bottom positioning:
  // Floats comfortably from bottom side above bottom bar or safe area inset
  const effectiveBottom =
    customBottomOffset !== undefined
      ? customBottomOffset
      : Math.max(insets.bottom, Platform.OS === 'android' ? 14 : 20) + 16;

  return (
    <SnackbarContext.Provider
      value={{
        showSnackbar,
        showSuccess,
        showError,
        showWarning,
        showInfo,
        hideSnackbar,
      }}
    >
      {children}

      {/* Floating Snackbar Overlay positioned from the bottom */}
      {Boolean(currentToast) && (
        <View
          pointerEvents="box-none"
          style={[styles.overlayContainer, { bottom: effectiveBottom }]}
        >
          <Animated.View
            style={[
              styles.snackbarCapsule,
              {
                borderColor: styleConfig.borderColor,
                transform: [{ translateY }],
                opacity,
              },
            ]}
          >
            {/* Left Circular Badge matching image */}
            <View
              style={[
                styles.iconBadge,
                {
                  backgroundColor: styleConfig.iconBg,
                  borderColor: styleConfig.iconBorder,
                },
              ]}
            >
              <Text
                style={[
                  styles.iconSymbol,
                  { color: styleConfig.iconColor },
                  styleConfig.iconSymbol === '⚠️' ? { fontSize: 13 } : null,
                ]}
              >
                {styleConfig.iconSymbol}
              </Text>
            </View>

            {/* Middle Title & Description */}
            <View style={styles.textColumn}>
              <Text style={styles.toastTitle} numberOfLines={1}>
                {currentToast?.title || styleConfig.defaultTitle}
              </Text>
              <Text style={styles.toastDescription} numberOfLines={3}>
                {currentToast?.description}
              </Text>
            </View>

            {/* Interactive Action Button / Link (disappears upon click) */}
            {Boolean(currentToast?.action) && (
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => {
                  const actionFn = currentToast?.action?.onPress;
                  hideSnackbar(); // Dismisses immediately after click!
                  if (actionFn) {
                    actionFn();
                  }
                }}
                activeOpacity={0.75}
              >
                <Text style={styles.actionButtonText}>{currentToast?.action?.label}</Text>
              </TouchableOpacity>
            )}

            {/* Right Close Cross Button (burnt orange/amber '✕') */}
            <TouchableOpacity
              style={styles.closeButton}
              onPress={hideSnackbar}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              activeOpacity={0.7}
            >
              <Text style={styles.closeSymbol}>✕</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      )}
    </SnackbarContext.Provider>
  );
};

export const useSnackbar = () => {
  const context = useContext(SnackbarContext);
  if (!context) {
    throw new Error('useSnackbar must be used within a SnackbarProvider');
  }
  return context;
};

const styles = StyleSheet.create({
  overlayContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 999999,
    elevation: 999999,
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  snackbarCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 390, // Slim & compact capsule
    backgroundColor: '#FFFDF9', // Ultra-soft warm ivory
    borderRadius: 9999, // Pill capsule
    borderWidth: 1,
    paddingVertical: 6, // Compact height (less space taking)
    paddingHorizontal: 10,
    shadowColor: '#451A03',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 10,
  },
  iconBadge: {
    width: 24, // Compact 24x24 badge
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  iconSymbol: {
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },
  textColumn: {
    flex: 1,
    justifyContent: 'center',
    paddingRight: 4,
  },
  toastTitle: {
    fontSize: 10.5,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    color: '#29180E', // Deep espresso brown
    marginBottom: 1,
  },
  toastDescription: {
    fontSize: 11,
    fontWeight: '600',
    color: '#92400E', // Warm medium golden brown
    lineHeight: 14.5,
  },
  actionButton: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDBA74', // Soft warm orange border
    borderRadius: 9999,
    paddingVertical: 3.5, // Compact pill button
    paddingHorizontal: 8,
    marginLeft: 4,
    marginRight: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#EA580C',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  actionButtonText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#C2410C', // Amber-800 / burnt orange
    letterSpacing: 0.2,
  },
  closeButton: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  closeSymbol: {
    fontSize: 12,
    fontWeight: '800',
    color: '#EA580C', // Burnt orange close cross
  },
});
