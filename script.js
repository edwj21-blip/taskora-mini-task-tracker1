/**
 * TASKORA – MINI TASK TRACKER
 * script.js  |  Vanilla JavaScript Application Logic
 *
 * Features:
 *  1. Add tasks with title + due date
 *  2. Display all tasks in a list
 *  3. Mark tasks as Done (strikethrough)
 *  4. Delete individual tasks
 *  5. Filter: All / Pending / Done
 *  6. Local Storage persistence (key: taskora_tasks)
 *  + Search (combined with active filter)
 *  + Overdue detection
 *  + Dynamic statistics
 *  + Toast notifications
 *  + Mobile navigation
 */

'use strict';

/* ============================================================
   CONSTANTS
   ============================================================ */
const STORAGE_KEY = 'taskora_tasks';

/* ============================================================
   STATE
   ============================================================ */
let tasks = [];          // Single source of truth
let activeFilter = 'all'; // 'all' | 'pending' | 'done'
let searchQuery = '';     // Current search string

/* ============================================================
   UTILITY: DATE HELPERS
   ============================================================ */

/**
 * Returns today's date as YYYY-MM-DD using the LOCAL timezone.
 * Avoids UTC offset issues that can cause today to appear as yesterday.
 * @returns {string} e.g. "2026-11-28"
 */
function getLocalDate() {
  const now = new Date();
  const year  = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day   = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats a YYYY-MM-DD string into a human-readable date.
 * e.g. "2026-11-28" → "28 Nov 2026"
 * @param {string} dateStr
 * @returns {string}
 */
function formatDate(dateStr) {
  if (!dateStr) return '';
  // Parse as local date by appending T00:00:00 — avoids UTC offset shifting the day
  const d = new Date(dateStr + 'T00:00:00');
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Returns a longer readable date for the hero/header display.
 * e.g. "Saturday, 28 November 2026"
 * @returns {string}
 */
function formatFullDate() {
  return new Date().toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
}

/**
 * Checks whether a task is overdue.
 * A task is overdue if:
 *   - It is NOT completed
 *   - Its due date is BEFORE today (strict less than)
 * Today itself is never overdue.
 * @param {Object} task
 * @returns {boolean}
 */
function isOverdue(task) {
  if (task.completed) return false;
  const today   = getLocalDate();      // "YYYY-MM-DD"
  const dueDate = task.dueDate;        // "YYYY-MM-DD"
  return dueDate < today;              // string comparison works for ISO dates
}

/* ============================================================
   UTILITY: UNIQUE ID
   ============================================================ */

/**
 * Generates a simple unique string ID using timestamp + random number.
 * @returns {string}
 */
function generateId() {
  return 'task_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
}

/* ============================================================
   LOCAL STORAGE
   ============================================================ */

/**
 * Saves the current tasks array to Local Storage as JSON.
 * Silently handles storage errors (quota exceeded, private browsing restrictions).
 */
function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (err) {
    showToast('Storage error: Could not save tasks. (' + err.message + ')', 'error');
  }
}

/**
 * Loads tasks from Local Storage.
 * - Returns an empty array if nothing is stored.
 * - Returns an empty array and shows a warning if stored data is corrupted.
 * - Validates that loaded items are proper task objects.
 * @returns {Array} Array of valid task objects
 */
function loadTasks() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];

    const parsed = JSON.parse(stored);

    // Validate: must be an array
    if (!Array.isArray(parsed)) {
      console.warn('Taskora: Stored data is not an array. Resetting.');
      return [];
    }

    // Validate each task object — keep only valid ones
    const valid = parsed.filter(function (item) {
      return (
        item &&
        typeof item === 'object' &&
        typeof item.id        === 'string' &&
        typeof item.title     === 'string' &&
        typeof item.dueDate   === 'string' &&
        typeof item.completed === 'boolean'
      );
    });

    if (valid.length !== parsed.length) {
      console.warn('Taskora: Some stored tasks were invalid and were removed.');
    }

    return valid;

  } catch (err) {
    console.error('Taskora: Failed to load tasks from storage.', err);
    showToast('Could not load saved tasks. Storage data may be corrupted.', 'error');
    return [];
  }
}

