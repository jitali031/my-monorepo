import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Alert,
} from 'react-native';
import { DotGridBackground } from '../components/DotGridBackground';
import { CompanyNavbar } from '../navbar/company/company';
import { StaffNavbar } from '../navbar/staff/staff';
import { AppFooter } from '../components/AppFooter';
import { FilterCalendarIcon } from '../components/Icons';
import { useNavigation } from '../navigation/NavigationContext';

export const InvoicesScreen: React.FC = () => {
  const { currentUser, navigate } = useNavigation();

  const handleCancelSubscription = () => {
    Alert.alert(
      'Cancel Subscription',
      'Are you sure you want to cancel your current subscription?',
      [
        { text: 'No, Keep Plan', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: () => Alert.alert('Updated', 'Subscription cancellation request received.'),
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <DotGridBackground dotColor="#84CC16" spacing={24} />

      {currentUser?.role === 'staff' ? <StaffNavbar /> : <CompanyNavbar />}

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header Title Section */}
        <View style={styles.headerTitleRow}>
          <View>
            <Text style={styles.mainHeading}>
              <Text style={styles.headingBlack}>SUBSCRIPTION </Text>
              <Text style={styles.headingOrange}>SETTINGS</Text>
            </Text>
            <Text style={styles.subHeadingText}>
              MANAGE YOUR BILLING, PLAN TIER, AND INVOICES
            </Text>
          </View>

          {/* Top Right Action Buttons */}
          <View style={styles.headerActionsRow}>
            <TouchableOpacity style={styles.refreshBtn} activeOpacity={0.7}>
              <Text style={styles.refreshIcon}>↻</Text>
              <Text style={styles.refreshText}>Refresh</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.explorePlansBtn}
              onPress={() => navigate('SubscriptionPlan')}
              activeOpacity={0.8}
            >
              <Text style={styles.explorePlansIcon}>👑</Text>
              <Text style={styles.explorePlansText}>EXPLORE PLANS</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 1. Main Active Subscription Card */}
        <View style={styles.activeSubscriptionCard}>
          {/* Card Top: Status & Price */}
          <View style={styles.cardTopRow}>
            <View>
              <View style={styles.statusPill}>
                <View style={styles.statusDot} />
                <Text style={styles.statusPillText}>ACTIVE SUBSCRIPTION</Text>
              </View>
              <Text style={styles.planTitleBig}>FREE</Text>
            </View>

            <View style={styles.priceCol}>
              <View style={styles.priceRow}>
                <Text style={styles.priceAmount}>₹0</Text>
                <Text style={styles.pricePeriod}>/FOREVER</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <FilterCalendarIcon size={10} color="#059669" />
                <Text style={styles.lifetimeText}>LIFETIME ACCESS</Text>
              </View>
            </View>
          </View>

          {/* Quota & Security Mini Cards */}
          <View style={styles.quotaCardsRow}>
            {/* Staff Quota */}
            <View style={styles.quotaCard}>
              <View style={styles.quotaHeader}>
                <Text style={styles.quotaLabel}>STAFF QUOTA</Text>
                <Text style={styles.quotaIcon}>👥</Text>
              </View>
              <Text style={styles.quotaValue}>
                5 <Text style={styles.quotaTotal}>/ 5</Text>
              </Text>
              <View style={styles.quotaTrack}>
                <View style={[styles.quotaFill, { width: '100%', backgroundColor: '#D97706' }]} />
              </View>
            </View>

            {/* Work Types */}
            <View style={styles.quotaCard}>
              <View style={styles.quotaHeader}>
                <Text style={styles.quotaLabel}>WORK TYPES</Text>
                <Text style={styles.quotaIcon}>📑</Text>
              </View>
              <Text style={styles.quotaValue}>
                1 <Text style={styles.quotaTotal}>/ 5</Text>
              </Text>
              <View style={styles.quotaTrack}>
                <View style={[styles.quotaFill, { width: '20%', backgroundColor: '#D97706' }]} />
              </View>
            </View>

            {/* Security */}
            <View style={styles.quotaCard}>
              <View style={styles.quotaHeader}>
                <Text style={styles.quotaLabel}>SECURITY</Text>
                <Text style={styles.quotaIconGreen}>🛡</Text>
              </View>
              <Text style={styles.securityTitle}>Razorpay Gateway</Text>
              <Text style={styles.securitySub}>256-Bit SSL Encrypted</Text>
            </View>
          </View>

          {/* Action Buttons: Upgrade vs Cancel */}
          <View style={styles.actionButtonsRow}>
            <TouchableOpacity
              style={styles.upgradeButton}
              onPress={() => navigate('SubscriptionPlan')}
              activeOpacity={0.8}
            >
              <Text style={styles.upgradeButtonText}>↗ UPGRADE OR CHANGE PLAN</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleCancelSubscription}
              activeOpacity={0.8}
            >
              <Text style={styles.cancelButtonText}>CANCEL SUBSCRIPTION</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 2. Billing History & Invoices Card */}
        <View style={styles.billingHistoryCard}>
          <View style={styles.historyHeaderRow}>
            <View style={styles.historyTitleWrap}>
              <Text style={styles.historyHeaderIcon}>📄</Text>
              <Text style={styles.historyHeaderText}>BILLING HISTORY</Text>
            </View>
            <Text style={styles.invoicesCountText}>0 INVOICES</Text>
          </View>

          {/* Empty Invoices State matching Image 2 */}
          <View style={styles.emptyInvoicesContainer}>
            <View style={styles.invoiceDocCircle}>
              <Text style={styles.invoiceDocIcon}>📄</Text>
            </View>
            <Text style={styles.emptyTitle}>No Billing History</Text>
            <Text style={styles.emptySubtitle}>
              Your invoices will appear here after payments.
            </Text>
          </View>
        </View>

        <AppFooter />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FEF9C3',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  headerTitleRow: {
    marginBottom: 16,
  },
  mainHeading: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  headingBlack: {
    color: '#0F172A',
  },
  headingOrange: {
    color: '#EA580C',
  },
  subHeadingText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    marginTop: 2,
    letterSpacing: 0.6,
  },
  headerActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  refreshIcon: {
    fontSize: 12,
    color: '#64748B',
  },
  refreshText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#334155',
  },
  explorePlansBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EA580C',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    gap: 4,
    shadowColor: '#EA580C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 2,
  },
  explorePlansIcon: {
    fontSize: 11,
  },
  explorePlansText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },

  /* Active Subscription Card */
  activeSubscriptionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 16,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  statusPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.5,
  },
  planTitleBig: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0F172A',
  },
  priceCol: {
    alignItems: 'flex-end',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  priceAmount: {
    fontSize: 22,
    fontWeight: '900',
    color: '#D97706',
  },
  pricePeriod: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
  },
  lifetimeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#D97706',
    marginTop: 2,
  },

  /* Quota Cards */
  quotaCardsRow: {
    gap: 8,
    marginBottom: 16,
  },
  quotaCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quotaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  quotaLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  quotaIcon: {
    fontSize: 10,
  },
  quotaIconGreen: {
    fontSize: 10,
    color: '#10B981',
  },
  quotaValue: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 6,
  },
  quotaTotal: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  quotaTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  quotaFill: {
    height: '100%',
  },
  securityTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F172A',
  },
  securitySub: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
  },

  /* Action Buttons */
  actionButtonsRow: {
    gap: 8,
  },
  upgradeButton: {
    backgroundColor: '#EA580C',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    shadowColor: '#EA580C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  upgradeButtonText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  cancelButton: {
    backgroundColor: '#FFF1F2',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  cancelButtonText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#BE123C',
    letterSpacing: 0.5,
  },

  /* Billing History Card */
  billingHistoryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 20,
  },
  historyHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 14,
  },
  historyTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  historyHeaderIcon: {
    fontSize: 12,
  },
  historyHeaderText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
    letterSpacing: 0.5,
  },
  invoicesCountText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
  },
  emptyInvoicesContainer: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  invoiceDocCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  invoiceDocIcon: {
    fontSize: 20,
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
  },
});
