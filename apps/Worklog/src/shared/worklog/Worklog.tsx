import React, { useState, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  StatusBar,
} from 'react-native';
import { colors } from '../../theme/colors';
import { useNavigation } from '../../navigation/NavigationContext';
import { useSnackbar } from '../../context/SnackbarContext';
import { api } from '../../services/api';
import { AppLogo } from '../../components/Icons';
import { DotGridBackground } from '../../components/DotGridBackground';
import { StaffNavbar } from '../../navbar/staff/staff';
import { CompanyNavbar } from '../../navbar/company/company';
import { BottomNav } from '../../navbar/BottomNav';
import { AppFooter } from '../../components/AppFooter';

export interface ActiveLog {
  id: string;
  worktype: string;
  wid?: number;
  startTime: string;
  startDescription: string;
  startTimestamp: number;
}

export interface TodayLogItem {
  id: string | number;
  worktype: string;
  startTime: string;
  endTime?: string;
  startDescription?: string;
  stopDescription?: string;
  description?: string;
  duration?: string;
}

const DEFAULT_WORKTYPES = [
  'Development',
  'UI/UX Design',
  'Testing & QA',
  'Bug Fixes',
  'Client Support',
  'Documentation',
];

export const WorklogScreen: React.FC = () => {
  const { currentUser, navigate, logoutUser, activeLog, setActiveLog, currentScreen } = useNavigation();
  const { showSuccess, showError, showWarning } = useSnackbar();

  // Attendance state (punch-in restriction)
  const [isPunchedIn, setIsPunchedIn] = useState<boolean | null>(null);
  const [isPunchedOutToday, setIsPunchedOutToday] = useState(false);

  // Clock state
  const [timeStr, setTimeStr] = useState('');
  const [ampmStr, setAmpmStr] = useState('');
  const [dateStr, setDateStr] = useState('');

  // Tracker state
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Worktypes
  const [workTypes, setWorkTypes] = useState<Array<{ wid: number; worktype: string }>>([]);
  const [selectedWorkType, setSelectedWorkType] = useState<string>('');
  const [selectedWid, setSelectedWid] = useState<number | undefined>(undefined);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // Modals
  const [showStartModal, setShowStartModal] = useState(false);
  const [showStopModal, setShowStopModal] = useState(false);
  const [startDesc, setStartDesc] = useState('');
  const [stopDesc, setStopDesc] = useState('');

  // Today's logs
  const [todayLogs, setTodayLogs] = useState<TodayLogItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Update live clock
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      let hours = now.getHours();
      const minutes = now.getMinutes().toString().padStart(2, '0');
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12 || 12;

      setTimeStr(`${hours}:${minutes}`);
      setAmpmStr(ampm);
      setDateStr(
        now.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      );
    };

    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // Elapsed seconds timer for active log
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (activeLog) {
      interval = setInterval(() => {
        const now = Date.now();
        const diff = Math.max(0, Math.floor((now - activeLog.startTimestamp) / 1000));
        setElapsedSeconds(diff);
      }, 1000);
    } else {
      setElapsedSeconds(0);
    }
    return () => clearInterval(interval);
  }, [activeLog]);

  // Load Worktypes & Today Logs from Backend
  useEffect(() => {
    const loadData = async () => {
      try {
        const types = await api.getWorktypes();
        if (types && types.length > 0) {
          setWorkTypes(types);
          setSelectedWorkType(types[0].worktype);
          setSelectedWid(types[0].wid);
        } else {
          setWorkTypes(DEFAULT_WORKTYPES.map((name, i) => ({ wid: i + 1, worktype: name })));
          setSelectedWorkType(DEFAULT_WORKTYPES[0]);
        }

        // Fetch recent logs
        const todayStr = new Date().toISOString().split('T')[0];
        const logs = await api.listWorklogs({ startDate: todayStr, endDate: todayStr });
        if (Array.isArray(logs)) {
          setTodayLogs(
            logs.map((l: any) => ({
              id: l.wlid || l.id,
              worktype: l.worklog_type || 'General',
              startTime: l.start_time || '',
              endTime: l.end_time || '',
              startDescription: l.start_description || l.worklog || '',
              stopDescription: l.stop_description || (l.start_description ? l.worklog : '') || '',
              description: l.worklog || '',
              duration: calculateDuration(l.start_time, l.end_time),
            }))
          );
        }
      } catch {
        // Fallback gracefully
        setWorkTypes(DEFAULT_WORKTYPES.map((name, i) => ({ wid: i + 1, worktype: name })));
        setSelectedWorkType(DEFAULT_WORKTYPES[0]);
      }
    };

    loadData();
  }, []);

  const checkAttendanceStatus = async () => {
    try {
      // 1. Check local session
      let hasLocalActive = false;
      const storedActive = await AsyncStorage.getItem('@worklog_active_attendance_session');
      if (storedActive) {
        try {
          const parsed = JSON.parse(storedActive);
          if (parsed && !parsed.punchOutTime) {
            hasLocalActive = true;
          }
        } catch {}
      }

      // Check local today records
      let hasPunchedOut = false;
      const storedRecords = await AsyncStorage.getItem('@worklog_today_attendance_records');
      if (storedRecords) {
        try {
          const list = JSON.parse(storedRecords);
          if (Array.isArray(list) && list.some((r: any) => Boolean(r.punch_out_time))) {
            hasPunchedOut = true;
          }
        } catch {}
      }

      // 2. Sync with live backend
      const liveRes = await api.getTodayAttendance({
        role: currentUser?.role || 'company',
        cid: currentUser?.cid,
        sid: currentUser?.sid,
      });

      if (liveRes) {
        const activeRec = liveRes.active_session || liveRes.data;
        const isLiveActive = Boolean(
          activeRec &&
            (!activeRec.punch_out_time ||
              activeRec.punch_out_time === 'None' ||
              activeRec.punch_out_time === '')
        );
        const hasRecords =
          Array.isArray(liveRes.today_records) && liveRes.today_records.length > 0;
        const livePunchedOut = hasRecords && !isLiveActive;

        if (isLiveActive) {
          setIsPunchedIn(true);
          setIsPunchedOutToday(false);
        } else {
          setIsPunchedIn(false);
          setIsPunchedOutToday(Boolean(livePunchedOut || hasPunchedOut));
          if (!activeLog) {
            showWarning(
              livePunchedOut
                ? 'You are currently punched out. Please punch in attendance before starting work.'
                : 'Please punch in your attendance first before starting work.',
              'PUNCH IN REQUIRED',
              {
                label: 'Punch In →',
                onPress: () => navigate('Attendance'),
              }
            );
          }
        }
      } else {
        setIsPunchedIn(hasLocalActive);
        setIsPunchedOutToday(!hasLocalActive && hasPunchedOut);
        if (!hasLocalActive && !activeLog) {
          showWarning(
            hasPunchedOut
              ? 'You are currently punched out. Please punch in attendance before starting work.'
              : 'Please punch in your attendance first before starting work.',
            'PUNCH IN REQUIRED',
            {
              label: 'Punch In →',
              onPress: () => navigate('Attendance'),
            }
          );
        }
      }
    } catch {
      const storedActive = await AsyncStorage.getItem('@worklog_active_attendance_session');
      const isStoredActive = Boolean(storedActive);
      setIsPunchedIn(isStoredActive);
      if (!isStoredActive && !activeLog) {
        showWarning(
          'Please punch in your attendance first before starting work.',
          'PUNCH IN REQUIRED',
          {
            label: 'Punch In →',
            onPress: () => navigate('Attendance'),
          }
        );
      }
    }
  };

  useEffect(() => {
    if (currentScreen === 'Worklog') {
      checkAttendanceStatus();
    }
  }, [currentScreen, currentUser]);

  const formatElapsed = (sec: number) => {
    const h = Math.floor(sec / 3600).toString().padStart(2, '0');
    const m = Math.floor((sec % 3600) / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  const calculateDuration = (start?: string, end?: string) => {
    if (!start || !end) return '';
    try {
      const [sh, sm] = start.split(':').map((v) => parseInt(v, 10));
      const [eh, em] = end.split(':').map((v) => parseInt(v, 10));
      if (isNaN(sh) || isNaN(sm) || isNaN(eh) || isNaN(em)) return '';
      let diffMinutes = eh * 60 + em - (sh * 60 + sm);
      if (diffMinutes < 0) diffMinutes += 24 * 60; // Crosses midnight
      const h = Math.floor(diffMinutes / 60);
      const m = diffMinutes % 60;
      if (h > 0 && m > 0) return `${h}h ${m}m`;
      if (h > 0) return `${h}h`;
      return `${m}m`;
    } catch {
      return '';
    }
  };

  const format12Hour = (time24?: string) => {
    if (!time24) return '';
    const parts = time24.split(':');
    if (parts.length < 2) return time24;
    let hour = parseInt(parts[0], 10);
    const minute = parts[1];
    const ampm = hour >= 12 ? 'PM' : 'AM';
    hour = hour % 12;
    hour = hour ? hour : 12;
    return `${hour}:${minute} ${ampm}`;
  };

  const handleStartWork = () => {
    if (isPunchedIn === false) {
      showError(
        isPunchedOutToday
          ? 'You are currently punched out. Please punch in attendance before starting work.'
          : 'Please punch in your attendance first before starting work.',
        'PUNCH IN REQUIRED',
        {
          label: 'Punch In →',
          onPress: () => navigate('Attendance'),
        }
      );
      return;
    }
    setShowStartModal(true);
  };

  const handleConfirmStart = () => {
    if (isPunchedIn === false) {
      showError(
        isPunchedOutToday
          ? 'You are currently punched out. Please punch in attendance before starting work.'
          : 'Please punch in your attendance first before starting work.',
        'PUNCH IN REQUIRED',
        {
          label: 'Punch In →',
          onPress: () => navigate('Attendance'),
        }
      );
      return;
    }
    if (!selectedWorkType) {
      showWarning('Please select a work type before starting.', 'REQUIRED');
      return;
    }
    const now = new Date();
    const time24 = now.toTimeString().split(' ')[0].slice(0, 5); // "HH:MM"
    const newLog: ActiveLog = {
      id: Date.now().toString(),
      worktype: selectedWorkType,
      wid: selectedWid,
      startTime: time24,
      startDescription: startDesc.trim(),
      startTimestamp: Date.now(),
    };
    setActiveLog(newLog);
    setShowStartModal(false);
    setStartDesc('');
    showSuccess(`Worklog started for ${selectedWorkType}`, 'WORKLOG STARTED');
  };

  const handleStopWork = () => {
    setShowStopModal(true);
  };

  const handleConfirmStop = async () => {
    if (!activeLog) return;
    const now = new Date();
    const stopTime24 = now.toTimeString().split(' ')[0].slice(0, 5);
    const todayDate = now.toISOString().split('T')[0];

    setLoading(true);
    try {
      await api.submitWorklog({
        worklog_type: activeLog.worktype,
        wid: activeLog.wid,
        start_time: activeLog.startTime,
        end_time: stopTime24,
        start_date: todayDate,
        end_date: todayDate,
        worklog: stopDesc.trim() || activeLog.startDescription || '',
      });

      const newEntry: TodayLogItem = {
        id: Date.now(),
        worktype: activeLog.worktype,
        startTime: activeLog.startTime,
        endTime: stopTime24,
        startDescription: activeLog.startDescription,
        stopDescription: stopDesc.trim(),
        description: stopDesc.trim() || activeLog.startDescription,
        duration: calculateDuration(activeLog.startTime, stopTime24),
      };

      setTodayLogs((prev) => [newEntry, ...prev]);

      // Cache to local today worklogs storage
      try {
        const existingRaw = await AsyncStorage.getItem('@worklog_today_logs');
        const existingList = existingRaw ? JSON.parse(existingRaw) : [];
        const updatedList = [newEntry, ...existingList.filter((item: any) => item.id !== newEntry.id)];
        await AsyncStorage.setItem('@worklog_today_logs', JSON.stringify(updatedList));
      } catch {}

      setActiveLog(null);
      setShowStopModal(false);
      setStopDesc('');
      showSuccess('Worklog stopped and saved successfully!', 'WORKLOG SAVED');
    } catch (err: any) {
      showError(err.message || 'Could not save worklog.', 'SAVE FAILED');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <DotGridBackground dotColor="#84CC16" spacing={24} />

      {/* Dynamic Role-Based Navbar */}
      {currentUser?.role === 'staff' ? (
        <StaffNavbar currentScreen="Worklog" />
      ) : (
        <CompanyNavbar currentScreen="Worklog" />
      )}

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Live Clock Card with Start & Stop Work Actions */}
        <View style={styles.clockCard}>
          {/* Status Badge */}
          <View style={styles.statusBadgePill}>
            <View
              style={[
                styles.statusDot,
                activeLog
                  ? styles.statusDotActive
                  : isPunchedIn === false
                  ? styles.statusDotLocked
                  : styles.statusDotIdle,
              ]}
            />
            <Text style={styles.statusBadgeText}>
              {activeLog
                ? 'WORKING NOW...'
                : isPunchedIn === false
                ? isPunchedOutToday
                  ? 'PUNCHED OUT'
                  : 'NOT PUNCHED IN'
                : 'READY TO WORK'}
            </Text>
          </View>

          {/* Clock Display */}
          <View style={styles.timeRow}>
            <Text style={styles.timeMain}>{timeStr || '12:00'}</Text>
            <Text style={styles.timeAmpm}>{ampmStr || 'PM'}</Text>
          </View>
          <Text style={styles.dateLabel}>{dateStr || 'Loading date...'}</Text>

          {/* Action Buttons: START WORK and STOP WORK */}
          <View style={styles.actionBtnRow}>
            <TouchableOpacity
              style={[
                styles.clockStartBtn,
                Boolean(activeLog)
                  ? styles.btnDisabled
                  : isPunchedIn === false
                  ? styles.btnLockedStart
                  : styles.btnActiveStart,
              ]}
              onPress={handleStartWork}
              disabled={Boolean(activeLog)}
              activeOpacity={0.8}
            >
              <Text style={[styles.btnIcon, Boolean(activeLog) && styles.textDisabled]}>
                {isPunchedIn === false ? '🔒' : '▶'}
              </Text>
              <Text style={[styles.clockStartBtnText, Boolean(activeLog) && styles.textDisabled]}>
                {isPunchedIn === false ? 'Punch In to Start' : 'Start Work'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.clockStopBtn,
                !activeLog ? styles.btnDisabled : styles.btnActiveStop,
              ]}
              onPress={handleStopWork}
              disabled={!activeLog}
              activeOpacity={0.8}
            >
              <Text style={[styles.btnIcon, !activeLog && styles.textDisabled]}>⏹</Text>
              <Text style={[styles.clockStopBtnText, !activeLog && styles.textDisabled]}>Stop Work</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Today's History Section matching Image 2 */}
        <View style={styles.historySection}>
          <View style={styles.historyHeaderRow}>
            <Text style={styles.historyHeading}>TODAY WORK ACTIVITY</Text>
            <View style={styles.logsBadgePill}>
              <Text style={styles.logsBadgeText}>
                {(activeLog ? 1 : 0) + todayLogs.length} Logs
              </Text>
            </View>
          </View>

          {/* If there is an active log, display it at the top styled exactly like Image 2 */}
          {activeLog && (
            <View style={styles.activityCardActive}>
              {/* Top row: Green Play icon + START WORK + divider line + Start Time Pill */}
              <View style={styles.cardHeaderRow}>
                <View style={styles.startTitleGroup}>
                  <View style={styles.playIconCircle}>
                    <Text style={styles.playIconText}>▶</Text>
                  </View>
                  <Text style={styles.startWorkTitle}>START WORK</Text>
                </View>
                <View style={styles.dividerLine} />
                <View style={styles.startTimePill}>
                  <Text style={styles.startTimePillText}>{format12Hour(activeLog.startTime)}</Text>
                </View>
              </View>

              {/* Status Row: Worktype pill & Active badge */}
              <View style={styles.cardStatusRow}>
                <View style={styles.worktypePill}>
                  <Text style={styles.worktypePillText}>{activeLog.worktype?.toUpperCase()}</Text>
                </View>
                <View style={styles.activeBadgePill}>
                  <View style={styles.pulseDotGreen} />
                  <Text style={styles.activeBadgeText}>ACTIVE</Text>
                </View>
              </View>

              {/* Start Description Row */}
              <View style={styles.cardDescRow}>
                <View style={styles.startBadgePill}>
                  <Text style={styles.startBadgeText}>START</Text>
                </View>
                <Text style={styles.startDescText} numberOfLines={2}>
                  {activeLog.startDescription || 'No description entered'}
                </Text>
              </View>
            </View>
          )}

          {/* Completed today logs */}
          {todayLogs.length === 0 && !activeLog ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No work recorded today yet.</Text>
              <Text style={styles.emptySubText}>Press Start Work above to begin tracking.</Text>
            </View>
          ) : (
            todayLogs.map((item, idx) => (
              <View key={item.id || idx} style={styles.activityCard}>
                {/* 1. START WORK Header Row */}
                <View style={styles.cardHeaderRow}>
                  <View style={styles.startTitleGroup}>
                    <View style={styles.playIconCircle}>
                      <Text style={styles.playIconText}>▶</Text>
                    </View>
                    <Text style={styles.startWorkTitle}>START WORK</Text>
                  </View>
                  <View style={styles.dividerLine} />
                  <View style={styles.startTimePill}>
                    <Text style={styles.startTimePillText}>
                      {format12Hour(item.startTime)}
                    </Text>
                  </View>
                </View>

                {/* 2. Worktype pill & Duration pill (with stopwatch) */}
                <View style={styles.cardStatusRow}>
                  <View style={styles.worktypePill}>
                    <Text style={styles.worktypePillText}>{item.worktype?.toUpperCase()}</Text>
                  </View>
                  {Boolean(item.duration) && (
                    <View style={styles.durationBadgePill}>
                      <Text style={styles.durationBadgeText}>⏱ {item.duration}</Text>
                    </View>
                  )}
                </View>

                {/* 3. START Description Row */}
                {(item.startDescription || item.description) ? (
                  <View style={styles.cardDescRow}>
                    <View style={styles.startBadgePill}>
                      <Text style={styles.startBadgeText}>START</Text>
                    </View>
                    <Text style={styles.startDescText} numberOfLines={2}>
                      {item.startDescription || item.description}
                    </Text>
                  </View>
                ) : null}

                {/* 4. STOP Description Row if different */}
                {item.stopDescription && item.stopDescription !== item.startDescription ? (
                  <View style={[styles.cardDescRow, { marginTop: 6 }]}>
                    <View style={styles.stopBadgePill}>
                      <Text style={styles.stopBadgeText}>STOP</Text>
                    </View>
                    <Text style={styles.startDescText} numberOfLines={2}>
                      {item.stopDescription}
                    </Text>
                  </View>
                ) : null}

                {/* 5. STOP WORK Footer Row */}
                {item.endTime ? (
                  <View style={styles.cardStopHeaderRow}>
                    <View style={styles.startTitleGroup}>
                      <View style={styles.stopIconSquare}>
                        <Text style={styles.stopIconSquareText}>■</Text>
                      </View>
                      <Text style={styles.stopWorkTitle}>STOP WORK</Text>
                    </View>
                    <View style={styles.dividerLineRose} />
                    <View style={styles.stopTimePill}>
                      <Text style={styles.stopTimePillText}>
                        {format12Hour(item.endTime)}
                      </Text>
                    </View>
                  </View>
                ) : null}
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* START WORK MODAL (Styled like web app dialog) */}
      <Modal visible={showStartModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTitleGroup}>
                <View style={styles.modalIconCircleOrange}>
                  <Text style={styles.modalIconTextOrange}>🚀</Text>
                </View>
                <Text style={styles.modalTitle}>START WORK</Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setIsDropdownOpen(false);
                  setShowStartModal(false);
                }}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Work Type Selection */}
            <Text style={styles.inputLabel}>WORK TYPE</Text>
            <TouchableOpacity
              style={styles.dropdownTrigger}
              onPress={() => setIsDropdownOpen(!isDropdownOpen)}
              activeOpacity={0.8}
            >
              <Text style={styles.dropdownTriggerText}>
                {selectedWorkType || 'Select Work Type'}
              </Text>
              <Text style={styles.dropdownArrow}>{isDropdownOpen ? '▲' : '▼'}</Text>
            </TouchableOpacity>

            {isDropdownOpen && (
              <View style={styles.dropdownList}>
                {workTypes.map((item) => (
                  <TouchableOpacity
                    key={item.wid}
                    style={[
                      styles.dropdownItem,
                      selectedWorkType === item.worktype && styles.dropdownItemActive,
                    ]}
                    onPress={() => {
                      setSelectedWorkType(item.worktype);
                      setSelectedWid(item.wid);
                      setIsDropdownOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownItemText,
                        selectedWorkType === item.worktype && styles.dropdownItemTextActive,
                      ]}
                    >
                      {item.worktype}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <Text style={[styles.inputLabel, { marginTop: 14 }]}>
              START | DESCRIPTION <Text style={{ color: '#94A3B8' }}>(Optional)</Text>
            </Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Enter start description (optional)..."
              placeholderTextColor="#94A3B8"
              value={startDesc}
              onChangeText={setStartDesc}
              multiline
              numberOfLines={3}
            />

            <TouchableOpacity
              style={styles.modalPrimaryStartBtn}
              onPress={() => {
                setIsDropdownOpen(false);
                handleConfirmStart();
              }}
            >
              <Text style={styles.modalPrimaryStartBtnText}>Start Work →</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* STOP WORK MODAL (Styled like web app dialog) */}
      <Modal visible={showStopModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTitleGroup}>
                <View style={styles.modalIconCircleOrange}>
                  <Text style={styles.modalIconTextOrange}>💾</Text>
                </View>
                <Text style={styles.modalTitle}>SAVE WORKLOG</Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowStopModal(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Time boxes: Start and Stop */}
            <View style={styles.timeBoxRow}>
              <View style={styles.timeBoxItem}>
                <View style={styles.timeBoxHeader}>
                  <View style={[styles.timeBoxDot, { backgroundColor: '#10B981' }]} />
                  <Text style={styles.timeBoxLabel}>START</Text>
                </View>
                <Text style={styles.timeBoxValue}>{format12Hour(activeLog?.startTime) || '--:--'}</Text>
              </View>

              <View style={styles.timeBoxItem}>
                <View style={styles.timeBoxHeader}>
                  <View style={[styles.timeBoxDot, { backgroundColor: '#EF4444' }]} />
                  <Text style={styles.timeBoxLabel}>STOP</Text>
                </View>
                <Text style={styles.timeBoxValue}>{timeStr || '--:--'}</Text>
              </View>
            </View>

            <Text style={[styles.inputLabel, { marginTop: 12 }]}>
              STOP | DESCRIPTION <Text style={{ color: '#94A3B8' }}>(Optional)</Text>
            </Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Enter stop description (optional)..."
              placeholderTextColor="#94A3B8"
              value={stopDesc}
              onChangeText={setStopDesc}
              multiline
              numberOfLines={3}
            />

            <TouchableOpacity
              style={styles.modalPrimaryStopBtn}
              onPress={handleConfirmStop}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.modalPrimaryStartBtnText}>Save Worklog</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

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
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitleWrap: {
    marginLeft: 10,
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
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  myLogsBtn: {
    backgroundColor: '#FFFBEB',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginRight: 8,
  },
  myLogsBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D97706',
  },
  logoutBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  logoutText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  scrollContent: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 24,
  },
  clockCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 2,
    marginBottom: 10,
  },
  dateLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  timeMain: {
    fontSize: 28,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 0.5,
  },
  timeAmpm: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
    marginLeft: 4,
  },
  userBadge: {
    marginTop: 10,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  userBadgeText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },
  trackerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 16,
  },
  sectionHeading: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
    color: '#94A3B8',
    marginBottom: 12,
  },
  dropdownWrap: {
    marginBottom: 16,
    position: 'relative',
    zIndex: 10,
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  dropdownTriggerText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  dropdownArrow: {
    fontSize: 12,
    color: '#94A3B8',
  },
  dropdownList: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 4,
    maxHeight: 180,
  },
  dropdownItem: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  dropdownItemActive: {
    backgroundColor: '#FFFBEB',
  },
  dropdownItemText: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
  },
  dropdownItemTextActive: {
    color: '#D97706',
    fontWeight: '800',
  },
  startButton: {
    backgroundColor: '#10B981',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  activeLogBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  activeControlTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  activePillStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  pulseDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#EF4444',
    marginRight: 5,
  },
  activeStatusText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#EF4444',
  },
  elapsedTimer: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    fontVariant: ['tabular-nums'],
  },
  stopButton: {
    backgroundColor: '#DC2626',
    borderRadius: 12,
    paddingVertical: 10,
    width: '100%',
    alignItems: 'center',
  },
  stopButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  historySection: {
    marginTop: 8,
  },
  historyHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  historyHeading: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#64748B',
  },
  logsBadgePill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  logsBadgeText: {
    fontSize: 11,
    color: '#D97706',
    fontWeight: '800',
  },

  /* Activity Card Styling Matching Image */
  activityCardActive: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 8,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  activityCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 8,
    borderWidth: 1.2,
    borderColor: '#D1FAE5',
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  cardStopHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 4,
  },
  startTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  playIconCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 5,
  },
  playIconText: {
    color: '#059669',
    fontSize: 8,
    fontWeight: '900',
    marginLeft: 1,
  },
  stopIconSquare: {
    width: 18,
    height: 18,
    borderRadius: 5,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 5,
  },
  stopIconSquareText: {
    color: '#DC2626',
    fontSize: 7,
    fontWeight: '900',
  },
  startWorkTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#047857',
    letterSpacing: 0.4,
  },
  stopWorkTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#BE123C',
    letterSpacing: 0.4,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#D1FAE5',
    marginHorizontal: 6,
  },
  dividerLineRose: {
    flex: 1,
    height: 1,
    backgroundColor: '#FFE4E6',
    marginHorizontal: 6,
  },
  startTimePill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  startTimePillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#047857',
  },
  stopTimePill: {
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  stopTimePillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#9F1239',
  },
  durationBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  durationBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#B45309',
  },
  stopBadgePill: {
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#FECDD3',
    marginRight: 6,
  },
  stopBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#E11D48',
    letterSpacing: 0.4,
  },

  cardStatusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  worktypePill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 5,
  },
  worktypePillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#334155',
    letterSpacing: 0.4,
  },
  activeBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  pulseDotGreen: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#10B981',
    marginRight: 4,
  },
  activeBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.4,
  },

  cardDescRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  startBadgePill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    marginRight: 6,
  },
  startBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.4,
  },
  startDescText: {
    fontSize: 11,
    color: '#334155',
    fontWeight: '500',
    flex: 1,
  },
  activeCardStopBtn: {
    marginTop: 12,
    backgroundColor: '#DC2626',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeCardStopBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.3,
  },

  /* Completed items extras */
  playIconCircleGray: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  playIconTextGray: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '900',
  },
  completedWorkTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  dividerLineGray: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 8,
  },
  timeRangePill: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  timeRangePillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  completedBadgePill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginRight: 8,
  },
  completedBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  emptyText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 4,
  },
  emptySubText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  logCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  logCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  logWorkType: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  logTimePill: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  logDesc: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 16,
  },
  logDescMuted: {
    fontSize: 11,
    color: '#94A3B8',
    fontStyle: 'italic',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 20,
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
    minHeight: 80,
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
  modalConfirmStartBtn: {
    backgroundColor: '#10B981',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  modalConfirmStopBtn: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  /* Clock and Action Buttons in Live Clock Card */
  statusBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    marginBottom: 8,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusDotActive: {
    backgroundColor: '#10B981',
  },
  statusDotIdle: {
    backgroundColor: '#F59E0B',
  },
  statusDotLocked: {
    backgroundColor: '#EF4444',
  },
  statusBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
    color: '#475569',
  },
  actionBtnRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
    marginTop: 10,
  },
  clockStartBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnActiveStart: {
    backgroundColor: '#10B981',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  btnLockedStart: {
    backgroundColor: '#F59E0B',
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  clockStartBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginLeft: 6,
  },
  clockStopBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnActiveStop: {
    backgroundColor: '#EF4444',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  clockStopBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginLeft: 6,
  },
  btnIcon: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  btnDisabled: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    opacity: 0.65,
    shadowOpacity: 0,
    elevation: 0,
  },
  textDisabled: {
    color: '#94A3B8',
    fontWeight: '700',
  },

  /* Dialog Modal Styling Matching Web App */
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  modalHeaderTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalIconCircleOrange: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFBEB',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  modalIconTextOrange: {
    fontSize: 15,
  },
  modalCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '700',
  },
  modalPrimaryStartBtn: {
    backgroundColor: '#10B981',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 16,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  modalPrimaryStartBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  modalPrimaryStopBtn: {
    backgroundColor: '#EF4444',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 16,
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  timeBoxRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  timeBoxItem: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  timeBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  timeBoxDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  timeBoxLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
  },
  timeBoxValue: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
});

