import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, setAuthToken } from '../services/api';
import { toast } from '../context/SnackbarContext';

const USER_STORAGE_KEY = '@worklog_current_user';
const TOKEN_STORAGE_KEY = '@worklog_auth_token';
const ACTIVE_LOG_STORAGE_KEY = '@worklog_active_log';

export type ScreenName =
  | 'Splash'
  | 'Login'
  | 'Register'
  | 'ForgotPassword'
  | 'Otp'
  | 'Home'
  | 'Worklog'
  | 'Mylogs'
  | 'Attendance'
  | 'MyAttendance'
  | 'Task'
  | 'MyTask'
  | 'Dashboard'
  | 'Profile'
  | 'ChangePassword'
  | 'Staff'
  | 'WorkType'
  | 'SubscriptionPlan'
  | 'Invoices';

export interface UserProfile {
  id?: string;
  name: string;
  email: string;
  company?: string;
  phone?: string;
  role?: string;
  cid?: number | string;
  sid?: number | string;
  address?: string;
  owner_name?: string;
  gender?: string;
  marital_status?: string;
  profile_pic?: string;
}

interface NavigationContextType {
  currentScreen: ScreenName;
  currentUser: UserProfile | null;
  activeLog: any;
  setActiveLog: (log: any) => void;
  navigate: (screen: ScreenName) => void;
  goBack: () => void;
  loginUser: (user: UserProfile, token?: string) => void;
  updateCurrentUser: (user: Partial<UserProfile>) => void;
  logoutUser: () => Promise<void>;
  isLogoutModalOpen: boolean;
  openLogoutModal: () => void;
  closeLogoutModal: () => void;
  errorDialog: { isOpen: boolean; title?: string; message: string };
  openErrorDialog: (message: string, title?: string) => void;
  closeErrorDialog: () => void;
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

export const NavigationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [history, setHistory] = useState<ScreenName[]>(['Login']);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [activeLog, setActiveLogState] = useState<any>(null);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [errorDialog, setErrorDialog] = useState<{ isOpen: boolean; title?: string; message: string }>({
    isOpen: false,
    title: '',
    message: '',
  });

  const openLogoutModal = useCallback(() => {
    setIsLogoutModalOpen(true);
  }, []);

  const closeLogoutModal = useCallback(() => {
    setIsLogoutModalOpen(false);
  }, []);

  const openErrorDialog = useCallback((message: string, title = 'ERROR') => {
    setErrorDialog({ isOpen: true, title, message });
  }, []);

  const closeErrorDialog = useCallback(() => {
    setErrorDialog({ isOpen: false, title: '', message: '' });
  }, []);

  // Restore saved login session and active running log on app launch
  useEffect(() => {
    const restoreSession = async () => {
      try {
        const [savedUserStr, savedToken, savedActiveLogStr] = await Promise.all([
          AsyncStorage.getItem(USER_STORAGE_KEY),
          AsyncStorage.getItem(TOKEN_STORAGE_KEY),
          AsyncStorage.getItem(ACTIVE_LOG_STORAGE_KEY),
        ]);

        if (savedActiveLogStr) {
          try {
            setActiveLogState(JSON.parse(savedActiveLogStr));
          } catch {}
        }

        if (savedUserStr && savedToken) {
          const userObj = JSON.parse(savedUserStr);
          setAuthToken(savedToken);
          setCurrentUser(userObj);
          setHistory(['Attendance']);
        }
      } catch {
        // Fallback to Login
      }
    };

    restoreSession();
  }, []);

  const setActiveLog = (log: any) => {
    setActiveLogState(log);
    try {
      if (log) {
        AsyncStorage.setItem(ACTIVE_LOG_STORAGE_KEY, JSON.stringify(log));
      } else {
        AsyncStorage.removeItem(ACTIVE_LOG_STORAGE_KEY);
      }
    } catch {}
  };

  const currentScreen = history[history.length - 1];

  const navigate = (screen: ScreenName) => {
    setHistory((prev) => [...prev, screen]);
  };

  const goBack = () => {
    setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  };

  const updateCurrentUser = (updatedFields: Partial<UserProfile>) => {
    setCurrentUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...updatedFields };
      try {
        AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const loginUser = (user: UserProfile, token?: string) => {
    if (token) {
      setAuthToken(token);
    }
    setCurrentUser(user);
    setHistory(['Attendance']);

    // Persist session to AsyncStorage
    try {
      AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
      if (token) {
        AsyncStorage.setItem(TOKEN_STORAGE_KEY, token);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const logoutUser = async () => {
    try {
      await api.logout({
        cid: currentUser?.cid,
        sid: currentUser?.sid,
        role: currentUser?.role || 'company',
      });
    } catch {
      // Ignored if server unreachable or 401
    } finally {
      setAuthToken(null);
      setCurrentUser(null);
      setHistory(['Login']);
      toast.success('Logged out successfully.', 'LOGGED OUT');

      // Remove persisted session
      try {
        await Promise.all([
          AsyncStorage.removeItem(USER_STORAGE_KEY),
          AsyncStorage.removeItem(TOKEN_STORAGE_KEY),
          AsyncStorage.removeItem(ACTIVE_LOG_STORAGE_KEY),
          AsyncStorage.removeItem('@worklog_active_attendance_session'),
        ]);
      } catch {
        // Ignore
      }
    }
  };

  return (
    <NavigationContext.Provider
      value={{
        currentScreen,
        currentUser,
        activeLog,
        setActiveLog,
        navigate,
        goBack,
        loginUser,
        updateCurrentUser,
        logoutUser,
        isLogoutModalOpen,
        openLogoutModal,
        closeLogoutModal,
        errorDialog,
        openErrorDialog,
        closeErrorDialog,
      }}
    >
      {children}
    </NavigationContext.Provider>
  );
};

export const useNavigation = () => {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useNavigation must be used within a NavigationProvider');
  }
  return context;
};
