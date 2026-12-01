import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { DotGridBackground } from '../components/DotGridBackground';
import { CompanyNavbar } from '../navbar/company/company';
import { StaffNavbar } from '../navbar/staff/staff';
import { AppFooter } from '../components/AppFooter';
import { DateRangePickerModal } from '../components/DateRangePickerModal';
import { FilterCalendarIcon, FilterResetIcon } from '../components/Icons';
import { useNavigation } from '../navigation/NavigationContext';
import { api } from '../services/api';

interface AttendanceRecord {
  id?: string | number;
  ref: string;
  mode: string;
  punchIn: string;
  punchOut?: string;
  duration?: string;
  description: string;
  status: 'ACTIVE' | 'COMPLETED';
}

interface GroupedAttendance {
  dateHeader: string;
  dateKey: string;
  records: AttendanceRecord[];
}

const getTodayDMY = (): string => {
  const d = new Date();
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
};

const getNDaysAgoDMY = (days: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
};

const toISODate = (dmy: string): string => {
  const parts = dmy.split('-');
  if (parts.length === 3) {
    if (parts[0].length === 4) return dmy; // Already YYYY-MM-DD
    return `${parts[2]}-${parts[1]}-${parts[0]}`; // DD-MM-YYYY -> YYYY-MM-DD
  }
  return dmy;
};

// Formats timestamp strings like "2026-11-23 14:04:03" or "14:04" into "2:04 PM"
const formatTime12h = (val?: string | number | null): string => {
  if (!val || val === '-' || val === 'None' || val === 'null' || val === 'undefined') {
    return '-';
  }
  const rawStr = String(val).trim();

  // If already in 12h format e.g. "1:04 PM"
  if (/^\d{1,2}:\d{2}(:\d{2})?\s*(AM|PM)$/i.test(rawStr)) {
    const m = rawStr.match(/^(\d{1,2}:\d{2})(?::\d{2})?\s*(AM|PM)$/i);
    if (m) {
      return `${m[1]} ${m[2].toUpperCase()}`;
    }
    return rawStr.toUpperCase();
  }

  // If ISO/MySQL string like "2026-11-23 14:04:03" or "2026-11-23T14:04:03"
  const timePart = rawStr.includes(' ')
    ? rawStr.split(' ')[1]
    : rawStr.includes('T')
    ? rawStr.split('T')[1]
    : rawStr;

  if (timePart && timePart.includes(':')) {
    const parts = timePart.split(':');
    let hours = parseInt(parts[0], 10);
    const minutes = parts[1] ? parts[1].substring(0, 2) : '00';
    if (!isNaN(hours)) {
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12 || 12;
      return `${hours}:${minutes} ${ampm}`;
    }
  }
  return rawStr;
};

// Calculates duration like "56m" or "2h 57m"
const calculateDuration = (startTime?: string | null, endTime?: string | null): string => {
  if (!startTime) return '--';
  if (!endTime || endTime === '-' || endTime === 'None' || endTime === 'null') return 'Active';

  const parseToMinutes = (t: string): number | null => {
    const raw = t.includes(' ') ? t.split(' ')[1] : t.includes('T') ? t.split('T')[1] : t;
    if (raw && raw.includes(':')) {
      const parts = raw.split(':');
      let h = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      if (/pm/i.test(raw) && h < 12) h += 12;
      if (/am/i.test(raw) && h === 12) h = 0;
      if (!isNaN(h) && !isNaN(m)) return h * 60 + m;
    }
    return null;
  };

  const sMins = parseToMinutes(startTime);
  const eMins = parseToMinutes(endTime);
  if (sMins === null || eMins === null) return '--';

  let diff = eMins - sMins;
  if (diff < 0) diff += 1440; // overnight wrap
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
};

