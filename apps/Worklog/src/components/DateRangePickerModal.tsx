import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
} from 'react-native';

interface DateRangePickerModalProps {
  visible: boolean;
  onClose: () => void;
  startDate: string; // DD-MM-YYYY
  endDate: string;   // DD-MM-YYYY
  onApply: (startDMY: string, endDMY: string) => void;
  title?: string;
}

export const DateRangePickerModal: React.FC<DateRangePickerModalProps> = ({
  visible,
  onClose,
  startDate,
  endDate,
  onApply,
  title = 'Select Date Range',
}) => {
  const [selectingStep, setSelectingStep] = useState<'start' | 'end'>('start');
  const [tempStartDate, setTempStartDate] = useState(startDate);
  const [tempEndDate, setTempEndDate] = useState(endDate);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());

  useEffect(() => {
    if (visible) {
      setTempStartDate(startDate);
      setTempEndDate(endDate);
      setSelectingStep('start');
      const parts = startDate.split('-');
      if (parts.length === 3) {
        const d = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const y = parseInt(parts[2], 10);
        const parsed = new Date(y, m, d);
        if (!isNaN(parsed.getTime())) {
          setCalendarMonth(parsed);
        }
      }
    }
  }, [visible, startDate, endDate]);

  const parseDMY = (dmy: string): Date | null => {
    const parts = dmy.split('-');
    if (parts.length === 3) {
      const d = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const y = parseInt(parts[2], 10);
      return new Date(y, m, d);
    }
    return null;
  };

  const formatToDMY = (d: Date): string => {
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  };

  const setPreset = (type: 'today' | '7days' | 'month') => {
    const today = new Date();
    const endStr = formatToDMY(today);
    let startStr = endStr;

    if (type === '7days') {
      const past = new Date();
      past.setDate(past.getDate() - 6);
      startStr = formatToDMY(past);
    } else if (type === 'month') {
      const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      startStr = formatToDMY(startOfMonth);
    }

    setTempStartDate(startStr);
    setTempEndDate(endStr);
    setCalendarMonth(new Date());
    setSelectingStep('start');
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={onClose}
        />

        <View style={styles.calendarModalCard}>
          {/* Header */}
          <View style={styles.calHeaderRow}>
            <View>
              <Text style={styles.calModalTitle}>{title}</Text>
              <Text style={styles.calModalSubtitle}>
                {selectingStep === 'start' ? '1. Tap Start Date' : '2. Tap End Date'}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.calCloseBtn}>
              <Text style={styles.calCloseBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Selected Range Display Badges */}
          <View style={styles.calSelectedRangeRow}>
            <TouchableOpacity
              style={[
                styles.calRangeBadge,
                selectingStep === 'start' && styles.calRangeBadgeActive,
              ]}
              onPress={() => setSelectingStep('start')}
              activeOpacity={0.7}
            >
              <Text style={styles.calRangeBadgeLabel}>START</Text>
              <Text style={styles.calRangeBadgeVal}>{tempStartDate}</Text>
            </TouchableOpacity>

            <Text style={styles.calArrow}>→</Text>

            <TouchableOpacity
              style={[
                styles.calRangeBadge,
                selectingStep === 'end' && styles.calRangeBadgeActive,
              ]}
              onPress={() => setSelectingStep('end')}
              activeOpacity={0.7}
            >
              <Text style={styles.calRangeBadgeLabel}>END</Text>
              <Text style={styles.calRangeBadgeVal}>{tempEndDate}</Text>
            </TouchableOpacity>
          </View>

          {/* Quick Preset Buttons */}
          <View style={styles.presetsRow}>
            <TouchableOpacity
              style={styles.presetChip}
              onPress={() => setPreset('today')}
              activeOpacity={0.7}
            >
              <Text style={styles.presetChipText}>Today</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.presetChip}
              onPress={() => setPreset('7days')}
              activeOpacity={0.7}
            >
              <Text style={styles.presetChipText}>Last 7 Days</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.presetChip}
              onPress={() => setPreset('month')}
              activeOpacity={0.7}
            >
              <Text style={styles.presetChipText}>This Month</Text>
            </TouchableOpacity>
          </View>

          {/* Month Navigation */}
          <View style={styles.monthNavRow}>
            <TouchableOpacity
              onPress={() => {
                const m = new Date(calendarMonth);
                m.setMonth(m.getMonth() - 1);
                setCalendarMonth(m);
              }}
              style={styles.monthArrowBtn}
              activeOpacity={0.7}
            >
              <Text style={styles.monthArrowText}>◀</Text>
            </TouchableOpacity>

            <Text style={styles.monthNavTitle}>
              {calendarMonth.toLocaleString('default', { month: 'long', year: 'numeric' })}
            </Text>

            <TouchableOpacity
              onPress={() => {
                const m = new Date(calendarMonth);
                m.setMonth(m.getMonth() + 1);
                setCalendarMonth(m);
              }}
              style={styles.monthArrowBtn}
              activeOpacity={0.7}
            >
              <Text style={styles.monthArrowText}>▶</Text>
            </TouchableOpacity>
          </View>

          {/* Weekday headers */}
          <View style={styles.weekdaysRow}>
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((w) => (
              <Text key={w} style={styles.weekdayText}>
                {w}
              </Text>
            ))}
          </View>

          {/* Days Grid */}
          <View style={styles.daysGrid}>
            {(() => {
              const year = calendarMonth.getFullYear();
              const month = calendarMonth.getMonth();
              const firstDayIndex = new Date(year, month, 1).getDay();
              const totalDays = new Date(year, month + 1, 0).getDate();

              const gridItems = [];
              // Empty leading slots
              for (let i = 0; i < firstDayIndex; i++) {
                gridItems.push(<View key={`empty-${i}`} style={styles.dayCellEmpty} />);
              }

              const sDate = parseDMY(tempStartDate);
              const eDate = parseDMY(tempEndDate);

              for (let day = 1; day <= totalDays; day++) {
                const cellDate = new Date(year, month, day);
                const cellDMY = formatToDMY(cellDate);

                const isStart = tempStartDate === cellDMY;
                const isEnd = tempEndDate === cellDMY;
                const isInRange =
                  sDate && eDate && cellDate > sDate && cellDate < eDate;

                gridItems.push(
                  <TouchableOpacity
                    key={`day-${day}`}
                    style={[
                      styles.dayCell,
                      (isStart || isEnd) && styles.dayCellSelected,
                      isInRange && styles.dayCellInRange,
                    ]}
                    onPress={() => {
                      if (selectingStep === 'start') {
                        setTempStartDate(cellDMY);
                        setSelectingStep('end');
                      } else {
                        // If picked end date is earlier than start, reset start
                        if (sDate && cellDate < sDate) {
                          setTempStartDate(cellDMY);
                          setSelectingStep('end');
                        } else {
                          setTempEndDate(cellDMY);
                        }
                      }
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.dayCellText,
                        (isStart || isEnd) && styles.dayCellTextSelected,
                        isInRange && styles.dayCellTextInRange,
                      ]}
                    >
                      {day}
                    </Text>
                  </TouchableOpacity>
                );
              }

              return gridItems;
            })()}
          </View>

          {/* Action Row */}
          <View style={styles.calActionRow}>
            <TouchableOpacity
              style={styles.calCancelBtn}
              onPress={onClose}
              activeOpacity={0.7}
            >
              <Text style={styles.calCancelText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.calApplyBtn}
              onPress={() => {
                onApply(tempStartDate, tempEndDate);
                onClose();
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.calApplyText}>Apply Range</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  calendarModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 12,
  },
  calHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  calModalTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  calModalSubtitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#D97706',
    marginTop: 2,
  },
  calCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  calCloseBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#64748B',
  },
  calSelectedRangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  calRangeBadge: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  calRangeBadgeActive: {
    borderColor: '#3B82F6',
    backgroundColor: '#EFF6FF',
  },
  calRangeBadgeLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    marginBottom: 2,
  },
  calRangeBadgeVal: {
    fontSize: 11,
    fontWeight: '900',
    color: '#0F172A',
  },
  calArrow: {
    fontSize: 14,
    fontWeight: '900',
    color: '#94A3B8',
    marginHorizontal: 8,
  },
  presetsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  presetChip: {
    flex: 1,
    paddingVertical: 6,
    backgroundColor: '#FFFBEB',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
    alignItems: 'center',
  },
  presetChipText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#D97706',
  },
  monthNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  monthArrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  monthArrowText: {
    fontSize: 11,
    color: '#334155',
  },
  monthNavTitle: {
    fontSize: 13,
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
    width: 40,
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
    backgroundColor: '#D97706',
  },
  dayCellInRange: {
    backgroundColor: '#FEF3C7',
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
    color: '#B45309',
    fontWeight: '800',
  },
  calActionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  calCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  calCancelText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  calApplyBtn: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#D97706',
  },
  calApplyText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