/* ============================================================
   VALIDATION
   ============================================================ */

/**
 * Validates the new-task form inputs.
 * Shows inline error messages next to each field.
 * @param {string} title   - Raw title input value
 * @param {string} dueDate - Raw date input value (YYYY-MM-DD)
 * @returns {boolean} true if valid, false if any error
 */
function validateTask(title, dueDate) {
  let isValid = true;

  const titleInput   = document.getElementById('task-title');
  const dateInput    = document.getElementById('task-due-date');
  const titleError   = document.getElementById('title-error');
  const dateError    = document.getElementById('date-error');

  // Clear previous errors
  clearFieldError(titleInput, titleError);
  clearFieldError(dateInput, dateError);

  // --- Title validation ---
  if (!title || title.trim() === '') {
    setFieldError(titleInput, titleError, 'Task title is required.');
    isValid = false;
  } else if (title.trim().length < 2) {
    setFieldError(titleInput, titleError, 'Title must be at least 2 characters.');
    isValid = false;
  }

  // --- Date validation ---
  if (!dueDate) {
    setFieldError(dateInput, dateError, 'Due date is required.');
    isValid = false;
  } else {
    // Check it parses as a real calendar date
    const parsed = new Date(dueDate + 'T00:00:00');
    if (isNaN(parsed.getTime())) {
      setFieldError(dateInput, dateError, 'Please enter a valid calendar date.');
      isValid = false;
    }
  }

  return isValid;
}

/** Applies error styling + message to a field. */
function setFieldError(inputEl, errorEl, message) {
  inputEl.classList.add('input-error');
  errorEl.textContent = message;
  inputEl.setAttribute('aria-invalid', 'true');
}

/** Removes error styling + message from a field. */
function clearFieldError(inputEl, errorEl) {
  inputEl.classList.remove('input-error');
  errorEl.textContent = '';
  inputEl.removeAttribute('aria-invalid');
}

/* ============================================================
   ADD TASK
   ============================================================ */

/**
 * Reads form inputs, validates them, creates a task object,
 * saves to Local Storage, re-renders the list and clears the form.
 * Prevents empty or whitespace-only task creation.
 */
function addTask(event) {
  event.preventDefault(); // Prevent page reload

  const titleInput  = document.getElementById('task-title');
  const dateInput   = document.getElementById('task-due-date');
  const submitBtn   = document.getElementById('add-task-btn');

  const rawTitle    = titleInput.value;
  const rawDate     = dateInput.value;
  const cleanTitle  = rawTitle.trim();

  // Guard against accidental double-submit
  if (submitBtn.disabled) return;

  if (!validateTask(rawTitle, rawDate)) {
    // Focus the first field with an error
    if (titleInput.classList.contains('input-error')) {
      titleInput.focus();
    } else {
      dateInput.focus();
    }
    return;
  }

  // Build the task object
  const newTask = {
    id:        generateId(),
    title:     cleanTitle,
    dueDate:   rawDate,              // YYYY-MM-DD
    completed: false,
    createdAt: new Date().toISOString()
  };

  // Add to array
  tasks.push(newTask);

  // Save + render
  saveTasks();
  renderTasks();
  updateStatistics();

  // Clear form
  titleInput.value = '';
  dateInput.value  = '';
  clearFieldError(titleInput, document.getElementById('title-error'));
  clearFieldError(dateInput,  document.getElementById('date-error'));

  // Success feedback
  showToast('Task "' + cleanTitle + '" added successfully!', 'success');

  // Brief button disable to prevent double-clicks
  submitBtn.disabled = true;
  setTimeout(function () { submitBtn.disabled = false; }, 600);

  // Keep the active filter as All so the new task is immediately visible
  setFilter('all');
  titleInput.focus();
}

/* ============================================================
   TOGGLE TASK (Mark Done / Reopen)
   ============================================================ */

/**
 * Toggles the completed state of a task identified by its ID.
 * Saves changes and re-renders.
 * @param {string} taskId
 */