// Formats YYYY-MM-DD into "MON, NOV 23, 2026"
const formatDateHeader = (dateKey: string): string => {
  if (!dateKey || dateKey === 'Unknown Date') return 'TODAY';
  try {
    const parts = dateKey.split('-');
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
  } catch {}
  return dateKey.toUpperCase();
};

// Extracts YYYY-MM-DD from an item
const getItemDateKey = (item: any): string => {
  const raw = item.punch_in_time || item.date || item.punch_date || item.created_at;
  if (typeof raw === 'string') {
    const matchISO = raw.match(/^\d{4}-\d{2}-\d{2}/);
    if (matchISO) return matchISO[0];
    const matchDMY = raw.match(/^(\d{2})-(\d{2})-(\d{4})/);
    if (matchDMY) return `${matchDMY[3]}-${matchDMY[2]}-${matchDMY[1]}`;
  }
  return 'Unknown Date';
};

const SAMPLE_ATTENDANCE: GroupedAttendance[] = [
  {
    dateHeader: 'MON, NOV 23, 2026',
    dateKey: '2026-11-23',
    records: [
      {
        ref: '01',
        mode: 'WFH',
        punchIn: '1:04 PM',
        punchOut: '-',
        duration: 'Active',
        description: 'Working',
        status: 'ACTIVE',
      },
      {
        ref: '02',
        mode: 'Break',
        punchIn: '12:30 PM',
        punchOut: '1:03 PM',
        duration: '33m',
        description: 'Lunch break',
        status: 'COMPLETED',
      },
      {
        ref: '03',
        mode: 'WFH',
        punchIn: '9:32 AM',
        punchOut: '12:30 PM',
        duration: '2h 57m',
        description: 'Start',
        status: 'COMPLETED',
      },
    ],
  },
  {
    dateHeader: 'SAT, NOV 21, 2026',
    dateKey: '2026-11-21',
    records: [
      {
        ref: '04',
        mode: 'WFH',
        punchIn: '1:02 PM',
        punchOut: '6:54 PM',
        duration: '5h 52m',
        description: 'Working',
        status: 'COMPLETED',
      },
      {
        ref: '05',
        mode: 'Break',
        punchIn: '12:31 PM',
        punchOut: '1:02 PM',
        duration: '30m',
        description: 'Lunch break',
        status: 'COMPLETED',
      },
      {
        ref: '06',
        mode: 'WFH',
        punchIn: '9:30 AM',
        punchOut: '12:31 PM',
        duration: '3h 1m',
        description: 'working',
        status: 'COMPLETED',
      },
    ],
  },
  {
    dateHeader: 'FRI, NOV 20, 2026',
    dateKey: '2026-11-20',
    records: [
      {
        ref: '07',
        mode: 'WFH',
        punchIn: '9:30 AM',
        punchOut: '6:30 PM',
        duration: '9h 0m',
        description: 'Regular worklog & tasks',
        status: 'COMPLETED',
      },
    ],
  },
];

const MODES = ['All Modes', 'WFH', 'Break', 'In Office', 'Out of Office'];

