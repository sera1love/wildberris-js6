const CATALOG_KEY = "os_catalog";
const ORDER_ADMIN_KEY = "os_order_admin";
const STAGES = ["NEW", "PROCESSING", "SHIPPED", "COMPLETED"];
const STAGE_LABELS = {
  NEW: "Новый",
  PROCESSING: "В обработке",
  SHIPPED: "Отправлен",
  COMPLETED: "Завершён"
};

let catalogData = null;
let catalogBroken = false;
let orderAdmin = [];
let orderAdminBroken = false;
let ordersBroken = false;
let cartBroken = false;
let isAdmin = false;
let adminTab = "products";
let adminReady = false;
let editingId = 0;

let pQuery = "";
let pCategoryFilter = "all";
let pStateFilter = "all";
let pSort = "id";

const navAdminBtn = document.createElement("button");
navAdminBtn.id = "navAdmin";
navAdminBtn.className = "nav-btn hidden";
navAdminBtn.textContent = "Админ-панель";
document.querySelector(".nav").appendChild(navAdminBtn);
navButtons = document.querySelectorAll(".nav-btn");

const adminToggleBtn = document.createElement("button");
adminToggleBtn.id = "adminToggle";
adminToggleBtn.className = "primary wide";
adminToggleBtn.textContent = "Режим администратора";
accountBox.appendChild(adminToggleBtn);

const sectionAdminEl = document.createElement("section");
sectionAdminEl.id = "sectionAdmin";
sectionAdminEl.className = "section hidden";
sectionAdminEl.innerHTML = `
  <div class="admin-head">
    <div class="admin-tabs">
      <button class="admin-tab active" data-tab="products">Товары</button>
      <button class="admin-tab" data-tab="categories">Категории</button>
      <button class="admin-tab" data-tab="orders">Заказы</button>
      <button class="admin-tab" data-tab="analytics">Аналитика</button>
    </div>
    <span class="admin-mode-chip">Учебный режим администратора</span>
  </div>

  <div id="adminBlockProducts">
    <div class="panel">
      <div class="panel-head">
        <h2>Товары</h2>
        <span id="productsCount" class="hint"></span>
      </div>
      <div class="admin-toolbar">
        <input id="pSearch" class="search" type="text" placeholder="Поиск по названию или ID" aria-label="Поиск товара">
        <select id="pCatFilter" aria-label="Фильтр по категории"></select>
        <select id="pStateFilter" aria-label="Фильтр по состоянию">
          <option value="all">Все состояния</option>
          <option value="active">Только активные</option>
          <option value="archived">Только архив</option>
        </select>
        <select id="pSort" aria-label="Сортировка">
          <option value="id">По ID</option>
          <option value="priceAsc">Цена ↑</option>
          <option value="priceDesc">Цена ↓</option>
          <option value="name">По названию</option>
        </select>
      </div>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr><th>ID</th><th>Название</th><th>Категория</th><th>Цена</th><th>Состояние</th><th>Ссылки</th><th>Действия</th></tr></thead>
          <tbody id="productsTbody"></tbody>
        </table>
      </div>
      <p id="pfMode" class="admin-form-mode">Форма: новый товар</p>
      <form id="productForm" novalidate>
        <label class="field-label" for="pfId">ID: пусто — новый товар; существующий ID — редактирование</label>
        <div class="fields">
          <input id="pfId" class="num" type="text" placeholder="ID" aria-label="ID товара">
          <input id="pfName" class="search" type="text" placeholder="Название" aria-label="Название товара">
          <select id="pfCategory" aria-label="Категория товара"></select>
          <input id="pfPrice" class="num" type="text" placeholder="Цена, ₽" aria-label="Цена товара">
        </div>
        <div class="fields">
          <button type="submit" class="primary">Сохранить товар</button>
          <button type="button" id="pfNew" class="ghost">Очистить (новый товар)</button>
        </div>
        <p id="pfError" class="form-error" aria-live="polite"></p>
      </form>
      <p class="hint">Цена и название берутся из каталога: текущая корзина пересчитывается, снимки старых заказов не меняются.</p>
    </div>
  </div>

  <div id="adminBlockCategories" class="hidden">
    <div class="panel">
      <div class="panel-head">
        <h2>Категории</h2>
        <span id="categoriesCount" class="hint"></span>
      </div>
      <div id="categoriesList"></div>
      <form id="categoryForm" novalidate>
        <label class="field-label" for="cfName">Новая категория</label>
        <div class="fields">
          <input id="cfName" class="search" type="text" placeholder="Например, Аксессуары">
          <button type="submit" class="primary">Добавить категорию</button>
        </div>
        <p id="cfError" class="form-error" aria-live="polite"></p>
      </form>
      <p class="hint">Категорию с товарами, включая архивные, удалить нельзя. Переименование обновляет каталог и фильтр, но не старые заказы.</p>
    </div>
  </div>

  <div id="adminBlockOrders" class="hidden">
    <div class="panel">
      <div class="panel-head">
        <h2>Заказы</h2>
        <span id="ordersCount" class="hint"></span>
      </div>
      <div class="fields">
        <select id="ofPay" aria-label="Фильтр по оплате">
          <option value="all">Все заказы</option>
          <option value="paid">Оплаченные</option>
          <option value="unpaid">Неоплаченные</option>
        </select>
        <select id="ofStage" aria-label="Фильтр по стадии">
          <option value="all">Все стадии</option>
          <option value="NEW">NEW</option>
          <option value="PROCESSING">PROCESSING</option>
          <option value="SHIPPED">SHIPPED</option>
          <option value="COMPLETED">COMPLETED</option>
        </select>
      </div>
      <div id="adminOrdersList" class="history-list"></div>
      <p class="hint">Стадия обработки — не статус оплаты. Оплата выполняется только в разделе «История заказов» через банк, вручную из админки её не изменить.</p>
    </div>
  </div>

  <div id="adminBlockAnalytics" class="hidden">
    <div class="panel">
      <h2>Аналитика продаж</h2>
      <p id="analyticsError" class="form-error" aria-live="polite"></p>
      <div id="analyticsStats" class="admin-stats"></div>
      <h2>Выручка по способу оплаты</h2>
      <div id="analyticsPayments" class="admin-payments"></div>
      <h2>Популярные товары (топ-5)</h2>
      <div id="analyticsRating"></div>
      <p class="hint">Только оплаченные заказы за всё время, по снимкам заказов. Проценты Credit, пополнения, переводы и погашения в продажи не входят. Фильтры таблицы заказов на аналитику не влияют.</p>
    </div>
  </div>
`;
document.querySelector(".container").insertBefore(sectionAdminEl, document.querySelector(".footer"));

