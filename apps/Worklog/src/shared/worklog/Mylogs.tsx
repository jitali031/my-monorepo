import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  Modal,
  StatusBar,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from '../../theme/colors';
import { useNavigation } from '../../navigation/NavigationContext';
import { api } from '../../services/api';
import { BackArrowIcon, BizWorklogLogo, FilterCalendarIcon, FilterResetIcon } from '../../components/Icons';
import { DotGridBackground } from '../../components/DotGridBackground';
import { BottomNav } from '../../navbar/BottomNav';
import { AppFooter } from '../../components/AppFooter';
import { DateRangePickerModal } from '../../components/DateRangePickerModal';

export interface LogEntry {
  wlid: number | string;
  worklog_type: string;
  worklog: string;
  start_time: string;
  end_time?: string;
  start_date: string;
  start_description?: string;
  stop_description?: string;
  created_at?: string;
}

const SAMPLE_LOGS: LogEntry[] = [
  {
    wlid: 1,
    worklog_type: 'DEVELOPMENT',
    worklog: 'Working on mobile responsive layout and navigation adjustments',
    start_time: '13:04',
    end_time: '14:00',
    start_date: '2026-11-23',
    start_description: 'Working on mobile responsive layout and navigation adjustments',
    stop_description: 'Completed top bar adjustments and responsive layout',
  },
  {
    wlid: 2,
    worklog_type: 'BULU OFFICE',
    worklog: 'Lunch break and daily standup meeting',
    start_time: '12:30',
    end_time: '13:03',
    start_date: '2026-11-23',
    start_description: 'Lunch break and daily standup meeting',
    stop_description: 'Resumed sprint tasks',
  },
  {
    wlid: 3,
    worklog_type: 'DEVELOPMENT',
    worklog: 'Start morning sprint planning and code review',
    start_time: '09:32',
    end_time: '12:30',
    start_date: '2026-11-23',
    start_description: 'Start morning sprint planning and code review',
    stop_description: 'Finished reviewing pull requests',
  },
  {
    wlid: 4,
    worklog_type: 'BACKEND',
    worklog: 'API optimization and query indexing for attendance records',
    start_time: '13:02',
    end_time: '18:54',
    start_date: '2026-11-21',
    start_description: 'API optimization and query indexing for attendance records',
    stop_description: 'Deployed updated indexes to staging',
  },
  {
    wlid: 5,
    worklog_type: 'BULU OFFICE',
    worklog: 'Lunch break',
    start_time: '12:31',
    end_time: '13:02',
    start_date: '2026-11-21',
    start_description: 'Lunch break',
    stop_description: 'Back to development',
  },
  {
    wlid: 6,
    worklog_type: 'FRONTEND',
    worklog: 'UI bug fixes and cross-device testing',
    start_time: '09:30',
    end_time: '12:31',
    start_date: '2026-11-21',
    start_description: 'UI bug fixes and cross-device testing',
    stop_description: 'All layout issues resolved',
  },
  {
    wlid: 7,
    worklog_type: 'DEVELOPMENT',
    worklog: 'Regular worklog and sprint backlog grooming',
    start_time: '09:30',
    end_time: '18:30',
    start_date: '2026-11-20',
    start_description: 'Regular worklog and sprint backlog grooming',
    stop_description: 'Sprint planning finalized',
  },
];

const normalizeLogItem = (item: any, idx: number): LogEntry => {
  let rawDate = item.start_date || item.date || item.log_date || (item.created_at ? String(item.created_at).split('T')[0] : '');
  if (!rawDate) {
    const now = new Date();
    rawDate = now.toISOString().split('T')[0];
  }
  let dateKey = String(rawDate).trim();
  if (dateKey.includes(' ')) dateKey = dateKey.split(' ')[0];
  if (/^\d{2}-\d{2}-\d{4}$/.test(dateKey)) {
    const [d, m, y] = dateKey.split('-');
    dateKey = `${y}-${m}-${d}`;
  }

  return {
    wlid: item.wlid || item.id || `log-${idx + 1}`,
    worklog_type: (item.worklog_type || item.worktype || item.work_type || 'BULU OFFICE').toUpperCase(),
    worklog: item.worklog || item.start_description || item.description || item.note || 'Worklog entry',
    start_time: item.start_time || item.startTime || '',
    end_time: item.end_time || item.endTime || undefined,
    start_date: dateKey,
    start_description: item.start_description || item.worklog || item.description || 'Start',
    stop_description: item.stop_description || item.description || undefined,
    created_at: item.created_at || dateKey,
  };
};

