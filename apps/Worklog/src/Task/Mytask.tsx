import React, { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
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
import { useSnackbar } from '../context/SnackbarContext';
import { api } from '../services/api';

interface MyTaskItem {
  id: string;
  title: string;
  workType: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  status: 'IN PROGRESS' | 'COMPLETED' | 'PENDING';
  description: string;
  dueDate: string;
  createdBy: string;
  createdAt?: string;
  assignedTo?: string;
  steps: { id: string; title: string; assignedTo: string; completed: boolean }[];
}

export type TaskScope = 'assigned' | 'created' | 'all';

const SCOPE_OPTIONS: { label: string; value: TaskScope; icon: string }[] = [
  { label: 'Assigned to Me', value: 'assigned', icon: '📥' },
  { label: 'Created by Me', value: 'created', icon: '✍️' },
  { label: 'All Tasks', value: 'all', icon: '📋' },
];

const FILTER_TABS = ['All', 'In Progress', 'Pending', 'Completed'];

export const MyTasksScreen: React.FC = () => {
  const { currentUser } = useNavigation();
  const { showSuccess, showError } = useSnackbar();
  const [activeTab, setActiveTab] = useState('All');
  const [tasks, setTasks] = useState<MyTaskItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [expandedTasks, setExpandedTasks] = useState<{ [key: string]: boolean }>({});

  // Filter Bar State
  const [selectedType, setSelectedType] = useState('All Types');
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [selectedScope, setSelectedScope] = useState<TaskScope>('assigned');
  const [showScopeModal, setShowScopeModal] = useState(false);
  const [startDateStr, setStartDateStr] = useState('10-11-2026');
  const [endDateStr, setEndDateStr] = useState('16-11-2026');
  const [showDateModal, setShowDateModal] = useState(false);

  const fetchLiveTasks = async () => {
    setLoading(true);
    try {
      // 1. Restore local cache if available
      let localTasks: MyTaskItem[] = [];
      try {
        const cachedRaw = await AsyncStorage.getItem('@worklog_tasks_cache');
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            localTasks = parsed;
            setTasks(parsed);
          }
        }
      } catch {}

      const liveTasks = await api.listTasks();
      if (Array.isArray(liveTasks)) {
        if (liveTasks.length > 0) {
          const defaultCreator = currentUser?.name || currentUser?.company || 'Admin';
          const mapped: MyTaskItem[] = liveTasks.map((item: any, idx: number) => ({
            id: String(item.task_id || item.id || `my-task-${idx}`),
            title: item.title || 'Untitled Task',
            workType: (item.worktype || item.work_type || 'GENERAL').toUpperCase(),
            priority: (item.priority?.toUpperCase() || 'MEDIUM') as 'HIGH' | 'MEDIUM' | 'LOW',
            status: item.status?.toUpperCase() === 'COMPLETED' ? 'COMPLETED' : item.status?.toUpperCase() === 'IN_PROGRESS' || item.status?.toUpperCase() === 'IN PROGRESS' ? 'IN PROGRESS' : 'PENDING',
            description: item.description || '',
            dueDate: item.due_date ? String(item.due_date).substring(0, 10) : 'No due date',
            createdBy: item.creator_name || item.created_by_name || item.created_by || defaultCreator,
            createdAt: item.created_at ? String(item.created_at).substring(0, 10) : '',
            assignedTo: item.assigned_to_name || (item.assigned_to ? `Staff #${item.assigned_to}` : 'Unassigned'),
            steps: Array.isArray(item.notes)
              ? item.notes.map((n: any, nIdx: number) => ({
                  id: String(n.note_id || nIdx),
                  title: n.note || '',
                  assignedTo: n.author_name || item.assigned_to_name || 'Staff',
                  completed: false,
                }))
              : [],
          }));
          setTasks(mapped);
          AsyncStorage.setItem('@worklog_tasks_cache', JSON.stringify(mapped)).catch(() => {});
        } else if (localTasks.length > 0) {
          setTasks(localTasks);
        } else {
          setTasks([]);
        }
      }
    } catch (e) {
      console.warn('Error loading live my tasks:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLiveTasks();
  }, [currentUser]);

  const currentUserName = currentUser?.name || currentUser?.company || '';

  const isTaskAssignedToMe = (task: MyTaskItem) => {
    const cur = currentUserName.trim().toLowerCase();
    const assigned = (task.assignedTo || '').trim().toLowerCase();
    if (!cur && !assigned) return true;
    if (assigned === 'me' || assigned === 'self' || assigned.includes(cur) || (cur && assigned && cur.includes(assigned))) {
      return true;
    }
    return (task.steps || []).some((s) => {
      const stepAssigned = (s.assignedTo || '').trim().toLowerCase();
      return stepAssigned === 'me' || stepAssigned === 'self' || stepAssigned.includes(cur) || (cur && stepAssigned && cur.includes(stepAssigned));
    });
  };

  const isTaskCreatedByMe = (task: MyTaskItem) => {
    const cur = currentUserName.trim().toLowerCase();
    const creator = (task.createdBy || '').trim().toLowerCase();
    if (!cur && !creator) return true;
    return creator === 'me' || creator === 'self' || creator.includes(cur) || (cur && creator && cur.includes(creator));
  };

  const availableTypes = [
    'All Types',
    ...Array.from(new Set(tasks.map((t) => t.workType).filter(Boolean))),
  ];

  const toggleExpand = (id: string) => {
    setExpandedTasks((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleStep = (taskId: string, stepId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId) {
          const updatedSteps = t.steps.map((s) =>
            s.id === stepId ? { ...s, completed: !s.completed } : s
          );
          return { ...t, steps: updatedSteps };
        }
        return t;
      })
    );
  };

  const toggleTaskStatus = async (taskId: string) => {
    let nextStatus: 'PENDING' | 'COMPLETED' = 'COMPLETED';
    const updated = tasks.map((t) => {
      if (t.id === taskId) {
        nextStatus = t.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
        return {
          ...t,
          status: nextStatus,
          steps: t.steps.map((s) => ({ ...s, completed: nextStatus === 'COMPLETED' })),
        };
      }
      return t;
    });
    setTasks(updated);
    AsyncStorage.setItem('@worklog_tasks_cache', JSON.stringify(updated)).catch(() => {});

    try {
      await api.updateTask(taskId, {
        status: nextStatus === 'COMPLETED' ? 'completed' : 'pending',
      });
      showSuccess(`Task marked as ${nextStatus}`, 'TASK UPDATED');
    } catch (e: any) {
      console.warn('Update mytask status on server:', e.message);
      showError(e.message || 'Failed to update task status', 'ERROR');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    const updated = tasks.filter((t) => t.id !== taskId);
    setTasks(updated);
    AsyncStorage.setItem('@worklog_tasks_cache', JSON.stringify(updated)).catch(() => {});
    try {
      const rawId = taskId.replace('my-task-', '').replace('all-task-', '').replace('server-', '');
      if (!isNaN(Number(rawId))) {
        await api.deleteTask(Number(rawId));
      }
      showSuccess('Task deleted successfully!', 'TASK DELETED');
    } catch (e: any) {
      showError(e.message || 'Failed to delete task', 'ERROR');
    }
  };

  const scopedTasks = tasks.filter((t) => {
    if (selectedType !== 'All Types' && t.workType.toUpperCase() !== selectedType.toUpperCase()) return false;
    if (selectedScope === 'assigned' && !isTaskAssignedToMe(t)) return false;
    if (selectedScope === 'created' && !isTaskCreatedByMe(t)) return false;
    return true;
  });

  const filteredTasks = scopedTasks
    .filter((t) => {
      if (activeTab === 'In Progress' && t.status !== 'IN PROGRESS') return false;
      if (activeTab === 'Pending' && t.status !== 'PENDING') return false;
      if (activeTab === 'Completed' && t.status !== 'COMPLETED') return false;
      return true;
    })
    .sort((a, b) => {
      const parseDate = (dStr: string) => {
        const parts = dStr.split('-');
        if (parts.length === 3) {
          return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`).getTime();
        }
        return new Date(dStr).getTime() || 0;
      };
      const timeA = parseDate(a.dueDate);
      const timeB = parseDate(b.dueDate);
      return sortOrder === 'asc' ? timeA - timeB : timeB - timeA;
    });

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <DotGridBackground dotColor="#84CC16" spacing={24} />

      {currentUser?.role === 'staff' ? (
        <StaffNavbar currentScreen="MyTask" />
      ) : (
        <CompanyNavbar currentScreen="MyTask" />
      )}

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Breadcrumb */}
        <View style={styles.breadcrumbRow}>
          <Text style={styles.breadcrumbCategory}>TASKS</Text>
          <Text style={styles.breadcrumbDivider}>›</Text>
          <Text style={styles.breadcrumbCurrent}>MY TASKS</Text>
        </View>

        {/* Heading */}
        <View style={styles.titleSection}>
          <Text style={styles.mainHeading}>
            {selectedScope === 'created' ? (
              <>
                <Text style={styles.headingBlack}>CREATED </Text>
                <Text style={styles.headingOrange}>TASKS</Text>
              </>
            ) : selectedScope === 'assigned' ? (
              <>
                <Text style={styles.headingBlack}>ASSIGNED </Text>
                <Text style={styles.headingOrange}>TASKS</Text>
              </>
            ) : (
              <>
                <Text style={styles.headingBlack}>MY </Text>
                <Text style={styles.headingOrange}>TASKS</Text>
              </>
            )}
          </Text>
        </View>

        {/* Filter Bar (Fits full width, no horizontal scrolling needed) */}
        <View style={styles.filterBarContainer}>
          {/* Work Type Filter */}
          <TouchableOpacity
            style={styles.filterDropdownTrigger}
            onPress={() => setShowTypeModal(true)}
            activeOpacity={0.7}
          >
            <View style={styles.filterIconCircle}>
              <Text style={styles.filterIconText}>🏛</Text>
            </View>
            <Text style={styles.filterDropdownText} numberOfLines={1}>
              {selectedType}
            </Text>
            <Text style={styles.filterChevron}>▼</Text>
          </TouchableOpacity>

          <View style={styles.verticalDivider} />

          {/* 2nd Filter: Scope Selector (Assigned to Me / Created by Me / All Tasks) */}
          <TouchableOpacity
            style={styles.filterDropdownTrigger}
            onPress={() => setShowScopeModal(true)}
            activeOpacity={0.7}
          >
            <View
              style={[
                styles.filterIconCircle,
                { backgroundColor: selectedScope === 'created' ? '#FAF5FF' : '#EFF6FF' },
              ]}
            >
              <Text style={styles.filterIconText}>
                {selectedScope === 'created' ? '✍️' : '👤'}
              </Text>
            </View>
            <Text style={styles.filterDropdownText} numberOfLines={1}>
              {selectedScope === 'assigned'
                ? 'Assigned to Me'
                : selectedScope === 'created'
                ? 'Created by Me'
                : 'All Tasks'}
            </Text>
            <Text style={styles.filterChevron}>▼</Text>
          </TouchableOpacity>

          {/* Right Action Icons matching User Image */}
          <View style={styles.filterActionsGroup}>
            {/* Calendar Icon Button */}
            <TouchableOpacity
              style={styles.filterActionCircle}
              onPress={() => setShowDateModal(true)}
              activeOpacity={0.7}
            >
              <FilterCalendarIcon size={14} color="#EA580C" />
            </TouchableOpacity>

            {/* Reset / Refresh Icon Button */}
            <TouchableOpacity
              style={styles.filterActionCircle}
              activeOpacity={0.7}
              onPress={() => {
                setSelectedType('All Types');
                setSelectedScope('assigned');
                setActiveTab('All');
                setStartDateStr('10-11-2026');
                setEndDateStr('16-11-2026');
              }}
            >
              <FilterResetIcon size={15} color="#EA580C" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Status Pill Tabs */}
        <View style={styles.tabRow}>
          {FILTER_TABS.map((tab) => {
            const count =
              tab === 'All'
                ? scopedTasks.length
                : tab === 'In Progress'
                ? scopedTasks.filter((t) => t.status === 'IN PROGRESS').length
                : tab === 'Pending'
                ? scopedTasks.filter((t) => t.status === 'PENDING').length
                : scopedTasks.filter((t) => t.status === 'COMPLETED').length;

            const isActive = activeTab === tab;
            return (
              <TouchableOpacity
                key={tab}
                style={[styles.tabPill, isActive && styles.tabPillActive]}
                onPress={() => setActiveTab(tab)}
                activeOpacity={0.8}
              >
                <Text style={[styles.tabPillText, isActive && styles.tabPillTextActive]}>
                  {tab} ({count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Section Header & Sorting */}
        <View style={styles.dateHeaderRow}>
          <View style={styles.dateHeaderBadge}>
            <Text style={styles.dateHeaderText}>
              {selectedScope === 'created'
                ? `CREATED BY ME (${filteredTasks.length})`
                : selectedScope === 'assigned'
                ? `MY ASSIGNED TASKS (${filteredTasks.length})`
                : `ALL MY TASKS (${filteredTasks.length})`}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {/* Sort Toggle (Ascending / Descending) */}
            <TouchableOpacity
              style={styles.sortTogglePill}
              onPress={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')}
              activeOpacity={0.8}
            >
              <Text style={styles.sortToggleIcon}>{sortOrder === 'asc' ? '↑' : '↓'}</Text>
              <Text style={styles.sortToggleText}>
                {sortOrder === 'asc' ? 'ASCENDING' : 'DESCENDING'}
              </Text>
            </TouchableOpacity>

            <View style={styles.dayLogsCountPill}>
              <Text style={styles.dayLogsCountText}>{filteredTasks.length} {filteredTasks.length === 1 ? 'Task' : 'Tasks'}</Text>
            </View>
          </View>
        </View>

        {/* Group Card Wrapper matching Mylogs */}
        <View style={styles.groupCardWrapper}>
          {filteredTasks.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyTitle}>No tasks found</Text>
              <Text style={styles.emptySub}>No tasks found in '{activeTab}'</Text>
            </View>
          ) : (
            filteredTasks.map((task, index) => {
              const refNum = String(index + 1).padStart(2, '0');
              const isExpanded = !!expandedTasks[task.id];
              const completedSteps = task.steps.filter((s) => s.completed).length;
              const stepCount = task.steps.length;
              const pct = stepCount > 0 ? Math.round((completedSteps / stepCount) * 100) : 0;
              const isTaskDone = task.status === 'COMPLETED';
              const isCreated = isTaskCreatedByMe(task);
              const isAssigned = isTaskAssignedToMe(task);

              return (
                <View key={task.id} style={styles.rowItem}>
                  {/* Row Top */}
                  <View style={styles.rowItemTop}>
                    <View style={styles.refAndTypeWrap}>
                      <TouchableOpacity
                        style={[styles.refBadge, isTaskDone && styles.refBadgeDone]}
                        onPress={() => toggleTaskStatus(task.id)}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.refText, isTaskDone && styles.refTextDone]}>
                          {isTaskDone ? '✓' : refNum}
                        </Text>
                      </TouchableOpacity>

                      <View style={styles.workTypeBadge}>
                        <Text style={styles.workTypeText} numberOfLines={1}>
                          {task.workType.toUpperCase()}
                        </Text>
                      </View>

                      {isCreated && !isAssigned ? (
                        <View style={styles.myCreatedPill}>
                          <Text style={styles.myCreatedPillText}>✍ CREATED BY ME</Text>
                        </View>
                      ) : (
                        <View style={styles.myAssignPill}>
                          <Text style={styles.myAssignPillText}>👤 ASSIGNED TO ME</Text>
                        </View>
                      )}

                      <View
                        style={[
                          styles.statusBadge,
                          task.status === 'COMPLETED'
                            ? styles.statusBadgeCompleted
                            : task.status === 'IN PROGRESS'
                            ? styles.statusBadgeProgress
                            : styles.statusBadgePending,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            task.status === 'COMPLETED'
                              ? styles.statusTextCompleted
                              : task.status === 'IN PROGRESS'
                              ? styles.statusTextProgress
                              : styles.statusTextPending,
                          ]}
                        >
                          {task.status}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.priorityBadge,
                          task.priority === 'HIGH'
                            ? styles.priorityHigh
                            : task.priority === 'MEDIUM'
                            ? styles.priorityMed
                            : styles.priorityLow,
                        ]}
                      >
                        <Text
                          style={[
                            styles.priorityText,
                            task.priority === 'HIGH'
                              ? styles.priorityHighText
                              : task.priority === 'MEDIUM'
                              ? styles.priorityMedText
                              : styles.priorityLowText,
                          ]}
                        >
                          {task.priority}
                        </Text>
                      </View>
                    </View>

                    {/* Due, Assignee, Created By & Delete */}
                    <View style={styles.timingsCol}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, marginBottom: 3 }}>
                        <View style={styles.dueTimingPill}>
                          <FilterCalendarIcon size={10} color="#D97706" />
                          <Text style={styles.dueTimingText}>Due: {task.dueDate}</Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => handleDeleteTask(task.id)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          activeOpacity={0.7}
                        >
                          <Text style={{ fontSize: 13 }}>🗑️</Text>
                        </TouchableOpacity>
                      </View>

                      {/* Assigned To */}
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 2 }}>
                        <Text style={{ fontSize: 9.5, fontWeight: '600', color: '#64748B' }}>Assigned to:</Text>
                        <Text style={{ fontSize: 10, fontWeight: '800', color: '#D97706' }} numberOfLines={1}>
                          {task.assignedTo || 'Unassigned'}
                        </Text>
                      </View>

                      {/* Created By */}
                      {Boolean(task.createdBy) && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 1 }}>
                          <Text style={{ fontSize: 9.5, fontWeight: '600', color: '#64748B' }}>Created by:</Text>
                          <Text style={{ fontSize: 9.5, fontWeight: '700', color: '#334155' }} numberOfLines={1}>
                            {task.createdBy}
                          </Text>
                        </View>
                      )}

                      {/* Created Date */}
                      {Boolean(task.createdAt) && (
                        <Text style={{ fontSize: 9, fontWeight: '500', color: '#94A3B8', marginTop: 1, textAlign: 'right' }}>
                          Created: {task.createdAt}
                        </Text>
                      )}
                    </View>
                  </View>

                  {/* Task Content */}
                  <View style={styles.descSection}>
                    <Text style={[styles.taskTitle, isTaskDone && styles.taskTitleDone]}>
                      {task.title}
                    </Text>
                    {task.description ? (
                      <View style={styles.notesContainer}>
                        <Text style={styles.notesLabel}>NOTES:</Text>
                        <Text style={styles.taskDescription} numberOfLines={isExpanded ? undefined : 2}>
                          {task.description}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Steps Progress (Always visible if steps exist, or general status progress) */}
                  <View style={styles.stepsHeaderRow}>
                    <View style={styles.stepsLabelWrap}>
                      <Text style={styles.stepsLabelText}>
                        {stepCount > 0
                          ? `STEPS: ${completedSteps}/${stepCount} (${pct}%)`
                          : isTaskDone
                          ? 'STATUS: COMPLETED (100%)'
                          : task.status === 'IN PROGRESS'
                          ? 'STATUS: IN PROGRESS (50%)'
                          : 'STATUS: PENDING (0%)'}
                      </Text>
                      <View style={styles.progressBarTrack}>
                        <View
                          style={[
                            styles.progressBarFill,
                            {
                              width: `${
                                stepCount > 0
                                  ? pct
                                  : isTaskDone
                                  ? 100
                                  : task.status === 'IN PROGRESS'
                                  ? 50
                                  : 0
                              }%`,
                            },
                          ]}
                        />
                      </View>
                    </View>

                    {stepCount > 0 && (
                      <TouchableOpacity
                        style={styles.expandToggleBtn}
                        onPress={() => toggleExpand(task.id)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.expandToggleIcon}>{isExpanded ? '▲' : '▼'}</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* Step Checklist */}
                  {isExpanded && task.steps.length > 0 && (
                    <View style={styles.stepsList}>
                      {task.steps.map((step) => (
                        <TouchableOpacity
                          key={step.id}
                          style={styles.stepRow}
                          onPress={() => toggleStep(task.id, step.id)}
                          activeOpacity={0.7}
                        >
                          <View style={[styles.stepCheckbox, step.completed && styles.stepCheckboxDone]}>
                            {step.completed && <Text style={styles.stepCheckboxCheck}>✓</Text>}
                          </View>
                          <Text
                            style={[styles.stepTitle, step.completed && styles.stepTitleDone]}
                            numberOfLines={2}
                          >
                            {step.title}
                          </Text>
                          <View style={styles.stepAssigneePill}>
                            <Text style={styles.stepAssigneeText}>👤 {step.assignedTo}</Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              );
            })
          )}
        </View>

        <AppFooter />
      </ScrollView>

      {/* Filter by Work Type Modal */}
      {showTypeModal && (
        <Modal
          visible={showTypeModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowTypeModal(false)}
        >
          <TouchableOpacity
            style={styles.dropdownModalBackdrop}
            activeOpacity={1}
            onPress={() => setShowTypeModal(false)}
          >
            <View style={styles.dropdownModalCard}>
              <View style={styles.dropdownModalHeader}>
                <View style={styles.dropdownModalTitleRow}>
                  <Text style={styles.dropdownModalIcon}>🏛</Text>
                  <Text style={styles.dropdownModalTitle}>Filter by Work Type</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setShowTypeModal(false)}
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
                        setShowTypeModal(false);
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

      {/* Scope Filter Modal (Assigned to Me / Created by Me / All Tasks) */}
      {showScopeModal && (
        <Modal
          visible={showScopeModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowScopeModal(false)}
        >
          <TouchableOpacity
            style={styles.dropdownModalBackdrop}
            activeOpacity={1}
            onPress={() => setShowScopeModal(false)}
          >
            <View style={styles.dropdownModalCard}>
              <View style={styles.dropdownModalHeader}>
                <View style={styles.dropdownModalTitleRow}>
                  <Text style={styles.dropdownModalIcon}>👤</Text>
                  <Text style={styles.dropdownModalTitle}>Filter Tasks Scope</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setShowScopeModal(false)}
                  style={styles.dropdownModalCloseBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.dropdownModalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>

              {SCOPE_OPTIONS.map((opt) => {
                const isSelected = selectedScope === opt.value;
                const count =
                  opt.value === 'assigned'
                    ? tasks.filter(isTaskAssignedToMe).length
                    : opt.value === 'created'
                    ? tasks.filter(isTaskCreatedByMe).length
                    : tasks.length;

                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.dropdownMenuItem,
                      isSelected && styles.dropdownMenuItemActive,
                    ]}
                    onPress={() => {
                      setSelectedScope(opt.value);
                      setShowScopeModal(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Text style={{ fontSize: 16 }}>{opt.icon}</Text>
                      <View>
                        <Text
                          style={[
                            styles.dropdownMenuText,
                            isSelected && styles.dropdownMenuTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                        <Text style={styles.dropdownMenuSubText}>
                          {count} {count === 1 ? 'task' : 'tasks'}
                        </Text>
                      </View>
                    </View>
                    {isSelected && <Text style={styles.dropdownCheckMark}>✓</Text>}
                  </TouchableOpacity>
                );
              })}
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
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FEF9C3',
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 32,
  },
  breadcrumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  breadcrumbCategory: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
  },
  breadcrumbDivider: {
    fontSize: 11,
    color: '#94A3B8',
  },
  breadcrumbCurrent: {
    fontSize: 10,
    fontWeight: '800',
    color: '#D97706',
    letterSpacing: 0.6,
  },
  titleSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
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

  /* Web-like Filter Bar */
  filterBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    marginBottom: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
    width: '100%',
  },
  filterDropdownTrigger: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 4,
    gap: 4,
  },
  filterIconCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F3E8FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterIconText: {
    fontSize: 10,
  },
  filterDropdownText: {
    fontSize: 11,
    fontWeight: '700',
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
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 5,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 3,
  },
  dateChipText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#1E293B',
    fontVariant: ['tabular-nums'],
  },
  calendarIcon: {
    fontSize: 9,
  },
  arrowText: {
    fontSize: 9,
    color: '#F59E0B',
    fontWeight: '900',
  },
  filterCircleBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#FDE68A',
    backgroundColor: '#FFFBEB',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 'auto',
  },
  filterCircleBtnText: {
    fontSize: 13,
    color: '#D97706',
    fontWeight: '900',
  },

  /* Filter Tabs */
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 6,
  },
  tabPill: {
    backgroundColor: '#FAFAF7',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F3E8FF',
  },
  tabPillActive: {
    backgroundColor: '#FF7A00',
    borderColor: '#FF7A00',
    shadowColor: '#FF7A00',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  tabPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  tabPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },

  /* Date / Section Header */
  dateHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  dateHeaderBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E0E7FF',
  },
  dateHeaderText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#4F46E5',
    letterSpacing: 0.5,
  },
  sortTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  sortToggleIcon: {
    fontSize: 11,
    fontWeight: '900',
    color: '#EA580C',
  },
  sortToggleText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.5,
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
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
  },

  /* Group Card Wrapper */
  groupCardWrapper: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 2,
    marginBottom: 8,
  },
  rowItem: {
    paddingVertical: 9,
    paddingHorizontal: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  rowItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  refAndTypeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
    flex: 1,
  },
  refBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  refBadgeDone: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  refText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#4338CA',
  },
  refTextDone: {
    color: '#059669',
  },
  workTypeBadge: {
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  workTypeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#15803D',
    letterSpacing: 0.3,
  },
  myAssignPill: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  myAssignPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  myCreatedPill: {
    backgroundColor: '#FAF5FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#E9D5FF',
  },
  myCreatedPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#7E22CE',
  },
  statusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
  },
  statusBadgePending: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
  },
  statusBadgeProgress: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  statusBadgeCompleted: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  statusBadgeText: {
    fontSize: 9,
    fontWeight: '800',
  },
  statusTextPending: {
    color: '#475569',
  },
  statusTextProgress: {
    color: '#2563EB',
  },
  statusTextCompleted: {
    color: '#059669',
  },
  priorityBadge: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
  },
  priorityHigh: {
    backgroundColor: '#FFE4E6',
  },
  priorityMed: {
    backgroundColor: '#FEF3C7',
  },
  priorityLow: {
    backgroundColor: '#F1F5F9',
  },
  priorityText: {
    fontSize: 9,
    fontWeight: '800',
  },
  priorityHighText: {
    color: '#E11D48',
  },
  priorityMedText: {
    color: '#D97706',
  },
  priorityLowText: {
    color: '#64748B',
  },
  timingsCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  dueTimingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
    backgroundColor: '#FFFBEB',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  dueTimingText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#D97706',
  },
  createdText: {
    fontSize: 9,
    fontWeight: '600',
    color: '#64748B',
  },
  descSection: {
    marginTop: 2,
    marginBottom: 2,
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  taskTitleDone: {
    textDecorationLine: 'line-through',
    color: '#94A3B8',
  },
  taskDescription: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 15,
    flex: 1,
  },
  notesContainer: {
    marginTop: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
  },
  notesLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#F59E0B',
    letterSpacing: 0.5,
  },
  stepsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 5,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  stepsLabelWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepsLabelText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.5,
  },
  progressBarTrack: {
    flex: 0.5,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#10B981',
  },
  expandToggleBtn: {
    padding: 4,
  },
  expandToggleIcon: {
    fontSize: 10,
    color: '#64748B',
  },
  stepsList: {
    marginTop: 6,
    gap: 6,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  stepCheckbox: {
    width: 14,
    height: 14,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  stepCheckboxDone: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  stepCheckboxCheck: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  stepTitle: {
    flex: 1,
    fontSize: 11,
    color: '#334155',
    fontWeight: '600',
  },
  stepTitleDone: {
    textDecorationLine: 'line-through',
    color: '#94A3B8',
  },
  stepAssigneePill: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  stepAssigneeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#2563EB',
  },
  emptyContainer: {
    padding: 24,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 11,
    color: '#94A3B8',
  },

  /* Dropdown Filter Modals */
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
  dropdownMenuSubText: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: '600',
    marginTop: 1,
  },
  dropdownCheckMark: {
    fontSize: 14,
    fontWeight: '800',
    color: '#D97706',
  },
});