const productsTbody = document.querySelector("#productsTbody");
const productsCount = document.querySelector("#productsCount");
const productForm = document.querySelector("#productForm");
const pfMode = document.querySelector("#pfMode");
const pfId = document.querySelector("#pfId");
const pfName = document.querySelector("#pfName");
const pfCategory = document.querySelector("#pfCategory");
const pfPrice = document.querySelector("#pfPrice");
const pfError = document.querySelector("#pfError");
const pSearch = document.querySelector("#pSearch");
const pCatFilter = document.querySelector("#pCatFilter");
const pStateFilterSelect = document.querySelector("#pStateFilter");
const pSortSelect = document.querySelector("#pSort");
const categoriesList = document.querySelector("#categoriesList");
const categoriesCount = document.querySelector("#categoriesCount");
const categoryForm = document.querySelector("#categoryForm");
const cfName = document.querySelector("#cfName");
const cfError = document.querySelector("#cfError");
const ofPay = document.querySelector("#ofPay");
const ofStage = document.querySelector("#ofStage");
const ordersCount = document.querySelector("#ordersCount");
const adminOrdersList = document.querySelector("#adminOrdersList");
const analyticsError = document.querySelector("#analyticsError");
const analyticsStats = document.querySelector("#analyticsStats");
const analyticsPayments = document.querySelector("#analyticsPayments");
const analyticsRating = document.querySelector("#analyticsRating");
const adminTabs = sectionAdminEl.querySelectorAll(".admin-tab");
const adminBlocks = {
  products: document.querySelector("#adminBlockProducts"),
  categories: document.querySelector("#adminBlockCategories"),
  orders: document.querySelector("#adminBlockOrders"),
  analytics: document.querySelector("#adminBlockAnalytics")
};

function requireAdmin(errorEl) {
  if (!isLoggedIn || profile === null || !isAdmin) {
    const msg = "Доступно только вошедшему пользователю с включённым режимом администратора.";
    if (errorEl) { errorEl.textContent = msg; } else { setNotice(msg, "error"); }
    return false;
  }
  return true;
}

