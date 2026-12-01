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
  TextInput,
  Alert,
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

interface AllTaskItem {
  id: string;
  title: string;
  workType: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  status: 'IN PROGRESS' | 'PENDING' | 'COMPLETED';
  description: string;
  dueDate: string;
  assignedTo: string;
  createdBy?: string;
  createdAt?: string;
  steps: { id: string; title: string; assignedTo: string; completed: boolean }[];
}

const FILTER_TABS = ['All', 'In Progress', 'Pending', 'Completed'];

export const TaskScreen: React.FC = () => {
  const { currentUser } = useNavigation();
  const { showSuccess, showError, showWarning } = useSnackbar();
  const [activeTab, setActiveTab] = useState('All');
  const [tasks, setTasks] = useState<AllTaskItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [showModal, setShowModal] = useState(false);

  // Live lookup lists
  const [workTypesList, setWorkTypesList] = useState<any[]>([]);
  const [staffList, setStaffList] = useState<any[]>([]);

  // Filter Bar State
  const [selectedType, setSelectedType] = useState('All Types');
  const [selectedStaff, setSelectedStaff] = useState('All Staff');
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [startDateStr, setStartDateStr] = useState('10-11-2026');
  const [endDateStr, setEndDateStr] = useState('16-11-2026');
  const [showDateModal, setShowDateModal] = useState(false);

  const fetchLiveTasks = async () => {
    setLoading(true);
    try {
      // 1. Restore local cache if available
      let localTasks: AllTaskItem[] = [];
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

      const [liveTasks, liveTypes, liveStaff] = await Promise.allSettled([
        api.listTasks(),
        api.getWorktypes(),
        api.listStaff(),
      ]);

      if (liveTasks.status === 'fulfilled' && Array.isArray(liveTasks.value)) {
        if (liveTasks.value.length > 0) {
          const defaultCreator = currentUser?.name || currentUser?.company || 'Admin';
          const mapped: AllTaskItem[] = liveTasks.value.map((item: any, idx: number) => ({
            id: String(item.task_id || item.id || `task-${idx}`),
            title: item.title || 'Untitled Task',
            workType: (item.worktype || item.work_type || 'GENERAL').toUpperCase(),
            priority: (item.priority?.toUpperCase() || 'MEDIUM') as 'HIGH' | 'MEDIUM' | 'LOW',
            status: item.status?.toUpperCase() === 'COMPLETED' ? 'COMPLETED' : item.status?.toUpperCase() === 'IN_PROGRESS' || item.status?.toUpperCase() === 'IN PROGRESS' ? 'IN PROGRESS' : 'PENDING',
            description: item.description || '',
            dueDate: item.due_date ? String(item.due_date).substring(0, 10) : 'No due date',
            assignedTo: item.assigned_to_name || (item.assigned_to ? `Staff #${item.assigned_to}` : 'Unassigned'),
            createdBy: item.creator_name || item.created_by_name || item.created_by || defaultCreator,
            createdAt: item.created_at ? String(item.created_at).substring(0, 10) : '',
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

      if (liveTypes.status === 'fulfilled' && Array.isArray(liveTypes.value) && liveTypes.value.length > 0) {
        setWorkTypesList(liveTypes.value);
        if (liveTypes.value[0]?.worktype) {
          setNewWorkType(liveTypes.value[0].worktype);
        }
      }

      if (liveStaff.status === 'fulfilled' && Array.isArray(liveStaff.value) && liveStaff.value.length > 0) {
        setStaffList(liveStaff.value);
        if (liveStaff.value[0]?.name) {
          setNewAssignedTo(liveStaff.value[0].name);
        }
      }
    } catch (e) {
      console.warn('Error loading live tasks:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLiveTasks();
  }, [currentUser]);

  const availableTypes = [
    'All Types',
    ...Array.from(new Set(tasks.map((t) => t.workType).filter(Boolean))),
  ];
  const availableStaff = [
    'All Staff',
    ...Array.from(new Set(tasks.map((t) => t.assignedTo).filter(Boolean))),
  ];

  const [expandedTasks, setExpandedTasks] = useState<{ [key: string]: boolean }>({});

  // Staff and Work Type lookup options
  const staffOptions: string[] = [
    'Unassigned',
    ...Array.from(
      new Set(
        [
          currentUser?.name,
          ...staffList.map((s) => s.name || s.full_name || (s.sid ? `Staff #${s.sid}` : '')).filter(Boolean),
          ...tasks.map((t) => t.assignedTo).filter(Boolean),
        ].filter(Boolean)
      )
    ),
  ];

  const workTypeOptions: string[] = [
    ...Array.from(
      new Set(
        [
          ...workTypesList.map((w) => (w.worktype || w.name || '').toUpperCase()).filter(Boolean),
          'FRONTEND',
          'BACKEND DEVELOPMENT',
          'QUALITY ASSURANCE',
          'DESIGN',
          'GENERAL',
        ]
      )
    ),
  ];

  const getDefaultDueDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
  };

  // Modal Form State
  const [newTitle, setNewTitle] = useState('');
  const [newWorkType, setNewWorkType] = useState('FRONTEND');
  const [newAssignedTo, setNewAssignedTo] = useState('Unassigned');
  const [newPriority, setNewPriority] = useState<'HIGH' | 'MEDIUM' | 'LOW'>('MEDIUM');
  const [newDueDate, setNewDueDate] = useState(getDefaultDueDate());
  const [newDescription, setNewDescription] = useState('');
  const [newSteps, setNewSteps] = useState<{ id: string; title: string; assignedTo: string }[]>([
    { id: '1', title: '', assignedTo: 'Unassigned' },
  ]);

  // Dropdown Pickers inside Create Task
  const [showModalWorkTypePicker, setShowModalWorkTypePicker] = useState(false);
  const [showModalStaffPicker, setShowModalStaffPicker] = useState(false);
  const [stepStaffPickerIndex, setStepStaffPickerIndex] = useState<number | null>(null);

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
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId) {
          nextStatus = t.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
          return {
            ...t,
            status: nextStatus,
            steps: t.steps.map((s) => ({ ...s, completed: nextStatus === 'COMPLETED' })),
          };
        }
        return t;
      })
    );

    // Sync with live server
    try {
      await api.updateTask(taskId, {
        status: nextStatus === 'COMPLETED' ? 'completed' : 'pending',
      });
      showSuccess(`Task marked as ${nextStatus}`, 'TASK UPDATED');
    } catch (e: any) {
      console.warn('Update task status on server:', e.message);
      showError(e.message || 'Failed to update task status', 'UPDATE FAILED');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    const updated = tasks.filter((t) => t.id !== taskId);
    setTasks(updated);
    AsyncStorage.setItem('@worklog_tasks_cache', JSON.stringify(updated)).catch(() => {});
    try {
      const rawId = taskId.replace('all-task-', '').replace('server-', '');
      if (!isNaN(Number(rawId))) {
        await api.deleteTask(Number(rawId));
      }
      showSuccess('Task deleted successfully!', 'TASK DELETED');
    } catch (e: any) {
      showError(e.message || 'Failed to delete task', 'DELETE FAILED');
    }
  };

  const handleCreateTask = async () => {
    if (!newTitle.trim()) {
      showWarning('Please enter a task title', 'REQUIRED');
      return;
    }

    const validSteps = newSteps
      .filter((s) => s.title.trim().length > 0)
      .map((s, idx) => ({
        id: `step-${Date.now()}-${idx}`,
        title: s.title.trim(),
        assignedTo: s.assignedTo || newAssignedTo || 'Unassigned',
        completed: false,
      }));

    const now = new Date();
    const createdDateStr = `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
    const creatorName = currentUser?.name || currentUser?.company || 'Company Admin';

    const newTask: AllTaskItem = {
      id: `all-task-${Date.now()}`,
      title: newTitle.trim(),
      workType: newWorkType || 'GENERAL',
      priority: newPriority,
      status: 'PENDING',
      description: newDescription.trim() || 'No description provided.',
      dueDate: newDueDate || createdDateStr,
      assignedTo: newAssignedTo || 'Unassigned',
      createdBy: creatorName,
      createdAt: createdDateStr,
      steps: validSteps,
    };

    const updatedTasks = [newTask, ...tasks];
    setTasks(updatedTasks);
    setExpandedTasks((prev) => ({ ...prev, [newTask.id]: true }));
    AsyncStorage.setItem('@worklog_tasks_cache', JSON.stringify(updatedTasks)).catch(() => {});

    // Reset Form
    setNewTitle('');
    setNewDescription('');
    setNewDueDate(getDefaultDueDate());
    setNewSteps([{ id: '1', title: '', assignedTo: newAssignedTo || 'Unassigned' }]);
    setShowModal(false);
    showSuccess('Task created successfully!', 'TASK CREATED');

    // Call live server to create task
    try {
      const matchingWid = workTypesList.find(
        (w) => (w.worktype || w.name)?.toUpperCase() === newWorkType.toUpperCase()
      )?.wid;
      const matchingStaff = staffList.find(
        (s) => (s.name || s.full_name)?.toUpperCase() === newAssignedTo.toUpperCase()
      );
      const assignedToId = matchingStaff?.sid || matchingStaff?.id;

      await api.createTask({
        title: newTitle.trim(),
        description: newDescription.trim(),
        wid: matchingWid,
        assigned_to: assignedToId,
        priority: newPriority.toLowerCase(),
        due_date: newDueDate,
        breakdown: JSON.stringify(validSteps),
      });
      fetchLiveTasks();
    } catch (e: any) {
      console.warn('Backend task create error:', e.message);
      showError(e.message || 'Failed to save task to server', 'ERROR');
    }
  };

  const filteredTasks = tasks
    .filter((t) => {
      if (activeTab === 'In Progress' && t.status !== 'IN PROGRESS') return false;
      if (activeTab === 'Pending' && t.status !== 'PENDING') return false;
      if (activeTab === 'Completed' && t.status !== 'COMPLETED') return false;
      if (selectedType !== 'All Types' && t.workType.toUpperCase() !== selectedType.toUpperCase()) return false;
      if (selectedStaff !== 'All Staff' && t.assignedTo?.toUpperCase() !== selectedStaff.toUpperCase()) return false;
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
        <StaffNavbar currentScreen="Task" />
      ) : (
        <CompanyNavbar currentScreen="Task" />
      )}

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Breadcrumb matching Image */}
        <View style={styles.breadcrumbRow}>
          <Text style={styles.breadcrumbCategory}>TASKS</Text>
          <Text style={styles.breadcrumbDivider}> › </Text>
          <Text style={styles.breadcrumbCurrent}>TASK</Text>
        </View>

        {/* Heading + New Task Button matching Image */}
        <View style={styles.titleSection}>
          <Text style={styles.mainHeading}>
            <Text style={styles.headingBlack}>TA</Text>
            <Text style={styles.headingOrange}>SK</Text>
          </Text>

          <TouchableOpacity
            style={styles.newTaskButton}
            onPress={() => setShowModal(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.newTaskButtonIcon}>+</Text>
            <Text style={styles.newTaskButtonText}>NEW TASK</Text>
          </TouchableOpacity>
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

          {/* Staff Filter */}
          <TouchableOpacity
            style={styles.filterDropdownTrigger}
            onPress={() => setShowStaffModal(true)}
            activeOpacity={0.7}
          >
            <View style={[styles.filterIconCircle, { backgroundColor: '#EFF6FF' }]}>
              <Text style={styles.filterIconText}>👤</Text>
            </View>
            <Text style={styles.filterDropdownText} numberOfLines={1}>
              {selectedStaff}
            </Text>
            <Text style={styles.filterChevron}>▼</Text>
          </TouchableOpacity>

          {/* Right Action Icons matching User Image */}
          <View style={styles.filterActionsGroup}>
            {/* Calendar Icon Button with Orange Circle */}
            <TouchableOpacity
              style={styles.filterActionCircleOrange}
              onPress={() => setShowDateModal(true)}
              activeOpacity={0.7}
            >
              <FilterCalendarIcon size={14} color="#EA580C" />
            </TouchableOpacity>

            {/* Reset / Refresh Icon Button with Yellow Circle */}
            <TouchableOpacity
              style={styles.filterActionCircleYellow}
              activeOpacity={0.7}
              onPress={() => {
                setSelectedType('All Types');
                setSelectedStaff('All Staff');
                setActiveTab('All');
                setStartDateStr('10-11-2026');
                setEndDateStr('16-11-2026');
              }}
            >
              <FilterResetIcon size={15} color="#EA580C" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Pill Tabs for Status */}
        <View style={styles.tabRow}>
          {FILTER_TABS.map((tab) => {
            const count =
              tab === 'All'
                ? tasks.length
                : tab === 'In Progress'
                ? tasks.filter((t) => t.status === 'IN PROGRESS').length
                : tab === 'Pending'
                ? tasks.filter((t) => t.status === 'PENDING').length
                : tasks.filter((t) => t.status === 'COMPLETED').length;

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

        {/* Date / Section Header & Sorting */}
        <View style={styles.dateHeaderRow}>
          <View style={styles.dateHeaderBadge}>
            <Text style={styles.dateHeaderText}>TASK LIST ({filteredTasks.length})</Text>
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
              <Text style={styles.emptySub}>No tasks matching '{activeTab}' filter</Text>
            </View>
          ) : (
            filteredTasks.map((task, index) => {
              const refNum = String(index + 1).padStart(2, '0');
              const isExpanded = !!expandedTasks[task.id];
              const completedSteps = task.steps.filter((s) => s.completed).length;
              const stepCount = task.steps.length;
              const pct = stepCount > 0 ? Math.round((completedSteps / stepCount) * 100) : 0;
              const isTaskDone = task.status === 'COMPLETED';

              return (
                <View key={task.id} style={styles.rowItem}>
                  {/* Row Top: Ref Badge, Category Badge, Status Badge, Priority Badge on Left; Due Date & Assignee on Right */}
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

                  {/* Task Content: Full Width Title & Notes */}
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

                  {/* Steps section */}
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

                  {/* Expanded Step Checklist */}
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

      {/* Create New Task Modal */}
      <Modal visible={showModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTitleWrap}>
                <View style={styles.modalPlusCircle}>
                  <Text style={styles.modalPlusText}>+</Text>
                </View>
                <Text style={styles.modalTitle}>Create New Task</Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowModal(false)}
                style={styles.modalCloseBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>TASK TITLE *</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Build login screen, Fix mobile bug"
                placeholderTextColor="#94A3B8"
                value={newTitle}
                onChangeText={setNewTitle}
              />

              {/* Work Type, Priority & Due Date in clean compact row */}
              <View style={styles.formRow}>
                {/* Work Type Dropdown */}
                <View style={[styles.formCol, { flex: 1.2 }]}>
                  <Text style={styles.inputLabel}>WORK TYPE *</Text>
                  <TouchableOpacity
                    style={styles.dropdownSelectorSmall}
                    onPress={() => setShowModalWorkTypePicker(true)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.dropdownSelectorSmallText} numberOfLines={1}>
                      {newWorkType || 'Select Type'}
                    </Text>
                    <Text style={styles.dropdownChevronSmall}>▼</Text>
                  </TouchableOpacity>
                </View>

                {/* Priority Segmented */}
                <View style={[styles.formCol, { flex: 1 }]}>
                  <Text style={styles.inputLabel}>PRIORITY</Text>
                  <View style={styles.prioritySelectorRow}>
                    {(['HIGH', 'MEDIUM', 'LOW'] as const).map((p) => {
                      const active = newPriority === p;
                      return (
                        <TouchableOpacity
                          key={p}
                          style={[
                            styles.priorityOptionBtn,
                            active &&
                              (p === 'HIGH'
                                ? styles.priorityOptionHigh
                                : p === 'MEDIUM'
                                ? styles.priorityOptionMed
                                : styles.priorityOptionLow),
                          ]}
                          onPress={() => setNewPriority(p)}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.priorityOptionText,
                              active &&
                                (p === 'HIGH'
                                  ? styles.priorityOptionTextHigh
                                  : p === 'MEDIUM'
                                  ? styles.priorityOptionTextMed
                                  : styles.priorityOptionTextLow),
                            ]}
                          >
                            {p[0]}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* Due Date */}
                <View style={[styles.formCol, { flex: 1.1 }]}>
                  <Text style={styles.inputLabel}>DUE DATE *</Text>
                  <TextInput
                    style={[styles.textInput, { marginBottom: 0, paddingVertical: 8 }]}
                    placeholder="DD-MM-YYYY"
                    placeholderTextColor="#94A3B8"
                    value={newDueDate}
                    onChangeText={setNewDueDate}
                  />
                </View>
              </View>

              <Text style={[styles.inputLabel, { marginTop: 10 }]}>DESCRIPTION</Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                placeholder="Short notes or details about the task..."
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={2}
                value={newDescription}
                onChangeText={setNewDescription}
              />

              {/* Steps Checklist builder with Per-Step Staff Dropdown */}
              <View style={styles.stepsBuilderHeader}>
                <Text style={styles.inputLabel}>
                  STEPS CHECKLIST {newSteps.length > 0 ? `(${newSteps.length})` : ''}
                </Text>
                <TouchableOpacity
                  onPress={() =>
                    setNewSteps([
                      ...newSteps,
                      {
                        id: String(Date.now()),
                        title: '',
                        assignedTo: newAssignedTo || 'Unassigned',
                      },
                    ])
                  }
                >
                  <Text style={styles.addStepLink}>+ Add Step</Text>
                </TouchableOpacity>
              </View>

              {newSteps.map((step, idx) => (
                <View key={step.id} style={styles.stepBuilderCard}>
                  <View style={styles.stepInputRow}>
                    <View style={styles.stepIndexBadge}>
                      <Text style={styles.stepIndexText}>{idx + 1}</Text>
                    </View>
                    <TextInput
                      style={[styles.textInput, { flex: 1, marginBottom: 0, marginRight: 6 }]}
                      placeholder={`Step ${idx + 1} (e.g. Design mockups, write tests)`}
                      placeholderTextColor="#94A3B8"
                      value={step.title}
                      onChangeText={(txt) => {
                        const updated = [...newSteps];
                        updated[idx].title = txt;
                        setNewSteps(updated);
                      }}
                    />
                    {newSteps.length > 1 && (
                      <TouchableOpacity
                        style={styles.removeStepBtn}
                        onPress={() => {
                          const updated = newSteps.filter((_, i) => i !== idx);
                          setNewSteps(updated);
                        }}
                      >
                        <Text style={styles.removeStepText}>✕</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* Step Assign Staff Dropdown */}
                  <View style={styles.stepStaffRow}>
                    <Text style={styles.stepStaffLabel}>Assign step to:</Text>
                    <TouchableOpacity
                      style={styles.stepStaffDropdownBtn}
                      onPress={() => setStepStaffPickerIndex(idx)}
                      activeOpacity={0.7}
                    >
                      <Text style={{ fontSize: 11 }}>👤</Text>
                      <Text style={styles.stepStaffDropdownText} numberOfLines={1}>
                        {step.assignedTo || 'Assign to Staff'}
                      </Text>
                      <Text style={styles.stepStaffChevron}>▼</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              {/* Whole Task Assign Staff Dropdown (Restored Directly After Steps) */}
              <View style={styles.wholeTaskAssignWrap}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text style={styles.inputLabel}>ASSIGN TO (WHOLE TASK) *</Text>
                  <Text style={styles.wholeTaskBadge}>OVERALL OWNER</Text>
                </View>
                <TouchableOpacity
                  style={styles.dropdownSelector}
                  onPress={() => setShowModalStaffPicker(true)}
                  activeOpacity={0.7}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <View style={styles.assigneeAvatarCircle}>
                      <Text style={{ fontSize: 14 }}>👤</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.dropdownSelectorText} numberOfLines={1}>
                        {newAssignedTo || 'Select Staff Member'}
                      </Text>
                      <Text style={styles.dropdownSelectorSub}>
                        Primary assignee responsible for the overall task
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.dropdownChevron}>▼</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.modalButtonsRow}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => setShowModal(false)}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.submitButton}
                  onPress={handleCreateTask}
                  activeOpacity={0.8}
                >
                  <Text style={styles.submitButtonText}>Save Task</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal: Select Work Type for Create Task */}
      {showModalWorkTypePicker && (
        <Modal
          visible={showModalWorkTypePicker}
          transparent
          animationType="fade"
          onRequestClose={() => setShowModalWorkTypePicker(false)}
        >
          <TouchableOpacity
            style={styles.dropdownModalBackdrop}
            activeOpacity={1}
            onPress={() => setShowModalWorkTypePicker(false)}
          >
            <View style={styles.dropdownModalCard}>
              <View style={styles.dropdownModalHeader}>
                <View style={styles.dropdownModalTitleRow}>
                  <Text style={styles.dropdownModalIcon}>🏛</Text>
                  <Text style={styles.dropdownModalTitle}>Select Work Type</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setShowModalWorkTypePicker(false)}
                  style={styles.dropdownModalCloseBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.dropdownModalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
                {workTypeOptions.map((type) => {
                  const isSelected = newWorkType.toUpperCase() === type.toUpperCase();
                  return (
                    <TouchableOpacity
                      key={type}
                      style={[styles.dropdownMenuItem, isSelected && styles.dropdownMenuItemActive]}
                      onPress={() => {
                        setNewWorkType(type);
                        setShowModalWorkTypePicker(false);
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.dropdownMenuText, isSelected && styles.dropdownMenuTextActive]}>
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

      {/* Modal: Select Whole Task Staff Assignee */}
      {showModalStaffPicker && (
        <Modal
          visible={showModalStaffPicker}
          transparent
          animationType="fade"
          onRequestClose={() => setShowModalStaffPicker(false)}
        >
          <TouchableOpacity
            style={styles.dropdownModalBackdrop}
            activeOpacity={1}
            onPress={() => setShowModalStaffPicker(false)}
          >
            <View style={styles.dropdownModalCard}>
              <View style={styles.dropdownModalHeader}>
                <View style={styles.dropdownModalTitleRow}>
                  <Text style={styles.dropdownModalIcon}>👤</Text>
                  <Text style={styles.dropdownModalTitle}>Assign Whole Task</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setShowModalStaffPicker(false)}
                  style={styles.dropdownModalCloseBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.dropdownModalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
                {staffOptions.map((staff) => {
                  const isSelected = newAssignedTo === staff;
                  return (
                    <TouchableOpacity
                      key={staff}
                      style={[styles.dropdownMenuItem, isSelected && styles.dropdownMenuItemActive]}
                      onPress={() => {
                        setNewAssignedTo(staff);
                        setShowModalStaffPicker(false);
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.dropdownMenuText, isSelected && styles.dropdownMenuTextActive]}>
                        {staff}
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

      {/* Modal: Select Step Staff Assignee */}
      {stepStaffPickerIndex !== null && (
        <Modal
          visible={stepStaffPickerIndex !== null}
          transparent
          animationType="fade"
          onRequestClose={() => setStepStaffPickerIndex(null)}
        >
          <TouchableOpacity
            style={styles.dropdownModalBackdrop}
            activeOpacity={1}
            onPress={() => setStepStaffPickerIndex(null)}
          >
            <View style={styles.dropdownModalCard}>
              <View style={styles.dropdownModalHeader}>
                <View style={styles.dropdownModalTitleRow}>
                  <Text style={styles.dropdownModalIcon}>👤</Text>
                  <Text style={styles.dropdownModalTitle}>
                    Assign Step {stepStaffPickerIndex + 1}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setStepStaffPickerIndex(null)}
                  style={styles.dropdownModalCloseBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.dropdownModalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
                {staffOptions.map((staff) => {
                  const isSelected = newSteps[stepStaffPickerIndex]?.assignedTo === staff;
                  return (
                    <TouchableOpacity
                      key={staff}
                      style={[styles.dropdownMenuItem, isSelected && styles.dropdownMenuItemActive]}
                      onPress={() => {
                        const updated = [...newSteps];
                        updated[stepStaffPickerIndex].assignedTo = staff;
                        setNewSteps(updated);
                        setStepStaffPickerIndex(null);
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.dropdownMenuText, isSelected && styles.dropdownMenuTextActive]}>
                        {staff}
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

      {/* Filter by Staff Modal */}
      {showStaffModal && (
        <Modal
          visible={showStaffModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowStaffModal(false)}
        >
          <TouchableOpacity
            style={styles.dropdownModalBackdrop}
            activeOpacity={1}
            onPress={() => setShowStaffModal(false)}
          >
            <View style={styles.dropdownModalCard}>
              <View style={styles.dropdownModalHeader}>
                <View style={styles.dropdownModalTitleRow}>
                  <Text style={styles.dropdownModalIcon}>👤</Text>
                  <Text style={styles.dropdownModalTitle}>Filter by Staff</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setShowStaffModal(false)}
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
                {availableStaff.map((staff) => {
                  const isSelected = selectedStaff === staff;
                  return (
                    <TouchableOpacity
                      key={staff}
                      style={[
                        styles.dropdownMenuItem,
                        isSelected && styles.dropdownMenuItemActive,
                      ]}
                      onPress={() => {
                        setSelectedStaff(staff);
                        setShowStaffModal(false);
                      }}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.dropdownMenuText,
                          isSelected && styles.dropdownMenuTextActive,
                        ]}
                      >
                        {staff}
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
    color: '#EA580C',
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
  newTaskButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF7A00',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    gap: 5,
    shadowColor: '#FF7A00',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  newTaskButtonIcon: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  newTaskButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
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
  filterActionCircleOrange: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#F97316',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterActionCircleYellow: {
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
  assignedToText: {
    fontSize: 9.5,
    fontWeight: '700',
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
    lineHeight: 16,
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

  /* Create Modal */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: 16,
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    maxHeight: '90%',
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 12,
  },
  modalHeaderTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalPlusCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalPlusText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#D97706',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalCloseText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '800',
  },
  modalBody: {
    maxHeight: 460,
  },
  inputLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#475569',
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    fontSize: 12,
    color: '#0F172A',
    fontWeight: '600',
    marginBottom: 10,
  },
  textArea: {
    height: 60,
    textAlignVertical: 'top',
  },
  formRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  formCol: {
    flex: 1,
  },
  dropdownSelectorSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 8,
    minHeight: 38,
  },
  dropdownSelectorSmallText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  dropdownChevronSmall: {
    fontSize: 8,
    color: '#94A3B8',
    marginLeft: 3,
  },
  prioritySelectorRow: {
    flexDirection: 'row',
    gap: 2,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 2.5,
    height: 38,
    alignItems: 'center',
  },
  priorityOptionBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 32,
    borderRadius: 7,
  },
  priorityOptionHigh: {
    backgroundColor: '#FFE4E6',
  },
  priorityOptionMed: {
    backgroundColor: '#FEF3C7',
  },
  priorityOptionLow: {
    backgroundColor: '#E2E8F0',
  },
  priorityOptionText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#64748B',
  },
  priorityOptionTextHigh: {
    color: '#E11D48',
  },
  priorityOptionTextMed: {
    color: '#D97706',
  },
  priorityOptionTextLow: {
    color: '#334155',
  },
  stepBuilderCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 8,
    marginBottom: 8,
  },
  stepStaffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F6',
  },
  stepStaffLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#64748B',
  },
  stepStaffDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
  },
  stepStaffDropdownText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0F172A',
    maxWidth: 120,
  },
  stepStaffChevron: {
    fontSize: 8,
    color: '#64748B',
  },
  wholeTaskAssignWrap: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  wholeTaskBadge: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#D97706',
    backgroundColor: '#FFFBEB',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  dropdownSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  assigneeAvatarCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  dropdownSelectorText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  dropdownSelectorSub: {
    fontSize: 9,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 1,
  },
  dropdownChevron: {
    fontSize: 11,
    color: '#64748B',
    marginLeft: 6,
  },
  stepsBuilderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 6,
  },
  addStepLink: {
    fontSize: 10,
    fontWeight: '800',
    color: '#EA580C',
  },
  stepInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  stepIndexBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  stepIndexText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#D97706',
  },
  removeStepBtn: {
    padding: 6,
  },
  removeStepText: {
    fontSize: 12,
    color: '#EF4444',
    fontWeight: '800',
  },
  modalButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  cancelButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  cancelButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  submitButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#EA580C',
  },
  submitButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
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
  dropdownCheckMark: {
    fontSize: 14,
    fontWeight: '800',
    color: '#D97706',
  },
});
