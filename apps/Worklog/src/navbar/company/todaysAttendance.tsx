import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../../services/api';
import { useNavigation } from '../../navigation/NavigationContext';
import { FilterCalendarIcon } from '../../components/Icons';

const ATTENDANCE_STORAGE_KEY = '@worklog_active_attendance_session';
const ATTENDANCE_RECORDS_KEY = '@worklog_today_attendance_records';

interface TodayAttendanceDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const TodayAttendanceDrawer: React.FC<TodayAttendanceDrawerProps> = ({
  open,
  onClose,
}) => {
  const { currentUser } = useNavigation();
  const [loading, setLoading] = useState(false);
  const [records, setRecords] = useState<any[]>([]);
  const [tick, setTick] = useState(0);

  // Timer tick for live active session update
  useEffect(() => {
    let interval: any = null;
    if (open) {
      interval = setInterval(() => {
        setTick((t) => t + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      loadAttendance();
    }
  }, [open, currentUser]);

  // Robust 12-hour AM/PM formatter
  const formatTime = (val?: string | number | null): string => {
    if (!val || val === '--:--' || val === '—') return '--:--';
    const rawStr = String(val).trim();
    if (/^\d{1,2}:\d{2}(:\d{2})?\s*(AM|PM)$/i.test(rawStr)) {
      return rawStr.toUpperCase();
    }
    if (rawStr.includes('-') || rawStr.includes('T')) {
      const isoClean = rawStr.replace(' ', 'T');
      const d = new Date(isoClean);
      if (!isNaN(d.getTime())) {
        let h = d.getHours();
        const m = String(d.getMinutes()).padStart(2, '0');
        const ampm = h >= 12 ? 'PM' : 'AM';
        h = h % 12 || 12;
        return `${h}:${m} ${ampm}`;
      }
    }
    if (rawStr.includes(':')) {
      const parts = rawStr.split(':');
      let h = parseInt(parts[0], 10);
      const m = parts[1] ? parts[1].substring(0, 2).padStart(2, '0') : '00';
      if (!isNaN(h)) {
        const ampm = h >= 12 ? 'PM' : 'AM';
        h = h % 12 || 12;
        return `${h}:${m} ${ampm}`;
      }
    }
    return rawStr;
  };

  // Parse time to minutes from midnight
  const parseMins = (t?: string | null): number => {
    if (!t) return 0;
    const str = String(t).trim();
    if (str.includes('-') || str.includes('T')) {
      const d = new Date(str.replace(' ', 'T'));
      if (!isNaN(d.getTime())) return d.getHours() * 60 + d.getMinutes();
    }
    if (str.includes(':')) {
      const isPM = /pm/i.test(str);
      const isAM = /am/i.test(str);
      const clean = str.replace(/[^\d:]/g, '');
      const [hStr, mStr] = clean.split(':');
      let h = parseInt(hStr, 10);
      const m = parseInt(mStr || '0', 10);
      if (isPM && h < 12) h += 12;
      if (isAM && h === 12) h = 0;
      return h * 60 + m;
    }
    return 0;
  };

  const calculateRecordDuration = (inTime?: string | null, outTime?: string | null): string => {
    if (!inTime) return '--';
    if (!outTime) return 'Active';
    const sM = parseMins(inTime);
    const eM = parseMins(outTime);
    let diff = eM - sM;
    if (diff < 0) diff += 1440;
    const h = Math.floor(diff / 60);
    const m = diff % 60;
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  };

  const loadAttendance = async () => {
    setLoading(true);
    try {
      // 1. Fetch live today attendance records from server
      let serverList: any[] = [];
      let serverActive: any = null;
      try {
        const res = await api.getTodayAttendance({
          role: currentUser?.role || 'company',
          cid: currentUser?.cid,
          sid: currentUser?.sid,
        });

        if (res) {
          if (res.active_session) {
            serverActive = res.active_session;
          }
          const list = Array.isArray(res) ? res : (res.today_records || res.data || []);
          if (Array.isArray(list) && list.length > 0) {
            serverList = list;
          }
        }
      } catch (err) {
        console.warn('Backend attendance fetch error:', err);
      }

      // 2. If serverList is still empty, fallback to listAttendance
      if (serverList.length === 0) {
        try {
          const listRes = await api.listAttendance({
            role: currentUser?.role || 'company',
            cid: currentUser?.cid,
            sid: currentUser?.sid,
          });
          const list = Array.isArray(listRes) ? listRes : (listRes?.data || []);
          if (Array.isArray(list) && list.length > 0) {
            serverList = list;
          }
        } catch {}
      }

      // 3. Read local attendance records cache
      let localCachedRecords: any[] = [];
      try {
        const storedRecs = await AsyncStorage.getItem(ATTENDANCE_RECORDS_KEY);
        if (storedRecs) {
          localCachedRecords = JSON.parse(storedRecs);
        }
      } catch {}

      // 4. Check local active punch
      let localActiveItem: any = null;
      try {
        const stored = await AsyncStorage.getItem(ATTENDANCE_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          localActiveItem = {
            id: 'local_active',
            work_mode: parsed.workStatus || 'WFH',
            punch_in_time: parsed.punchInTime || formatTime(parsed.punchInTimestamp),
            punch_in_timestamp: parsed.punchInTimestamp,
            punch_out_time: null,
            duration: 'Active',
            description: parsed.description || 'Working',
          };
        }
      } catch {}

      // Normalize items
      const normalize = (item: any, idx: number) => ({
        id: item.id || item.attendance_id || idx + 1,
        mode: (item.work_mode || item.mode || 'WFH').toUpperCase(),
        punch_in_time: item.punch_in_time || item.in_time,
        punch_out_time: item.punch_out_time || item.out_time || null,
        duration: item.duration || (item.punch_out_time ? calculateRecordDuration(item.punch_in_time, item.punch_out_time) : 'Active'),
        note: item.description || item.note || item.start_desc || 'Working',
      });

      // Merge server and local list
      let combined: any[] = [];
      if (serverList.length > 0) {
        combined = serverList.map(normalize);
      } else if (localCachedRecords.length > 0) {
        combined = localCachedRecords.map(normalize);
      }

      // If active session exists, ensure it is at top
      const hasActiveInList = combined.some((r) => !r.punch_out_time);
      if (!hasActiveInList) {
        if (localActiveItem) {
          combined.unshift(normalize(localActiveItem, 0));
        } else if (serverActive) {
          combined.unshift(normalize(serverActive, 0));
        }
      }

      // Sort: active session FIRST, then remaining sessions
      combined.sort((a, b) => {
        const aActive = !a.punch_out_time ? 0 : 1;
        const bActive = !b.punch_out_time ? 0 : 1;
        return aActive - bActive;
      });

      setRecords(combined);

      // Keep local records cached
      if (combined.length > 0) {
        AsyncStorage.setItem(ATTENDANCE_RECORDS_KEY, JSON.stringify(combined)).catch(() => {});
      }
    } catch (e) {
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  // Calculate total duration across all sessions today
  const totalDurationMinutes = useMemo(() => {
    let totalMins = 0;
    records.forEach((rec) => {
      const isActive = !rec.punch_out_time;
      if (isActive && rec.punch_in_time) {
        const sM = parseMins(rec.punch_in_time);
        const now = new Date();
        const currentM = now.getHours() * 60 + now.getMinutes();
        let diff = currentM - sM;
        if (diff < 0) diff += 1440;
        totalMins += diff;
      } else if (rec.punch_in_time && rec.punch_out_time) {
        const sM = parseMins(rec.punch_in_time);
        const eM = parseMins(rec.punch_out_time);
        let diff = eM - sM;
        if (diff < 0) diff += 1440;
        totalMins += diff;
      }
    });
    return totalMins;
  }, [records, tick]);

  const formatTotalDuration = (mins: number) => {
    if (mins <= 0) return '0m';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  const activeCount = records.filter((r) => !r.punch_out_time).length;

  // Find earliest punch in of the day
  const validInRecords = records.filter((r) => r.punch_in_time);
  const firstIn = validInRecords.length > 0
    ? formatTime(validInRecords[validInRecords.length - 1].punch_in_time)
    : '--:--';

  // Get Mode Config for badges
  const getModeConfig = (modeStr?: string) => {
    const m = (modeStr || '').toUpperCase();
    if (m.includes('BREAK')) {
      return {
        icon: '☕',
        label: 'BREAK',
        chipStyle: styles.modeChipAmber,
        textStyle: styles.modeTextAmber,
      };
    }
    if (m.includes('OFFICE') && !m.includes('OUT')) {
      return {
        icon: '💻',
        label: 'IN OFFICE',
        chipStyle: styles.modeChipEmerald,
        textStyle: styles.modeTextEmerald,
      };
    }
    if (m.includes('OUT')) {
      return {
        icon: '🚪',
        label: 'OUT OF OFFICE',
        chipStyle: styles.modeChipRose,
        textStyle: styles.modeTextRose,
      };
    }
    return {
      icon: '🏠',
      label: m || 'WFH',
      chipStyle: styles.modeChipBlue,
      textStyle: styles.modeTextBlue,
    };
  };

  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />

        <View style={styles.drawerCard}>
          {/* Top Yellow Banner Header */}
          <View style={styles.yellowBanner}>
            <View style={styles.bannerLeft}>
              <View style={styles.iconCircle}>
                <FilterCalendarIcon size={16} color="#EA580C" />
              </View>
              <View>
                <View style={styles.titleRow}>
                  <Text style={styles.headerTitleBlack}>TODAY'S </Text>
                  <Text style={styles.headerTitleOrange}>ATTENDANCE</Text>
                </View>
                <Text style={styles.dateSubtitle}>
                  {new Date().toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </Text>
              </View>
            </View>

            <View style={styles.bannerRight}>
              <View style={styles.timerPill}>
                <Text style={styles.timerIcon}>⏱</Text>
                <Text style={styles.timerText}>{formatTotalDuration(totalDurationMinutes)}</Text>
              </View>
              <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.7}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 3 Metrics Cards (Matching Image 2: FIRST IN, SESSIONS, ACTIVE) */}
          <View style={styles.metricsRow}>
            <View style={styles.metricCard}>
              <Text style={styles.metricLabelFirstIn}>FIRST IN</Text>
              <Text style={styles.metricValue}>{firstIn}</Text>
            </View>

            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>SESSIONS</Text>
              <Text style={styles.metricValue}>{records.length}</Text>
            </View>

            <View style={styles.metricCard}>
              <Text style={styles.metricLabelActive}>ACTIVE</Text>
              <View style={activeCount > 0 ? styles.activeTagBadgeFilled : styles.idleTagBadgeOutline}>
                <Text style={activeCount > 0 ? styles.activeTagBadgeFilledText : styles.idleTagBadgeOutlineText}>
                  {activeCount > 0 ? 'ACTIVE' : 'IDLE'}
                </Text>
              </View>
            </View>
          </View>

          {/* Body Content */}
          <View style={styles.bodyWrapper}>
            {loading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator color="#F59E0B" size="small" />
                <Text style={styles.loadingText}>Loading attendance records...</Text>
              </View>
            ) : records.length === 0 ? (
              <View style={styles.centerBox}>
                <View style={styles.emptyCircle}>
                  <Text style={styles.emptyIcon}>☕</Text>
                </View>
                <Text style={styles.emptyTitle}>IDLE • NO ATTENDANCE</Text>
                <Text style={styles.emptySub}>No active punch right now. Punch in to log attendance.</Text>
              </View>
            ) : (
              <ScrollView
                style={styles.listScroll}
                contentContainerStyle={styles.scrollContentContainer}
                showsVerticalScrollIndicator={false}
              >
                {records.map((item, idx) => {
                  const isActive = !item.punch_out_time;
                  const modeCfg = getModeConfig(item.mode);
                  const durationStr = isActive ? 'Active' : (item.duration || calculateRecordDuration(item.punch_in_time, item.punch_out_time));

                  return (
                    <View key={item.id || idx} style={styles.activeWorkCard}>
                      {/* Top Header: Mode chip + Timer + COMPLETED / ACTIVE */}
                      <View style={styles.activeWorkHeader}>
                        <View style={modeCfg.chipStyle}>
                          <Text style={styles.worktypeChipIcon}>{modeCfg.icon}</Text>
                          <Text style={modeCfg.textStyle}>{modeCfg.label}</Text>
                        </View>

                        <View style={styles.headerRightGroup}>
                          <View style={styles.timerChip}>
                            <Text style={styles.timerChipIcon}>⏱</Text>
                            <Text style={styles.timerChipText}>{durationStr}</Text>
                          </View>
                          <View style={isActive ? styles.activePillOrange : styles.completedBadgeOutline}>
                            <Text style={isActive ? styles.activePillOrangeText : styles.completedBadgeOutlineText}>
                              {isActive ? 'ACTIVE' : 'COMPLETED'}
                            </Text>
                          </View>
                        </View>
                      </View>

                      {/* IN & OUT row on single line */}
                      <View style={styles.punchTimesInlineRow}>
                        {/* IN pill */}
                        <View style={styles.punchInBadgeSolid}>
                          <Text style={styles.punchBadgeSolidText}>IN</Text>
                        </View>
                        <Text style={styles.punchTimeDigit}>{formatTime(item.punch_in_time)}</Text>

                        {/* OUT pill: if active, show orange OUT + Active chip; if completed, show pink OUT + time */}
                        {isActive ? (
                          <>
                            <View style={[styles.punchOutBadgeOrange, { marginLeft: 14 }]}>
                              <Text style={styles.punchBadgeSolidText}>OUT</Text>
                            </View>
                            <View style={styles.outActivePill}>
                              <Text style={styles.outActivePillText}>Active</Text>
                            </View>
                          </>
                        ) : (
                          item.punch_out_time && (
                            <>
                              <View style={[styles.punchOutBadgeSolid, { marginLeft: 14 }]}>
                                <Text style={styles.punchBadgeSolidText}>OUT</Text>
                              </View>
                              <Text style={styles.punchTimeDigit}>{formatTime(item.punch_out_time)}</Text>
                            </>
                          )
                        )}
                      </View>

                      {/* Rounded Description Box with Green Left Border */}
                      <View style={styles.descCurvedBoxGreen}>
                        <Text style={styles.descBoxText}>{item.note || 'Working'}</Text>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  drawerCard: {
    backgroundColor: '#C7D9B7',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    minHeight: 280,
    overflow: 'hidden',
  },
  yellowBanner: {
    backgroundColor: '#FEF08A',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#FDE047',
  },
  bannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#FEF9C3',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#FDE047',
  },
  iconEmoji: {
    fontSize: 18,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitleBlack: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  headerTitleOrange: {
    fontSize: 15,
    fontWeight: '900',
    color: '#EA580C',
  },
  dateSubtitle: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
    marginTop: 1,
  },
  bannerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  closeBtnText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '700',
  },
  metricsRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 6,
    backgroundColor: '#C7D9B7',
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 6,
    paddingHorizontal: 6,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  metricLabelFirstIn: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  metricLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  metricLabelActive: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#EA580C',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  activeTagBadgeFilled: {
    backgroundColor: '#EA580C',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  activeTagBadgeFilledText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  idleTagBadgeOutline: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#0F172A',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 1.5,
  },
  idleTagBadgeOutlineText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 0.4,
  },
  bodyWrapper: {
    flex: 1,
    paddingHorizontal: 12,
    paddingBottom: 10,
    backgroundColor: '#C7D9B7',
  },
  listScroll: {
    flex: 1,
  },
  scrollContentContainer: {
    paddingBottom: 20,
    paddingTop: 4,
  },
  activeWorkCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FED7AA',
    padding: 9,
    marginBottom: 7,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  activeWorkHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  modeChipBlue: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    backgroundColor: '#EFF6FF',
  },
  modeTextBlue: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  modeChipAmber: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    backgroundColor: '#FEF3C7',
  },
  modeTextAmber: {
    fontSize: 10,
    fontWeight: '800',
    color: '#D97706',
  },
  modeChipEmerald: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    backgroundColor: '#ECFDF5',
  },
  modeTextEmerald: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
  },
  modeChipRose: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FECDD3',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    backgroundColor: '#FFE4E6',
  },
  modeTextRose: {
    fontSize: 10,
    fontWeight: '800',
    color: '#E11D48',
  },
  worktypeChipIcon: {
    fontSize: 10,
    marginRight: 3,
  },
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    marginRight: 5,
  },
  timerChipIcon: {
    fontSize: 10,
    marginRight: 2,
  },
  timerChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0F172A',
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 3,
    marginRight: 6,
  },
  timerIcon: {
    fontSize: 10,
    marginRight: 3,
  },
  timerText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#C2410C',
  },
  completedBadgeOutline: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  completedBadgeOutlineText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#059669',
    letterSpacing: 0.4,
  },
  punchTimesInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
  },
  punchInBadgeSolid: {
    backgroundColor: '#059669',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginRight: 6,
  },
  punchOutBadgeSolid: {
    backgroundColor: '#E11D48',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginRight: 6,
  },
  punchOutBadgeOrange: {
    backgroundColor: '#F97316',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginRight: 6,
  },
  outActivePill: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  outActivePillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#D97706',
  },
  activePillOrange: {
    backgroundColor: '#EA580C',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  activePillOrangeText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  punchBadgeSolidText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  punchTimeDigit: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  descCurvedBoxGreen: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#059669',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  descBoxText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  emptyCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyIcon: {
    fontSize: 26,
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#334155',
    letterSpacing: 0.5,
  },
  emptySub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },
});