export const MyAttendanceScreen: React.FC = () => {
  const { currentUser } = useNavigation();

  // Filters (Defaults to last 7 days ending today)
  const [selectedMode, setSelectedMode] = useState('All Modes');
  const [modeDropdownOpen, setModeDropdownOpen] = useState(false);
  const [startDateStr, setStartDateStr] = useState(() => getNDaysAgoDMY(6));
  const [endDateStr, setEndDateStr] = useState(() => getTodayDMY());
  const [showDateModal, setShowDateModal] = useState(false);
  const [attendanceList, setAttendanceList] = useState<GroupedAttendance[]>(SAMPLE_ATTENDANCE);
  const [loading, setLoading] = useState(false);

  // Fetch live attendance from backend
  const fetchLiveAttendance = async () => {
    setLoading(true);
    try {
      const [listRes, todayRes] = await Promise.allSettled([
        api.listAttendance({
          role: currentUser?.role || 'company',
          cid: currentUser?.cid,
          sid: currentUser?.sid,
        }),
        api.getTodayAttendance({
          role: currentUser?.role || 'company',
          cid: currentUser?.cid,
          sid: currentUser?.sid,
        }),
      ]);

      let data: any[] = [];
      if (listRes.status === 'fulfilled' && Array.isArray(listRes.value)) {
        data = [...listRes.value];
      }

      // Check if today has an active session from server not yet in the list
      if (todayRes.status === 'fulfilled' && todayRes.value) {
        const todayData = todayRes.value;
        const activeRec = todayData?.active_session || todayData?.data;
        if (activeRec && (!activeRec.punch_out_time || activeRec.punch_out_time === 'None' || activeRec.punch_out_time === '')) {
          const activeId = activeRec.attendance_id || activeRec.id || 'active-live';
          const alreadyExists = data.some(
            (d) => String(d.id || d.attendance_id) === String(activeId) ||
                   (d.punch_in_time === activeRec.punch_in_time && !d.punch_out_time)
          );
          if (!alreadyExists) {
            data.unshift(activeRec);
          }
        }
      }

      if (data.length > 0) {
        // 1. Group records by YYYY-MM-DD
        const groups: { [dateKey: string]: any[] } = {};
        data.forEach((item: any) => {
          const dateKey = getItemDateKey(item);
          if (!groups[dateKey]) {
            groups[dateKey] = [];
          }
          groups[dateKey].push(item);
        });

        // 2. Sort dates in descending order (newest date first)
        const sortedDates = Object.keys(groups).sort((a, b) => {
          if (a === 'Unknown Date') return 1;
          if (b === 'Unknown Date') return -1;
          return new Date(b).getTime() - new Date(a).getTime();
        });

        // 3. Sequential global ref counting (01, 02, 03... across dates)
        let globalRefCounter = 1;
        const formatted: GroupedAttendance[] = sortedDates.map((dateKey) => {
          const dayRecords = groups[dateKey];

          // Sort records: active first, then newest punch_in_time first
          dayRecords.sort((a: any, b: any) => {
            const aActive = !a.punch_out_time || a.punch_out_time === '' || a.punch_out_time === 'None' ? 0 : 1;
            const bActive = !b.punch_out_time || b.punch_out_time === '' || b.punch_out_time === 'None' ? 0 : 1;
            if (aActive !== bActive) return aActive - bActive;
            return String(b.punch_in_time || '').localeCompare(String(a.punch_in_time || ''));
          });

          const records: AttendanceRecord[] = dayRecords.map((item: any) => {
            const isCompleted = !!item.punch_out_time &&
              item.punch_out_time !== '-' &&
              item.punch_out_time !== 'None' &&
              item.punch_out_time !== '';

            const formattedIn = formatTime12h(item.punch_in_time || item.in_time);
            const formattedOut = isCompleted ? formatTime12h(item.punch_out_time || item.out_time) : '-';
            const duration = isCompleted
              ? (item.duration || calculateDuration(item.punch_in_time, item.punch_out_time))
              : 'Active';

            return {
              id: item.id || item.attendance_id,
              ref: String(globalRefCounter++).padStart(2, '0'),
              mode: item.work_mode || item.mode || 'WFH',
              punchIn: formattedIn,
              punchOut: formattedOut,
              duration: duration,
              description: item.description || item.note || item.punch_in_desc || 'Working',
              status: isCompleted ? 'COMPLETED' : 'ACTIVE',
            };
          });

          return {
            dateHeader: formatDateHeader(dateKey),
            dateKey: dateKey,
            records,
          };
        });

        setAttendanceList(formatted);
      }
    } catch (e) {
      console.warn('Could not fetch live attendance list:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLiveAttendance();
  }, [currentUser]);

  const isCompany = currentUser?.role?.toLowerCase() === 'company';

  // Subheader badge text e.g. "Nov 17 to Nov 23"
  const rangeBadgeText = useMemo(() => {
    try {
      const parseDMY = (dStr: string) => {
        const parts = dStr.split('-');
        if (parts.length === 3) {
          if (parts[0].length === 4) {
            return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
          }
          return new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
        }
        return new Date(dStr);
      };
      const d1 = parseDMY(startDateStr);
      const d2 = parseDMY(endDateStr);
      if (!isNaN(d1.getTime()) && !isNaN(d2.getTime())) {
        const f1 = d1.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const f2 = d2.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        return `${f1} to ${f2}`;
      }
    } catch {}
    return `${startDateStr} to ${endDateStr}`;
  }, [startDateStr, endDateStr]);

  // Filter records by mode and date range
  const filteredData = useMemo(() => {
    const startISO = toISODate(startDateStr);
    const endISO = toISODate(endDateStr);

    return attendanceList
      .filter((group) => {
        if (!startDateStr || !endDateStr || !group.dateKey || group.dateKey === 'Unknown Date') {
          return true;
        }
        return group.dateKey >= startISO && group.dateKey <= endISO;
      })
      .map((group) => {
        if (selectedMode === 'All Modes') return group;
        return {
          ...group,
          records: group.records.filter(
            (r) => r.mode.toLowerCase() === selectedMode.toLowerCase()
          ),
        };
      })
      .filter((group) => group.records.length > 0);
  }, [attendanceList, selectedMode, startDateStr, endDateStr]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <DotGridBackground dotColor="#84CC16" spacing={24} />

      {/* Top Navbar */}
      {isCompany ? (
        <CompanyNavbar currentScreen="MyAttendance" />
      ) : (
        <StaffNavbar currentScreen="MyAttendance" />
      )}

      {/* Filter Bar */}
      <View style={styles.filterBar}>
        {/* Brand Title */}
        <View style={styles.brandTitleWrap}>
          <Text style={styles.brandTitleBlack}>ATTEN</Text>
          <Text style={styles.brandTitleOrange}>DANCE</Text>
        </View>

        {/* Filter Controls Row: Mode + Date Range + Action Circles */}
        <View style={styles.filterControlsRow}>
          {/* Mode Selector */}
          <TouchableOpacity
            style={styles.modeDropdownTrigger}
            onPress={() => setModeDropdownOpen(!modeDropdownOpen)}
            activeOpacity={0.8}
          >
            <Text style={styles.modeIcon}>🏛</Text>
            <Text style={styles.modeTriggerText}>{selectedMode}</Text>
            <Text style={styles.modeArrowText}>▾</Text>
          </TouchableOpacity>

          {/* Date Range Box (with clean vector calendar icons matching Image 3) */}
          <TouchableOpacity
            style={styles.dateRangeBox}
            onPress={() => setShowDateModal(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.dateBoxText}>{startDateStr}</Text>
            <View style={styles.calIconWrap}>
              <FilterCalendarIcon size={10} color="#EA580C" />
            </View>
            <Text style={styles.dateBoxArrow}>→</Text>
            <Text style={styles.dateBoxText}>{endDateStr}</Text>
            <View style={styles.calIconWrap}>
              <FilterCalendarIcon size={10} color="#EA580C" />
            </View>
          </TouchableOpacity>

          {/* Action Icons */}
          <View style={styles.filterActionsGroup}>
            {/* Calendar Icon Button */}
            <TouchableOpacity
              style={styles.filterActionCircle}
              activeOpacity={0.7}
              onPress={() => setShowDateModal(true)}
            >
              <FilterCalendarIcon size={13} color="#EA580C" />
            </TouchableOpacity>

            {/* Reset / Refresh Button */}
            <TouchableOpacity
              style={styles.filterActionCircle}
              activeOpacity={0.7}
              onPress={() => {
                setSelectedMode('All Modes');
                setStartDateStr(getNDaysAgoDMY(6));
                setEndDateStr(getTodayDMY());
                fetchLiveAttendance();
              }}
            >
              <FilterResetIcon size={13} color="#EA580C" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Mode Dropdown Modal */}
      {modeDropdownOpen && (
        <Modal
          visible={modeDropdownOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setModeDropdownOpen(false)}
        >
          <TouchableOpacity
            style={styles.dropdownBackdrop}
            activeOpacity={1}
            onPress={() => setModeDropdownOpen(false)}
          >
            <View style={styles.dropdownMenu}>
              <View style={styles.dropdownModalHeader}>
                <Text style={styles.dropdownModalTitle}>Filter by Mode</Text>
                <TouchableOpacity
                  onPress={() => setModeDropdownOpen(false)}
                  style={styles.dropdownModalCloseBtn}
                >
                  <Text style={styles.dropdownModalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>
              {MODES.map((mode) => (
                <TouchableOpacity
                  key={mode}
                  style={[
                    styles.dropdownMenuItem,
                    selectedMode === mode && styles.dropdownMenuItemActive,
                  ]}
                  onPress={() => {
                    setSelectedMode(mode);
                    setModeDropdownOpen(false);
                  }}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.dropdownMenuText,
                      selectedMode === mode && styles.dropdownMenuTextActive,
                    ]}
                  >
                    {mode}
                  </Text>
                  {selectedMode === mode && <Text style={styles.dropdownCheckMark}>✓</Text>}
                </TouchableOpacity>
              ))}
            </View>
          </TouchableOpacity>
        </Modal>
      )}

      {/* Interactive Visual Calendar Modal */}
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

      {/* Subheader: MY ATTENDANCE + Dynamic Date Range Badge */}
      <View style={styles.subHeaderRow}>
        <Text style={styles.subHeaderTitle}>MY ATTENDANCE</Text>
        <View style={styles.rangeBadge}>
          <Text style={styles.rangeBadgeText}>{rangeBadgeText}</Text>
        </View>
      </View>

      {/* Attendance Table (Exact Web Format, 100% Responsive, No Left/Right Scroll) */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color="#EA580C" />
          </View>
        ) : null}

        {/* Table Column Headers (Single line, strictly sized to fit screen without wrapping) */}
        <View style={styles.tableHeaderRow}>
          <View style={styles.colRef}>
            <Text style={styles.thCell} numberOfLines={1}>REF.</Text>
          </View>
          <View style={styles.colMode}>
            <Text style={styles.thCell} numberOfLines={1}>WORK MODE</Text>
          </View>
          <View style={styles.colPunch}>
            <Text style={styles.thCell} numberOfLines={1}>PUNCH IN & OUT</Text>
          </View>
          <View style={styles.colDuration}>
            <Text style={styles.thCell} numberOfLines={1}>DURATION</Text>
          </View>
          <View style={styles.colDesc}>
            <Text style={styles.thCell} numberOfLines={1}>DESCRIPTION</Text>
          </View>
          <View style={styles.colStatus}>
            <Text style={[styles.thCell, { textAlign: 'right' }]} numberOfLines={1}>STATUS</Text>
          </View>
        </View>

        {/* Date Group Sections */}
        {filteredData.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📂</Text>
            <Text style={styles.emptyText}>No Active Logs Discovered</Text>
          </View>
        ) : (
          filteredData.map((group) => (
            <View key={group.dateHeader} style={styles.dateGroupContainer}>
              {/* Date Divider Row with Line */}
              <View style={styles.dateDividerRow}>
                <View style={styles.dateGroupBanner}>
                  <Text style={styles.dateGroupBannerText}>{group.dateHeader}</Text>
                </View>
                <View style={styles.dateDividerLine} />
              </View>

              {/* White Card for Records on this Date */}
              <View style={styles.dateRecordsCard}>
                {group.records.map((item, index) => {
                  const isActive = item.status === 'ACTIVE';
                  const isBreak = item.mode.toLowerCase() === 'break';
                  const isOut = item.mode.toLowerCase() === 'out of office';
                  const isInOffice = item.mode.toLowerCase() === 'in office';
                  const hasOut = item.punchOut && item.punchOut !== '-' && item.punchOut !== 'None';

                  return (
                    <View
                      key={item.ref}
                      style={[
                        styles.tableRow,
                        index !== group.records.length - 1 && styles.tableRowBorder,
                      ]}
                    >
                      {/* REF Circle */}
                      <View style={styles.colRef}>
                        <View style={styles.refCircle}>
                          <Text style={styles.refCircleText}>{item.ref}</Text>
                        </View>
                      </View>

                      {/* WORK MODE CHIP */}
                      <View style={styles.colMode}>
                        <View
                          style={[
                            styles.modeChip,
                            isBreak
                              ? styles.modeChipBreak
                              : isOut
                              ? styles.modeChipOut
                              : isInOffice
                              ? styles.modeChipInOffice
                              : styles.modeChipWFH,
                          ]}
                        >
                          <Text style={styles.modeChipIcon}>
                            {isBreak ? '☕' : isOut ? '🚪' : isInOffice ? '🏢' : '⌂'}
                          </Text>
                          <Text
                            style={[
                              styles.modeChipText,
                              isBreak
                                ? styles.modeChipTextBreak
                                : isOut
                                ? styles.modeChipTextOut
                                : isInOffice
                                ? styles.modeChipTextInOffice
                                : styles.modeChipTextWFH,
                            ]}
                            numberOfLines={1}
                          >
                            {item.mode}
                          </Text>
                        </View>
                      </View>

                      {/* PUNCH IN & OUT */}
                      <View style={styles.colPunch}>
                        <View style={styles.punchTimesWrap}>
                          <Text style={styles.punchInText} numberOfLines={1}>
                            {item.punchIn}
                          </Text>
                          <Text style={styles.punchArrowText}> → </Text>
                          <Text
                            style={hasOut ? styles.punchOutText : styles.punchOutEmpty}
                            numberOfLines={1}
                          >
                            {item.punchOut || '-'}
                          </Text>
                        </View>
                      </View>

                      {/* DURATION */}
                      <View style={styles.colDuration}>
                        {isActive ? (
                          <View style={styles.activeDurationBadge}>
                            <View style={styles.activeGreenDot} />
                            <Text style={styles.activeDurationText} numberOfLines={1}>
                              Active
                            </Text>
                          </View>
                        ) : (
                          <View style={styles.durationBadge}>
                            <Text style={styles.durationClockIcon}>⏱</Text>
                            <Text style={styles.durationBadgeText} numberOfLines={1}>
                              {item.duration}
                            </Text>
                          </View>
                        )}
                      </View>

                      {/* DESCRIPTION */}
                      <View style={styles.colDesc}>
                        <Text style={styles.tdDesc} numberOfLines={1} ellipsizeMode="tail">
                          {item.description}
                        </Text>
                      </View>

                      {/* STATUS PILL */}
                      <View style={styles.colStatus}>
                        <View
                          style={[
                            styles.statusPill,
                            isActive ? styles.statusPillActive : styles.statusPillDone,
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusPillText,
                              isActive ? styles.statusPillTextActive : styles.statusPillTextDone,
                            ]}
                            numberOfLines={1}
                          >
                            {item.status}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          ))
        )}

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
  filterBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#FEF08A',
  },
  brandTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  brandTitleBlack: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 0.8,
  },
  brandTitleOrange: {
    fontSize: 16,
    fontWeight: '900',
    color: '#EA580C',
    letterSpacing: 0.8,
  },
  filterControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  modeDropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 7,
    paddingVertical: 4.5,
    borderRadius: 14,
  },
  modeIcon: {
    fontSize: 10,
    marginRight: 2,
  },
  modeTriggerText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#0F766E',
  },
  modeArrowText: {
    fontSize: 9,
    color: '#0F766E',
    marginLeft: 2,
    fontWeight: '900',
  },
  dateRangeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 7,
    paddingVertical: 4.5,
    borderRadius: 14,
    gap: 2,
  },
  dateBoxText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#334155',
    fontVariant: ['tabular-nums'],
  },
  calIconWrap: {
    marginHorizontal: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dateBoxArrow: {
    fontSize: 9.5,
    color: '#EA580C',
    fontWeight: '800',
    marginHorizontal: 1,
  },
  filterActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
  dropdownBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  dropdownMenu: {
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
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginVertical: 2,
  },
  dropdownMenuItemActive: {
    backgroundColor: '#F0FDFA',
  },
  dropdownMenuText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  dropdownMenuTextActive: {
    color: '#0F766E',
    fontWeight: '800',
  },
  dropdownCheckMark: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F766E',
  },
  subHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 4,
  },
  subHeaderTitle: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#64748B',
    letterSpacing: 0.8,
  },
  rangeBadge: {
    backgroundColor: '#FFEDD5',
    borderWidth: 1,
    borderColor: '#FED7AA',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 8,
  },
  rangeBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#C2410C',
  },
  scrollContent: {
    paddingHorizontal: 8,
    paddingTop: 4,
    paddingBottom: 28,
  },
  loadingWrap: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingVertical: 7,
    marginBottom: 4,
  },
  thCell: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.2,
  },
  colRef: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colMode: {
    width: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colPunch: {
    width: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colDuration: {
    width: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colDesc: {
    flex: 1,
    minWidth: 50,
    paddingHorizontal: 3,
    justifyContent: 'center',
  },
  colStatus: {
    width: 62,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  dateGroupContainer: {
    marginBottom: 12,
  },
  dateDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  dateGroupBanner: {
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
  },
  dateGroupBannerText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#334155',
    letterSpacing: 0.5,
  },
  dateDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dateRecordsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  tableRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  refCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  refCircleText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 1.5,
  },
  modeChipWFH: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  modeChipBreak: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  modeChipInOffice: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  modeChipOut: {
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  modeChipIcon: {
    fontSize: 9.5,
  },
  modeChipText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  modeChipTextWFH: {
    color: '#059669',
  },
  modeChipTextBreak: {
    color: '#D97706',
  },
  modeChipTextInOffice: {
    color: '#EA580C',
  },
  modeChipTextOut: {
    color: '#E11D48',
  },
  punchTimesWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  punchInText: {
    color: '#059669',
    fontWeight: '800',
    fontSize: 9.5,
    fontVariant: ['tabular-nums'],
  },
  punchArrowText: {
    color: '#94A3B8',
    fontSize: 8.5,
    fontWeight: '700',
  },
  punchOutText: {
    color: '#E11D48',
    fontWeight: '800',
    fontSize: 9.5,
    fontVariant: ['tabular-nums'],
  },
  punchOutEmpty: {
    color: '#94A3B8',
    fontWeight: '700',
    fontSize: 9.5,
  },
  activeDurationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 2,
  },
  activeGreenDot: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.5,
    backgroundColor: '#10B981',
  },
  activeDurationText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#059669',
  },
  durationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 1.5,
  },
  durationClockIcon: {
    fontSize: 9,
  },
  durationBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#334155',
    fontVariant: ['tabular-nums'],
  },
  tdDesc: {
    fontSize: 10.5,
    color: '#1E293B',
    fontWeight: '600',
  },
  statusPill: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPillActive: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  statusPillDone: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  statusPillText: {
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0,
  },
  statusPillTextActive: {
    color: '#EA580C',
  },
  statusPillTextDone: {
    color: '#059669',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyIcon: {
    fontSize: 28,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#94A3B8',
  },
});

export default MyAttendanceScreen;