function toggleTask(taskId) {
  const task = tasks.find(function (t) { return t.id === taskId; });
  if (!task) return;

  task.completed = !task.completed;

  saveTasks();
  renderTasks();
  updateStatistics();

  if (task.completed) {
    showToast('"' + task.title + '" marked as Done! ✓', 'success');
  } else {
    showToast('"' + task.title + '" reopened.', 'info');
  }
}

/* ============================================================
   DELETE TASK
   ============================================================ */

/**
 * Removes the task with the given ID from the array.
 * Saves and re-renders. Only the targeted task is affected.
 * @param {string} taskId
 */
function deleteTask(taskId) {
  const task = tasks.find(function (t) { return t.id === taskId; });
  if (!task) return;

  const title = task.title;

  // Remove only this specific task (by unique ID, never by title)
  tasks = tasks.filter(function (t) { return t.id !== taskId; });

  saveTasks();
  renderTasks();
  updateStatistics();

  showToast('"' + title + '" deleted.', 'info');
}

/* ============================================================
   FILTER & SEARCH
   ============================================================ */

/**
 * Applies the active filter to the full tasks array.
 * Never mutates the original array — returns a filtered copy.
 * @returns {Array}
 */
function filterTasks() {
  switch (activeFilter) {
    case 'pending': return tasks.filter(function (t) { return !t.completed; });
    case 'done':    return tasks.filter(function (t) { return t.completed; });
    default:        return tasks.slice(); // 'all' — shallow copy
  }
}

/**
 * Applies the search query on top of the already-filtered list.
 * Case-insensitive substring match against the task title.
 * @param {Array} filteredTasks
 * @returns {Array}
 */
function searchTasks(filteredTasks) {
  if (!searchQuery) return filteredTasks;
  const q = searchQuery.toLowerCase();
  return filteredTasks.filter(function (t) {
    return t.title.toLowerCase().includes(q);
  });
}

/**
 * Updates the active filter button and re-renders the list.
 * @param {string} filter - 'all' | 'pending' | 'done'
 */
function setFilter(filter) {
  activeFilter = filter;

  // Update button active state + ARIA
  document.querySelectorAll('.filter-btn').forEach(function (btn) {
    const isActive = btn.dataset.filter === filter;
    btn.classList.toggle('active-filter', isActive);
    btn.setAttribute('aria-selected', String(isActive));
  });

  renderTasks();
}

/* ============================================================
   RENDER TASKS
   ============================================================ */

/**
 * Renders the task list to the DOM based on current filter + search.
 * Uses textContent for user-entered data to prevent XSS.
 */
function renderTasks() {
  const listEl = document.getElementById('task-list');
  if (!listEl) return;

  const filtered = filterTasks();
  const visible  = searchTasks(filtered);

  // Update filter tab counts
  updateFilterCounts();

  // Clear list
  listEl.innerHTML = '';

  // Empty state
  if (visible.length === 0) {
    listEl.appendChild(buildEmptyState(filtered.length));
    return;
  }

  // Build a document fragment for performance
  const frag = document.createDocumentFragment();
  visible.forEach(function (task) {
    frag.appendChild(buildTaskCard(task));
  });
  listEl.appendChild(frag);
}

/**
 * Returns the correct empty-state element based on context.
 * @param {number} filteredCount - count before search filtering
 * @returns {HTMLElement}
 */
function buildEmptyState(filteredCount) {
  const div = document.createElement('div');
  div.className = 'empty-state';

  let icon, heading, message;

  if (tasks.length === 0) {
    icon    = 'fa-solid fa-clipboard-list';
    heading = 'No tasks yet.';
    message = 'Add your first task above and get started!';
  } else if (searchQuery && filteredCount > 0) {
    icon    = 'fa-solid fa-magnifying-glass';
    heading = 'No matching tasks.';
    message = 'No tasks match "' + escapeHtml(searchQuery) + '" in this filter.';
  } else if (activeFilter === 'pending') {
    icon    = 'fa-solid fa-circle-check';
    heading = 'No pending tasks!';
    message = 'You\'re all caught up. Great work!';
  } else if (activeFilter === 'done') {
    icon    = 'fa-regular fa-circle-check';
    heading = 'No completed tasks yet.';
    message = 'Start checking things off your list!';
  } else {
    icon    = 'fa-solid fa-magnifying-glass';
    heading = 'No results found.';
    message = 'Try a different search term.';
  }

  div.innerHTML =
    '<div class="empty-state-icon"><i class="' + icon + '" aria-hidden="true"></i></div>' +
    '<h3>' + escapeHtml(heading) + '</h3>' +
    '<p>' + escapeHtml(message) + '</p>';

  return div;
}

