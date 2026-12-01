/**
 * Worklog React Native App
 * Complete Authentication Flow with Splash, Login, Registration, and Forgot Password
 */

import React from 'react';
import { StyleSheet, View, StatusBar, LogBox } from 'react-native';

// Ignore non-critical development warnings (such as SafeAreaView deprecation warnings)
LogBox.ignoreAllLogs(true);
import {
  SafeAreaProvider,
  initialWindowMetrics,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import {
  NavigationProvider,
  useNavigation,
} from './src/navigation/NavigationContext';
import { SnackbarProvider } from './src/context/SnackbarContext';
import { SplashScreen } from './src/screens/SplashScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { RegistrationScreen } from './src/screens/RegistrationScreen';
import { ForgotPasswordScreen } from './src/screens/ForgotPasswordScreen';
import { OtpScreen } from './src/screens/OtpScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { WorklogScreen } from './src/shared/worklog/Worklog';
import { MylogsScreen } from './src/shared/worklog/Mylogs';
import { ProfileScreen } from './src/shared/profile/Profile';
import { ChangePasswordScreen } from './src/shared/password/Change_password';
import { AttendanceScreen } from './src/attendance/attendance';
import { MyAttendanceScreen } from './src/attendance/myattendance';
import { TaskScreen } from './src/Task/Task';
import { MyTasksScreen } from './src/Task/Mytask';
import { SubscriptionPlanScreen } from './src/billing/SubscriptionPlan';
import { InvoicesScreen } from './src/billing/Invoices';
import { LogoutModal } from './src/components/LogoutModal';
import { ErrorModal } from './src/components/ErrorModal';

function AppContent() {
  const { currentScreen } = useNavigation();

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      {currentScreen === 'Splash' && <SplashScreen />}
      {currentScreen === 'Login' && <LoginScreen />}
      {currentScreen === 'Register' && <RegistrationScreen />}
      {currentScreen === 'ForgotPassword' && <ForgotPasswordScreen />}
      {currentScreen === 'Otp' && <OtpScreen />}
      {currentScreen === 'Home' && <HomeScreen />}
      {currentScreen === 'Worklog' && <WorklogScreen />}
      {currentScreen === 'Mylogs' && <MylogsScreen />}
      {currentScreen === 'Profile' && <ProfileScreen />}
      {currentScreen === 'ChangePassword' && <ChangePasswordScreen />}
      {currentScreen === 'Attendance' && <AttendanceScreen />}
      {currentScreen === 'MyAttendance' && <MyAttendanceScreen />}
      {currentScreen === 'Task' && <TaskScreen />}
      {currentScreen === 'MyTask' && <MyTasksScreen />}
      {currentScreen === 'SubscriptionPlan' && <SubscriptionPlanScreen />}
      {currentScreen === 'Invoices' && <InvoicesScreen />}

      {/* Global Beautiful Logout Dialog */}
      <LogoutModal />

      {/* Global Beautiful Error Dialog */}
      <ErrorModal />
    </View>
  );
}

function NavigationSnackbarWrapper({ children }: { children: React.ReactNode }) {
  const { currentScreen } = useNavigation();
  const insets = useSafeAreaInsets();

  const hasBottomNav = [
    'Home',
    'Worklog',
    'Mylogs',
    'Attendance',
    'MyAttendance',
    'Task',
    'MyTask',
    'SubscriptionPlan',
    'Invoices',
    'Profile',
  ].includes(currentScreen);

  // If screen has bottom nav bar (64px), float comfortably above it (76px + insets)
  const bottomOffset = hasBottomNav
    ? Math.max(insets.bottom, 6) + 76
    : Math.max(insets.bottom, 16) + 16;

  return <SnackbarProvider bottomOffset={bottomOffset}>{children}</SnackbarProvider>;
}

function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics} style={styles.container}>
      <NavigationProvider>
        <NavigationSnackbarWrapper>
          <AppContent />
        </NavigationSnackbarWrapper>
      </NavigationProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    width: '100%',
    height: '100%',
  },
});

export default App;
