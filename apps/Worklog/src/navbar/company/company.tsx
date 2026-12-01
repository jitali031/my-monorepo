import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Alert,
  StatusBar,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../../theme/colors';
import { useNavigation, ScreenName } from '../../navigation/NavigationContext';
import { AppLogo, BizWorklogLogo, FilterCalendarIcon, LogoutIcon } from '../../components/Icons';
import { TodayLogsDrawer } from '../worklog/TodayLogsDrawer';
import { TodayAttendanceDrawer } from './todaysAttendance';

interface CompanyNavbarProps {
  currentScreen?: ScreenName;
}

export const CompanyNavbar: React.FC<CompanyNavbarProps> = () => {
  const { currentScreen, currentUser, navigate, openLogoutModal, activeLog } = useNavigation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [todayLogsOpen, setTodayLogsOpen] = useState(false);
  const [todayAttendanceOpen, setTodayAttendanceOpen] = useState(false);
  const [worklogExpanded, setWorklogExpanded] = useState(true);
  const [taskExpanded, setTaskExpanded] = useState(true);
  const [attendanceExpanded, setAttendanceExpanded] = useState(true);
  const [billingExpanded, setBillingExpanded] = useState(true);
  const [accountExpanded, setAccountExpanded] = useState(true);
  const [userDropdownVisible, setUserDropdownVisible] = useState(false);
  const [todayPickerVisible, setTodayPickerVisible] = useState(false);

  const handleNav = (screen: ScreenName) => {
    setDrawerOpen(false);
    navigate(screen);
  };

  const showComingSoon = (featureName: string) => {
    setDrawerOpen(false);
    Alert.alert(
      'Coming Soon',
      `${featureName} is currently under development and will be available in the upcoming update.`,
      [{ text: 'OK', style: 'default' }]
    );
  };

  const handleLogout = () => {
    setDrawerOpen(false);
    setUserDropdownVisible(false);
    openLogoutModal();
  };

  return (
    <>
      {/* Top Header Bar */}
      <View style={styles.topBar}>
        <View style={styles.leftSection}>
          <TouchableOpacity
            style={styles.hamburgerBtn}
            onPress={() => setDrawerOpen(true)}
            activeOpacity={0.7}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <View style={styles.hamburgerLine} />
            <View style={[styles.hamburgerLine, { width: 14 }]} />
            <View style={styles.hamburgerLine} />
          </TouchableOpacity>

          <BizWorklogLogo height={42} />
        </View>

        {/* Right Section: Today button + Avatar */}
        <View style={styles.rightSection}>
          {/* TODAY'S BUTTON (Tapping asks for Worklog or Attendance) */}
          <TouchableOpacity
            style={styles.todayMainPill}
            onPress={() => setTodayPickerVisible(true)}
            activeOpacity={0.8}
          >
            <View style={styles.todayGreenDot} />
            <Text style={styles.todayPrefixText}>TODAY'S</Text>
            <Text style={styles.todayArrowText}>▾</Text>
          </TouchableOpacity>

          {/* Avatar that toggles dropdown */}
          <TouchableOpacity
            style={styles.topAvatarCircleWrap}
            onPress={() => setUserDropdownVisible(!userDropdownVisible)}
            activeOpacity={0.8}
          >
            <View style={styles.topAvatarCircle}>
              <Text style={styles.userInitial}>
                {(currentUser?.name || currentUser?.company || 'CO').slice(0, 2).toUpperCase()}
              </Text>
            </View>
            <View style={styles.topOnlineDot} />
          </TouchableOpacity>
        </View>
      </View>

      {/* TODAY'S SELECTION MODAL (Short & Easy language) */}
      {todayPickerVisible && (
        <Modal
          visible={todayPickerVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setTodayPickerVisible(false)}
        >
          <TouchableOpacity
            style={styles.popoverBackdrop}
            activeOpacity={1}
            onPress={() => setTodayPickerVisible(false)}
          >
            <View style={styles.todayPickerCard}>
              <Text style={styles.todayPickerHeader}>WHAT TO OPEN?</Text>

              {/* Worklog option */}
              <TouchableOpacity
                style={styles.todayPickerOption}
                onPress={() => {
                  setTodayPickerVisible(false);
                  setTodayLogsOpen(true);
                }}
                activeOpacity={0.7}
              >
                <View style={styles.todayOptionIconWrapEmerald}>
                  <Text style={styles.todayOptionEmoji}>⏱</Text>
                </View>
                <View style={styles.todayOptionTextCol}>
                  <Text style={styles.todayOptionTitle}>Worklog</Text>
                  <Text style={styles.todayOptionSubtitle}>Today's Work</Text>
                </View>
                <Text style={styles.todayOptionArrow}>→</Text>
              </TouchableOpacity>

              <View style={styles.todayPickerDivider} />

              {/* Attendance option */}
              <TouchableOpacity
                style={styles.todayPickerOption}
                onPress={() => {
                  setTodayPickerVisible(false);
                  setTodayAttendanceOpen(true);
                }}
                activeOpacity={0.7}
              >
                <View style={styles.todayOptionIconWrapAmber}>
                  <FilterCalendarIcon size={16} color="#D97706" />
                </View>
                <View style={styles.todayOptionTextCol}>
                  <Text style={styles.todayOptionTitle}>Attendance</Text>
                  <Text style={styles.todayOptionSubtitle}>Today's Attendance</Text>
                </View>
                <Text style={styles.todayOptionArrow}>→</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>
      )}

      {/* User Profile & Logout Dropdown Popover */}
      {userDropdownVisible && (
        <Modal
          visible={userDropdownVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setUserDropdownVisible(false)}
        >
          <TouchableOpacity
            style={styles.popoverBackdrop}
            activeOpacity={1}
            onPress={() => setUserDropdownVisible(false)}
          >
            <View style={styles.popoverCard}>
              {/* Header row with Avatar + Company Name + Role */}
              <TouchableOpacity
                style={styles.popoverUserRow}
                onPress={() => {
                  setUserDropdownVisible(false);
                  handleNav('Profile');
                }}
                activeOpacity={0.7}
              >
                <View style={styles.popoverAvatarCircle}>
                  <Text style={styles.popoverAvatarText}>
                    {(currentUser?.name || currentUser?.company || 'CO').slice(0, 2).toUpperCase()}
                  </Text>
                </View>

                <View style={styles.popoverUserInfo}>
                  <Text style={styles.popoverCompanyName} numberOfLines={1}>
                    {(currentUser?.company || 'SUNRISE TECH').toUpperCase()}
                  </Text>
                  <View style={styles.popoverRoleRow}>
                    <Text style={styles.popoverRoleText}>
                      {(currentUser?.role || 'COMPANY').toUpperCase()}
                    </Text>
                    <Text style={styles.popoverRoleBullet}>•</Text>
                    <Text style={styles.popoverUserName} numberOfLines={1}>
                      {currentUser?.name || 'Manvi'}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>

              <View style={styles.popoverDivider} />

              {/* Logout Row */}
              <TouchableOpacity
                style={styles.popoverLogoutRow}
                onPress={() => {
                  setUserDropdownVisible(false);
                  handleLogout();
                }}
                activeOpacity={0.7}
              >
                <LogoutIcon size={16} color="#EF4444" />
                <Text style={styles.popoverLogoutText}>Logout</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>
      )}

      {/* Side Navigation Drawer Modal */}
      <Modal
        visible={drawerOpen}
        transparent
        animationType="none"
        onRequestClose={() => setDrawerOpen(false)}
      >
        <View style={styles.drawerOverlay}>
          <TouchableOpacity
            style={styles.backdrop}
            activeOpacity={1}
            onPress={() => setDrawerOpen(false)}
          />

          <SafeAreaView style={styles.drawerContent}>
            {/* Drawer Top Branding Logo */}
            <View style={styles.drawerBrandBar}>
              <BizWorklogLogo height={32} />
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setDrawerOpen(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Drawer Header */}
            <View style={styles.drawerHeader}>
              <View style={styles.userCard}>
                <View style={styles.avatarCircleWrap}>
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarText}>
                      {(currentUser?.name || currentUser?.company || 'CO').slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.onlineDot} />
                </View>

                <View style={styles.userInfo}>
                  <Text style={styles.companyNameText} numberOfLines={1}>
                    {(currentUser?.company || 'BULU SOFTWARE').toUpperCase()}
                  </Text>
                  <View style={styles.userRoleRow}>
                    <Text style={styles.roleLabelOrange}>
                      {(currentUser?.role || 'COMPANY').toUpperCase()}
                    </Text>
                    <Text style={styles.roleBullet}>•</Text>
                    <Text style={styles.personNameText} numberOfLines={1}>
                      {currentUser?.name || 'Admin'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Nav Links */}
            <ScrollView style={styles.navScrollView} showsVerticalScrollIndicator={false}>
              {/* Worklog Group (Accordion) */}
              <View style={styles.navGroup}>
                <TouchableOpacity
                  style={styles.groupHeaderRow}
                  onPress={() => setWorklogExpanded(!worklogExpanded)}
                  activeOpacity={0.7}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={styles.groupIcon}>⏱</Text>
                    <Text style={styles.groupLabel}>WORKLOG</Text>
                  </View>
                  <Text style={styles.chevronText}>{worklogExpanded ? '▲' : '▼'}</Text>
                </TouchableOpacity>

                {worklogExpanded && (
                  <View style={styles.subList}>
                    <TouchableOpacity
                      style={[
                        styles.navItem,
                        currentScreen === 'Worklog' && styles.navItemActive,
                      ]}
                      onPress={() => handleNav('Worklog')}
                    >
                      <Text style={styles.navIcon}>•</Text>
                      <Text
                        style={[
                          styles.navLabel,
                          currentScreen === 'Worklog' && styles.navLabelActive,
                        ]}
                      >
                        Today's Worklog
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.navItem,
                        currentScreen === 'Mylogs' && styles.navItemActive,
                      ]}
                      onPress={() => handleNav('Mylogs')}
                    >
                      <Text style={styles.navIcon}>•</Text>
                      <Text
                        style={[
                          styles.navLabel,
                          currentScreen === 'Mylogs' && styles.navLabelActive,
                        ]}
                      >
                        My Worklog
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Task Group (Accordion) */}
              <View style={styles.navGroup}>
                <TouchableOpacity
                  style={styles.groupHeaderRow}
                  onPress={() => setTaskExpanded(!taskExpanded)}
                  activeOpacity={0.7}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={styles.groupIcon}>📋</Text>
                    <Text style={styles.groupLabel}>TASKS</Text>
                  </View>
                  <Text style={styles.chevronText}>{taskExpanded ? '▲' : '▼'}</Text>
                </TouchableOpacity>

                {taskExpanded && (
                  <View style={styles.subList}>
                    <TouchableOpacity
                      style={[
                        styles.navItem,
                        currentScreen === 'Task' && styles.navItemActive,
                      ]}
                      onPress={() => handleNav('Task')}
                    >
                      <Text style={styles.navIcon}>📑</Text>
                      <Text
                        style={[
                          styles.navLabel,
                          currentScreen === 'Task' && styles.navLabelActive,
                        ]}
                      >
                        Task
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.navItem,
                        currentScreen === 'MyTask' && styles.navItemActive,
                      ]}
                      onPress={() => handleNav('MyTask')}
                    >
                      <Text style={styles.navIcon}>📋</Text>
                      <Text
                        style={[
                          styles.navLabel,
                          currentScreen === 'MyTask' && styles.navLabelActive,
                        ]}
                      >
                        My Tasks
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Attendance Group (Accordion) */}
              <View style={styles.navGroup}>
                <TouchableOpacity
                  style={styles.groupHeaderRow}
                  onPress={() => setAttendanceExpanded(!attendanceExpanded)}
                  activeOpacity={0.7}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ marginRight: 6 }}>
                      <FilterCalendarIcon size={14} color="#D97706" />
                    </View>
                    <Text style={styles.groupLabel}>ATTENDANCE</Text>
                  </View>
                  <Text style={styles.chevronText}>{attendanceExpanded ? '▲' : '▼'}</Text>
                </TouchableOpacity>

                {attendanceExpanded && (
                  <View style={styles.subList}>
                    <TouchableOpacity
                      style={[
                        styles.navItem,
                        currentScreen === 'Attendance' && styles.navItemActive,
                      ]}
                      onPress={() => handleNav('Attendance')}
                    >
                      <Text style={styles.navIcon}>•</Text>
                      <Text
                        style={[
                          styles.navLabel,
                          currentScreen === 'Attendance' && styles.navLabelActive,
                        ]}
                      >
                        Today's Attendance
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.navItem,
                        currentScreen === 'MyAttendance' && styles.navItemActive,
                      ]}
                      onPress={() => handleNav('MyAttendance')}
                    >
                      <Text style={styles.navIcon}>•</Text>
                      <Text
                        style={[
                          styles.navLabel,
                          currentScreen === 'MyAttendance' && styles.navLabelActive,
                        ]}
                      >
                        My Attendance
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Billing Group (Accordion) */}
              <View style={styles.navGroup}>
                <TouchableOpacity
                  style={styles.groupHeaderRow}
                  onPress={() => setBillingExpanded(!billingExpanded)}
                  activeOpacity={0.7}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={styles.groupIcon}>💳</Text>
                    <Text style={styles.groupLabel}>BILLING</Text>
                  </View>
                  <Text style={styles.chevronText}>{billingExpanded ? '▲' : '▼'}</Text>
                </TouchableOpacity>

                {billingExpanded && (
                  <View style={styles.subList}>
                    <TouchableOpacity
                      style={[
                        styles.navItem,
                        currentScreen === 'SubscriptionPlan' && styles.navItemActive,
                      ]}
                      onPress={() => handleNav('SubscriptionPlan')}
                    >
                      <Text style={styles.navIcon}>•</Text>
                      <Text
                        style={[
                          styles.navLabel,
                          currentScreen === 'SubscriptionPlan' && styles.navLabelActive,
                        ]}
                      >
                        Subscription Plan
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.navItem,
                        currentScreen === 'Invoices' && styles.navItemActive,
                      ]}
                      onPress={() => handleNav('Invoices')}
                    >
                      <Text style={styles.navIcon}>•</Text>
                      <Text
                        style={[
                          styles.navLabel,
                          currentScreen === 'Invoices' && styles.navLabelActive,
                        ]}
                      >
                        My Plan & Invoices
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Account Group (Accordion) */}
              <View style={styles.navGroup}>
                <TouchableOpacity
                  style={styles.groupHeaderRow}
                  onPress={() => setAccountExpanded(!accountExpanded)}
                  activeOpacity={0.7}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={styles.groupIcon}>⚙️</Text>
                    <Text style={styles.groupLabel}>ACCOUNT</Text>
                  </View>
                  <Text style={styles.chevronText}>
                    {accountExpanded ? '▲' : '▼'}
                  </Text>
                </TouchableOpacity>

                {accountExpanded && (
                  <View style={styles.subList}>
                    <TouchableOpacity
                      style={[
                        styles.navItem,
                        currentScreen === 'Profile' && styles.navItemActive,
                      ]}
                      onPress={() => handleNav('Profile')}
                    >
                      <Text style={styles.navIcon}>•</Text>
                      <Text
                        style={[
                          styles.navLabel,
                          currentScreen === 'Profile' && styles.navLabelActive,
                        ]}
                      >
                        Profile
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </ScrollView>

            {/* Logout Footer */}
            <View style={styles.drawerFooter}>
              <TouchableOpacity
                style={styles.logoutBtn}
                onPress={handleLogout}
                activeOpacity={0.8}
              >
                <LogoutIcon size={16} color="#EF4444" />
                <Text style={styles.logoutLabel}>Logout</Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
      {/* Drawers for Worklog and Attendance */}
      <TodayLogsDrawer
        open={todayLogsOpen}
        onClose={() => setTodayLogsOpen(false)}
        activeLog={activeLog}
      />

      <TodayAttendanceDrawer
        open={todayAttendanceOpen}
        onClose={() => setTodayAttendanceOpen(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  topBar: {
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0,
    minHeight: Platform.OS === 'android' ? (54 + (StatusBar.currentHeight || 24)) : 54,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  hamburgerBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    paddingLeft: 7,
    marginRight: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  hamburgerLine: {
    width: 18,
    height: 2,
    backgroundColor: '#0F172A',
    borderRadius: 1,
    marginVertical: 2,
  },
  titleWrap: {
    marginLeft: 8,
  },
  appTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  roleTag: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
  },
  todayMainPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 18,
    marginRight: 6,
  },
  todayGreenDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10B981',
    marginRight: 5,
  },
  todayPrefixText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#334155',
    letterSpacing: 0.5,
  },
  todayArrowText: {
    fontSize: 10,
    color: '#64748B',
    marginLeft: 4,
    fontWeight: '800',
  },
  todayPickerCard: {
    position: 'absolute',
    top: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 48 : 56,
    right: 56,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    minWidth: 230,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 10,
  },
  todayPickerHeader: {
    fontSize: 10,
    fontWeight: '900',
    color: '#94A3B8',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  todayPickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  todayOptionIconWrapEmerald: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  todayOptionIconWrapAmber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  todayOptionEmoji: {
    fontSize: 14,
  },
  todayOptionTextCol: {
    flex: 1,
  },
  todayOptionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  todayOptionSubtitle: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },
  todayOptionArrow: {
    fontSize: 14,
    color: '#94A3B8',
    fontWeight: '800',
  },
  todayPickerDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 4,
  },
  moonCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 6,
  },
  moonIconText: {
    fontSize: 15,
    color: '#334155',
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
    paddingHorizontal: 2,
  },
  topUserInfoWrap: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginRight: 6,
    maxWidth: 120,
  },
  topAvatarCircleWrap: {
    position: 'relative',
  },
  topAvatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F59E0B',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FEF08A',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  topOnlineDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#10B981',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  userInitial: {
    fontSize: 11,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  topCompanyNameText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 0.3,
  },
  topRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
  },
  topRoleText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#EA580C',
    letterSpacing: 0.4,
  },
  topRoleBullet: {
    fontSize: 10,
    color: '#64748B',
    marginHorizontal: 4,
  },
  topUserNameText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#334155',
  },
  headerLogoutBtn: {
    padding: 4,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 2,
  },
  headerLogoutIcon: {
    fontSize: 14,
    color: '#E11D48',
    fontWeight: '800',
    transform: [{ rotate: '90deg' }],
  },
  drawerOverlay: {
    flex: 1,
    flexDirection: 'row',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  drawerContent: {
    width: 280,
    backgroundColor: '#FFFFFF',
    height: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 16,
    flexDirection: 'column',
  },
  drawerBrandBar: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? 12 : 8,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  drawerHeader: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#FEF08A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEFCE8',
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatarCircleWrap: {
    position: 'relative',
    marginRight: 10,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F59E0B',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FEF08A',
  },
  onlineDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  avatarText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 15,
    letterSpacing: 0.5,
  },
  userInfo: {
    flex: 1,
  },
  companyNameText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  userRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  roleLabelOrange: {
    fontSize: 11,
    fontWeight: '800',
    color: '#EA580C',
    letterSpacing: 0.4,
  },
  roleBullet: {
    fontSize: 11,
    color: '#64748B',
    marginHorizontal: 4,
  },
  personNameText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  closeBtnText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '700',
  },
  navScrollView: {
    flex: 1,
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  navGroup: {
    marginBottom: 16,
  },
  groupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    marginBottom: 4,
  },
  groupIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  groupLabel: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
    color: '#475569',
  },
  chevronText: {
    fontSize: 10,
    color: '#64748B',
  },
  subList: {
    paddingLeft: 6,
    paddingTop: 2,
    marginBottom: 6,
  },
  accountSubList: {
    paddingLeft: 4,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 4,
  },
  navItemActive: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  navIcon: {
    fontSize: 16,
    marginRight: 10,
  },
  navLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  navLabelRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  comingSoonBadge: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  activeOrangeDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#F97316',
    marginLeft: 6,
  },
  comingSoonBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#D97706',
    letterSpacing: 0.3,
  },
  navLabelActive: {
    color: '#B45309',
    fontWeight: '800',
  },
  drawerFooter: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  logoutIcon: {
    fontSize: 16,
    fontWeight: '900',
    color: '#EF4444',
    marginRight: 8,
  },
  logoutLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#EF4444',
    marginLeft: 8,
  },
  popoverBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.08)',
  },
  popoverCard: {
    position: 'absolute',
    top: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 48 : 56,
    right: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    minWidth: 230,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 10,
  },
  popoverUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  popoverAvatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EA580C',
    borderWidth: 2,
    borderColor: '#FED7AA',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  popoverAvatarText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 14,
  },
  popoverUserInfo: {
    flex: 1,
  },
  popoverCompanyName: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 0.3,
  },
  popoverRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  popoverRoleText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#EA580C',
  },
  popoverRoleBullet: {
    fontSize: 11,
    color: '#94A3B8',
    marginHorizontal: 5,
  },
  popoverUserName: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#334155',
  },
  popoverDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 12,
  },
  popoverLogoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
  },
  popoverLogoutIcon: {
    fontSize: 16,
    color: '#EF4444',
    fontWeight: '900',
    marginRight: 8,
  },
  popoverLogoutText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#EF4444',
    marginLeft: 8,
  },
});