/**
 * Builds a single task card DOM element.
 * Uses textContent for all user-supplied strings to prevent XSS.
 * @param {Object} task
 * @returns {HTMLElement}
 */
function buildTaskCard(task) {
  const overdue   = isOverdue(task);
  const isDone    = task.completed;

  // Determine card CSS classes
  let cardClass = 'task-card';
  if (isDone)   cardClass += ' task-done';
  if (overdue)  cardClass += ' task-overdue';

  // --- Card wrapper ---
  const card = document.createElement('article');
  card.className = cardClass;
  card.setAttribute('aria-label', 'Task: ' + task.title);

  // --- Checkbox ---
  const checkboxWrap = document.createElement('div');
  checkboxWrap.className = 'task-checkbox-wrap';

  const checkbox = document.createElement('input');
  checkbox.type      = 'checkbox';
  checkbox.className = 'task-checkbox';
  checkbox.checked   = isDone;
  checkbox.setAttribute('aria-label', (isDone ? 'Reopen task: ' : 'Complete task: ') + task.title);
  checkbox.setAttribute('title', isDone ? 'Click to reopen' : 'Click to mark as done');
  checkbox.addEventListener('change', function () { toggleTask(task.id); });

  checkboxWrap.appendChild(checkbox);

  // --- Task Body ---
  const body = document.createElement('div');
  body.className = 'task-body';

  // Title — use textContent to safely display user-entered text
  const titleEl = document.createElement('p');
  titleEl.className = 'task-title';
  titleEl.textContent = task.title;

  // Meta row: due date + status badge
  const meta = document.createElement('div');
  meta.className = 'task-meta';

  // Due date
  const dateEl = document.createElement('span');
  dateEl.className = 'task-due-date';
  const calIcon = document.createElement('i');
  calIcon.className = 'fa-regular fa-calendar';
  calIcon.setAttribute('aria-hidden', 'true');
  const dateText = document.createTextNode(' ' + formatDate(task.dueDate));
  dateEl.appendChild(calIcon);
  dateEl.appendChild(dateText);

  // Status badge
  const badge = document.createElement('span');
  badge.className = 'badge';
  if (isDone) {
    badge.classList.add('badge-done');
    badge.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i>';
    badge.appendChild(document.createTextNode(' Done'));
    badge.setAttribute('aria-label', 'Status: Done');
  } else if (overdue) {
    badge.classList.add('badge-overdue');
    badge.innerHTML = '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>';
    badge.appendChild(document.createTextNode(' Overdue'));
    badge.setAttribute('aria-label', 'Status: Overdue');
  } else {
    badge.classList.add('badge-pending');
    badge.innerHTML = '<i class="fa-solid fa-clock" aria-hidden="true"></i>';
    badge.appendChild(document.createTextNode(' Pending'));
    badge.setAttribute('aria-label', 'Status: Pending');
  }

  meta.appendChild(dateEl);
  meta.appendChild(badge);
  body.appendChild(titleEl);
  body.appendChild(meta);

  // --- Delete Button ---
  const actionsEl = document.createElement('div');
  actionsEl.className = 'task-actions';

  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'btn-delete';
  deleteBtn.setAttribute('aria-label', 'Delete task: ' + task.title);
  deleteBtn.setAttribute('title', 'Delete this task');
  deleteBtn.innerHTML = '<i class="fa-solid fa-trash" aria-hidden="true"></i>';
  deleteBtn.addEventListener('click', function () { deleteTask(task.id); });

  actionsEl.appendChild(deleteBtn);

  // --- Assemble ---
  card.appendChild(checkboxWrap);
  card.appendChild(body);
  card.appendChild(actionsEl);

  return card;
}

