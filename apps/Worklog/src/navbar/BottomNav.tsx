import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useNavigation, ScreenName } from '../navigation/NavigationContext';
import { TodayLogsDrawer } from './worklog/TodayLogsDrawer';
import { TodayAttendanceDrawer } from './company/todaysAttendance';
import { FilterCalendarIcon } from '../components/Icons';

interface BottomNavProps {
  currentScreen?: ScreenName;
  activeLog?: any;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentScreen = 'Worklog', activeLog }) => {
  const [logsDrawerOpen, setLogsDrawerOpen] = useState(false);
  const [attendanceDrawerOpen, setAttendanceDrawerOpen] = useState(false);

  return (
    <>
      <View style={styles.bottomBar}>
        {/* Today's Log Tab */}
        <TouchableOpacity
          style={styles.navTab}
          onPress={() => setLogsDrawerOpen(true)}
          activeOpacity={0.7}
        >
          <View style={styles.iconCircleEmerald}>
            <Text style={styles.iconTextEmerald}>⏱</Text>
            {Boolean(activeLog) && <View style={styles.badgeDotRed} />}
          </View>
          <Text style={styles.navLabelEmerald}>Today's Log</Text>
        </TouchableOpacity>

        {/* Today's Attendance Tab */}
        <TouchableOpacity
          style={styles.navTab}
          onPress={() => setAttendanceDrawerOpen(true)}
          activeOpacity={0.7}
        >
          <View style={styles.iconCircleAmber}>
            <FilterCalendarIcon size={16} color="#D97706" />
          </View>
          <Text style={styles.navLabelAmber}>Today's Attendance</Text>
        </TouchableOpacity>
      </View>

      {/* Drawers */}
      <TodayLogsDrawer
        open={logsDrawerOpen}
        onClose={() => setLogsDrawerOpen(false)}
        activeLog={activeLog}
      />

      <TodayAttendanceDrawer
        open={attendanceDrawerOpen}
        onClose={() => setAttendanceDrawerOpen(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  bottomBar: {
    height: 64,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 8,
    paddingHorizontal: 12,
  },
  navTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  iconCircleEmerald: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 3,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    position: 'relative',
  },
  iconTextEmerald: {
    fontSize: 14,
  },
  badgeDotRed: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#EF4444',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  navLabelEmerald: {
    fontSize: 10,
    fontWeight: '800',
    color: '#065F46',
    letterSpacing: 0.3,
  },
  homeCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 3,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  homeCircleActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  homeIconText: {
    fontSize: 16,
  },
  navLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  navLabelActive: {
    color: '#0F172A',
    fontWeight: '900',
  },
  iconCircleAmber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFBEB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 3,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  iconTextAmber: {
    fontSize: 14,
  },
  navLabelAmber: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400E',
    letterSpacing: 0.3,
  },
});

