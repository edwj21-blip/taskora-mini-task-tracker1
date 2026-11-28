# TASKORA – MINI TASK TRACKER

> **Plan Better. Track Progress. Get Things Done.**

---

## Project Overview

**Taskora** is a lightweight, professional, responsive single-page web application built as part of an internship technical evaluation. It allows users to create, track, filter and manage personal tasks — entirely in the browser, with no backend or database required.

All task data is persisted automatically in the browser's **Local Storage**, so your tasks survive page refreshes and browser restarts.

---

## Live Features

### Six Mandatory Assignment Requirements

| # | Feature | Status |
|---|---------|--------|
| 1 | Add a task with a title and due date | ✅ |
| 2 | Display all tasks in a list | ✅ |
| 3 | Mark a task as Done (strikethrough + green badge) | ✅ |
| 4 | Delete an individual task | ✅ |
| 5 | Filter tasks: All / Pending / Done | ✅ |
| 6 | Preserve tasks after page refresh (Local Storage) | ✅ |

### Bonus Features

- 🔍 **Search** — Filter tasks by title, works alongside active filter tab
- 📊 **Dynamic Statistics** — Total, Pending and Completed counters update live
- ⚠️ **Overdue Detection** — Pending tasks past their due date show a red Overdue badge
- 🎉 **Toast Notifications** — Non-blocking success, info and error messages
- 📱 **Full Mobile Responsiveness** — Android, iPhone, tablet and desktop
- ♿ **Accessibility** — ARIA labels, keyboard navigation, focus indicators

---

## Technology Stack

| Technology | Purpose |
|------------|---------|
| **HTML5** | Semantic page structure |
| **CSS3** | Responsive layout (Flexbox + Grid + Media Queries) |
| **Vanilla JavaScript** | Application logic, DOM manipulation |
| **Browser Local Storage** | Client-side data persistence |
| **Inter (Google Fonts)** | Professional typography |
| **Font Awesome 6** (CDN) | Icons |

**No frameworks. No build tools. No dependencies beyond fonts and icons.**

---

## Project Structure

```
taskora-mini-task-tracker/
├── index.html          ← Main HTML file (single page)
├── style.css           ← All styles and responsive CSS
├── script.js           ← All JavaScript application logic
├── README.md           ← This file
├── prompt_history.txt  ← AI prompt history used during development
└── assets/
    └── taskora-hero.png ← Hero image (branding visual)
```

---

## How to Run

### Option A: VS Code Live Server (Recommended)

1. Open **Visual Studio Code**
2. Open the `taskora-mini-task-tracker/` folder: `File → Open Folder`
3. Install the **Live Server** extension (by Ritwick Dey) if not already installed
4. Right-click `index.html` → **"Open with Live Server"**
5. The site opens at `http://127.0.0.1:5500` in Google Chrome

### Option B: Direct File Open

1. Navigate to the `taskora-mini-task-tracker/` folder
2. Double-click `index.html`
3. It opens in your default browser

> **Note:** Live Server is preferred because it provides hot-reload and correct local asset paths. Direct file opening (`file://`) works for all features including Local Storage.

---

## How Local Storage Works

**Local Storage** is a browser API that stores key-value pairs permanently in the browser (until manually cleared).

### Storage Key
```
taskora_tasks
```

### Data Format
Tasks are stored as a JSON string:
```json
[
  {
    "id": "task_1732790400000_42317",
    "title": "Complete internship assignment",
    "dueDate": "2026-11-30",
    "completed": false,
    "createdAt": "2026-11-28T05:41:00.000Z"
  }
]
```

### Key Functions

| Function | What it does |
|----------|--------------|
| `saveTasks()` | Serialises the `tasks` array with `JSON.stringify()` and writes it to `localStorage.setItem()` |
| `loadTasks()` | Reads from `localStorage.getItem()`, parses with `JSON.parse()`, validates each item, and returns a clean array |

