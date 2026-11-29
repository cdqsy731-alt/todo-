const get = (selector) => document.querySelector(selector);
const storageKey = "moku.tasks.v1";
const notice = get("#notice");
const filters = { all: "すべてのタスク", open: "未完了", done: "完了済み" };
const emptyMessages = { all: "「タスクを追加」から最初のタスクを登録できます。", open: "未完了のタスクはありません。", done: "完了済みのタスクはありません。" };
const today = new Date();
const localDate = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"), String(today.getDate()).padStart(2, "0")].join("-");
const shortDate = new Intl.DateTimeFormat("ja-JP", { month: "long", day: "numeric" });
get("#date").textContent = new Intl.DateTimeFormat("ja-JP", { year: "numeric", month: "long", day: "numeric", weekday: "long" }).format(today);

let tasks = [];
let filter = "all";
let editId = null;
let deleteId = null;
const editor = get("#editor");
const confirmDialog = get("#confirm");
const nameInput = get("#task-name");
const dateInput = get("#task-date");
const list = get("#task-list");
const template = get("#task-template");

function readTasks() {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? "[]");
  } catch {
    notice.textContent = "保存済みのタスクを読み込めませんでした。";
    return [];
  }
}

function updateTasks(nextTasks, message) {
  tasks = nextTasks;
  try {
    localStorage.setItem(storageKey, JSON.stringify(tasks));
    notice.textContent = message;
  } catch {
    notice.textContent = "ブラウザに保存できませんでした。このページを開いている間は変更が反映されます。";
  }
  render();
}

function render() {
  const done = tasks.filter((task) => task.done).length;
  const ratio = tasks.length ? Math.round(done * 100 / tasks.length) : 0;
  get("#all-count").textContent = tasks.length;
  get("#done-count").textContent = done;
  get("#open-count").textContent = tasks.length - done;
  get("#progress-detail").textContent = tasks.length + " 件中 " + done + " 件完了";
  get("#progress-bar").value = ratio;
  get("#percentage").textContent = ratio + "%";
  get(".progress-ring").style.setProperty("--amount", ratio + "%");

  const visibleTasks = tasks.filter((task) => filter === "all" || task.done === (filter === "done"));
  get("#list-title").textContent = filters[filter];
  get("#visible-count").textContent = visibleTasks.length + " 件";
  const empty = get("#empty");
  empty.hidden = visibleTasks.length > 0;
  empty.textContent = emptyMessages[filter];
  list.replaceChildren(...visibleTasks.map(renderTask));
}

function renderTask(task) {
  const row = template.content.firstElementChild.cloneNode(true);
  row.classList.toggle("done", task.done);
  const check = row.querySelector(".check");
  check.checked = task.done;
  check.setAttribute("aria-label", task.title + "の完了状態");
  check.addEventListener("change", () => {
    const done = check.checked;
    const index = Array.from(list.children).indexOf(row);
    updateTasks(tasks.map((item) => item.id === task.id ? { ...item, done } : item), done ? "タスクを完了しました。" : "タスクを未完了に戻しました。");
    const nextRow = list.children[Math.min(index, list.children.length - 1)];
    (nextRow?.querySelector(".check") ?? get('[data-filter][aria-pressed="true"]')).focus();
  });
  row.querySelector(".task-name").textContent = task.title;
  const time = row.querySelector("time");
  time.hidden = !task.due;
  if (task.due) {
    const overdue = !task.done && task.due < localDate;
    time.dateTime = task.due;
    const date = new Date(task.due + "T00:00:00");
    time.textContent = (overdue ? "期限切れ · " : "期限 · ") + (date.getFullYear() === today.getFullYear() ? shortDate.format(date) : date.toLocaleDateString("ja-JP"));
    time.classList.toggle("overdue", overdue);
  }
  row.querySelector(".edit").addEventListener("click", () => openEditor(task));
  row.querySelector(".remove").addEventListener("click", () => {
    deleteId = task.id;
    get("#delete-name").textContent = task.title;
    confirmDialog.returnValue = "cancel";
    confirmDialog.showModal();
  });
  return row;
}

function openEditor(task) {
  editId = task?.id ?? null;
  get("#editor-title").textContent = task ? "タスクを編集" : "タスクを追加";
  get("#save").textContent = task ? "保存する" : "追加する";
  nameInput.setCustomValidity("");
  nameInput.value = task?.title ?? "";
  dateInput.value = task?.due ?? "";
  editor.showModal();
  nameInput.focus();
}

function setFilter(next) {
  filter = next;
  document.querySelectorAll("[data-filter]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.filter === filter));
  });
  render();
}

get("#add").addEventListener("click", () => openEditor());
get("#cancel").addEventListener("click", () => editor.close());
nameInput.addEventListener("input", () => nameInput.setCustomValidity(""));
get("#task-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = nameInput.value.trim();
  if (!title) {
    nameInput.setCustomValidity("タスク名を入力してください。");
    nameInput.reportValidity();
    return;
  }
  const due = dateInput.value;
  editor.close();
  if (editId) {
    updateTasks(tasks.map((task) => task.id === editId ? { ...task, title, due } : task), "タスクを更新しました。");
    get("#add").focus();
    return;
  }
  updateTasks([{ id: crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36), title, due, done: false }, ...tasks], "タスクを追加しました。");
  if (filter === "done") setFilter("all");
});
confirmDialog.addEventListener("close", () => {
  if (confirmDialog.returnValue === "delete") {
    updateTasks(tasks.filter((task) => task.id !== deleteId), "タスクを削除しました。");
    get("#add").focus();
  }
  deleteId = null;
});
document.querySelectorAll("[data-filter]").forEach((button) => {
  button.addEventListener("click", () => setFilter(button.dataset.filter));
});
window.addEventListener("storage", (event) => {
  if (event.key === storageKey || event.key === null) {
    tasks = readTasks();
    render();
  }
});

tasks = readTasks();
render();
