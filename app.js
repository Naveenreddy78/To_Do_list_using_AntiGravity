document.addEventListener('DOMContentLoaded', () => {
    // State
    let tasks = JSON.parse(localStorage.getItem('zenith_tasks')) || [];
    let currentFilter = 'all';

    // DOM Elements
    const taskForm = document.getElementById('taskForm');
    const taskInput = document.getElementById('taskInput');
    const deadlineInput = document.getElementById('deadlineInput');
    const taskList = document.getElementById('taskList');
    const emptyState = document.getElementById('emptyState');
    const filterTabs = document.getElementById('filterTabs');
    const taskStats = document.getElementById('taskStats');
    const toastContainer = document.getElementById('toastContainer');

    // Set min datetime for deadline to now
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    deadlineInput.min = now.toISOString().slice(0, 16);

    // Initialize Notification API check
    if ('Notification' in window) {
        if (Notification.permission !== 'granted' && Notification.permission !== 'denied') {
            Notification.requestPermission();
        }
    }

    // Add Task
    taskForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const text = taskInput.value.trim();
        if (!text) return;

        const deadline = deadlineInput.value;

        const newTask = {
            id: crypto.randomUUID(),
            text,
            completed: false,
            createdAt: new Date().toISOString(),
            deadline: deadline || null,
            notified: false
        };

        tasks.unshift(newTask);
        saveAndRender();

        // Reset form
        taskInput.value = '';
        deadlineInput.value = '';
        taskInput.focus();

        showToast('Task added', 'Your task was saved to the cloud.', 'success', 'ph-check-circle');
    });

    // Toggle Task Status & Delete
    taskList.addEventListener('click', (e) => {
        const taskItem = e.target.closest('.task-item');
        if (!taskItem) return;

        const id = taskItem.dataset.id;

        if (e.target.closest('.delete-btn')) {
            tasks = tasks.filter(t => t.id !== id);
            saveAndRender();
            showToast('Task deleted', 'Task removed from your list.', 'info', 'ph-trash');
            return;
        }

        if (e.target.closest('.task-content')) {
            const task = tasks.find(t => t.id === id);
            if (task) {
                task.completed = !task.completed;
                saveAndRender();
                if (task.completed) {
                    showToast('Completed!', 'Great job finishing that task.', 'success', 'ph-confetti');
                }
            }
        }
    });

    // Filtering
    filterTabs.addEventListener('click', (e) => {
        if (e.target.classList.contains('tab')) {
            document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            e.target.classList.add('active');
            currentFilter = e.target.dataset.filter;
            renderTasks();
        }
    });

    // Save and Render
    function saveAndRender() {
        localStorage.setItem('zenith_tasks', JSON.stringify(tasks));
        renderTasks();

        // Simulate cloud sync visually
        const syncBadge = document.querySelector('.sync-badge');
        syncBadge.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Syncing...';
        syncBadge.style.color = 'var(--warning)';
        syncBadge.style.background = 'rgba(245, 158, 11, 0.1)';
        syncBadge.style.borderColor = 'rgba(245, 158, 11, 0.2)';

        setTimeout(() => {
            syncBadge.innerHTML = '<i class="ph ph-cloud-check"></i> Synced';
            syncBadge.style.color = 'var(--success)';
            syncBadge.style.background = 'rgba(16, 185, 129, 0.1)';
            syncBadge.style.borderColor = 'rgba(16, 185, 129, 0.2)';
        }, 800);
    }

    // Render Tasks
    function renderTasks() {
        const filteredTasks = tasks.filter(task => {
            if (currentFilter === 'pending') return !task.completed;
            if (currentFilter === 'completed') return task.completed;
            return true;
        });

        taskList.innerHTML = '';

        if (filteredTasks.length === 0) {
            emptyState.classList.remove('hidden');
        } else {
            emptyState.classList.add('hidden');

            filteredTasks.forEach(task => {
                const li = document.createElement('li');
                li.className = `task-item ${task.completed ? 'completed' : ''}`;
                li.dataset.id = task.id;

                let deadlineHtml = '';
                if (task.deadline) {
                    const deadlineDate = new Date(task.deadline);
                    const isOverdue = !task.completed && deadlineDate < new Date();

                    const formattedDate = deadlineDate.toLocaleDateString([], { month: 'short', day: 'numeric' });
                    const formattedTime = deadlineDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                    deadlineHtml = `
                        <div class="meta-item ${isOverdue ? 'overdue' : ''}">
                            <i class="ph ${isOverdue ? 'ph-warning-circle' : 'ph-clock'}"></i>
                            ${formattedDate}, ${formattedTime} ${isOverdue ? '(Overdue)' : ''}
                        </div>
                    `;
                }

                li.innerHTML = `
                    <div class="task-content">
                        <div class="checkbox">
                            <i class="ph ph-check"></i>
                        </div>
                        <div class="task-info">
                            <span class="task-text">${escapeHtml(task.text)}</span>
                            <div class="task-meta">
                                ${deadlineHtml}
                            </div>
                        </div>
                    </div>
                    <div class="task-actions">
                        <button class="delete-btn" aria-label="Delete Task">
                            <i class="ph ph-trash"></i>
                        </button>
                    </div>
                `;
                taskList.appendChild(li);
            });
        }

        // Update stats
        const pendingCount = tasks.filter(t => !t.completed).length;
        taskStats.textContent = `${pendingCount} task${pendingCount !== 1 ? 's' : ''} remaining`;
    }

    // Toast System
    function showToast(title, message, type = 'info', icon = 'ph-info') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;

        toast.innerHTML = `
            <div class="toast-icon"><i class="ph ${icon} ph-xl"></i></div>
            <div class="toast-content">
                <div class="toast-title">${title}</div>
                <div class="toast-message">${message}</div>
            </div>
            <button class="toast-close"><i class="ph ph-x"></i></button>
        `;

        toastContainer.appendChild(toast);

        const closeBtn = toast.querySelector('.toast-close');

        const removeToast = () => {
            toast.classList.add('fade-out');
            setTimeout(() => toast.remove(), 300);
        };

        closeBtn.addEventListener('click', removeToast);
        setTimeout(removeToast, 5000);
    }

    // Reminder Checker
    setInterval(() => {
        const now = new Date();
        let needsRender = false;

        tasks.forEach(task => {
            if (!task.completed && task.deadline) {
                const deadlineDate = new Date(task.deadline);
                // Notification 30 minutes before
                const diffMs = deadlineDate - now;
                const diffMins = Math.floor(diffMs / 60000);

                if (diffMins > 0 && diffMins <= 30 && !task.notified) {
                    // Trigger Native Notification if permitted
                    if ('Notification' in window && Notification.permission === 'granted') {
                        new Notification('Upcoming Deadline', {
                            body: `"${task.text}" is due in ${diffMins} minutes!`,
                            icon: '/favicon.ico'
                        });
                    }

                    // Trigger App UI Toast
                    showToast('Reminder', `"${task.text}" is due soon!`, 'warning', 'ph-bell-ringing');
                    task.notified = true;
                    needsRender = true;
                }

                // Also trigger if exactly due / gracefully overdue and not notified
                if (diffMins <= 0 && !task.notifiedOverdue) {
                    if ('Notification' in window && Notification.permission === 'granted') {
                        new Notification('Task Overdue', {
                            body: `"${task.text}" is overdue!`,
                        });
                    }
                    showToast('Overdue', `"${task.text}" is now overdue!`, 'error', 'ph-warning-circle');
                    task.notifiedOverdue = true;
                    needsRender = true;
                }
            }
        });

        if (needsRender) {
            saveAndRender();
        }
    }, 60000); // Check every minute

    // Utility
    function escapeHtml(unsafe) {
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // Initial render
    renderTasks();
});
