/**
 * CaffeinO'Clock 2.0 - AI Study Planner, Subject Manager & Task Prioritization Matrix
 * Features:
 * - Full Custom Subject CRUD with color & emoji badges.
 * - Multi-criteria Task Priority Scoring: (0.4 * Urgency) + (0.3 * Importance) + (0.3 * Difficulty).
 * - Real deadline & upcoming exam interconnectivity.
 * - Interactive Task Matrix with Edit, Delete, Pin, Complete, Filter, and Sort.
 * - Non-overlapping daily timetable generator with 10-minute rest intervals.
 */

window.StudyPlanner = {
  activeSubjectFilter: 'all',
  activeSortMode: 'priority', // 'priority' | 'deadline' | 'importance' | 'difficulty'

  init() {
    this.renderSubjectPills();
    this.renderTaskList();
    this.renderTimetable();
    this.bindEvents();
  },

  // ==========================================
  // CUSTOM SUBJECT CRUD
  // ==========================================
  getSubjects() {
    return window.DB.get('subjects') || [];
  },

  addSubject(data) {
    if (!data.name || data.name.trim() === '') {
      throw new Error('Subject name is required.');
    }
    const subjects = this.getSubjects();
    const newSubject = {
      id: 'sub_' + Date.now(),
      name: data.name.trim(),
      code: data.code ? data.code.trim().toUpperCase() : '',
      color: data.color || '#FEF08A',
      icon: data.icon || '📚'
    };
    subjects.push(newSubject);
    window.DB.set('subjects', subjects);
    this.renderSubjectPills();
    this.renderTaskList();
    window.AppEvents.emit('subjects:updated', subjects);
    return newSubject;
  },

  updateSubject(id, updatedData) {
    const subjects = this.getSubjects();
    const index = subjects.findIndex(s => s.id === id);
    if (index === -1) return false;

    subjects[index] = {
      ...subjects[index],
      ...updatedData
    };
    window.DB.set('subjects', subjects);
    this.renderSubjectPills();
    this.renderTaskList();
    window.AppEvents.emit('subjects:updated', subjects);
    return true;
  },

  deleteSubject(id) {
    let subjects = this.getSubjects();
    subjects = subjects.filter(s => s.id !== id);
    window.DB.set('subjects', subjects);

    if (this.activeSubjectFilter === id) {
      this.activeSubjectFilter = 'all';
    }
    this.renderSubjectPills();
    this.renderTaskList();
    window.AppEvents.emit('subjects:updated', subjects);
    return true;
  },

  // ==========================================
  // TASK PRIORITY SCORING ENGINE
  // ==========================================
  calculatePriorityScore(task) {
    if (task.completed) return 0;

    // 1. Calculate Urgency (0 - 100)
    let urgency = 20;
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    if (task.deadline) {
      const due = new Date(task.deadline);
      due.setHours(0, 0, 0, 0);
      const diffTime = due - now;
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays <= 0) urgency = 100; // Due today or overdue
      else if (diffDays === 1) urgency = 90;
      else if (diffDays === 2) urgency = 80;
      else if (diffDays === 3) urgency = 70;
      else if (diffDays <= 5) urgency = 55;
      else if (diffDays <= 7) urgency = 40;
      else urgency = Math.max(10, 100 - diffDays * 6);
    }

    // Check if an upcoming Exam exists for this task's subject within 7 days
    const exams = window.DB.get('exams') || [];
    const relatedExam = exams.find(e => e.subjectId === task.subjectId);
    if (relatedExam && relatedExam.date) {
      const examDate = new Date(relatedExam.date);
      examDate.setHours(0, 0, 0, 0);
      const daysToExam = Math.ceil((examDate - now) / (1000 * 60 * 60 * 24));
      if (daysToExam >= 0 && daysToExam <= 3) {
        urgency = Math.max(urgency, 95); // High exam proximity boost
      } else if (daysToExam > 3 && daysToExam <= 7) {
        urgency = Math.max(urgency, 80);
      }
    }

    // 2. Importance (0 - 100)
    const importance = ((parseInt(task.importance, 10) || 3) / 5) * 100;

    // 3. Difficulty (0 - 100)
    const difficulty = ((parseInt(task.difficulty, 10) || 3) / 5) * 100;

    // Scientific Formula: (0.4 * Urgency) + (0.3 * Importance) + (0.3 * Difficulty)
    const score = (0.4 * urgency) + (0.3 * importance) + (0.3 * difficulty);
    return Math.round(score);
  },

  // ==========================================
  // TASK CRUD & OPERATIONS
  // ==========================================
  getTasks() {
    return window.DB.get('tasks') || [];
  },

  addTask(data) {
    if (!data.title || data.title.trim() === '') {
      throw new Error('Task title cannot be empty.');
    }
    const tasks = this.getTasks();
    const newTask = {
      id: 't_' + Date.now(),
      title: data.title.trim(),
      subjectId: data.subjectId || (this.getSubjects()[0] ? this.getSubjects()[0].id : 'general'),
      deadline: data.deadline || new Date(Date.now() + 86400000).toISOString().split('T')[0],
      duration: parseInt(data.duration, 10) || 30,
      importance: parseInt(data.importance, 10) || 3,
      difficulty: parseInt(data.difficulty, 10) || 3,
      completed: false,
      pinned: tasks.length === 0, // Pin first task automatically if none exist
      createdAt: Date.now()
    };

    tasks.push(newTask);
    window.DB.set('tasks', tasks);
    this.renderTaskList();
    this.renderTimetable();
    window.AppEvents.emit('tasks:updated', tasks);
    return newTask;
  },

  updateTask(id, updatedData) {
    const tasks = this.getTasks();
    const index = tasks.findIndex(t => t.id === id);
    if (index === -1) return false;

    tasks[index] = {
      ...tasks[index],
      ...updatedData
    };

    window.DB.set('tasks', tasks);
    this.renderTaskList();
    this.renderTimetable();
    window.AppEvents.emit('tasks:updated', tasks);
    return true;
  },

  deleteTask(id) {
    let tasks = this.getTasks();
    tasks = tasks.filter(t => t.id !== id);
    window.DB.set('tasks', tasks);
    this.renderTaskList();
    this.renderTimetable();
    window.AppEvents.emit('tasks:updated', tasks);
    return true;
  },

  toggleComplete(id) {
    const tasks = this.getTasks();
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    task.completed = !task.completed;
    if (task.completed && task.pinned) {
      task.pinned = false;
      // Pin next uncompleted task
      const next = tasks.find(t => !t.completed && t.id !== id);
      if (next) next.pinned = true;
    }

    window.DB.set('tasks', tasks);

    // Update study stats on task completion
    if (task.completed) {
      const stats = window.DB.get('stats') || {};
      stats.sessionsCompleted = (stats.sessionsCompleted || 0) + 1;
      window.DB.set('stats', stats);
    }

    this.renderTaskList();
    this.renderTimetable();
    window.AppEvents.emit('tasks:updated', tasks);
  },

  pinTask(id) {
    const tasks = this.getTasks();
    tasks.forEach(t => {
      t.pinned = (t.id === id);
    });
    window.DB.set('tasks', tasks);
    this.renderTaskList();

    // Update pinned task in dashboard and active Pomodoro card
    const pinned = tasks.find(t => t.id === id);
    if (pinned) {
      const dashEl = document.getElementById('dash-pinned-task');
      if (dashEl) dashEl.textContent = `🎯 ${pinned.title}`;
      const pomoEl = document.getElementById('pomo-pinned-task');
      if (pomoEl) pomoEl.textContent = `🎯 ${pinned.title}`;
    }
  },

  setFilter(subjectId) {
    this.activeSubjectFilter = subjectId;
    this.renderSubjectPills();
    this.renderTaskList();
  },

  setSort(sortMode) {
    this.activeSortMode = sortMode;
    this.renderTaskList();
  },

  // ==========================================
  // TIMETABLE GENERATION
  // ==========================================
  generateTimetable() {
    const tasks = this.getTasks();
    const settings = window.DB.get('settings') || {};
    const uncompleted = tasks.filter(t => !t.completed);

    // Sort uncompleted tasks by priority score descending
    const sorted = [...uncompleted].sort((a, b) => this.calculatePriorityScore(b) - this.calculatePriorityScore(a));

    const startTimeStr = settings.studyHoursStart || '08:00';
    const endTimeStr = settings.studyHoursEnd || '21:00';

    const [startH, startM] = startTimeStr.split(':').map(Number);
    const [endH, endM] = endTimeStr.split(':').map(Number);

    let currentMinutes = (startH * 60) + (startM || 0);
    const maxMinutes = (endH * 60) + (endM || 0);

    const timetable = [];
    const subjects = this.getSubjects();

    for (let task of sorted) {
      if (currentMinutes >= maxMinutes) break;

      const duration = Math.min(parseInt(task.duration, 10) || 30, 90);
      if (currentMinutes + duration > maxMinutes) break;

      const blockStartH = Math.floor(currentMinutes / 60);
      const blockStartM = currentMinutes % 60;
      const blockEndMinutes = currentMinutes + duration;
      const blockEndH = Math.floor(blockEndMinutes / 60);
      const blockEndM = blockEndMinutes % 60;

      const formatTime = (h, m) => {
        const ampm = h >= 12 ? 'PM' : 'AM';
        const displayH = h % 12 || 12;
        return `${displayH}:${String(m).padStart(2, '0')} ${ampm}`;
      };

      const subject = subjects.find(s => s.id === task.subjectId) || { name: 'General', color: '#FEF08A', icon: '📝' };

      timetable.push({
        taskId: task.id,
        title: task.title,
        subjectName: subject.name,
        subjectIcon: subject.icon,
        color: subject.color,
        startTime: formatTime(blockStartH, blockStartM),
        endTime: formatTime(blockEndH, blockEndM),
        durationMinutes: duration,
        priorityScore: this.calculatePriorityScore(task),
        pinned: !!task.pinned
      });

      // Insert 10-minute active recovery break
      currentMinutes = blockEndMinutes + 10;
    }

    return timetable;
  },

  // ==========================================
  // RENDERING HELPERS
  // ==========================================
  renderSubjectPills() {
    const container = document.getElementById('planner-subject-filters');
    const select = document.getElementById('task-subject-select');
    const editSelect = document.getElementById('edit-task-subject-select');
    const subjects = this.getSubjects();

    if (container) {
      container.innerHTML = `
        <button
          onclick="window.StudyPlanner.setFilter('all')"
          class="neo-btn px-3 py-1.5 rounded-full text-xs font-black border-2 border-charcoal-900 transition-all ${
            this.activeSubjectFilter === 'all' ? 'bg-butter-300 text-charcoal-900' : 'bg-white text-charcoal-700'
          }"
        >
          All Subjects (${this.getTasks().length})
        </button>
        ${subjects.map(s => {
          const count = this.getTasks().filter(t => t.subjectId === s.id).length;
          const isActive = this.activeSubjectFilter === s.id;
          return `
            <button
              onclick="window.StudyPlanner.setFilter('${s.id}')"
              class="neo-btn px-3 py-1.5 rounded-full text-xs font-black border-2 border-charcoal-900 transition-all flex items-center gap-1.5 ${
                isActive ? 'bg-charcoal-900 text-white' : 'bg-white text-charcoal-800'
              }"
            >
              <span>${s.icon}</span>
              <span>${s.name}</span>
              <span class="text-[10px] px-1.5 py-0.2 rounded-full border border-charcoal-900" style="background-color: ${s.color}; color: #18181B;">${count}</span>
            </button>
          `;
        }).join('')}
        <button
          onclick="window.StudyPlanner.openAddSubjectModal()"
          class="neo-btn px-3 py-1.5 rounded-full text-xs font-black bg-mint-200 hover:bg-mint-300 text-charcoal-900 border-2 border-charcoal-900 flex items-center gap-1"
        >
          <span>➕</span><span>New Subject</span>
        </button>
      `;
    }

    // Populate dropdown options
    const optionsHtml = subjects.map(s => `<option value="${s.id}">${s.icon} ${s.name} (${s.code || 'CORE'})</option>`).join('');
    if (select) select.innerHTML = optionsHtml;
    if (editSelect) editSelect.innerHTML = optionsHtml;
  },

  renderTaskList() {
    const container = document.getElementById('planner-task-list');
    if (!container) return;

    let tasks = this.getTasks();
    const subjects = this.getSubjects();

    // Filter by subject
    if (this.activeSubjectFilter !== 'all') {
      tasks = tasks.filter(t => t.subjectId === this.activeSubjectFilter);
    }

    // Sort tasks
    tasks = [...tasks].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (this.activeSortMode === 'priority') {
        return this.calculatePriorityScore(b) - this.calculatePriorityScore(a);
      } else if (this.activeSortMode === 'deadline') {
        return new Date(a.deadline || 0) - new Date(b.deadline || 0);
      } else if (this.activeSortMode === 'importance') {
        return (b.importance || 0) - (a.importance || 0);
      } else if (this.activeSortMode === 'difficulty') {
        return (b.difficulty || 0) - (a.difficulty || 0);
      }
      return 0;
    });

    if (tasks.length === 0) {
      container.innerHTML = `
        <div class="p-8 text-center bg-zinc-50 rounded-2xl border-2 border-dashed border-zinc-300">
          <span class="text-3xl">🎉</span>
          <h4 class="font-black text-sm text-charcoal-900 mt-2">No tasks found!</h4>
          <p class="text-xs text-charcoal-600 mt-1">Add your study assignments to calculate smart priority scores.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = tasks.map(task => {
      const subject = subjects.find(s => s.id === task.subjectId) || { name: 'General', color: '#FEF08A', icon: '📝' };
      const score = this.calculatePriorityScore(task);
      const isPinned = !!task.pinned;

      // Score badge color
      let scoreBadgeBg = 'bg-rose-200 text-rose-900';
      if (score < 40) scoreBadgeBg = 'bg-mint-200 text-mint-900';
      else if (score < 70) scoreBadgeBg = 'bg-butter-200 text-amber-900';

      return `
        <div class="bento-card p-4 transition-all hover:-translate-y-0.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          task.completed ? 'opacity-50 bg-zinc-50' : isPinned ? 'bg-amber-50/70 border-amber-600 ring-2 ring-amber-300' : 'bg-white'
        }">
          <div class="flex items-start gap-3">
            <input
              type="checkbox"
              ${task.completed ? 'checked' : ''}
              onchange="window.StudyPlanner.toggleComplete('${task.id}')"
              class="mt-1 w-5 h-5 rounded-lg border-2 border-charcoal-900 text-charcoal-900 focus:ring-0 cursor-pointer"
            />
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <span
                  class="text-[11px] font-black px-2 py-0.5 rounded-full border border-charcoal-900 shadow-neo-sm inline-flex items-center gap-1"
                  style="background-color: ${subject.color}; color: #18181B;"
                >
                  <span>${subject.icon}</span>
                  <span>${subject.name}</span>
                </span>
                <span class="text-[11px] font-extrabold px-2 py-0.5 rounded-full border border-charcoal-900 ${scoreBadgeBg}">
                  Priority: ${score}
                </span>
                ${isPinned ? '<span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-400 text-charcoal-900 border border-charcoal-900 shadow-neo-sm">🎯 PINNED FOCUS</span>' : ''}
              </div>
              <h4 class="font-black text-sm text-charcoal-900 mt-1.5 ${task.completed ? 'line-through text-zinc-500' : ''}">
                ${task.title}
              </h4>
              <div class="flex items-center gap-3 text-xs text-charcoal-600 mt-1 flex-wrap font-semibold">
                <span>⏱️ ${task.duration || 30} mins</span>
                <span>📅 Due: ${task.deadline || 'No date'}</span>
                <span>⭐ Imp: ${task.importance || 3}/5</span>
                <span>🔥 Diff: ${task.difficulty || 3}/5</span>
              </div>
            </div>
          </div>

          <!-- Actions -->
          <div class="flex items-center gap-1.5 self-end sm:self-center">
            <button
              onclick="window.StudyPlanner.pinTask('${task.id}')"
              class="neo-btn p-2 rounded-xl text-xs font-bold ${isPinned ? 'bg-amber-300 text-charcoal-900' : 'bg-white hover:bg-zinc-100 text-charcoal-700'}"
              title="${isPinned ? 'Currently Pinned' : 'Pin to Active Focus Session'}"
            >
              📌
            </button>
            <button
              onclick="window.StudyPlanner.openEditTaskModal('${task.id}')"
              class="neo-btn p-2 rounded-xl text-xs font-bold bg-white hover:bg-zinc-100 text-charcoal-700"
              title="Edit Task"
            >
              ✏️
            </button>
            <button
              onclick="window.StudyPlanner.deleteTask('${task.id}')"
              class="neo-btn p-2 rounded-xl text-xs font-bold bg-white hover:bg-rose-100 text-rose-600"
              title="Delete Task"
            >
              🗑️
            </button>
          </div>
        </div>
      `;
    }).join('');
  },

  renderTimetable() {
    const container = document.getElementById('planner-timetable-container');
    if (!container) return;

    const timetable = this.generateTimetable();

    if (timetable.length === 0) {
      container.innerHTML = `
        <div class="p-6 text-center bg-zinc-50 rounded-2xl border-2 border-dashed border-zinc-300">
          <p class="text-xs font-bold text-charcoal-600">No scheduled blocks. Add active tasks to generate your automated daily plan.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = timetable.map((block, i) => `
      <div class="flex items-start gap-3 p-3.5 rounded-2xl border-2 border-charcoal-900 bg-white shadow-neo-sm relative overflow-hidden">
        <div class="w-2.5 self-stretch rounded-full" style="background-color: ${block.color};"></div>
        <div class="flex-1">
          <div class="flex justify-between items-center text-xs font-mono font-bold text-charcoal-600">
            <span>${block.startTime} – ${block.endTime} (${block.durationMinutes}m)</span>
            <span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-butter-200 text-charcoal-900 border border-charcoal-900">
              Score: ${block.priorityScore}
            </span>
          </div>
          <h5 class="font-black text-sm text-charcoal-900 mt-1">${block.title}</h5>
          <div class="flex justify-between items-center mt-2">
            <span class="text-[11px] font-bold text-charcoal-700">${block.subjectIcon} ${block.subjectName}</span>
            <button
              onclick="window.StudyPlanner.pinTask('${block.taskId}'); window.App.switchView('dashboard');"
              class="neo-btn px-2.5 py-1 bg-mint-200 hover:bg-mint-300 text-charcoal-900 text-[10px] font-black rounded-lg border border-charcoal-900"
            >
              ⚡ Focus Now
            </button>
          </div>
        </div>
      </div>
    `).join('');
  },

  // ==========================================
  // MODALS & EVENT BINDINGS
  // ==========================================
  bindEvents() {
    // Add Task Form Handler
    const taskForm = document.getElementById('new-task-full-form');
    if (taskForm) {
      taskForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = document.getElementById('task-title-input').value;
        const subjectId = document.getElementById('task-subject-select').value;
        const deadline = document.getElementById('task-deadline-input').value;
        const duration = document.getElementById('task-duration-input').value;
        const importance = document.getElementById('task-importance-input').value;
        const difficulty = document.getElementById('task-difficulty-input').value;

        try {
          this.addTask({ title, subjectId, deadline, duration, importance, difficulty });
          taskForm.reset();
          const feedback = document.getElementById('task-form-feedback');
          if (feedback) {
            feedback.textContent = '✅ Task prioritized & added!';
            feedback.className = 'text-xs font-bold text-emerald-800 bg-mint-100 p-2 rounded-xl border border-charcoal-900';
            feedback.classList.remove('hidden');
            setTimeout(() => feedback.classList.add('hidden'), 3500);
          }
        } catch (err) {
          alert(err.message);
        }
      });
    }

    // Sort buttons
    const sortSelect = document.getElementById('planner-sort-select');
    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        this.setSort(e.target.value);
      });
    }
  },

  openAddSubjectModal() {
    const modal = document.getElementById('add-subject-modal');
    if (modal) modal.classList.remove('hidden');
  },

  closeAddSubjectModal() {
    const modal = document.getElementById('add-subject-modal');
    if (modal) modal.classList.add('hidden');
  },

  saveNewSubject() {
    const name = document.getElementById('new-sub-name').value;
    const code = document.getElementById('new-sub-code').value;
    const color = document.getElementById('new-sub-color').value;
    const icon = document.getElementById('new-sub-icon').value;

    try {
      this.addSubject({ name, code, color, icon });
      this.closeAddSubjectModal();
      document.getElementById('new-sub-name').value = '';
      document.getElementById('new-sub-code').value = '';
    } catch (e) {
      alert(e.message);
    }
  },

  activeEditingTaskId: null,
  openEditTaskModal(taskId) {
    const tasks = this.getTasks();
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    this.activeEditingTaskId = taskId;
    const modal = document.getElementById('edit-task-modal');
    if (!modal) return;

    document.getElementById('edit-task-title').value = task.title;
    document.getElementById('edit-task-subject-select').value = task.subjectId;
    document.getElementById('edit-task-deadline').value = task.deadline || '';
    document.getElementById('edit-task-duration').value = task.duration || 30;
    document.getElementById('edit-task-importance').value = task.importance || 3;
    document.getElementById('edit-task-difficulty').value = task.difficulty || 3;

    modal.classList.remove('hidden');
  },

  closeEditTaskModal() {
    const modal = document.getElementById('edit-task-modal');
    if (modal) modal.classList.add('hidden');
    this.activeEditingTaskId = null;
  },

  saveEditedTask() {
    if (!this.activeEditingTaskId) return;

    const title = document.getElementById('edit-task-title').value;
    const subjectId = document.getElementById('edit-task-subject-select').value;
    const deadline = document.getElementById('edit-task-deadline').value;
    const duration = document.getElementById('edit-task-duration').value;
    const importance = document.getElementById('edit-task-importance').value;
    const difficulty = document.getElementById('edit-task-difficulty').value;

    this.updateTask(this.activeEditingTaskId, {
      title,
      subjectId,
      deadline,
      duration: parseInt(duration, 10),
      importance: parseInt(importance, 10),
      difficulty: parseInt(difficulty, 10)
    });

    this.closeEditTaskModal();
  }
};
