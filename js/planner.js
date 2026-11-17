/**
 * CaffeinO'Clock 2.0 - AI Study Planner & Task Prioritization
 * Calculates urgency/importance/difficulty priority scores & builds study timetables.
 */

window.StudyPlanner = {
  // Compute normalized priority score (0-100)
  calculatePriorityScore(task) {
    if (task.completed) return 0;
    
    // 1. Urgency (0-100)
    let urgency = 20;
    if (task.deadline) {
      const now = new Date();
      now.setHours(0,0,0,0);
      const due = new Date(task.deadline);
      due.setHours(0,0,0,0);
      const diffDays = Math.ceil((due - now) / (1000 * 60 * 60 * 24));

      if (diffDays <= 0) urgency = 100; // Today or overdue
      else if (diffDays === 1) urgency = 90;
      else if (diffDays === 2) urgency = 75;
      else if (diffDays === 3) urgency = 60;
      else if (diffDays <= 5) urgency = 45;
      else urgency = Math.max(10, 100 - diffDays * 10);
    }

    // 2. Importance (0-100)
    const importance = ((parseInt(task.importance, 10) || 3) / 5) * 100;

    // 3. Difficulty (0-100)
    const difficulty = ((parseInt(task.difficulty, 10) || 3) / 5) * 100;

    // Formula: (0.4 * Urgency) + (0.3 * Importance) + (0.3 * Difficulty)
    const score = (0.4 * urgency) + (0.3 * importance) + (0.3 * difficulty);
    return Math.round(score);
  },

  // Generate an automated daily study timetable fitting available hours
  generateTimetable() {
    const tasks = window.DB.get('tasks') || [];
    const settings = window.DB.get('settings') || {};
    const uncompleted = tasks.filter(t => !t.completed);

    // Sort by priority score descending
    const sorted = [...uncompleted].sort((a, b) => this.calculatePriorityScore(b) - this.calculatePriorityScore(a));

    const startTimeStr = settings.studyHoursStart || '09:00';
    const endTimeStr = settings.studyHoursEnd || '20:00';

    const [startH, startM] = startTimeStr.split(':').map(Number);
    const [endH, endM] = endTimeStr.split(':').map(Number);

    let currentMinutes = startH * 60 + startM;
    const maxMinutes = endH * 60 + endM;

    const timetable = [];
    const subjects = window.DB.get('subjects') || [];

    for (let task of sorted) {
      if (currentMinutes >= maxMinutes) break;

      const duration = Math.min(parseInt(task.duration, 10) || 30, 60); // Cap study blocks at 60m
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

      const subject = subjects.find(s => s.id === task.subjectId) || { name: 'General', color: '#FEF08A' };

      timetable.push({
        taskId: task.id,
        title: task.title,
        subjectName: subject.name,
        color: subject.color,
        startTime: formatTime(blockStartH, blockStartM),
        endTime: formatTime(blockEndH, blockEndM),
        durationMinutes: duration,
        priorityScore: this.calculatePriorityScore(task)
      });

      // Insert 10-minute active recovery break
      currentMinutes = blockEndMinutes + 10;
    }

    return timetable;
  }
};