export const MylogsScreen: React.FC = () => {
  const { goBack } = useNavigation();

  // 7-day default range calculation
  const getInitialDates = () => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 6); // 7 days total including today

    const formatYMD = (d: Date) => d.toISOString().split('T')[0];
    const formatDMY = (d: Date) => {
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      return `${dd}-${mm}-${yyyy}`;
    };

    return {
      startYMD: formatYMD(start),
      endYMD: formatYMD(end),
      startDMY: formatDMY(start),
      endDMY: formatDMY(end),
    };
  };

  const initialDates = getInitialDates();

  const [logs, setLogs] = useState<LogEntry[]>(SAMPLE_LOGS);
  const [loading, setLoading] = useState(false);
  const [selectedType, setSelectedType] = useState('All Types');
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);
  const [startDateStr, setStartDateStr] = useState(initialDates.startDMY);
  const [endDateStr, setEndDateStr] = useState(initialDates.endDMY);
  const [showDateModal, setShowDateModal] = useState(false);

  // Map of dates (YYYY-MM-DD) to count of logs
  const [loggedDateCountMap, setLoggedDateCountMap] = useState<{ [date: string]: number }>({});

  // Parse DD-MM-YYYY to YYYY-MM-DD safely
  const toYMD = (dmy: string) => {
    const parts = dmy.split('-');
    if (parts.length === 3) {
      if (parts[0].length === 4) return dmy; // Already YYYY-MM-DD
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    return dmy;
  };

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const startYMD = toYMD(startDateStr);
      const endYMD = toYMD(endDateStr);

      // 1. Fetch live server logs
      let serverLogs: any[] = [];
      try {
        const data = await api.listWorklogs({
          startDate: startYMD,
          endDate: endYMD,
          limit: 100,
        });
        if (Array.isArray(data) && data.length > 0) {
          serverLogs = data;
        } else {
          // Broad fetch if date-filtered returned empty
          const broad = await api.listWorklogs({ limit: 100 });
          if (Array.isArray(broad) && broad.length > 0) {
            serverLogs = broad;
          }
        }
      } catch (e) {
        console.warn('api.listWorklogs fetch error:', e);
      }

      // 2. Read local cached completed logs
      let localLogs: any[] = [];
      try {
        const localRaw = await AsyncStorage.getItem('@worklog_today_logs');
        if (localRaw) {
          const parsed = JSON.parse(localRaw);
          if (Array.isArray(parsed)) localLogs = parsed;
        }
      } catch {}

      // 3. Read active log if running
      let activeItem: any = null;
      try {
        const activeRaw = await AsyncStorage.getItem('@worklog_active_log');
        if (activeRaw) {
          activeItem = JSON.parse(activeRaw);
        }
      } catch {}

      // 4. Merge server & local logs with deduplication
      const map = new Map<string, LogEntry>();
      serverLogs.forEach((item, idx) => {
        const norm = normalizeLogItem(item, idx);
        map.set(String(norm.wlid), norm);
      });

      localLogs.forEach((item, idx) => {
        const norm = normalizeLogItem(item, idx);
        const key = String(norm.wlid);
        if (!map.has(key)) {
          map.set(key, norm);
        }
      });

      if (activeItem) {
        const now = new Date();
        const activeNorm: LogEntry = {
          wlid: activeItem.id || 'active-live-log',
          worklog_type: (activeItem.worktype || 'BULU OFFICE').toUpperCase(),
          worklog: activeItem.startDescription || 'Active work in progress',
          start_time: activeItem.startTime || '',
          end_time: undefined,
          start_date: now.toISOString().split('T')[0],
          start_description: activeItem.startDescription || 'Active work',
        };
        map.set(String(activeNorm.wlid), activeNorm);
      }

      let combined = Array.from(map.values());

      // If no server and no local logs exist, use SAMPLE_LOGS
      if (combined.length === 0) {
        combined = SAMPLE_LOGS;
      }

      setLogs(combined);

      // Populate count map for calendar dots
      const countMap: { [date: string]: number } = {};
      combined.forEach((item) => {
        if (item.start_date) {
          countMap[item.start_date] = (countMap[item.start_date] || 0) + 1;
        }
      });
      setLoggedDateCountMap(countMap);
    } catch (err: any) {
      console.warn('fetchLogs error:', err.message);
      setLogs(SAMPLE_LOGS);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [startDateStr, endDateStr]);

  // Available filter types list
  const availableTypes = useMemo(() => {
    return ['All Types', ...Array.from(new Set(logs.map((l) => l.worklog_type).filter(Boolean)))];
  }, [logs]);

  // Filtered logs by type and date range
  const filteredLogs = useMemo(() => {
    const startYMD = toYMD(startDateStr);
    const endYMD = toYMD(endDateStr);

    return logs.filter((log) => {
      // Type filter
      const matchesType = selectedType === 'All Types' || log.worklog_type.toUpperCase() === selectedType.toUpperCase();
      if (!matchesType) return false;

      // Date range filter
      if (log.start_date) {
        if (startYMD && log.start_date < startYMD) return false;
        if (endYMD && log.start_date > endYMD) return false;
      }
      return true;
    });
  }, [logs, selectedType, startDateStr, endDateStr]);

  const format12Hour = (time24?: string) => {
    if (!time24) return '';
    const raw = String(time24).trim();
    if (/^\d{1,2}:\d{2}\s*(AM|PM)$/i.test(raw)) return raw.toUpperCase();
    const parts = raw.split(':');
    if (parts.length < 2) return time24;
    let hour = parseInt(parts[0], 10);
    const minute = parts[1].substring(0, 2);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    hour = hour % 12;
    hour = hour ? hour : 12;
    return `${hour}:${minute} ${ampm}`;
  };

  const formatDateHeader = (dateStr?: string) => {
    if (!dateStr || dateStr === 'Today') return 'TODAY';
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const d = parseInt(parts[2], 10);
        const dateObj = new Date(y, m, d);
        if (!isNaN(dateObj.getTime())) {
          return dateObj.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }).toUpperCase();
        }
      }
      const d = new Date(dateStr);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }).toUpperCase();
      }
    } catch {}
    return dateStr.toUpperCase();
  };

  // Group filtered logs by date (sorted descending: newest date first)
  const { groupedLogs, dateKeys } = useMemo(() => {
    const groups: { [key: string]: LogEntry[] } = {};
    filteredLogs.forEach((log) => {
      const key = log.start_date || 'Today';
      if (!groups[key]) groups[key] = [];
      groups[key].push(log);
    });

    const sortedKeys = Object.keys(groups).sort((a, b) => {
      if (a === 'Today') return -1;
      if (b === 'Today') return 1;
      return b.localeCompare(a); // Newest date first
    });

    return { groupedLogs: groups, dateKeys: sortedKeys };
  }, [filteredLogs]);

  let globalRefCounter = 0;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <DotGridBackground dotColor="#84CC16" spacing={24} />

      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={goBack} activeOpacity={0.7}>
          <BackArrowIcon size={18} color="#0F172A" />
        </TouchableOpacity>

        <View style={styles.headerTitleWrap}>
          <BizWorklogLogo height={38} />
        </View>

        <TouchableOpacity style={styles.refreshBtn} onPress={fetchLogs} activeOpacity={0.7}>
          <Text style={styles.refreshBtnText}>↻</Text>
        </TouchableOpacity>
      </View>

      {/* Filter Bar (Fits full width, no horizontal scrolling needed) */}
      <View style={styles.filterBarContainer}>
        {/* Work Type Dropdown Trigger */}
        <TouchableOpacity
          style={styles.filterDropdownTrigger}
          onPress={() => setShowTypeDropdown(!showTypeDropdown)}
          activeOpacity={0.8}
        >
          <View style={styles.bagIconCircle}>
            <Text style={styles.bagIconText}>🛍</Text>
          </View>
          <Text style={styles.filterDropdownText} numberOfLines={1}>
            {selectedType}
          </Text>
          <Text style={styles.filterChevron}>{showTypeDropdown ? '▲' : '▼'}</Text>
        </TouchableOpacity>

        <View style={styles.verticalDivider} />

        {/* Compact Date Range Pill */}
        <TouchableOpacity
          style={styles.dateChip}
          onPress={() => setShowDateModal(true)}
          activeOpacity={0.8}
        >
          <Text style={styles.dateChipText}>{startDateStr} - {endDateStr}</Text>
        </TouchableOpacity>

        {/* Right Action Icons matching User Image */}
        <View style={styles.filterActionsGroup}>
          {/* Calendar Button (Opens visual calendar modal) */}
          <TouchableOpacity
            style={styles.filterActionCircle}
            onPress={() => setShowDateModal(true)}
            activeOpacity={0.7}
          >
            <FilterCalendarIcon size={14} color="#EA580C" />
          </TouchableOpacity>

          {/* Refresh Icon Button */}
          <TouchableOpacity
            style={styles.filterActionCircle}
            onPress={fetchLogs}
            activeOpacity={0.7}
          >
            <FilterResetIcon size={15} color="#EA580C" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Work Type Dropdown Menu Modal */}
      {showTypeDropdown && (
        <Modal
          visible={showTypeDropdown}
          transparent
          animationType="fade"
          onRequestClose={() => setShowTypeDropdown(false)}
        >
          <TouchableOpacity
            style={styles.dropdownModalBackdrop}
            activeOpacity={1}
            onPress={() => setShowTypeDropdown(false)}
          >
            <View style={styles.dropdownModalCard}>
              <View style={styles.dropdownModalHeader}>
                <View style={styles.dropdownModalTitleRow}>
                  <Text style={styles.dropdownModalIcon}>🛍</Text>
                  <Text style={styles.dropdownModalTitle}>Filter by Work Type</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setShowTypeDropdown(false)}
                  style={styles.dropdownModalCloseBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.dropdownModalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                style={{ maxHeight: 260 }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                nestedScrollEnabled
              >
                {availableTypes.map((type) => {
                  const isSelected = selectedType === type;
                  return (
                    <TouchableOpacity
                      key={type}
                      style={[
                        styles.dropdownMenuItem,
                        isSelected && styles.dropdownMenuItemActive,
                      ]}
                      onPress={() => {
                        setSelectedType(type);
                        setShowTypeDropdown(false);
                      }}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.dropdownMenuText,
                          isSelected && styles.dropdownMenuTextActive,
                        ]}
                      >
                        {type}
                      </Text>
                      {isSelected && <Text style={styles.dropdownCheckMark}>✓</Text>}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </TouchableOpacity>
        </Modal>
      )}

      {/* Content List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading logs from live server...</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
          {filteredLogs.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No logs found</Text>
              <Text style={styles.emptySub}>
                No work logs found for this date range or filter.
              </Text>
            </View>
          ) : (
            dateKeys.map((dateKey) => {
              const dayLogs = groupedLogs[dateKey];
              return (
                <View key={dateKey} style={styles.dayGroupContainer}>
                  {/* Date Group Header Badge */}
                  <View style={styles.dateHeaderRow}>
                    <View style={styles.dateHeaderBadge}>
                      <Text style={styles.dateHeaderText}>{formatDateHeader(dateKey)}</Text>
                    </View>
                    <View style={styles.dayLogsCountPill}>
                      <Text style={styles.dayLogsCountText}>{dayLogs.length} {dayLogs.length === 1 ? 'Log' : 'Logs'}</Text>
                    </View>
                  </View>

                  {/* Day's Logs Table / List */}
                  <View style={styles.groupCardWrapper}>
                    {dayLogs.map((log) => {
                      globalRefCounter += 1;
                      const refStr = String(globalRefCounter).padStart(2, '0');
                      const isActive = !log.end_time;

                      return (
                        <View key={log.wlid} style={styles.rowItem}>
                          {/* Top row: Ref + Worktype + Timing */}
                          <View style={styles.rowItemTop}>
                            <View style={styles.refAndTypeWrap}>
                              <View style={styles.refBadge}>
                                <Text style={styles.refText}>{refStr}</Text>
                              </View>

                              <View style={styles.workTypeBadge}>
                                <Text style={styles.workTypeText} numberOfLines={1}>
                                  {(log.worklog_type || 'BULU OFFICE').toUpperCase()}
                                </Text>
                              </View>
                            </View>

                            {/* Timing Badges */}
                            <View style={styles.timingsCol}>
                              <View style={styles.startTimingPill}>
                                <Text style={styles.startTimingText}>
                                  Start: {format12Hour(log.start_time) || '--:--'}
                                </Text>
                              </View>

                              {isActive ? (
                                <View style={styles.activeTimingPill}>
                                  <Text style={styles.activeTimingText}>Active</Text>
                                </View>
                              ) : (
                                <View style={styles.stopTimingPill}>
                                  <Text style={styles.stopTimingText}>
                                    Stop: {format12Hour(log.end_time) || '--:--'}
                                  </Text>
                                </View>
                              )}
                            </View>
                          </View>

                          {/* Worklog Descriptions */}
                          <View style={styles.descSection}>
                            {/* START DESCRIPTION */}
                            <View style={styles.descRow}>
                              <View style={styles.startPill}>
                                <Text style={styles.startPillText}>START:</Text>
                              </View>
                              <Text style={styles.descContent} numberOfLines={3}>
                                {log.start_description || log.worklog || 'No description recorded'}
                              </Text>
                            </View>

                            {/* STOP DESCRIPTION */}
                            {log.stop_description && log.stop_description !== log.start_description ? (
                              <View style={[styles.descRow, { marginTop: 4 }]}>
                                <View style={styles.stopPill}>
                                  <Text style={styles.stopPillText}>STOP:</Text>
                                </View>
                                <Text style={styles.descContent} numberOfLines={3}>
                                  {log.stop_description}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Interactive Range Calendar Modal */}
      <DateRangePickerModal
        visible={showDateModal}
        startDate={startDateStr}
        endDate={endDateStr}
        onClose={() => setShowDateModal(false)}
        onApply={(start, end) => {
          setStartDateStr(start);
          setEndDateStr(end);
        }}
      />

      {/* Global Footer */}
      <AppFooter />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FEF9C3',
  },
  header: {
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 12,
    minHeight: Platform.OS === 'android' ? (54 + (StatusBar.currentHeight || 24)) : 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#FEF08A',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerTitleWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerSub: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFBEB',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  refreshBtnText: {
    fontSize: 18,
    color: '#D97706',
    fontWeight: '700',
  },
  /* Web-like Filter Bar */
  filterBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  filterDropdownTrigger: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 4,
    gap: 4,
  },
  bagIconCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F3E8FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bagIconText: {
    fontSize: 11,
  },
  filterDropdownText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#334155',
    flexShrink: 1,
  },
  filterChevron: {
    fontSize: 8,
    color: '#64748B',
  },
  verticalDivider: {
    width: 1,
    height: 18,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 4,
  },
  dateChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dateChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1E293B',
    fontVariant: ['tabular-nums'],
  },
  filterActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 6,
  },
  filterActionCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#FACC15',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterCircleBtnText: {
    fontSize: 14,
    color: '#D97706',
    fontWeight: '900',
  },
  dropdownModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  dropdownModalCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 10,
  },
  dropdownModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 8,
  },
  dropdownModalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dropdownModalIcon: {
    fontSize: 16,
  },
  dropdownModalTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  dropdownModalCloseBtn: {
    padding: 4,
  },
  dropdownModalCloseText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
  dropdownMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    marginVertical: 2,
  },
  dropdownMenuItemActive: {
    backgroundColor: '#FFFBEB',
  },
  dropdownMenuText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  dropdownMenuTextActive: {
    color: '#D97706',
    fontWeight: '800',
  },
  dropdownCheckMark: {
    fontSize: 14,
    fontWeight: '800',
    color: '#D97706',
  },
  dateLabelSmall: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    marginBottom: 4,
    marginTop: 8,
    letterSpacing: 0.5,
  },
  modalInputSingle: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '700',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 12,
    color: '#94A3B8',
  },
  /* Group by Day Container Matching Web UI */
  dayGroupContainer: {
    marginBottom: 16,
  },
  dateHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  dateHeaderBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E7FF',
  },
  dateHeaderText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#4F46E5',
    letterSpacing: 0.6,
  },
  dayLogsCountPill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  dayLogsCountText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
  },
  groupCardWrapper: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 2,
  },
  rowItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  rowItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  refAndTypeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  refBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  refText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4338CA',
  },
  workTypeBadge: {
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  workTypeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#15803D',
    letterSpacing: 0.4,
  },
  timingsCol: {
    alignItems: 'flex-end',
    gap: 3,
  },
  startTimingPill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  startTimingText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#047857',
  },
  stopTimingPill: {
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  stopTimingText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#9F1239',
  },
  activeTimingPill: {
    backgroundColor: '#FFFBEB',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  activeTimingText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#D97706',
  },
  descSection: {
    marginVertical: 4,
  },
  descRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  startPill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    marginRight: 6,
    marginTop: 1,
  },
  startPillText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#047857',
  },
  stopPill: {
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#FECDD3',
    marginRight: 6,
    marginTop: 1,
  },
  stopPillText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#E11D48',
  },
  descContent: {
    fontSize: 12,
    color: '#1E293B',
    fontWeight: '600',
    flex: 1,
    lineHeight: 17,
  },
  rowActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 6,
  },
  actionBtnEdit: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  actionTextEdit: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  actionBtnDel: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#FEE2E2',
  },
  actionTextDel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#EF4444',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 16,
  },
  /* Full Interactive Calendar Modal Styles */
  calendarModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  calHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  calModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  calModalSubtitle: {
    fontSize: 11,
    color: '#D97706',
    fontWeight: '700',
    marginTop: 1,
  },
  calCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calCloseBtnText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '800',
  },
  calSelectedRangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 8,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  calRangeBadge: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  calRangeBadgeActive: {
    borderColor: '#3B82F6',
    backgroundColor: '#EFF6FF',
  },
  calRangeBadgeLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  calRangeBadgeVal: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  calArrow: {
    marginHorizontal: 8,
    fontSize: 14,
    color: '#F59E0B',
    fontWeight: '900',
  },
  monthNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  monthArrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthArrowText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '900',
  },
  monthNavTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  weekdayText: {
    width: 38,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    marginBottom: 14,
  },
  dayCellEmpty: {
    width: '14.28%',
    height: 36,
  },
  dayCell: {
    width: '14.28%',
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    marginVertical: 1,
  },
  dayCellSelected: {
    backgroundColor: '#3B82F6',
  },
  dayCellInRange: {
    backgroundColor: '#EFF6FF',
    borderRadius: 0,
  },
  dayCellText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  dayCellTextSelected: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  dayCellTextInRange: {
    color: '#1D4ED8',
    fontWeight: '800',
  },
  logBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 1,
  },
  logDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: '#10B981',
  },
  logDotSelected: {
    backgroundColor: '#FFFFFF',
  },
  logCountText: {
    fontSize: 8,
    fontWeight: '900',
    color: '#059669',
  },
  logCountTextSelected: {
    color: '#FFFFFF',
  },
  calActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  calResetBtn: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  calResetText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  calApplyBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calApplyText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
    marginBottom: 14,
  },
  modalInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    fontSize: 13,
    color: '#0F172A',
    textAlignVertical: 'top',
    minHeight: 100,
    marginBottom: 16,
  },
  modalBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalCancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  modalCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  modalSaveBtn: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  modalSaveText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});