### Error Handling
- **Empty storage** → Returns `[]` (no tasks yet)
- **Invalid JSON** → Logs a warning, shows a toast, returns `[]`
- **Corrupted objects** → Invalid items are filtered out; valid ones are kept
- **Storage quota errors** → Caught by `try/catch`, user notified via toast

---

## How Date Validation Works

### Validation Rules

| Rule | Behaviour |
|------|-----------|
| Empty title | Rejected with inline error message |
| Whitespace-only title | Rejected (`.trim()` check) |
| Empty due date | Rejected with inline error message |
| Invalid date string | Rejected — `new Date(dateStr + 'T00:00:00')` returns `NaN` |

### Past Dates

Past dates are **allowed**. Users can add tasks with historical due dates.

Instead of rejecting past dates, the application:
- Shows an **Overdue** badge (red) on pending tasks where `dueDate < today`
- Keeps the task status as **Pending** — never automatically marks as Done
- Completed tasks always show **Done**, even if their due date has passed

### Timezone Safety

All date comparisons use `getLocalDate()` which builds `YYYY-MM-DD` from the **local** calendar — this avoids UTC offset bugs where `new Date().toISOString()` can return yesterday's date in UTC+5:30.

```js
function getLocalDate() {
  const now = new Date();
  const year  = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day   = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
```

String comparison (`dueDate < today`) works correctly for `YYYY-MM-DD` ISO format because lexicographic order matches chronological order.

---

## Important JavaScript Functions

| Function | Description |
|----------|-------------|
| `init()` | App entry point — loads tasks, renders, sets up listeners |
| `loadTasks()` | Loads and validates task data from Local Storage |
| `saveTasks()` | Serialises and saves `tasks[]` to Local Storage |
| `addTask(event)` | Validates form, creates task object, saves, re-renders |
| `renderTasks()` | Builds and injects all task cards into the DOM |
| `buildTaskCard(task)` | Creates a single task card DOM element safely |
| `toggleTask(id)` | Flips the `completed` boolean for a task |
| `deleteTask(id)` | Removes a task by its unique ID |
| `filterTasks()` | Returns a filtered copy of `tasks[]` based on `activeFilter` |
| `searchTasks(arr)` | Applies `searchQuery` text filter on a tasks array |
| `setFilter(filter)` | Updates `activeFilter` and re-renders |
| `updateStatistics()` | Recalculates and updates the three stat cards |
| `validateTask(title, date)` | Shows inline errors, returns `true/false` |
| `getLocalDate()` | Returns today as `YYYY-MM-DD` using local timezone |
| `formatDate(dateStr)` | Converts `YYYY-MM-DD` → `28 Nov 2026` |
| `isOverdue(task)` | Returns `true` if pending and past due date |
| `generateId()` | Creates a unique task ID using timestamp + random |
| `showToast(msg, type)` | Displays a temporary notification banner |
| `escapeHtml(str)` | Sanitises strings for safe innerHTML insertion |

---

## Responsive Breakpoints

| Breakpoint | Layout |
|------------|--------|
| > 900px | Desktop: two-column hero, 3-column stats, side-by-side form |
| ≤ 900px | Tablet: stacked hero, mobile nav hamburger |
| ≤ 600px | Mobile: single-column stats, full-width buttons, scrollable filter tabs |
| ≤ 380px | Small phone: optimised logo and typography |

---

## Browser Support

- ✅ Google Chrome (latest) — primary target
- ✅ Microsoft Edge (latest)
- ✅ Mozilla Firefox (latest)
- ✅ Safari (iOS 14+)
- ✅ Android Chrome

---

## Known Limitations

- Local Storage is per-browser and per-origin — tasks are not synced across devices or browsers.
- Font Awesome and Google Fonts require an internet connection. Offline support would require self-hosted assets.
- No user accounts or multi-device sync (intentional — this is a client-only app per assignment requirements).

---

## Author Note

This project was built using an AI coding tool (Google Antigravity / Gemini) during an internship technical evaluation. The AI generated the initial code structure, which was reviewed, refined and tested to meet all assignment requirements.

---

*Taskora – Mini Task Tracker | Built with HTML, CSS & Vanilla JavaScript*