/* ============================================================
   UPDATE STATISTICS
   ============================================================ */

/**
 * Calculates and updates the three statistic cards using live task data.
 * Never hardcodes values.
 */
function updateStatistics() {
  const total     = tasks.length;
  const completed = tasks.filter(function (t) { return t.completed; }).length;
  const pending   = total - completed;

  setStatNumber('stat-total',     total);
  setStatNumber('stat-pending',   pending);
  setStatNumber('stat-completed', completed);
}

/** Animates a number update on a stat element. */
function setStatNumber(id, value) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = value;
}

/**
 * Updates the count badges on each filter button.
 */
function updateFilterCounts() {
  const total     = tasks.length;
  const done      = tasks.filter(function (t) { return t.completed; }).length;
  const pending   = total - done;

  const allCountEl     = document.getElementById('filter-count-all');
  const pendingCountEl = document.getElementById('filter-count-pending');
  const doneCountEl    = document.getElementById('filter-count-done');

  if (allCountEl)     allCountEl.textContent     = total;
  if (pendingCountEl) pendingCountEl.textContent = pending;
  if (doneCountEl)    doneCountEl.textContent     = done;
}

/* ============================================================
   TOAST NOTIFICATION SYSTEM
   ============================================================ */

/**
 * Displays a non-blocking toast notification.
 * @param {string} message - Text to display
 * @param {'success'|'error'|'info'} type
 * @param {number} duration - ms before auto-dismiss (default 3200)
 */
function showToast(message, type, duration) {
  type     = type     || 'info';
  duration = duration || 3200;

  const container = document.getElementById('toast-container');
  if (!container) return;

  const iconMap = {
    success: 'fa-solid fa-circle-check',
    error:   'fa-solid fa-circle-exclamation',
    info:    'fa-solid fa-circle-info'
  };

  const toast = document.createElement('div');
  toast.className = 'toast toast-' + type;
  toast.setAttribute('role', 'status');

  const iconEl = document.createElement('i');
  iconEl.className = (iconMap[type] || iconMap.info) + ' toast-icon';
  iconEl.setAttribute('aria-hidden', 'true');

  const textEl = document.createElement('span');
  textEl.textContent = message;

  toast.appendChild(iconEl);
  toast.appendChild(textEl);
  container.appendChild(toast);

  // Auto-dismiss
  setTimeout(function () {
    toast.classList.add('toast-out');
    setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 320);
  }, duration);
}

/* ============================================================
   SECURITY HELPER
   ============================================================ */

/**
 * Escapes HTML special characters for safe insertion via innerHTML.
 * Note: User task titles are always set via textContent.
 * This is only used for internally-generated empty-state strings.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ============================================================
   DATE DISPLAY INITIALISATION
   ============================================================ */

/** Populates all date display elements on page load. */
function initDateDisplays() {
  const fullDate = formatFullDate();

  const headerDateText = document.getElementById('header-date-text');
  const heroDate       = document.getElementById('hero-date');
  const footerYear     = document.getElementById('footer-year');

  if (headerDateText) headerDateText.textContent = formatDate(getLocalDate());
  if (heroDate)       heroDate.textContent = fullDate;
  if (footerYear)     footerYear.textContent = new Date().getFullYear();
}

/* ============================================================
   MOBILE NAVIGATION
   ============================================================ */

/** Sets up the hamburger menu toggle for mobile screens. */
function initMobileNav() {
  const menuBtn  = document.getElementById('mobile-menu-btn');
  const mobileNav = document.getElementById('mobile-nav');
  const menuIcon  = document.getElementById('menu-icon');

  if (!menuBtn || !mobileNav) return;

  function toggleMenu(open) {
    if (open === undefined) open = !mobileNav.classList.contains('open');
    mobileNav.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    mobileNav.setAttribute('aria-hidden', String(!open));
    menuIcon.className = open ? 'fa-solid fa-xmark' : 'fa-solid fa-bars';
  }

  menuBtn.addEventListener('click', function () { toggleMenu(); });

  // Close when a nav link is clicked
  document.querySelectorAll('[data-close-menu]').forEach(function (link) {
    link.addEventListener('click', function () { toggleMenu(false); });
  });

  // Close when clicking outside
  document.addEventListener('click', function (e) {
    if (!menuBtn.contains(e.target) && !mobileNav.contains(e.target)) {
      toggleMenu(false);
    }
  });
}

