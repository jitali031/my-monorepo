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

const ACTIVE_LOG_STORAGE_KEY = '@worklog_active_log';
const TODAY_LOGS_STORAGE_KEY = '@worklog_today_logs';

interface TodayLogsDrawerProps {
  open: boolean;
  onClose: () => void;
  activeLog?: any;
}

export const TodayLogsDrawer: React.FC<TodayLogsDrawerProps> = ({ open, onClose, activeLog: propActiveLog }) => {
  const { activeLog: contextActiveLog, currentUser } = useNavigation();
  const [localActiveLog, setLocalActiveLog] = useState<any>(null);
  const currentActiveLog = propActiveLog || contextActiveLog || localActiveLog;

  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);

  // Live timer tick for active worklog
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
      loadLogs();
    }
  }, [open, currentActiveLog, currentUser]);

  const format12Hour = (val?: string | number | null): string => {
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

  const calculateDuration = (startTime?: string | null, endTime?: string | null): string => {
    if (!startTime) return '--';
    if (!endTime) return 'Active';
    const sM = parseMins(startTime);
    const eM = parseMins(endTime);
    let diff = eM - sM;
    if (diff < 0) diff += 1440;
    const h = Math.floor(diff / 60);
    const m = diff % 60;
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  };

  const getActiveElapsedMinutes = (): number => {
    if (!currentActiveLog) return 0;
    const startTimeStr = currentActiveLog.startTime || currentActiveLog.start_time;
    if (currentActiveLog.startTimestamp) {
      const diffMs = Math.max(0, Date.now() - currentActiveLog.startTimestamp);
      return Math.floor(diffMs / 60000);
    }
    if (startTimeStr) {
      const sM = parseMins(startTimeStr);
      const now = new Date();
      const cM = now.getHours() * 60 + now.getMinutes();
      let diff = cM - sM;
      if (diff < 0) diff += 1440;
      return diff;
    }
    return 0;
  };

  const activeElapsedStr = useMemo(() => {
    const mins = getActiveElapsedMinutes();
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  }, [currentActiveLog, tick]);

  const loadLogs = async () => {
    setLoading(true);
    try {
      // 1. Check local active log
      let localActive: any = null;
      try {
        const raw = await AsyncStorage.getItem(ACTIVE_LOG_STORAGE_KEY);
        if (raw) {
          localActive = JSON.parse(raw);
          setLocalActiveLog(localActive);
        }
      } catch (e) {}

      // 2. Fetch server logs (broad fetch to ensure user logs are returned)
      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      const todayISO = `${yyyy}-${mm}-${dd}`;
      const todayDMY = `${dd}-${mm}-${yyyy}`;

      let fetchedData: any[] = [];
      try {
        const data = await api.listWorklogs({ limit: 100 });
        const list = Array.isArray(data) ? data : ((data as any)?.data || []);
        if (Array.isArray(list) && list.length > 0) {
          fetchedData = list;
        }
      } catch (e) {
        console.warn('api.listWorklogs error:', e);
      }

      // 3. Read cached local completed worklogs
      let cachedLocalLogs: any[] = [];
      try {
        const localRaw = await AsyncStorage.getItem(TODAY_LOGS_STORAGE_KEY);
        if (localRaw) {
          cachedLocalLogs = JSON.parse(localRaw);
        }
      } catch (e) {}

      // 4. Merge server & local logs without duplicates
      const logMap = new Map<string, any>();

      // Put server logs
      fetchedData.forEach((item, idx) => {
        const key = String(item.wlid || item.id || `server_${idx}`);
        logMap.set(key, {
          wlid: item.wlid || item.id,
          worktype: item.worklog_type || item.worktype || 'General',
          startTime: item.start_time,
          endTime: item.end_time,
          startDescription: item.start_description || item.worklog || item.description || 'Start',
          stopDescription: item.stop_description || item.description,
          duration: item.duration || calculateDuration(item.start_time, item.end_time),
          date: item.start_date || item.created_at || todayISO,
        });
      });

      // Put local cached logs
      cachedLocalLogs.forEach((item, idx) => {
        const key = String(item.wlid || item.id || `local_${idx}`);
        if (!logMap.has(key)) {
          logMap.set(key, {
            wlid: item.wlid || item.id,
            worktype: item.worktype || item.worklog_type || 'General',
            startTime: item.startTime || item.start_time,
            endTime: item.endTime || item.end_time,
            startDescription: item.startDescription || item.start_description || item.worklog || 'Start',
            stopDescription: item.stopDescription || item.stop_description || item.description,
            duration: item.duration || calculateDuration(item.startTime || item.start_time, item.endTime || item.end_time),
            date: item.date || item.start_date || todayISO,
          });
        }
      });

      const combined = Array.from(logMap.values());

      // Filter for today's logs or active logs
      const filtered = combined.filter((item) => {
        if (!item.endTime) return true;
        const dStr = String(item.date || '');
        return (
          dStr.includes(todayISO) ||
          dStr.includes(todayDMY) ||
          dStr.startsWith(todayISO) ||
          dStr.startsWith(todayDMY)
        );
      });

      // Sort: active FIRST, then completed
      const displayLogs = (filtered.length > 0 ? filtered : combined.slice(0, 10)).sort((a, b) => {
        const aActive = !a.endTime ? 0 : 1;
        const bActive = !b.endTime ? 0 : 1;
        return aActive - bActive;
      });

      setLogs(displayLogs);
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  // Calculate total tracked duration for today (sum of completed + active)
  const totalTrackedMinutes = useMemo(() => {
    let total = 0;
    logs.forEach((item) => {
      if (item.startTime && item.endTime) {
        const sM = parseMins(item.startTime);
        const eM = parseMins(item.endTime);
        let diff = eM - sM;
        if (diff < 0) diff += 1440;
        total += diff;
      }
    });
    if (currentActiveLog) {
      total += getActiveElapsedMinutes();
    }
    return total;
  }, [logs, currentActiveLog, tick]);

  const formatTotalDuration = (mins: number) => {
    if (mins <= 0) return '0m';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  const hasActiveLog = Boolean(currentActiveLog) || logs.some((l) => !l.endTime);
  const totalEntries = (currentActiveLog && !logs.some(l => !l.endTime) ? 1 : 0) + logs.length;
  const completedCount = logs.filter((l) => Boolean(l.endTime)).length;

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
                <Text style={styles.iconEmoji}>🕒</Text>
              </View>
              <View>
                <View style={styles.titleRow}>
                  <Text style={styles.headerTitleBlack}>TODAY'S </Text>
                  <Text style={styles.headerTitleOrange}>WORKLOGS</Text>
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
                <Text style={styles.timerText}>{formatTotalDuration(totalTrackedMinutes)}</Text>
              </View>
              <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.7}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 3 Metrics Cards (ENTRIES, LOGGED, ACTIVE) */}
          <View style={styles.metricsRow}>
            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>ENTRIES</Text>
              <Text style={styles.metricValue}>{totalEntries}</Text>
            </View>

            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>LOGGED</Text>
              <Text style={styles.metricValueLogged}>{completedCount} Done</Text>
            </View>

            <View style={styles.metricCard}>
              <Text style={styles.metricLabelActive}>ACTIVE</Text>
              <View style={hasActiveLog ? styles.activeTagBadgeFilled : styles.idleTagBadgeOutline}>
                <Text style={hasActiveLog ? styles.activeTagBadgeFilledText : styles.idleTagBadgeOutlineText}>
                  {hasActiveLog ? 'ACTIVE' : 'IDLE'}
                </Text>
              </View>
            </View>
          </View>

          {/* Body Content */}
          <View style={styles.bodyWrapper}>
            {loading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator color="#F59E0B" size="small" />
                <Text style={styles.loadingText}>Loading today's logs...</Text>
              </View>
            ) : totalEntries === 0 ? (
              <View style={styles.centerBox}>
                <View style={styles.emptyCircle}>
                  <Text style={styles.emptyIcon}>☕</Text>
                </View>
                <Text style={styles.emptyTitle}>IDLE • NO WORKLOGS</Text>
                <Text style={styles.emptySub}>No active work right now. Start work to log your progress.</Text>
              </View>
            ) : (
              <ScrollView
                style={styles.listScroll}
                contentContainerStyle={styles.scrollContentContainer}
                showsVerticalScrollIndicator={false}
              >
                {/* ACTIVE RUNNING LOG CARD (if not already in logs list) */}
                {currentActiveLog && !logs.some(l => !l.endTime) && (
                  <View style={styles.activeWorkCard}>
                    <View style={styles.activeWorkHeader}>
                      <View style={styles.worktypeChip}>
                        <Text style={styles.worktypeChipIcon}>🏷</Text>
                        <Text style={styles.worktypeChipText}>
                          {currentActiveLog.worktype?.toUpperCase() || 'GENERAL'}
                        </Text>
                      </View>

                      <View style={styles.headerRightGroup}>
                        <View style={styles.timerChip}>
                          <Text style={styles.timerChipIcon}>⏱</Text>
                          <Text style={styles.timerChipText}>{activeElapsedStr}</Text>
                        </View>
                        <View style={styles.activePillOrange}>
                          <Text style={styles.activePillOrangeText}>ACTIVE</Text>
                        </View>
                      </View>
                    </View>

                    {/* START Time Row */}
                    <View style={styles.timeSectionBlock}>
                      <View style={styles.timeBadgeRow}>
                        <View style={styles.startBadgeSolidGreen}>
                          <Text style={styles.startBadgeSolidGreenText}>START</Text>
                        </View>
                        <Text style={styles.timeDigitText}>
                          {format12Hour(currentActiveLog.startTime)}
                        </Text>
                      </View>
                      <View style={styles.descCurvedBoxGreen}>
                        <Text style={styles.descBoxText}>
                          {currentActiveLog.startDescription || 'Start'}
                        </Text>
                      </View>
                    </View>

                    {/* Active STOP Row */}
                    <View style={[styles.timeSectionBlock, { marginTop: 8 }]}>
                      <View style={styles.timeBadgeRow}>
                        <View style={styles.stopBadgeOrange}>
                          <Text style={styles.stopBadgeSolidRoseText}>STOP</Text>
                        </View>
                        <View style={styles.outActivePill}>
                          <Text style={styles.outActivePillText}>Active</Text>
                        </View>
                      </View>
                    </View>
                  </View>
                )}

                {/* TODAY LOGS LIST */}
                {logs.map((item, idx) => {
                  const isActive = !item.endTime;
                  const durationStr = isActive ? activeElapsedStr : (item.duration || calculateDuration(item.startTime, item.endTime));

                  return (
                    <View key={item.wlid || idx} style={styles.activeWorkCard}>
                      <View style={styles.activeWorkHeader}>
                        <View style={styles.worktypeChip}>
                          <Text style={styles.worktypeChipIcon}>🏷</Text>
                          <Text style={styles.worktypeChipText}>
                            {item.worktype?.toUpperCase() || 'DEVELOPMENT'}
                          </Text>
                        </View>

                        <View style={styles.headerRightGroup}>
                          <View style={styles.timerChip}>
                            <Text style={styles.timerChipIcon}>⏱</Text>
                            <Text style={styles.timerChipText}>{durationStr}</Text>
                          </View>
                          <View style={isActive ? styles.activePillOrange : styles.doneBadgeOutline}>
                            <Text style={isActive ? styles.activePillOrangeText : styles.doneBadgeOutlineText}>
                              {isActive ? 'ACTIVE' : 'DONE'}
                            </Text>
                          </View>
                        </View>
                      </View>

                      {/* START Block */}
                      <View style={styles.timeSectionBlock}>
                        <View style={styles.timeBadgeRow}>
                          <View style={styles.startBadgeSolidGreen}>
                            <Text style={styles.startBadgeSolidGreenText}>START</Text>
                          </View>
                          <Text style={styles.timeDigitText}>
                            {format12Hour(item.startTime)}
                          </Text>
                        </View>
                        <View style={styles.descCurvedBoxGreen}>
                          <Text style={styles.descBoxText}>
                            {item.startDescription || 'Start'}
                          </Text>
                        </View>
                      </View>

                      {/* STOP Block */}
                      {isActive ? (
                        <View style={[styles.timeSectionBlock, { marginTop: 8 }]}>
                          <View style={styles.timeBadgeRow}>
                            <View style={styles.stopBadgeOrange}>
                              <Text style={styles.stopBadgeSolidRoseText}>STOP</Text>
                            </View>
                            <View style={styles.outActivePill}>
                              <Text style={styles.outActivePillText}>Active</Text>
                            </View>
                          </View>
                        </View>
                      ) : (
                        <View style={[styles.timeSectionBlock, { marginTop: 8 }]}>
                          <View style={styles.timeBadgeRow}>
                            <View style={styles.stopBadgeSolidRose}>
                              <Text style={styles.stopBadgeSolidRoseText}>STOP</Text>
                            </View>
                            <Text style={styles.timeDigitText}>
                              {format12Hour(item.endTime)}
                            </Text>
                          </View>
                          <View style={styles.descCurvedBoxRose}>
                            <Text style={item.stopDescription ? styles.descBoxText : styles.descBoxMutedText}>
                              {item.stopDescription || 'No stop remarks provided'}
                            </Text>
                          </View>
                        </View>
                      )}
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
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    minHeight: 300,
    overflow: 'hidden',
  },
  yellowBanner: {
    backgroundColor: '#FEF08A',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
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
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#FDE047',
  },
  iconEmoji: {
    fontSize: 16,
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
    borderRadius: 10,
    paddingVertical: 5,
    paddingHorizontal: 6,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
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
  metricValueLogged: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#059669',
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
  worktypeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    backgroundColor: '#FFFBEB',
  },
  worktypeChipIcon: {
    fontSize: 10,
    marginRight: 3,
  },
  worktypeChipText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#B45309',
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
  doneBadgeOutline: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  doneBadgeOutlineText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#059669',
    letterSpacing: 0.4,
  },
  timeSectionBlock: {
    marginBottom: 3,
  },
  timeBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  startBadgeSolidGreen: {
    backgroundColor: '#059669',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginRight: 6,
  },
  startBadgeSolidGreenText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  stopBadgeSolidRose: {
    backgroundColor: '#E11D48',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginRight: 6,
  },
  stopBadgeOrange: {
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
  stopBadgeSolidRoseText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  timeDigitText: {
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
  descCurvedBoxRose: {
    backgroundColor: '#FFF1F2',
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#E11D48',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#FFE4E6',
  },
  descBoxText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  descBoxMutedText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94A3B8',
    fontStyle: 'italic',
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
