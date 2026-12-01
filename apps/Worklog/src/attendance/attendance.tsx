import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StatusBar,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DotGridBackground } from '../components/DotGridBackground';
import { CompanyNavbar } from '../navbar/company/company';
import { StaffNavbar } from '../navbar/staff/staff';
import { AppFooter } from '../components/AppFooter';
import { useNavigation } from '../navigation/NavigationContext';
import { useSnackbar } from '../context/SnackbarContext';
import { api } from '../services/api';

const ATTENDANCE_STORAGE_KEY = '@worklog_active_attendance_session';
const ATTENDANCE_RECORDS_KEY = '@worklog_today_attendance_records';

type WorkStatusType = 'IN OFFICE' | 'WFH' | 'BREAK' | 'OUT OF OFFICE';

interface ActiveAttendanceSession {
  punchInTime: string;
  punchInTimestamp: number;
  workStatus: WorkStatusType;
  description: string;
}

function formatTime12(val?: string | number | null): string {
  if (!val || val === '--:--' || val === '—' || val === 'None') return '--:--';
  const str = String(val).trim();
  if (/^\d{1,2}:\d{2}(:\d{2})?\s*(AM|PM)$/i.test(str)) {
    return str.toUpperCase();
  }
  if (str.includes('-') || str.includes('T')) {
    const d = new Date(str.replace(' ', 'T'));
    if (!isNaN(d.getTime())) {
      let h = d.getHours();
      const m = d.getMinutes().toString().padStart(2, '0');
      const ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      return `${h}:${m} ${ampm}`;
    }
  }
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(str)) {
    const [hh, mm] = str.split(':');
    let h = parseInt(hh, 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${mm} ${ampm}`;
  }
  return str;
}

export const AttendanceScreen: React.FC = () => {
  const { currentUser, navigate } = useNavigation();
  const { showSuccess, showError, showWarning } = useSnackbar();

  // Clock state
  const [timeStr, setTimeStr] = useState('');
  const [dateStr, setDateStr] = useState('');

  // Selected work status
  const [workStatus, setWorkStatus] = useState<WorkStatusType>('WFH');
  const [description, setDescription] = useState('');

  // Active Punch session
  const [activeSession, setActiveSession] = useState<ActiveAttendanceSession | null>(null);

  // Punch In / Punch Out Display state (matches Image: Punch In displays formatted time, Punch Out displays --:--)
  const [punchInDisplay, setPunchInDisplay] = useState<string>('--:--');
  const [punchOutDisplay, setPunchOutDisplay] = useState<string>('--:--');

  // Live Clock
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      let hours = now.getHours();
      const minutes = now.getMinutes().toString().padStart(2, '0');
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12 || 12;

      setTimeStr(`${hours}:${minutes} ${ampm}`);
      setDateStr(
        now.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        }).toUpperCase()
      );
    };

    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // Load existing punch session on mount (sync with live server + local cache)
  useEffect(() => {
    (async () => {
      try {
        // 1. Check local session first for instant UI response
        const stored = await AsyncStorage.getItem(ATTENDANCE_STORAGE_KEY);
        if (stored) {
          const parsed: ActiveAttendanceSession = JSON.parse(stored);
          setActiveSession(parsed);
          setWorkStatus(parsed.workStatus);
          setDescription(parsed.description || '');
          const formattedIn = formatTime12(parsed.punchInTime) || parsed.punchInTime || '--:--';
          setPunchInDisplay(formattedIn);
          setPunchOutDisplay('--:--');
        } else {
          // Check local today's records cache for last punch in of the day
          const recordsRaw = await AsyncStorage.getItem(ATTENDANCE_RECORDS_KEY);
          if (recordsRaw) {
            const list = JSON.parse(recordsRaw);
            if (Array.isArray(list) && list.length > 0) {
              const latest = list[0];
              if (latest.punch_in_time) {
                setPunchInDisplay(formatTime12(latest.punch_in_time) || latest.punch_in_time);
                setPunchOutDisplay('--:--');
              }
            }
          }
        }

        // 2. Sync with live backend API
        const liveRes = await api.getTodayAttendance({
          role: currentUser?.role || 'company',
          cid: currentUser?.cid,
          sid: currentUser?.sid,
        });

        if (liveRes) {
          const activeRec = liveRes.active_session || liveRes.data;
          if (activeRec && (!activeRec.punch_out_time || activeRec.punch_out_time === 'None' || activeRec.punch_out_time === '')) {
            const rawIn = activeRec.punch_in_time || '';
            const formattedIn = formatTime12(rawIn) || rawIn || '--:--';
            const session: ActiveAttendanceSession = {
              punchInTime: formattedIn,
              punchInTimestamp: rawIn ? new Date(rawIn.replace(' ', 'T')).getTime() : Date.now(),
              workStatus: (activeRec.work_mode?.toUpperCase() || 'WFH') as WorkStatusType,
              description: activeRec.description || activeRec.punch_in_desc || '',
            };
            setActiveSession(session);
            setWorkStatus(session.workStatus);
            setDescription(session.description);
            setPunchInDisplay(formattedIn);
            setPunchOutDisplay('--:--');
            await AsyncStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify(session));
          } else {
            // Live server indicates no active session (punched out or not yet punched in)
            setActiveSession(null);
            setPunchOutDisplay('--:--');
            if (Array.isArray(liveRes.today_records) && liveRes.today_records.length > 0) {
              const latest = liveRes.today_records[0];
              const rawIn = latest.punch_in_time || '';
              setPunchInDisplay(formatTime12(rawIn) || rawIn || '--:--');
            } else if (stored && liveRes.today_records && !activeRec) {
              await AsyncStorage.removeItem(ATTENDANCE_STORAGE_KEY);
            }
          }
        }
      } catch (e) {
        console.warn('Error syncing attendance session with live server:', e);
      }
    })();
  }, [currentUser]);

  // Punch In Handler
  const handlePunchIn = async () => {
    if (activeSession) {
      showWarning('You already have an active attendance session.', 'ALREADY PUNCHED IN');
      return;
    }

    const session: ActiveAttendanceSession = {
      punchInTime: timeStr,
      punchInTimestamp: Date.now(),
      workStatus,
      description: description.trim(),
    };

    try {
      // Call live backend API
      await api.punchAttendance({
        type: 'check_in',
        work_mode: workStatus,
        description: description.trim(),
        cid: currentUser?.cid,
        sid: currentUser?.sid,
        role: currentUser?.role || 'company',
      }).catch(err => {
        console.warn('Backend punch error (saved locally):', err.message);
      });

      await AsyncStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify(session));
      setActiveSession(session);
      setPunchInDisplay(timeStr);
      setPunchOutDisplay('--:--');

      // Save to today's local attendance records cache
      try {
        const existingRaw = await AsyncStorage.getItem(ATTENDANCE_RECORDS_KEY);
        const existingList = existingRaw ? JSON.parse(existingRaw) : [];
        const newRecord = {
          id: Date.now(),
          work_mode: workStatus,
          punch_in_time: timeStr,
          punch_out_time: null,
          description: description.trim(),
          duration: 'Active',
          created_at: new Date().toISOString(),
        };
        await AsyncStorage.setItem(
          ATTENDANCE_RECORDS_KEY,
          JSON.stringify([newRecord, ...existingList])
        );
      } catch { }

      showSuccess(`Punch In recorded successfully (${workStatus}).`, 'PUNCHED IN', {
        label: 'Worklog →',
        onPress: () => navigate('Worklog'),
      });
    } catch (e: any) {
      showError(e.message || 'Could not record punch in.', 'PUNCH IN FAILED');
    }
  };

  // Punch Out Handler
  const handlePunchOut = async () => {
    if (!activeSession) {
      showWarning('No active session found to punch out from.', 'NOT PUNCHED IN');
      return;
    }

    try {
      // Call live backend API
      await api.punchAttendance({
        type: 'check_out',
        work_mode: activeSession.workStatus,
        description: activeSession.description,
        cid: currentUser?.cid,
        sid: currentUser?.sid,
        role: currentUser?.role || 'company',
      }).catch(err => {
        console.warn('Backend punch out error (cleared locally):', err.message);
      });

      const lastPunchIn = activeSession?.punchInTime || punchInDisplay;
      await AsyncStorage.removeItem(ATTENDANCE_STORAGE_KEY);
      setActiveSession(null);
      setDescription('');
      setPunchInDisplay(lastPunchIn || '--:--');
      setPunchOutDisplay('--:--');

      // Update active record in today's local attendance records cache
      try {
        const existingRaw = await AsyncStorage.getItem(ATTENDANCE_RECORDS_KEY);
        if (existingRaw) {
          const list = JSON.parse(existingRaw);
          const updated = list.map((item: any) => {
            if (!item.punch_out_time) {
              return {
                ...item,
                punch_out_time: timeStr,
                duration: 'Completed',
              };
            }
            return item;
          });
          await AsyncStorage.setItem(ATTENDANCE_RECORDS_KEY, JSON.stringify(updated));
        }
      } catch { }

      showSuccess('Punch Out recorded successfully.', 'PUNCHED OUT');
    } catch (e: any) {
      showError(e.message || 'Could not record punch out.', 'PUNCH OUT FAILED');
    }
  };

  const isCompany = currentUser?.role?.toLowerCase() === 'company';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <DotGridBackground dotColor="#84CC16" spacing={24} />

      {/* Top Navbar */}
      {isCompany ? (
        <CompanyNavbar currentScreen="Attendance" />
      ) : (
        <StaffNavbar currentScreen="Attendance" />
      )}

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Attendance Card - Exact Match to Image 1 */}
        <View style={styles.card}>
          {/* User Name Badge Row */}
          <View style={styles.userHeaderRow}>
            <View style={styles.userBadge}>
              <Text style={styles.userIcon}>👤</Text>
              <Text style={styles.userBadgeText} numberOfLines={1}>
                {currentUser?.name || currentUser?.company || 'User'}
              </Text>
            </View>
          </View>

          {/* Top Circular Clock */}
          <View style={styles.clockCircleOuter}>
            <View style={styles.clockCircleInner}>
              <Text style={styles.clockTimeText}>{timeStr || '5:00 PM'}</Text>
              <Text style={styles.clockDateText}>{dateStr || 'FRI, NOV 13'}</Text>
            </View>
          </View>

          {/* Punch In / Punch Out Time Display Box */}
          <View style={styles.punchTimeBox}>
            <View style={styles.punchTimeHalf}>
              <Text style={styles.punchTimeLabelIn}>PUNCH IN</Text>
              <Text
                style={[
                  styles.punchTimeValueIn,
                  punchInDisplay !== '--:--' && styles.punchTimeValueInActive,
                ]}
              >
                {punchInDisplay}
              </Text>
            </View>
            <View style={styles.punchTimeDivider} />
            <View style={styles.punchTimeHalf}>
              <Text style={styles.punchTimeLabelOut}>PUNCH OUT</Text>
              <Text style={styles.punchTimeValueOut}>
                {punchOutDisplay}
              </Text>
            </View>
          </View>

          {/* Work Status Selector */}
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeaderIcon}>🧰</Text>
            <Text style={styles.sectionHeaderText}>WORK STATUS</Text>
          </View>

          <View style={styles.statusButtonsRow}>
            {/* IN OFFICE */}
            <TouchableOpacity
              style={[
                styles.statusBtn,
                workStatus === 'IN OFFICE' && styles.statusBtnActive,
              ]}
              onPress={() => setWorkStatus('IN OFFICE')}
              activeOpacity={0.7}
            >
              <Text style={styles.statusBtnIcon}>💻</Text>
              <Text
                style={[
                  styles.statusBtnText,
                  workStatus === 'IN OFFICE' && styles.statusBtnTextActive,
                ]}
              >
                IN OFFICE
              </Text>
            </TouchableOpacity>

            {/* WFH */}
            <TouchableOpacity
              style={[
                styles.statusBtn,
                workStatus === 'WFH' && styles.statusBtnActive,
              ]}
              onPress={() => setWorkStatus('WFH')}
              activeOpacity={0.7}
            >
              <Text style={styles.statusBtnIcon}>🏠</Text>
              <Text
                style={[
                  styles.statusBtnText,
                  workStatus === 'WFH' && styles.statusBtnTextActive,
                ]}
              >
                WFH
              </Text>
            </TouchableOpacity>

            {/* BREAK */}
            <TouchableOpacity
              style={[
                styles.statusBtn,
                workStatus === 'BREAK' && styles.statusBtnActive,
              ]}
              onPress={() => setWorkStatus('BREAK')}
              activeOpacity={0.7}
            >
              <Text style={styles.statusBtnIcon}>☕</Text>
              <Text
                style={[
                  styles.statusBtnText,
                  workStatus === 'BREAK' && styles.statusBtnTextActive,
                ]}
              >
                BREAK
              </Text>
            </TouchableOpacity>

            {/* OUT OF OFFICE */}
            <TouchableOpacity
              style={[
                styles.statusBtn,
                workStatus === 'OUT OF OFFICE' && styles.statusBtnActive,
              ]}
              onPress={() => setWorkStatus('OUT OF OFFICE')}
              activeOpacity={0.7}
            >
              <Text style={styles.statusBtnIcon}>↪</Text>
              <Text
                style={[
                  styles.statusBtnText,
                  workStatus === 'OUT OF OFFICE' && styles.statusBtnTextActive,
                ]}
              >
                OUT OF OFFICE
              </Text>
            </TouchableOpacity>
          </View>

          {/* Description Section */}
          <View style={styles.descHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.descHeaderIcon}>📄</Text>
              <Text style={styles.sectionHeaderText}>
                {activeSession ? 'DESCRIPTION (RECORDED)' : 'DESCRIPTION'}
              </Text>
            </View>
            {Boolean(activeSession) && (
              <View style={styles.activeSessionBadge}>
                <Text style={styles.activeSessionBadgeText}>ACTIVE SESSION</Text>
              </View>
            )}
          </View>

          <TextInput
            style={[
              styles.descInput,
              Boolean(activeSession) && styles.descInputDisabled,
            ]}
            value={description}
            onChangeText={setDescription}
            placeholder={activeSession ? 'Session recorded' : 'Enter session description (optional)...'}
            placeholderTextColor="#94A3B8"
            multiline
            numberOfLines={3}
            editable={!activeSession}
          />

          {/* Punch Actions */}
          <View style={styles.punchActionRow}>
            {/* PUNCH IN BUTTON */}
            <TouchableOpacity
              style={[
                styles.punchInBtn,
                Boolean(activeSession) && styles.btnDisabled,
              ]}
              onPress={handlePunchIn}
              disabled={Boolean(activeSession)}
              activeOpacity={0.85}
            >
              <Text style={styles.punchInBtnText}>→] PUNCH IN</Text>
            </TouchableOpacity>

            {/* PUNCH OUT BUTTON */}
            <TouchableOpacity
              style={[
                styles.punchOutBtn,
                !activeSession && styles.punchOutBtnInactive,
              ]}
              onPress={handlePunchOut}
              disabled={!activeSession}
              activeOpacity={0.85}
            >
              <Text style={styles.punchOutBtnText}>[→ PUNCH OUT</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Global Footer */}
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
    paddingVertical: 18,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: '#FAFAF7',
    borderRadius: 30,
    borderWidth: 1.5,
    borderColor: '#F3E8C8',
    padding: 20,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 4,
    marginBottom: 12,
  },
  userHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFDF5',
    borderWidth: 1.2,
    borderColor: '#FEF08A',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    maxWidth: 220,
  },
  userIcon: {
    fontSize: 11,
    marginRight: 5,
  },
  userBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1E293B',
    letterSpacing: 0.3,
  },
  clockCircleOuter: {
    alignSelf: 'center',
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 3,
    borderColor: '#FDE68A',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
    marginBottom: 20,
  },
  clockCircleInner: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FEF08A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  clockTimeText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  clockDateText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    marginTop: 2,
    letterSpacing: 0.4,
  },
  punchTimeBox: {
    flexDirection: 'row',
    backgroundColor: '#FEFCE8',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#FEF08A',
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginBottom: 16,
  },
  punchTimeHalf: {
    flex: 1,
    alignItems: 'center',
  },
  punchTimeDivider: {
    width: 1,
    backgroundColor: '#FEF08A',
  },
  punchTimeLabelIn: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  punchTimeValueIn: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  punchTimeValueInActive: {
    color: '#166534', // Deep green matching image "12:50 PM"
  },
  punchTimeLabelOut: {
    fontSize: 10,
    fontWeight: '800',
    color: '#EF4444', // Salmon/red matching user image
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  punchTimeValueOut: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 1.5,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionHeaderIcon: {
    fontSize: 12,
    marginRight: 6,
  },
  sectionHeaderText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#475569',
    letterSpacing: 0.6,
  },
  statusButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 18,
  },
  statusBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  statusBtnActive: {
    backgroundColor: '#FEF9C3',
    borderColor: '#F59E0B',
    borderWidth: 1.5,
  },
  statusBtnIcon: {
    fontSize: 11,
    marginRight: 4,
  },
  statusBtnText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.2,
  },
  statusBtnTextActive: {
    color: '#B45309',
    fontWeight: '900',
  },
  descHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  descHeaderIcon: {
    fontSize: 12,
    marginRight: 6,
  },
  activeSessionBadge: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  activeSessionBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.5,
  },
  descInput: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 14,
    padding: 12,
    fontSize: 12.5,
    color: '#0F172A',
    fontWeight: '600',
    minHeight: 60,
    textAlignVertical: 'top',
    marginBottom: 18,
  },
  descInputDisabled: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
    color: '#64748B',
    opacity: 0.85,
  },
  punchActionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  punchInBtn: {
    flex: 1,
    backgroundColor: '#ECFDF5',
    borderWidth: 1.2,
    borderColor: '#A7F3D0',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  punchInBtnText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#059669',
    letterSpacing: 0.5,
  },
  punchOutBtn: {
    flex: 1,
    backgroundColor: '#EF4444',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  punchOutBtnInactive: {
    backgroundColor: '#F87171',
    opacity: 0.7,
  },
  punchOutBtnText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  btnDisabled: {
    opacity: 0.5,
  },
});

export default AttendanceScreen;