/* ============================================================
   HERO BUTTON → SCROLL TO CREATE FORM
   ============================================================ */

/** Scrolls to the create-task form and focuses the title input. */
function initHeroButton() {
  const btn        = document.getElementById('add-task-hero-btn');
  const titleInput = document.getElementById('task-title');
  const section    = document.getElementById('create-task');

  if (!btn) return;

  btn.addEventListener('click', function (e) {
    e.preventDefault();
    if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    // Focus after scroll animation settles
    setTimeout(function () {
      if (titleInput) titleInput.focus();
    }, 500);
  });
}

/* ============================================================
   FILTER BUTTONS
   ============================================================ */

/** Binds click events to the All / Pending / Done filter buttons. */
function initFilterButtons() {
  document.querySelectorAll('.filter-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setFilter(btn.dataset.filter);
    });
  });
}

/* ============================================================
   SEARCH
   ============================================================ */

/** Binds the search input and clear-button events. */
function initSearch() {
  const searchInput    = document.getElementById('search-input');
  const clearSearchBtn = document.getElementById('clear-search-btn');

  if (!searchInput) return;

  searchInput.addEventListener('input', function () {
    searchQuery = searchInput.value.trim();
    clearSearchBtn.hidden = searchQuery === '';
    renderTasks();
  });

  if (clearSearchBtn) {
    clearSearchBtn.addEventListener('click', function () {
      searchInput.value = '';
      searchQuery = '';
      clearSearchBtn.hidden = true;
      searchInput.focus();
      renderTasks();
    });
  }
}

/* ============================================================
   FORM CLEAR BUTTON
   ============================================================ */

function initClearFormButton() {
  const btn        = document.getElementById('clear-form-btn');
  const titleInput = document.getElementById('task-title');
  const dateInput  = document.getElementById('task-due-date');
  const titleError = document.getElementById('title-error');
  const dateError  = document.getElementById('date-error');

  if (!btn) return;

  btn.addEventListener('click', function () {
    titleInput.value = '';
    dateInput.value  = '';
    clearFieldError(titleInput, titleError);
    clearFieldError(dateInput,  dateError);
    titleInput.focus();
  });
}

/* ============================================================
   FORM SUBMIT
   ============================================================ */

function initTaskForm() {
  const form = document.getElementById('task-form');
  if (form) form.addEventListener('submit', addTask);
}

/* ============================================================
   NAVIGATION ACTIVE STATE (scroll-spy, lightweight)
   ============================================================ */

function initNavHighlight() {
  const sections = ['dashboard', 'my-tasks', 'about'];
  const navLinks  = document.querySelectorAll('.nav-link');

  function onScroll() {
    let current = 'dashboard';
    sections.forEach(function (id) {
      const el = document.getElementById(id) || document.querySelector('[id="' + id + '"]');
      if (el && window.scrollY >= el.offsetTop - 120) current = id;
    });
    navLinks.forEach(function (link) {
      const href = link.getAttribute('href').replace('#', '');
      link.classList.toggle('active-nav', href === current);
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
}

/* ============================================================
   APPLICATION STARTUP
   ============================================================ */

/**
 * Entry point: runs when the DOM is ready.
 * 1. Load saved tasks from Local Storage
 * 2. Render tasks
 * 3. Update statistics
 * 4. Set up all event listeners
 * 5. Display dates
 */
function init() {
  // 1. Load tasks
  tasks = loadTasks();

  // 2. Render
  renderTasks();

  // 3. Statistics
  updateStatistics();

  // 4. Event listeners
  initTaskForm();
  initFilterButtons();
  initSearch();
  initHeroButton();
  initMobileNav();
  initClearFormButton();
  initNavHighlight();

  // 5. Dates
  initDateDisplays();
}

// Wait for the DOM to be fully loaded before initialising
document.addEventListener('DOMContentLoaded', init);