function fmtMoney(n) {
  if (Number.isInteger(n)) return n.toLocaleString("ru-RU");
  return n.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function catalogReady() {
  return catalogData !== null && !catalogBroken;
}

function storageWarning() {
  if (ordersBroken) {
    return "Заказы (os_orders) не читаются. Удаление товаров и категорий заблокировано: ссылки в хранилище могут существовать.";
  }
  if (cartBroken) {
    return "Корзина (os_cart) не читается. Удаление товаров и категорий заблокировано: ссылки в хранилище могут существовать.";
  }
  return null;
}

function validateCatalog(c) {
  if (c === null || typeof c !== "object") return false;
  if (!Array.isArray(c.products) || !Array.isArray(c.categories)) return false;
  if (!Number.isSafeInteger(c.nextProductId) || c.nextProductId <= 0) return false;
  for (const name of c.categories) {
    if (typeof name !== "string" || name.trim().length < 2) return false;
  }
  const ids = [];
  let maxId = 0;
  for (const p of c.products) {
    if (p === null || typeof p !== "object") return false;
    if (!Number.isSafeInteger(p.id) || p.id <= 0 || ids.includes(p.id)) return false;
    ids.push(p.id);
    if (typeof p.name !== "string" || p.name.trim().length < 2) return false;
    if (!c.categories.includes(p.category)) return false;
    if (!Number.isSafeInteger(p.price) || p.price <= 0) return false;
    if (typeof p.isArchived !== "boolean") return false;
    if (p.id > maxId) maxId = p.id;
  }
  if (c.nextProductId <= maxId) return false;
  return true;
}

function cloneCatalog() {
  return {
    products: catalogData.products.map(function (p) {
      return { id: p.id, name: p.name, category: p.category, price: p.price, isArchived: p.isArchived };
    }),
    categories: catalogData.categories.slice(),
    nextProductId: catalogData.nextProductId
  };
}

function saveCatalogState(next) {
  try {
    localStorage.setItem(CATALOG_KEY, JSON.stringify(next));
    return true;
  } catch (error) {
    console.error("Ошибка сохранения каталога:", error);
    return false;
  }
}

function syncProductss() {
  productss.length = 0;
  for (const p of catalogData.products) {
    productss.push(p);
  }
}

function detectStorageDamage() {
  ordersBroken = false;
  cartBroken = false;
  try {
    const rawOrders = localStorage.getItem("os_orders");
    if (rawOrders !== null) {
      const parsed = JSON.parse(rawOrders);
      if (!Array.isArray(parsed)) ordersBroken = true;
    }
  } catch (error) {
    ordersBroken = true;
  }
  try {
    const rawCart = localStorage.getItem("os_cart");
    if (rawCart !== null) {
      const parsed = JSON.parse(rawCart);
      if (!Array.isArray(parsed)) cartBroken = true;
    }
  } catch (error) {
    cartBroken = true;
  }
}

function initAdminCatalog() {
  if (adminReady) {
    syncProductss();
    renderCategoryFilter();
    renderCategoryOptions();
    updateCatalog();
    showDetails();
    showCart();
    renderAdminAll();
    return;
  }
  detectStorageDamage();
  let raw = null;
  try {
    raw = localStorage.getItem(CATALOG_KEY);
  } catch (error) {
    catalogBroken = true;
  }
  if (catalogBroken) {
    setNotice("Не удалось прочитать os_catalog. Админ-панель товаров недоступна.", "error");
  } else if (raw === null) {
    if (productss.length === 0) {
      return;
    }
    const products = productss.map(function (p) {
      return { id: p.id, name: p.name, category: p.category, price: p.price, isArchived: false };
    });
    const categories = [];
    let maxId = 0;
    for (const p of products) {
      if (!categories.includes(p.category)) categories.push(p.category);
      if (p.id > maxId) maxId = p.id;
    }
    catalogData = { products: products, categories: categories, nextProductId: maxId + 1 };
    if (!saveCatalogState(catalogData)) {
      setNotice("Каталог создан в памяти, но не сохранён в браузере.", "error");
    }
  } else {
    try {
      const data = JSON.parse(raw);
      if (!validateCatalog(data)) throw new Error("Структура os_catalog не прошла проверку");
      catalogData = data;
    } catch (error) {
      catalogBroken = true;
      console.error("Ошибка загрузки каталога:", error);
      setNotice("os_catalog повреждён. Сохранённые данные НЕ перезаписаны. Удалите ключ os_catalog вручную, чтобы начать заново.", "error");
    }
  }
  adminReady = true;
  if (catalogData !== null) syncProductss();
  loadOrderAdmin();
  renderCategoryFilter();
  renderCategoryOptions();
  updateCatalog();
  showDetails();
  showCart();
  renderAdminAll();
}

function isValidOrderAdmin(list) {
  if (!Array.isArray(list)) return false;
  const seen = [];
  for (const r of list) {
    if (r === null || typeof r !== "object") return false;
    if (!Number.isSafeInteger(r.orderId) || r.orderId <= 0 || seen.includes(r.orderId)) return false;
    seen.push(r.orderId);
    if (!STAGES.includes(r.fulfillmentStatus)) return false;
  }
  return true;
}

function loadOrderAdmin() {
  let raw = null;
  try {
    raw = localStorage.getItem(ORDER_ADMIN_KEY);
  } catch (error) {
    orderAdminBroken = true;
    return;
  }
  if (raw === null) {
    orderAdmin = [];
    return;
  }
  try {
    const data = JSON.parse(raw);
    if (!isValidOrderAdmin(data)) throw new Error("Структура os_order_admin не прошла проверку");
    orderAdmin = data;
  } catch (error) {
    orderAdminBroken = true;
    console.error("Ошибка загрузки стадий:", error);
    setNotice("os_order_admin повреждён. Стадии не сброшены: удалите ключ вручную, чтобы начать заново.", "error");
  }
}

function getStage(orderId) {
  const rec = orderAdmin.find(function (r) { return r.orderId === orderId; });
  return rec ? rec.fulfillmentStatus : "NEW";
}

function advanceStage(orderId) {
  if (!requireAdmin()) return;
  if (orderAdminBroken) {
    setNotice("Данные стадий повреждены. Изменения запрещены.", "error");
    return;
  }
  if (ordersBroken) {
    setNotice("Заказы (os_orders) не читаются. Изменение стадии запрещено.", "error");
    return;
  }
  const order = orders.find(function (o) { return o.id === orderId; });
  if (!order) {
    setNotice("Заказ №" + orderId + " не найден.", "error");
    return;
  }
  const current = getStage(orderId);
  if (current === "COMPLETED") {
    setNotice("Заказ №" + orderId + " завершён. Обратные переходы запрещены.", "error");
    return;
  }
  if (current === "NEW" && !isOrderPaid(orderId)) {
    setNotice("Заказ №" + orderId + " не оплачен — перевод в обработку запрещён. Оплата выполняется только через банк.", "error");
    return;
  }
  const nextStage = STAGES[STAGES.indexOf(current) + 1];
  const next = orderAdmin.map(function (r) { return { orderId: r.orderId, fulfillmentStatus: r.fulfillmentStatus }; });
  const rec = next.find(function (r) { return r.orderId === orderId; });
  if (rec) {
    rec.fulfillmentStatus = nextStage;
  } else {
    next.push({ orderId: orderId, fulfillmentStatus: nextStage });
  }
  try {
    localStorage.setItem(ORDER_ADMIN_KEY, JSON.stringify(next));
  } catch (error) {
    setNotice("Не удалось сохранить стадию. Данные не изменены.", "error");
    return;
  }
  orderAdmin = next;
  renderAdminOrders();
  renderAnalytics();
  setNotice("Заказ №" + orderId + ": стадия " + nextStage + " (" + STAGE_LABELS[nextStage] + ").", "ok");
}

function renderAdminAccess() {
  adminToggleBtn.textContent = isAdmin ? "Выключить админ-режим" : "Режим администратора";
  navAdminBtn.className = isAdmin ? "nav-btn" : "nav-btn hidden";
  if (!isAdmin) sectionAdminEl.className = "section hidden";
}

function renderAdminTabs() {
  adminTabs.forEach(function (btn) {
    btn.className = btn.dataset.tab === adminTab ? "admin-tab active" : "admin-tab";
  });
  for (const key in adminBlocks) {
    adminBlocks[key].className = key === adminTab ? "" : "hidden";
  }
}

function renderAdminAll() {
  renderAdminProducts();
  renderAdminCategories();
  renderAdminOrders();
  renderAnalytics();
}

function productUsage(id) {
  let inCart = 0;
  for (const item of cart) {
    if (item.productId === id) inCart += item.quantity;
  }
  let inOrders = 0;
  for (const o of orders) {
    for (const item of o.items) {
      if (item.productId === id) inOrders += 1;
    }
  }
  return { inCart: inCart, inOrders: inOrders };
}

function visibleProducts() {
  let list = catalogData.products.slice();
  if (pCategoryFilter !== "all") {
    list = list.filter(function (p) { return p.category === pCategoryFilter; });
  }
  if (pStateFilter === "active") {
    list = list.filter(function (p) { return !p.isArchived; });
  }
  if (pStateFilter === "archived") {
    list = list.filter(function (p) { return p.isArchived; });
  }
  if (pQuery !== "") {
    list = list.filter(function (p) {
      return p.name.toLowerCase().includes(pQuery) || String(p.id) === pQuery;
    });
  }
  if (pSort === "priceAsc") {
    list.sort(function (a, b) { return a.price - b.price || a.id - b.id; });
  } else if (pSort === "priceDesc") {
    list.sort(function (a, b) { return b.price - a.price || a.id - b.id; });
  } else if (pSort === "name") {
    list.sort(function (a, b) { return a.name.localeCompare(b.name, "ru") || a.id - b.id; });
  } else {
    list.sort(function (a, b) { return a.id - b.id; });
  }
  return list;
}

function renderProductFormMode() {
  if (editingId === 0) {
    pfMode.textContent = "Форма: новый товар, ID будет выдан автоматически (" + (catalogReady() ? catalogData.nextProductId : "—") + ")";
    pfMode.className = "admin-form-mode";
  } else {
    pfMode.textContent = "Форма: редактирование товара ID " + editingId;
    pfMode.className = "admin-form-mode editing";
  }
}

function renderAdminProducts() {
  productsTbody.innerHTML = "";
  renderProductFormMode();
  if (catalogBroken || catalogData === null) {
    productsCount.textContent = "";
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 7;
    td.textContent = catalogBroken
      ? "os_catalog повреждён. Изменения запрещены, сохранённые данные не перезаписаны."
      : "Каталог ещё не загружен. Откройте проект через Live Server.";
    tr.appendChild(td);
    productsTbody.appendChild(tr);
    return;
  }
  let active = 0;
  let archived = 0;
  for (const p of catalogData.products) {
    if (p.isArchived) { archived += 1; } else { active += 1; }
  }
  const list = visibleProducts();
  for (const p of list) {
    const usage = productUsage(p.id);
    const tr = document.createElement("tr");
    let cls = "";
    if (p.isArchived) cls += "archived ";
    if (p.id === editingId) cls += "editing";
    tr.className = cls.trim();

    const cells = [p.id, p.name, p.category, fmt(p.price) + " ₽", p.isArchived ? "Архив" : "Активен"];
    for (const value of cells) {
      const td = document.createElement("td");
      td.textContent = value;
      tr.appendChild(td);
    }

    const tdRefs = document.createElement("td");
    if (usage.inCart === 0 && usage.inOrders === 0) {
      tdRefs.textContent = "—";
      tdRefs.className = "muted-cell";
    } else {
      const refs = document.createElement("div");
      refs.className = "ref-chips";
      if (usage.inCart > 0) {
        const chip = document.createElement("span");
        chip.className = "ref-chip cart";
        chip.textContent = "корзина " + usage.inCart + " шт.";
        refs.appendChild(chip);
      }
      if (usage.inOrders > 0) {
        const chip = document.createElement("span");
        chip.className = "ref-chip order";
        chip.textContent = "заказы " + usage.inOrders;
        refs.appendChild(chip);
      }
      tdRefs.appendChild(refs);
    }
    tr.appendChild(tdRefs);

    const tdActions = document.createElement("td");
    const wrap = document.createElement("div");
    wrap.className = "admin-actions";

    const editBtn = document.createElement("button");
    editBtn.className = "ghost small";
    editBtn.textContent = "Править";
    editBtn.addEventListener("click", function () { fillProductForm(p); });

    const archBtn = document.createElement("button");
    archBtn.className = "ghost small";
    archBtn.textContent = p.isArchived ? "Вернуть" : "Архив";
    archBtn.addEventListener("click", function () { setArchived(p.id, !p.isArchived); });

    const delBtn = document.createElement("button");
    delBtn.className = "remove small";
    delBtn.textContent = "Удалить";
    delBtn.addEventListener("click", function () { deleteProduct(p.id); });

    wrap.appendChild(editBtn);
    wrap.appendChild(archBtn);
    wrap.appendChild(delBtn);
    tdActions.appendChild(wrap);
    tr.appendChild(tdActions);
    productsTbody.appendChild(tr);
  }
  if (list.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 7;
    td.textContent = "Под фильтр ничего не подошло";
    tr.appendChild(td);
    productsTbody.appendChild(tr);
  }
  productsCount.textContent = "Показано: " + list.length + " • Активных: " + active + " • Архивных: " + archived + " • Всего: " + catalogData.products.length;
}

function fillProductForm(p) {
  editingId = p.id;
  pfId.value = p.id;
  pfName.value = p.name;
  pfCategory.value = p.category;
  pfPrice.value = p.price;
  pfError.textContent = "";
  renderAdminProducts();
  pfName.focus();
  productForm.scrollIntoView({ behavior: "smooth", block: "center" });
}

function clearProductForm() {
  editingId = 0;
  pfId.value = "";
  pfName.value = "";
  pfPrice.value = "";
  pfError.textContent = "";
  renderAdminProducts();
}

function renderAdminCategories() {
  categoriesList.innerHTML = "";
  if (catalogBroken || catalogData === null) {
    categoriesCount.textContent = "";
    categoriesList.textContent = "Каталог недоступен: данные повреждены или не загружены.";
    return;
  }
  categoriesCount.textContent = "Категорий: " + catalogData.categories.length;
  for (const name of catalogData.categories) {
    let activeCount = 0;
    let archivedCount = 0;
    for (const p of catalogData.products) {
      if (p.category !== name) continue;
      if (p.isArchived) { archivedCount += 1; } else { activeCount += 1; }
    }
    const row = document.createElement("div");
    row.className = "cat-row";

    const label = document.createElement("span");
    label.className = "cat-name";
    label.textContent = name;

    const counts = document.createElement("span");
    counts.className = "cat-counts";
    counts.textContent = "активных " + activeCount + " • архив " + archivedCount;

    const input = document.createElement("input");
    input.className = "cat-rename";
    input.type = "text";
    input.placeholder = "Новое имя";
    input.setAttribute("aria-label", "Новое имя категории " + name);

    const renBtn = document.createElement("button");
    renBtn.className = "ghost small";
    renBtn.textContent = "Переименовать";
    renBtn.addEventListener("click", function () { renameCategory(name, input.value); });

    const delBtn = document.createElement("button");
    delBtn.className = "remove small";
    delBtn.textContent = "Удалить";
    delBtn.addEventListener("click", function () { deleteCategory(name); });

    row.appendChild(label);
    row.appendChild(counts);
    row.appendChild(input);
    row.appendChild(renBtn);
    row.appendChild(delBtn);
    categoriesList.appendChild(row);
  }
}

function stageTrack(stage) {
  const track = document.createElement("div");
  track.className = "stage-track";
  const currentIndex = STAGES.indexOf(stage);
  STAGES.forEach(function (name, index) {
    const step = document.createElement("span");
    let cls = "stage-step";
    if (index < currentIndex) cls += " done";
    if (index === currentIndex) cls += " current";
    step.className = cls;
    step.textContent = STAGE_LABELS[name];
    track.appendChild(step);
  });
  return track;
}

function renderAdminOrders() {
  adminOrdersList.innerHTML = "";
  if (orderAdminBroken) {
    ordersCount.textContent = "";
    adminOrdersList.textContent = "Данные стадий (os_order_admin) повреждены. Список заблокирован, чтобы не показывать вымышленные стадии.";
    return;
  }
  if (ordersBroken) {
    ordersCount.textContent = "";
    adminOrdersList.textContent = "Заказы (os_orders) повреждены. Чтение невозможно.";
    return;
  }
  const payFilter = ofPay.value;
  const stageFilter = ofStage.value;
  const list = orders.slice().sort(function (a, b) { return b.id - a.id; });
  let shown = 0;
  for (const order of list) {
    const paid = isOrderPaid(order.id);
    const stage = getStage(order.id);
    if (payFilter === "paid" && !paid) continue;
    if (payFilter === "unpaid" && paid) continue;
    if (stageFilter !== "all" && stage !== stageFilter) continue;
    shown += 1;

    const card = document.createElement("div");
    card.className = "order";
    const lines = order.items.map(function (item) {
      return esc(item.name) + " × " + item.quantity + " = " + fmt(item.price * item.quantity) + " ₽";
    }).join("\n");
    const date = new Date(order.createdAt).toLocaleString("ru-RU");

    card.innerHTML = `
      <div class="order-head">
        <span class="order-number">Заказ №${order.id}</span>
        <span class="order-date">${date}</span>
      </div>
      <div class="order-items">${lines}
Покупатель: ${esc(order.userEmail)}</div>
      <div class="order-foot">
        <span class="order-total">${fmt(order.total)} ₽</span>
        <span class="order-tags">
          <span class="badge pay">${esc(order.paymentMethod)}</span>
          <span class="badge status">${paid ? "DEMO_PAID" : "DEMO_CREATED"}</span>
          <span class="badge stage">${stage}</span>
        </span>
      </div>
    `;

    card.appendChild(stageTrack(stage));
    pStateFilterSelect.addEventListener("change", function () {
      pStateFilter = pStateFilterSelect.value;
      renderAdminProducts();
    });


    if (stage !== "COMPLETED") {
      const nextStage = STAGES[STAGES.indexOf(stage) + 1];
      const blocked = stage === "NEW" && !paid;
      const btn = document.createElement("button");
      btn.className = blocked ? "ghost small pay-btn" : "primary small pay-btn";
      btn.textContent = "→ " + nextStage;
      btn.addEventListener("click", function () { advanceStage(order.id); });
      card.appendChild(btn);
      if (blocked) {
        const note = document.createElement("p");
        note.className = "stage-note";
        note.textContent = "Перевод в обработку закрыт: заказ не оплачен. Оплата — в разделе «История заказов».";
        card.appendChild(note);
      }
    } else {
      const note = document.createElement("p");
      note.className = "stage-note done";
      note.textContent = "Обработка завершена. Обратные переходы запрещены.";
      card.appendChild(note);
    }
    adminOrdersList.appendChild(card);
  }
  ordersCount.textContent = "Показано: " + shown + " • Всего заказов: " + orders.length;
  if (shown === 0) {
    adminOrdersList.textContent = orders.length === 0 ? "Заказов пока нет" : "Под фильтр ничего не подошло";
  }
}

function renderAnalytics() {
  analyticsError.textContent = "";
  analyticsStats.innerHTML = "";
  analyticsPayments.innerHTML = "";
  analyticsRating.innerHTML = "";
  if (ordersBroken || (orders.length > 0 && (bankBroken || bank === null))) {
    analyticsError.textContent = "Данные заказов или банка повреждены/недоступны. Расчёт не выполнен, чтобы не показывать вымышленные нули.";
    return;
  }
  let paidCount = 0;
  let sales = 0;
  let units = 0;
  let salesDebit = 0;
  let salesCredit = 0;
  const byId = {};
  for (const order of orders) {
    if (!isOrderPaid(order.id)) continue;
    paidCount += 1;
    sales += order.total;
    if (order.paymentMethod === "Debit") { salesDebit += order.total; }
    if (order.paymentMethod === "Credit") { salesCredit += order.total; }
    for (const item of order.items) {
      units += item.quantity;
      if (!byId[item.productId]) {
        byId[item.productId] = { id: item.productId, name: item.name, qty: 0, revenue: 0 };
      }
      byId[item.productId].qty += item.quantity;
      byId[item.productId].revenue += item.price * item.quantity;
    }
  }
  const totalOrders = orders.length;
  const avg = paidCount === 0 ? 0 : sales / paidCount;

  let active = "—";
  let archived = "—";
  if (catalogReady()) {
    active = 0;
    archived = 0;
    for (const p of catalogData.products) {
      if (p.isArchived) { archived += 1; } else { active += 1; }
    }
  }
  const stats = [
    ["Активные товары", active],
    ["Архивные товары", archived],
    ["Всего заказов", totalOrders],
    ["Оплачено", paidCount],
    ["Не оплачено", totalOrders - paidCount],
    ["Сумма продаж", fmtMoney(sales) + " ₽"],
    ["Средний чек", fmtMoney(avg) + " ₽"],
    ["Продано единиц", units]
  ];
  for (const pair of stats) {
    const card = document.createElement("div");
    card.className = "stat-card";
    const label = document.createElement("div");
    label.className = "stat-label";
    label.textContent = pair[0];
    const value = document.createElement("div");
    value.className = "stat-value";
    value.textContent = pair[1];
    card.appendChild(label);
    card.appendChild(value);
    analyticsStats.appendChild(card);
  }

  const payments = [["Debit", salesDebit], ["Credit", salesCredit]];
  for (const pair of payments) {
    const share = sales === 0 ? 0 : Math.round(pair[1] / sales * 100);
    const card = document.createElement("div");
    card.className = "pay-card";
    const head = document.createElement("div");
    head.className = "pay-card-head";
    const title = document.createElement("span");
    title.textContent = pair[0];
    const sum = document.createElement("b");
    sum.textContent = fmtMoney(pair[1]) + " ₽";
    head.appendChild(title);
    head.appendChild(sum);
    const bar = document.createElement("div");
    bar.className = "share-bar";
    const fill = document.createElement("i");
    fill.style.width = share + "%";
    bar.appendChild(fill);
    const note = document.createElement("div");
    note.className = "pay-card-note";
    note.textContent = share + "% выручки";
    card.appendChild(head);
    card.appendChild(bar);
    card.appendChild(note);
    analyticsPayments.appendChild(card);
  }

  const rating = Object.values(byId).sort(function (a, b) {
    return b.qty - a.qty || b.revenue - a.revenue || a.id - b.id;
  }).slice(0, 5);
  if (rating.length === 0) {
    analyticsRating.textContent = "Продаж пока нет";
    return;
  }
  rating.forEach(function (r, i) {
    const share = units === 0 ? 0 : Math.round(r.qty / units * 100);
    const row = document.createElement("div");
    row.className = "rating-row";

    const left = document.createElement("span");
    left.className = "rating-name";
    left.textContent = (i + 1) + ". ID " + r.id + " — " + r.name;

    const bar = document.createElement("div");
    bar.className = "share-bar";
    const fill = document.createElement("i");
    fill.style.width = share + "%";
    bar.appendChild(fill);

    const right = document.createElement("b");
    right.textContent = r.qty + " шт. • " + fmtMoney(r.revenue) + " ₽";

    row.appendChild(left);
    row.appendChild(bar);
    row.appendChild(right);
    analyticsRating.appendChild(row);
  });
}

function renderCategoryFilter() {
  if (!catalogReady()) return;
  if (selectedCategory !== "Все товары" && !catalogData.categories.includes(selectedCategory)) {
    selectedCategory = "Все товары";
  }
  const box = allBtn.parentNode;
  box.querySelectorAll(".category").forEach(function (btn) {
    if (btn.id !== "all") btn.remove();
  });
  for (const name of catalogData.categories) {
    const btn = document.createElement("button");
    btn.className = selectedCategory === name ? "category active" : "category";
    btn.textContent = name;
    btn.addEventListener("click", function () {
      selectedCategory = name;
      setActive(categoryButtons, btn);
      updateCatalog();
    });
    box.appendChild(btn);
  }
  categoryButtons = document.querySelectorAll(".category");
  if (selectedCategory === "Все товары") {
    setActive(categoryButtons, allBtn);
  }
}

function renderCategoryOptions() {
  if (!catalogReady()) return;
  const current = pfCategory.value;
  pfCategory.innerHTML = "";
  for (const name of catalogData.categories) {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    pfCategory.appendChild(opt);
  }
  if (catalogData.categories.includes(current)) pfCategory.value = current;

  const currentFilter = pCategoryFilter;
  pCatFilter.innerHTML = "";
  const allOpt = document.createElement("option");
  allOpt.value = "all";
  allOpt.textContent = "Все категории";
  pCatFilter.appendChild(allOpt);
  for (const name of catalogData.categories) {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    pCatFilter.appendChild(opt);
  }
  if (currentFilter === "all" || catalogData.categories.includes(currentFilter)) {
    pCategoryFilter = currentFilter;
  } else {
    pCategoryFilter = "all";
  }
  pCatFilter.value = pCategoryFilter;
}

function refreshAfterCatalogChange(message) {
  syncProductss();
  renderCategoryFilter();
  renderCategoryOptions();
  updateCatalog();
  showDetails();
  showCart();
  renderAdminProducts();
  renderAdminCategories();
  renderAdminOrders();
  renderAnalytics();
  if (message) setNotice(message, "ok");
}

function onProductSubmit(event) {
  event.preventDefault();
  pfError.textContent = "";
  if (!requireAdmin(pfError)) return;
  if (!catalogReady()) {
    pfError.textContent = "Каталог недоступен: данные повреждены или не загружены.";
    return;
  }
  const idText = pfId.value.trim();
  const name = pfName.value.trim();
  const category = pfCategory.value;
  const priceCheck = parseAmount(pfPrice.value);
  if (name.length < 2) {
    pfError.textContent = "Название после trim(): минимум 2 символа.";
    return;
  }
  if (!catalogData.categories.includes(category)) {
    pfError.textContent = "Выберите существующую категорию.";
    return;
  }
  if (!priceCheck.ok) {
    pfError.textContent = "Цена: " + priceCheck.error;
    return;
  }
  const next = cloneCatalog();
  let message;
  if (idText === "") {
    const newId = next.nextProductId;
    next.products.push({ id: newId, name: name, category: category, price: priceCheck.value, isArchived: false });
    next.nextProductId += 1;
    message = "Товар добавлен: ID " + newId + ", «" + name + "».";
  } else {
    const id = Number(idText);
    if (!Number.isSafeInteger(id) || id <= 0) {
      pfError.textContent = "ID — целое положительное число.";
      return;
    }
    const target = next.products.find(function (p) { return p.id === id; });
    if (!target) {
      pfError.textContent = "Товар с ID " + id + " не найден. Данные не изменены.";
      return;
    }
    target.name = name;
    target.category = category;
    target.price = priceCheck.value;
    message = "Товар ID " + id + " обновлён.";
    if (cart.some(function (item) { return item.productId === id; })) {
      message += " Цена в текущей корзине пересчитана по каталогу. Старые заказы не изменены.";
    }
  }
  if (!validateCatalog(next)) {
    pfError.textContent = "Новое состояние каталога не прошло проверку целостности.";
    return;
  }
  if (!saveCatalogState(next)) {
    pfError.textContent = "Не удалось сохранить каталог. Данные не изменены.";
    return;
  }
  catalogData = next;
  clearProductForm();
  refreshAfterCatalogChange(message);
}

function setArchived(id, flag) {
  if (!requireAdmin()) return;
  if (!catalogReady()) return;
  const next = cloneCatalog();
  const p = next.products.find(function (x) { return x.id === id; });
  if (!p) {
    setNotice("Товар с ID " + id + " не найден.", "error");
    return;
  }
  p.isArchived = flag;
  if (!saveCatalogState(next)) {
    setNotice("Не удалось сохранить каталог. Данные не изменены.", "error");
    return;
  }
  catalogData = next;
  refreshAfterCatalogChange(flag
    ? "Товар ID " + id + " архивирован: скрыт из каталога, история и заказы сохранены."
    : "Товар ID " + id + " восстановлен и снова доступен для покупки.");
}

function deleteProduct(id) {
  if (!requireAdmin()) return;
  if (!catalogReady()) return;
  const warning = storageWarning();
  if (warning !== null) {
    setNotice(warning, "error");
    return;
  }
  const usage = productUsage(id);
  if (usage.inCart > 0 || usage.inOrders > 0) {
    setNotice("Товар ID " + id + " встречается в корзине или заказах (включая неоплаченные). Удаление запрещено — используйте архив.", "error");
    return;
  }
  if (!confirm("Удалить товар ID " + id + " окончательно? Этот ID больше никогда не будет использован.")) {
    return;
  }
  const next = cloneCatalog();
  next.products = next.products.filter(function (p) { return p.id !== id; });
  if (!saveCatalogState(next)) {
    setNotice("Не удалось сохранить каталог. Товар не удалён.", "error");
    return;
  }
  catalogData = next;
  if (editingId === id || Number(pfId.value) === id) clearProductForm();
  refreshAfterCatalogChange("Товар ID " + id + " удалён окончательно.");
}

function onCategoryAdd(event) {
  event.preventDefault();
  cfError.textContent = "";
  if (!requireAdmin(cfError)) return;
  if (!catalogReady()) {
    cfError.textContent = "Каталог недоступен.";
    return;
  }
  const name = cfName.value.trim();
  if (name.length < 2) {
    cfError.textContent = "Название категории: минимум 2 символа после trim().";
    return;
  }
  const duplicate = catalogData.categories.some(function (c) { return c.toLowerCase() === name.toLowerCase(); });
  if (duplicate) {
    cfError.textContent = "Такая категория уже есть (дубли без учёта регистра и пробелов запрещены).";
    return;
  }
  const next = cloneCatalog();
  next.categories.push(name);
  if (!saveCatalogState(next)) {
    cfError.textContent = "Не удалось сохранить каталог. Категория не добавлена.";
    return;
  }
  catalogData = next;
  cfName.value = "";
  refreshAfterCatalogChange("Категория «" + name + "» добавлена.");
}

function renameCategory(oldName, rawNew) {
  if (!requireAdmin()) return;
  if (!catalogReady()) return;
  const newName = String(rawNew).trim();
  if (newName.length < 2) {
    setNotice("Новое название категории: минимум 2 символа после trim().", "error");
    return;
  }
  const duplicate = catalogData.categories.some(function (c) {
    return c !== oldName && c.toLowerCase() === newName.toLowerCase();
  });
  if (duplicate) {
    setNotice("Категория «" + newName + "» уже существует. Переименование отклонено.", "error");
    return;
  }
  const next = cloneCatalog();
  next.categories = next.categories.map(function (c) { return c === oldName ? newName : c; });
  for (const p of next.products) {
    if (p.category === oldName) p.category = newName;
  }
  if (!saveCatalogState(next)) {
    setNotice("Не удалось сохранить каталог. Переименование отменено.", "error");
    return;
  }
  catalogData = next;
  if (selectedCategory === oldName) selectedCategory = newName;
  if (pCategoryFilter === oldName) pCategoryFilter = newName;
  refreshAfterCatalogChange("Категория переименована: «" + oldName + "» → «" + newName + "». Товары обновлены, старые заказы не изменены.");
}

function deleteCategory(name) {
  if (!requireAdmin()) return;
  if (!catalogReady()) return;
  const warning = storageWarning();
  if (warning !== null) {
    setNotice(warning, "error");
    return;
  }
  const used = catalogData.products.some(function (p) { return p.category === name; });
  if (used) {
    setNotice("Категория «" + name + "» содержит товары (включая архивные). Удаление запрещено.", "error");
    return;
  }
  if (!confirm("Удалить пустую категорию «" + name + "»?")) {
    return;
  }
  const next = cloneCatalog();
  next.categories = next.categories.filter(function (c) { return c !== name; });
  if (!saveCatalogState(next)) {
    setNotice("Не удалось сохранить каталог. Категория не удалена.", "error");
    return;
  }
  catalogData = next;
  if (pCategoryFilter === name) pCategoryFilter = "all";
  refreshAfterCatalogChange("Категория «" + name + "» удалена.");
}

function openAdminSection() {
  if (!isLoggedIn || profile === null || !isAdmin) {
    setNotice("Админ-панель доступна после входа и включения режима администратора.", "error");
    return;
  }
  sectionCatalog.className = "section hidden";
  sectionCart.className = "section hidden";
  sectionAccount.className = "section hidden";
  sectionBank.className = "section hidden";
  sectionHistory.className = "section hidden";
  sectionCheckout.className = "section hidden";
  sectionAdminEl.className = "section";
  setActive(navButtons, navAdminBtn);
  detectStorageDamage();
  renderAdminTabs();
  renderAdminAll();
}

function hideAdminSection() {
  sectionAdminEl.className = "section hidden";
}

function resetAdminMode() {
  isAdmin = false;
  editingId = 0;
  renderAdminAccess();
}

function refreshAdminViews() {
  detectStorageDamage();
  renderAdminProducts();
  renderAdminOrders();
  renderAnalytics();
}

navAdminBtn.addEventListener("click", openAdminSection);

adminToggleBtn.addEventListener("click", function () {
  if (!isLoggedIn || profile === null) {
    setNotice("Сначала выполните учебный вход.", "error");
    return;
  }
  isAdmin = !isAdmin;
  renderAdminAccess();
  if (isAdmin) {
    openAdminSection();
    setNotice("Админ-режим включён. Это учебная имитация доступа, не настоящая защита.", "ok");
  } else {
    showSection("account");
    setNotice("Админ-режим выключен.", "ok");
  }
});

adminTabs.forEach(function (btn) {
  btn.addEventListener("click", function () {
    adminTab = btn.dataset.tab;
    renderAdminTabs();
    renderAdminAll();
  });
});

productForm.addEventListener("submit", onProductSubmit);
document.querySelector("#pfNew").addEventListener("click", clearProductForm);
categoryForm.addEventListener("submit", onCategoryAdd);
ofPay.addEventListener("change", renderAdminOrders);
ofStage.addEventListener("change", renderAdminOrders);

pSearch.addEventListener("input", function () {
  pQuery = pSearch.value.trim().toLowerCase();
  renderAdminProducts();
});

pCatFilter.addEventListener("change", function () {
  pCategoryFilter = pCatFilter.value;
  renderAdminProducts();
});

pStateFilter.addEventListener("change", function () {
  pStateFilter = pStateFilter.value;
  renderAdminProducts();
});

pSortSelect.addEventListener("change", function () {
  pSort = pSortSelect.value;
  renderAdminProducts();
});

pfId.addEventListener("input", function () {
  const value = Number(pfId.value.trim());
  editingId = pfId.value.trim() !== "" && Number.isSafeInteger(value) ? value : 0;
  renderProductFormMode();
});

detectStorageDamage();
renderAdminAccess();
renderAdminAll();

try {
  if (localStorage.getItem(CATALOG_KEY) !== null) initAdminCatalog();
} catch (error) {
  catalogBroken = true;
  renderAdminAll();
}
