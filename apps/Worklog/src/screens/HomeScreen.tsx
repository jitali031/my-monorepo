import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  StatusBar,
  Platform,
} from 'react-native';
import { colors } from '../theme/colors';
import { AppLogo } from '../components/Icons';
import { useNavigation } from '../navigation/NavigationContext';

export const HomeScreen: React.FC = () => {
  const { currentUser, openLogoutModal } = useNavigation();

  const handleLogout = () => {
    openLogoutModal();
  };

  const handleNewLog = () => {
    Alert.alert('New Worklog', 'Worklog entry dialog opened! You can log your hours here.');
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top App Bar */}
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <AppLogo size={36} />
            <View style={styles.brandTextCol}>
              <Text style={styles.brandTitle}>
                Work<Text style={styles.brandAccent}>log.</Text>
              </Text>
              <Text style={styles.companyBadge}>
                {currentUser?.company || 'Workspace Dashboard'}
              </Text>
            </View>
          </View>

          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>

        {/* Greeting Card */}
        <View style={styles.welcomeCard}>
          <Text style={styles.welcomeSubtitle}>Good Day,</Text>
          <Text style={styles.welcomeName}>
            {currentUser?.name || 'Workspace Owner'} 👋
          </Text>
          <Text style={styles.welcomeDesc}>
            Everything is set up and running smoothly. Here is your team summary for today.
          </Text>

          <TouchableOpacity style={styles.actionButton} onPress={handleNewLog}>
            <Text style={styles.actionButtonText}>+ START NEW WORKLOG</Text>
          </TouchableOpacity>
        </View>

        {/* Stats Grid */}
        <Text style={styles.sectionTitle}>Overview</Text>
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statIcon}>⏱️</Text>
            <Text style={styles.statNumber}>36.5</Text>
            <Text style={styles.statLabel}>Hours This Week</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statIcon}>📁</Text>
            <Text style={styles.statNumber}>6</Text>
            <Text style={styles.statLabel}>Active Projects</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statIcon}>✅</Text>
            <Text style={styles.statNumber}>24</Text>
            <Text style={styles.statLabel}>Tasks Closed</Text>
          </View>
        </View>

        {/* Recent Worklogs */}
        <View style={styles.recentHeader}>
          <Text style={styles.sectionTitle}>Recent Logs</Text>
          <TouchableOpacity onPress={() => Alert.alert('All Logs', 'Showing complete worklog list.')}>
            <Text style={styles.viewAllText}>View All</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.logsList}>
          <View style={styles.logCard}>
            <View style={styles.logHeader}>
              <Text style={styles.logProject}>Mobile App Design & UI</Text>
              <View style={styles.tagApproved}>
                <Text style={styles.tagApprovedText}>Completed</Text>
              </View>
            </View>
            <Text style={styles.logTask}>Implemented React Native Splash, Login & Register</Text>
            <Text style={styles.logMeta}>4.5 hrs • Today, 2:30 PM</Text>
          </View>

          <View style={styles.logCard}>
            <View style={styles.logHeader}>
              <Text style={styles.logProject}>Backend API Gateway</Text>
              <View style={styles.tagPending}>
                <Text style={styles.tagPendingText}>In Review</Text>
              </View>
            </View>
            <Text style={styles.logTask}>Setup JWT token verification & database schema</Text>
            <Text style={styles.logMeta}>3.0 hrs • Today, 11:00 AM</Text>
          </View>

          <View style={styles.logCard}>
            <View style={styles.logHeader}>
              <Text style={styles.logProject}>QA & Testing</Text>
              <View style={styles.tagApproved}>
                <Text style={styles.tagApprovedText}>Completed</Text>
              </View>
            </View>
            <Text style={styles.logTask}>Validation tests for email & 10-digit phone number</Text>
            <Text style={styles.logMeta}>2.0 hrs • Yesterday</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 20 : 16,
    paddingBottom: 40,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandTextCol: {
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  brandAccent: {
    color: colors.primary,
  },
  companyBadge: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  logoutButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
  },
  logoutText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '700',
  },
  welcomeCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    padding: 20,
    marginBottom: 24,
  },
  welcomeSubtitle: {
    fontSize: 13,
    color: '#B45309',
    fontWeight: '600',
  },
  welcomeName: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    marginVertical: 4,
  },
  welcomeDesc: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
    marginBottom: 16,
  },
  actionButton: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
    letterSpacing: 0.5,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    alignItems: 'center',
  },
  statIcon: {
    fontSize: 20,
    marginBottom: 4,
  },
  statNumber: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 10,
    color: '#64748B',
    textAlign: 'center',
    fontWeight: '600',
    marginTop: 2,
  },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  viewAllText: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '700',
  },
  logsList: {
    gap: 12,
  },
  logCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  logProject: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  tagApproved: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tagApprovedText: {
    color: '#16A34A',
    fontSize: 10,
    fontWeight: '700',
  },
  tagPending: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tagPendingText: {
    color: '#D97706',
    fontSize: 10,
    fontWeight: '700',
  },
  logTask: {
    fontSize: 12,
    color: '#475569',
    marginBottom: 6,
    lineHeight: 16,
  },
  logMeta: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '500',
  },
});

