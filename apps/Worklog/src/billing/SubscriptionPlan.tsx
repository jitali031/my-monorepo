import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Switch,
  Alert,
} from 'react-native';
import { DotGridBackground } from '../components/DotGridBackground';
import { CompanyNavbar } from '../navbar/company/company';
import { StaffNavbar } from '../navbar/staff/staff';
import { AppFooter } from '../components/AppFooter';
import { useNavigation } from '../navigation/NavigationContext';

export const SubscriptionPlanScreen: React.FC = () => {
  const { currentUser, navigate } = useNavigation();
  const [isAnnual, setIsAnnual] = useState(true);

  const handleSelectPlan = (planName: string) => {
    Alert.alert(
      'Plan Selected',
      `You selected the ${planName} plan. Would you like to proceed to Subscription Settings?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Proceed',
          onPress: () => navigate('Invoices'),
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
        {/* Active Plan Pill Badge */}
        <View style={styles.topBadgeRow}>
          <View style={styles.activePlanBadge}>
            <Text style={styles.activePlanStar}>✦</Text>
            <Text style={styles.activePlanText}>CURRENT ACTIVE PLAN: FREE</Text>
          </View>
        </View>

        {/* Big Heading */}
        <View style={styles.titleSection}>
          <Text style={styles.mainTitle}>
            <Text style={styles.titleBlack}>CHOOSE </Text>
            <Text style={styles.titleOrange}>YOUR PLAN</Text>
          </Text>
        </View>

        {/* Billing Toggle (Monthly vs Annually) */}
        <View style={styles.billingToggleRow}>
          <Text style={[styles.toggleLabel, !isAnnual && styles.toggleLabelActive]}>
            MONTHLY
          </Text>

          <Switch
            value={isAnnual}
            onValueChange={setIsAnnual}
            trackColor={{ false: '#E2E8F0', true: '#EA580C' }}
            thumbColor="#FFFFFF"
            style={styles.switchControl}
          />

          <Text style={[styles.toggleLabel, isAnnual && styles.toggleLabelActive]}>
            ANNUALLY
          </Text>

          <View style={styles.discountPill}>
            <Text style={styles.discountPillText}>2 MONTHS FREE</Text>
          </View>
        </View>

        {/* Pricing Cards Container */}
        <View style={styles.plansContainer}>
          {/* FREE PLAN CARD */}
          <View style={styles.planCard}>
            <Text style={styles.planName}>FREE</Text>

            <View style={styles.priceRow}>
              <Text style={styles.priceAmount}>₹0</Text>
              <Text style={styles.pricePeriod}> / FOREVER</Text>
            </View>

            <Text style={styles.planDescription}>
              Perfect for small teams getting started with basic worklog tracking.
            </Text>

            <View style={styles.featuresList}>
              <View style={styles.featureItem}>
                <Text style={styles.featureCheck}>✓</Text>
                <Text style={styles.featureText}>Up to 5 Staff Members (1 Admin + 4 Staff)</Text>
              </View>

              <View style={styles.featureItem}>
                <Text style={styles.featureCheck}>✓</Text>
                <Text style={styles.featureText}>Up to 5 Worklog Types</Text>
              </View>

              <View style={styles.featureItem}>
                <Text style={styles.featureCheck}>✓</Text>
                <Text style={styles.featureText}>90-Day History Access</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.freePlanButton}
              onPress={() => handleSelectPlan('FREE')}
              activeOpacity={0.8}
            >
              <Text style={styles.freePlanButtonText}>START 14-DAY FREE TRIAL</Text>
            </TouchableOpacity>
          </View>

          {/* BASIC / PRO PLAN CARD (POPULAR) */}
          <View style={[styles.planCard, styles.popularCard]}>
            {/* Most Popular Floating Tag */}
            <View style={styles.popularTag}>
              <Text style={styles.popularTagStar}>✦</Text>
              <Text style={styles.popularTagText}>MOST POPULAR</Text>
            </View>

            <Text style={[styles.planName, { color: '#EA580C' }]}>BASIC</Text>

            <View style={styles.priceRow}>
              <Text style={styles.priceAmount}>{isAnnual ? '₹990' : '₹99'}</Text>
              <Text style={styles.pricePeriod}>{isAnnual ? ' /YR' : ' /MO'}</Text>

              {isAnnual && (
                <View style={styles.inlinePromoBadge}>
                  <Text style={styles.inlinePromoText}>2 MONTHS FREE</Text>
                </View>
              )}
            </View>

            <Text style={styles.planDescription}>
              Advanced tracking and reporting for growing businesses.
            </Text>

            <View style={styles.featuresList}>
              <View style={styles.featureItem}>
                <Text style={[styles.featureCheck, { color: '#EA580C' }]}>✓</Text>
                <Text style={styles.featureText}>Up to 25 Staff Members</Text>
              </View>

              <View style={styles.featureItem}>
                <Text style={[styles.featureCheck, { color: '#EA580C' }]}>✓</Text>
                <Text style={styles.featureText}>Up to 25 Worklog Types</Text>
              </View>

              <View style={styles.featureItem}>
                <Text style={[styles.featureCheck, { color: '#EA580C' }]}>✓</Text>
                <Text style={styles.featureText}>365-Day History Access</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.subscribeButton}
              onPress={() => handleSelectPlan('BASIC')}
              activeOpacity={0.8}
            >
              <Text style={styles.subscribeButtonText}>SUBSCRIBE NOW</Text>
            </TouchableOpacity>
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
  topBadgeRow: {
    alignItems: 'center',
    marginBottom: 8,
  },
  activePlanBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    gap: 6,
  },
  activePlanStar: {
    fontSize: 10,
    color: '#059669',
  },
  activePlanText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.6,
  },
  titleSection: {
    alignItems: 'center',
    marginBottom: 12,
  },
  mainTitle: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  titleBlack: {
    color: '#0F172A',
  },
  titleOrange: {
    color: '#EA580C',
  },
  billingToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 20,
  },
  toggleLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  toggleLabelActive: {
    color: '#0F172A',
  },
  switchControl: {
    transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }],
  },
  discountPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  discountPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#D97706',
    letterSpacing: 0.4,
  },

  /* Plans cards layout */
  plansContainer: {
    gap: 16,
    marginBottom: 16,
  },
  planCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    position: 'relative',
  },
  popularCard: {
    borderColor: '#FDBA74',
    borderWidth: 1.5,
  },
  popularTag: {
    position: 'absolute',
    top: -12,
    right: 20,
    backgroundColor: '#EA580C',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    shadowColor: '#EA580C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  popularTagStar: {
    fontSize: 9,
    color: '#FFFFFF',
  },
  popularTagText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  planName: {
    fontSize: 12,
    fontWeight: '900',
    color: '#059669',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 8,
  },
  priceAmount: {
    fontSize: 32,
    fontWeight: '900',
    color: '#0F172A',
  },
  pricePeriod: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  inlinePromoBadge: {
    marginLeft: 8,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  inlinePromoText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#059669',
  },
  planDescription: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 16,
  },
  featuresList: {
    gap: 10,
    marginBottom: 20,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  featureCheck: {
    fontSize: 12,
    fontWeight: '900',
    color: '#10B981',
  },
  featureText: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '600',
    flex: 1,
  },
  freePlanButton: {
    backgroundColor: '#ECFDF5',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  freePlanButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#047857',
    letterSpacing: 0.5,
  },
  subscribeButton: {
    backgroundColor: '#EA580C',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    shadowColor: '#EA580C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  subscribeButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
});
