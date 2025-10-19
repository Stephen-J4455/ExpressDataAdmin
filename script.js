import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// -- Configuration ---------------------------------------------------------

const getMeta = (name) =>
  document.querySelector(`meta[name="${name}"]`)?.content?.trim() || "";

const SUPABASE_URL = getMeta("supabase-url");
const SUPABASE_ANON_KEY = getMeta("supabase-anon-key");

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.warn(
    "Supabase URL or anon key missing in meta tags. Add them to enable the admin console."
  );
}

const supabase =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

const currencyFormat = new Intl.NumberFormat("en-GH", {
  style: "currency",
  currency: "GHS",
  minimumFractionDigits: 2,
});

const compactNumber = new Intl.NumberFormat("en", {
  notation: "compact",
});

const shortDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
});

const state = {
  currentSection: "overview",
  orders: new Map(),
  ordersTimeline: [],
  offers: new Map(),
  users: new Map(),
  tickets: new Map(),
  metricsLoaded: false,
  session: null,
};

// -- Elements -------------------------------------------------------------

const els = {
  bootOverlay: document.getElementById("boot-overlay"),
  authScreen: document.getElementById("auth-screen"),
  loginForm: document.getElementById("admin-login-form"),
  loginBtn: document.getElementById("admin-login-btn"),
  resetPasswordLink: document.getElementById("reset-password-link"),
  appShell: document.getElementById("admin-app"),
  sidebar: document.getElementById("sidebar"),
  navItems: Array.from(document.querySelectorAll(".nav-item")),
  refreshButtons: Array.from(
    document.querySelectorAll("[data-refresh], .kpi-refresh")
  ),
  workspace: document.getElementById("workspace"),
  workspaceHeading: document.getElementById("workspace-heading"),
  workspaceSubheading: document.getElementById("workspace-subheading"),
  sidebarRefresh: document.getElementById("sidebar-refresh"),
  sidebarLogout: document.getElementById("sidebar-logout"),
  workspaceRefresh: document.getElementById("workspace-refresh"),
  globalSearch: document.getElementById("global-search"),
  toast: document.getElementById("toast"),
  loadingModal: document.getElementById("loading-modal"),
  loadingText: document.querySelector("#loading-modal .loading-text"),
  ordersStatusFilter: document.getElementById("orders-status-filter"),
  ordersTable: document.getElementById("orders-table"),
  ordersEmpty: document.getElementById("orders-empty"),
  ordersTimelineTable: document.getElementById("orders-timeline"),
  ordersTimelineEmpty: document.getElementById("orders-timeline-empty"),
  ordersSearch: document.getElementById("orders-search"),
  ordersExport: document.getElementById("orders-export"),
  usersTable: document.getElementById("users-table"),
  usersEmpty: document.getElementById("users-empty"),
  usersSearch: document.getElementById("users-search"),
  offersTable: document.getElementById("offers-table"),
  offersEmpty: document.getElementById("offers-empty"),
  createOfferBtn: document.getElementById("create-offer-btn"),
  supportList: document.getElementById("support-list"),
  supportTable: document.getElementById("support-table"),
  supportEmpty: document.getElementById("support-empty"),
  supportFilter: document.getElementById("support-filter"),
  kpiRevenue: document.getElementById("kpi-revenue"),
  kpiRevenueDelta: document.getElementById("kpi-revenue-delta"),
  kpiOrders: document.getElementById("kpi-orders"),
  kpiOrdersDelta: document.getElementById("kpi-orders-delta"),
  kpiFulfillment: document.getElementById("kpi-fulfillment"),
  kpiFulfillmentDelta: document.getElementById("kpi-fulfillment-delta"),
  kpiCustomers: document.getElementById("kpi-customers"),
  kpiCustomersDelta: document.getElementById("kpi-customers-delta"),
  settingSupabaseUrl: document.getElementById("setting-supabase-url"),
  settingPaystackKey: document.getElementById("setting-paystack-key"),
  sidebarUser: document.getElementById("sidebar-user"),
  adminName: document.getElementById("admin-name"),
  adminEmailText: document.getElementById("admin-email-text"),
  adminAvatar: document.getElementById("admin-avatar"),
  commandPalette: document.getElementById("command-palette"),
  commandInput: document.getElementById("command-input"),
  commandList: document.getElementById("command-list"),
  openCommandPalette: document.getElementById("open-command-palette"),
  ordersProviderChart: document.getElementById("orders-provider-chart"),
  customerInsights: document.getElementById("customer-insights"),
  offerModal: document.getElementById("offer-modal"),
  offerForm: document.getElementById("offer-form"),
  offerModalTitle: document.getElementById("offer-modal-title"),
  offerId: document.getElementById("offer-id"),
  offerTitle: document.getElementById("offer-title"),
  offerNetwork: document.getElementById("offer-network"),
  offerPrice: document.getElementById("offer-price"),
  offerDescription: document.getElementById("offer-description"),
  offerSaveBtn: document.getElementById("offer-save-btn"),
  orderDrawer: document.getElementById("order-drawer"),
  drawerOrderRef: document.getElementById("drawer-order-ref"),
  drawerCustomerName: document.getElementById("drawer-customer-name"),
  drawerCustomerEmail: document.getElementById("drawer-customer-email"),
  drawerCustomerPhone: document.getElementById("drawer-customer-phone"),
  drawerProvider: document.getElementById("drawer-provider"),
  drawerBundle: document.getElementById("drawer-bundle"),
  drawerAmount: document.getElementById("drawer-amount"),
  drawerStatus: document.getElementById("drawer-status"),
  drawerCreated: document.getElementById("drawer-created"),
  drawerPaymentRef: document.getElementById("drawer-payment-ref"),
  drawerMarkSuccess: document.getElementById("drawer-mark-success"),
  drawerMarkFailed: document.getElementById("drawer-mark-failed"),
  drawerResendReceipt: document.getElementById("drawer-resend-receipt"),
};

window.supabase = supabase;

// -- UI Helpers -----------------------------------------------------------

const sectionCopy = {
  overview: {
    heading: "Overview",
    subheading: "Realtime performance snapshot",
  },
  orders: {
    heading: "Orders",
    subheading: "Track fulfillment progress and resolve incidents",
  },
  users: {
    heading: "Customers",
    subheading: "Understand your user base and segments",
  },
  offers: {
    heading: "Offers",
    subheading: "Curate bundles shipped to the customer app",
  },
  support: {
    heading: "Support",
    subheading: "Restore customer trust with rapid responses",
  },
  settings: {
    heading: "Settings",
    subheading: "Manage configuration and environment variables",
  },
};

function showToast(message, { type = "success", timeout = 4000 } = {}) {
  if (!els.toast) return;
  els.toast.hidden = false;
  els.toast.textContent = message;
  els.toast.className = "toast";
  els.toast.classList.add("show", type);
  if (timeout) {
    setTimeout(() => hideToast(), timeout);
  }
}

function hideToast() {
  if (!els.toast) return;
  els.toast.classList.remove("show");
  setTimeout(() => {
    els.toast.hidden = true;
    els.toast.className = "toast";
  }, 220);
}

function showLoading(text = "Processing…") {
  if (!els.loadingModal) return;
  els.loadingModal.hidden = false;
  els.loadingModal.setAttribute("aria-hidden", "false");
  if (els.loadingText) els.loadingText.textContent = text;
}

function hideLoading() {
  if (!els.loadingModal) return;
  els.loadingModal.hidden = true;
  els.loadingModal.setAttribute("aria-hidden", "true");
}

function toggleBootOverlay(show) {
  if (!els.bootOverlay) return;
  els.bootOverlay.hidden = !show;
  els.bootOverlay.setAttribute("aria-hidden", show ? "false" : "true");
}

function guardSupabase() {
  if (!supabase) {
    showToast(
      "Supabase configuration missing. Update meta tags to use the admin console.",
      { type: "error", timeout: 7000 }
    );
    return false;
  }
  return true;
}

function isAdmin(user) {
  if (!user) return false;
  const metaRole = user.user_metadata?.role || user.user_metadata?.roles;
  const appRoles = user.app_metadata?.roles;
  if (typeof metaRole === "string" && metaRole.toLowerCase() === "admin") {
    return true;
  }
  if (Array.isArray(metaRole) && metaRole.includes("admin")) {
    return true;
  }
  if (Array.isArray(appRoles) && appRoles.includes("admin")) {
    return true;
  }
  return false;
}

function setSection(section) {
  state.currentSection = section;
  els.navItems.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.section === section);
  });
  document.querySelectorAll("[data-section-id]").forEach((panel) => {
    panel.hidden = panel.dataset.sectionId !== section;
  });
  const copy = sectionCopy[section] ?? sectionCopy.overview;
  if (els.workspaceHeading) els.workspaceHeading.textContent = copy.heading;
  if (els.workspaceSubheading)
    els.workspaceSubheading.textContent = copy.subheading;
}

function setAppVisibility(show) {
  if (!els.appShell || !els.authScreen) return;
  els.appShell.hidden = !show;
  els.appShell.setAttribute("aria-hidden", show ? "false" : "true");
  els.authScreen.hidden = show;
  els.authScreen.setAttribute("aria-hidden", show ? "true" : "false");
}

function updateAdminProfile(user) {
  if (!user) return;
  if (els.adminName)
    els.adminName.textContent =
      user.user_metadata?.username || user.email?.split("@")[0] || "Admin";
  if (els.adminEmailText) els.adminEmailText.textContent = user.email || "—";
  if (els.adminAvatar) {
    const fallbackSeed = encodeURIComponent(
      els.adminName?.textContent ?? "Admin"
    );
    const avatarUrl =
      user.user_metadata?.avatar_url ||
      `https://api.dicebear.com/6.x/initials/svg?seed=${fallbackSeed}&backgroundColor=2563eb,1e293b`;
    els.adminAvatar.src = avatarUrl;
  }
}

const PAYMENT_SUCCESS_STATES = new Set(["paid", "success", "completed"]);
const PAYMENT_FAILED_STATES = new Set([
  "failed",
  "declined",
  "canceled",
  "cancelled",
  "refunded",
]);
const ORDER_SUCCESS_STATES = new Set(["completed", "fulfilled", "success"]);
const ORDER_IN_PROGRESS_STATES = new Set([
  "processing",
  "in-progress",
  "pending",
  "queued",
]);

function normalizeStatus(status) {
  return status ? `${status}`.trim().toLowerCase() : "";
}

function resolveStatusClass(status) {
  const normalized = normalizeStatus(status);
  if (!normalized) return "pending";
  if (
    PAYMENT_SUCCESS_STATES.has(normalized) ||
    ORDER_SUCCESS_STATES.has(normalized)
  ) {
    return "success";
  }
  if (PAYMENT_FAILED_STATES.has(normalized) || normalized.includes("fail")) {
    return "failed";
  }
  if (ORDER_IN_PROGRESS_STATES.has(normalized)) {
    return "pending";
  }
  if (normalized.includes("cancel")) return "failed";
  if (normalized.includes("pending")) return "pending";
  return "processing";
}

function formatStatusPill(status, label = null) {
  const normalized = normalizeStatus(status) || "unknown";
  const span = document.createElement("span");
  span.className = `status-pill status-${resolveStatusClass(normalized)}`;
  span.textContent = label ? `${label}: ${normalized}` : normalized;
  span.dataset.status = normalized;
  return span.outerHTML;
}

function isPaymentSuccess(order) {
  return PAYMENT_SUCCESS_STATES.has(normalizeStatus(order?.payment_status));
}

function isPaymentFailed(order) {
  return PAYMENT_FAILED_STATES.has(normalizeStatus(order?.payment_status));
}

function isOrderCompleted(order) {
  const orderStatus = normalizeStatus(order?.order_status);
  const fulfillmentStatus = normalizeStatus(order?.fulfillment_status);
  return (
    ORDER_SUCCESS_STATES.has(orderStatus) ||
    ORDER_SUCCESS_STATES.has(fulfillmentStatus)
  );
}

function getPaidAt(order) {
  return order?.paid_at ? new Date(order.paid_at) : null;
}

function getFulfilledAt(order) {
  if (order?.metadata?.fulfilled_at) {
    const ts = new Date(order.metadata.fulfilled_at);
    if (!Number.isNaN(ts.getTime())) return ts;
  }
  if (isOrderCompleted(order) && order?.updated_at) {
    const ts = new Date(order.updated_at);
    if (!Number.isNaN(ts.getTime())) return ts;
  }
  return null;
}

function resolveCustomerName(order) {
  return (
    order?.metadata?.customer_name ||
    order?.metadata?.customer?.name ||
    order?.metadata?.name ||
    order?.metadata?.full_name ||
    order?.paystack_customer_email?.split("@")[0] ||
    "—"
  );
}

function resolveCustomerEmail(order) {
  return (
    order?.paystack_customer_email ||
    order?.metadata?.customer_email ||
    order?.metadata?.email ||
    order?.metadata?.customer?.email ||
    "—"
  );
}

function resolveRecipientPhone(order) {
  return (
    order?.recipient_phone ||
    order?.metadata?.recipient_phone ||
    order?.metadata?.customer_phone ||
    order?.metadata?.phone ||
    order?.metadata?.customer?.phone ||
    "—"
  );
}

function resolveBundleName(order) {
  return (
    order?.offer_name ||
    order?.metadata?.offer_name ||
    order?.metadata?.bundle ||
    order?.metadata?.product ||
    "—"
  );
}

function resolveOrderStatuses(order) {
  const statuses = [];
  if (order?.order_status) {
    statuses.push(formatStatusPill(order.order_status, "Order"));
  }
  if (
    order?.fulfillment_status &&
    order.fulfillment_status !== order?.order_status
  ) {
    statuses.push(formatStatusPill(order.fulfillment_status, "Fulfillment"));
  }
  if (order?.payment_status) {
    statuses.push(formatStatusPill(order.payment_status, "Payment"));
  }
  return statuses;
}

// ==================== Support Ticket Helper Functions ====================
function resolveTicketCustomerName(ticket) {
  return (
    ticket?.metadata?.customer_name ||
    ticket?.metadata?.name ||
    ticket?.metadata?.full_name ||
    "Unknown Customer"
  );
}

function resolveTicketCustomerEmail(ticket) {
  return ticket?.metadata?.customer_email || ticket?.metadata?.email || "—";
}

function resolveTicketCategory(ticket) {
  return ticket?.metadata?.category || ticket?.metadata?.type || "General";
}

function resolveTicketOrderReference(ticket) {
  // If order_id exists, try to get payment_reference from state.orders
  if (ticket?.order_id && state.orders.has(ticket.order_id)) {
    const order = state.orders.get(ticket.order_id);
    return order?.payment_reference || ticket.order_id;
  }
  return ticket?.metadata?.order_reference || ticket?.order_id || "—";
}
// ==================== End Support Ticket Helpers ====================

function matchesStatusFilter(order, filterValue) {
  const filter = normalizeStatus(filterValue);
  if (!filter || filter === "all") return true;
  const statuses = [
    normalizeStatus(order?.order_status),
    normalizeStatus(order?.fulfillment_status),
    normalizeStatus(order?.payment_status),
  ];
  if (filter === "paid")
    return (
      statuses.includes("paid") ||
      statuses.includes("success") ||
      statuses.includes("completed")
    );
  if (filter === "unpaid")
    return !isPaymentSuccess(order) && !isPaymentFailed(order);
  if (filter === "failed") return statuses.includes("failed");
  if (filter === "completed") return isOrderCompleted(order);
  if (filter === "processing")
    return statuses.includes("processing") || statuses.includes("pending");
  return statuses.includes(filter);
}

function formatDate(value) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return value;
  return shortDate.format(date);
}

// -- Data Fetchers --------------------------------------------------------

async function fetchMetrics() {
  if (!guardSupabase()) return;
  try {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [ordersRes, usersRes] = await Promise.all([
      supabase
        .from("orders")
        .select(
          "id, amount, created_at, updated_at, paid_at, offer_provider, order_status, fulfillment_status, payment_status"
        )
        .gte("created_at", sevenDaysAgo.toISOString()),
      supabase
        .from("profiles")
        .select("id, created_at")
        .gte("created_at", sevenDaysAgo.toISOString()),
    ]);

    if (ordersRes.error) throw ordersRes.error;
    if (usersRes.error) throw usersRes.error;

    const orders = ordersRes.data ?? [];
    const users = usersRes.data ?? [];

    const paidOrders = orders.filter((order) => isPaymentSuccess(order));
    const totalRevenue = paidOrders.reduce(
      (sum, order) => sum + Number(order.amount || 0),
      0
    );

    const revenue24hTotal = paidOrders
      .filter((order) => {
        const paidAt = getPaidAt(order) || new Date(order.created_at);
        return paidAt >= oneDayAgo;
      })
      .reduce((sum, order) => sum + Number(order.amount || 0), 0);

    const revenueDelta = totalRevenue
      ? ((revenue24hTotal / Math.max(totalRevenue, 1)) * 100).toFixed(1)
      : 0;

    const completedOrders = orders.filter((order) => isOrderCompleted(order));
    const completed24h = completedOrders.filter((order) => {
      const fulfilledAt = getFulfilledAt(order) || new Date(order.created_at);
      return fulfilledAt >= oneDayAgo;
    });

    const fulfillmentDurations = completedOrders
      .map((order) => {
        const createdAt = new Date(order.created_at);
        const fulfilledAt = getFulfilledAt(order);
        if (!fulfilledAt || Number.isNaN(createdAt.getTime())) return null;
        return fulfilledAt.getTime() - createdAt.getTime();
      })
      .filter(Boolean)
      .sort((a, b) => a - b);

    let medianFulfillment = "—";
    if (fulfillmentDurations.length) {
      const mid = Math.floor(fulfillmentDurations.length / 2);
      const value =
        fulfillmentDurations.length % 2
          ? fulfillmentDurations[mid]
          : (fulfillmentDurations[mid - 1] + fulfillmentDurations[mid]) / 2;
      const minutes = Math.max(Math.round(value / 60000), 1);
      if (minutes >= 60) {
        const hours = Math.floor(minutes / 60);
        const remainder = minutes % 60;
        medianFulfillment = `${hours}h ${remainder
          .toString()
          .padStart(2, "0")}m`;
      } else {
        medianFulfillment = `${minutes}m`;
      }
    }

    const newUsers = users.filter((u) => new Date(u.created_at) >= oneDayAgo);

    if (els.kpiRevenue)
      els.kpiRevenue.textContent = currencyFormat.format(totalRevenue);
    if (els.kpiRevenueDelta)
      els.kpiRevenueDelta.textContent = `${revenueDelta}% of revenue in last 24h`;
    if (els.kpiOrders)
      els.kpiOrders.textContent = compactNumber.format(completedOrders.length);
    if (els.kpiOrdersDelta)
      els.kpiOrdersDelta.textContent = `${completed24h.length} completed in last 24h`;
    if (els.kpiFulfillment) els.kpiFulfillment.textContent = medianFulfillment;
    if (els.kpiCustomers)
      els.kpiCustomers.textContent = compactNumber.format(users.length);
    if (els.kpiCustomersDelta)
      els.kpiCustomersDelta.textContent = `${newUsers.length} joined in last 24h`;

    await renderOrdersByProvider(orders);
    state.metricsLoaded = true;
  } catch (error) {
    console.error("Failed to fetch metrics", error);
    showToast(error.message || "Failed to load metrics", { type: "error" });
  }
}

async function renderOrdersByProvider(orders) {
  if (!els.ordersProviderChart) return;
  if (!orders?.length) {
    els.ordersProviderChart.innerHTML = `
			<div class="empty-state">
				<i class="fa-solid fa-chart-pie"></i>
				<p>No orders yet. Start selling bundles to populate analytics.</p>
			</div>`;
    return;
  }
  const count = orders.reduce((acc, order) => {
    const key = (order.offer_provider || "Unknown").toLowerCase();
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const total = orders.length;
  const rows = Object.entries(count)
    .sort(([, a], [, b]) => b - a)
    .map(([provider, value]) => {
      const pct = ((value / total) * 100).toFixed(1);
      return `
				<div class="provider-row">
					<div class="provider-meta">
						<span class="provider-name">${provider}</span>
						<span class="provider-count">${value} orders</span>
					</div>
					<div class="provider-bar">
						<div class="provider-bar-fill" style="width:${pct}%"></div>
					</div>
					<span class="provider-pct">${pct}%</span>
				</div>`;
    })
    .join("\n");

  els.ordersProviderChart.innerHTML = `<div class="provider-chart">${rows}</div>`;
}

async function fetchRecentOrders(status = "all") {
  if (!guardSupabase()) return;
  try {
    const { data, error } = await supabase
      .from("orders")
      .select(
        `
          id,
          user_id,
          offer_id,
          offer_name,
          offer_provider,
          offer_description,
          amount,
          payment_reference,
          payment_status,
          order_status,
          fulfillment_status,
          payment_channel,
          payment_currency,
          payment_fees,
          paid_at,
          created_at,
          updated_at,
          recipient_phone,
          buy_for_self,
          paystack_customer_email,
          metadata
        `
      )
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) throw error;
    const rows = data ?? [];
    state.orders.clear();
    rows.forEach((row) => state.orders.set(row.id, row));
    const filtered = rows.filter((row) => matchesStatusFilter(row, status));
    renderOrdersTable(filtered);
  } catch (error) {
    console.error("Failed to fetch orders", error);
    showToast(error.message || "Unable to load orders", { type: "error" });
  }
}

function renderOrdersTable(rows) {
  if (!els.ordersTable || !els.ordersEmpty) return;
  const tbody = els.ordersTable.querySelector("tbody");
  tbody.innerHTML = "";
  if (!rows?.length) {
    els.ordersEmpty.hidden = false;
    els.ordersTable.hidden = true;
    return;
  }
  els.ordersEmpty.hidden = true;
  els.ordersTable.hidden = false;
  rows.forEach((order) => {
    const tr = document.createElement("tr");
    const customerName = resolveCustomerName(order);
    const customerEmail = resolveCustomerEmail(order);
    const statuses = resolveOrderStatuses(order);
    const statusHtml = statuses.length
      ? statuses.join(" ")
      : formatStatusPill("unknown");

    tr.innerHTML = `
			<td>${order.payment_reference || "—"}</td>
			<td>${customerName || customerEmail || "Unknown"}</td>
			<td>${order.offer_provider || "—"}</td>
			<td>${order.offer_name || "—"}</td>
			<td>${currencyFormat.format(Number(order.amount || 0))}</td>
			<td>${statusHtml}</td>
			<td>${formatDate(order.created_at)}</td>
			<td><button class="btn ghost order-view" data-order-id="${
        order.id
      }">Details</button></td>`;
    tbody.appendChild(tr);
  });
}

async function fetchOrdersTimeline(searchTerm = "") {
  if (!guardSupabase()) return;
  try {
    const { data, error } = await supabase
      .from("orders")
      .select(
        `
          id,
          payment_reference,
          paystack_customer_email,
          recipient_phone,
          offer_provider,
          offer_name,
          amount,
          order_status,
          payment_status,
          fulfillment_status,
          created_at,
          metadata
        `
      )
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    const rows = data ?? [];
    state.ordersTimeline = rows;
    renderOrdersTimeline(rows, searchTerm);
  } catch (error) {
    console.error("Failed to fetch timeline", error);
    showToast("Unable to load orders timeline", { type: "error" });
  }
}

function renderOrdersTimeline(rows, searchTerm = "") {
  if (!els.ordersTimelineTable || !els.ordersTimelineEmpty) return;
  const tbody = els.ordersTimelineTable.querySelector("tbody");
  tbody.innerHTML = "";
  const filtered = rows.filter((order) => {
    if (!searchTerm) return true;
    const customerName = resolveCustomerName(order);
    const customerEmail = resolveCustomerEmail(order);
    const customerPhone = resolveRecipientPhone(order);
    const haystack =
      `${order.payment_reference} ${customerEmail} ${customerName} ${customerPhone}`.toLowerCase();
    return haystack.includes(searchTerm.toLowerCase());
  });
  if (!filtered.length) {
    els.ordersTimelineEmpty.hidden = false;
    els.ordersTimelineTable.hidden = true;
    return;
  }
  els.ordersTimelineEmpty.hidden = true;
  els.ordersTimelineTable.hidden = false;
  filtered.forEach((order, idx) => {
    const tr = document.createElement("tr");
    const customerName = resolveCustomerName(order);
    const customerPhone = resolveRecipientPhone(order);
    const statuses = resolveOrderStatuses(order);
    const statusHtml = statuses.length
      ? statuses.join(" ")
      : formatStatusPill("unknown");

    tr.innerHTML = `
			<td>${idx + 1}</td>
			<td>${order.payment_reference || "—"}</td>
			<td>${customerName}</td>
			<td>${customerPhone}</td>
			<td>${order.offer_provider || "—"}</td>
			<td>${currencyFormat.format(Number(order.amount || 0))}</td>
			<td>${statusHtml}</td>
			<td>${formatDate(order.created_at)}</td>
			<td><button class="btn ghost order-view" data-order-id="${
        order.id
      }">Inspect</button></td>`;
    tbody.appendChild(tr);
  });
}

async function fetchUsers(searchTerm = "") {
  if (!guardSupabase()) return;
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("id,full_name,email,phone_number,network_provider,created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    const rows = data ?? [];
    state.users.clear();
    rows.forEach((user) => state.users.set(user.id, user));
    renderUsers(rows, searchTerm);
    renderCustomerInsights(rows);
  } catch (error) {
    console.error("Failed to fetch users", error);
    showToast("Unable to load customers", { type: "error" });
  }
}

function renderUsers(rows, searchTerm = "") {
  if (!els.usersTable || !els.usersEmpty) return;
  const tbody = els.usersTable.querySelector("tbody");
  tbody.innerHTML = "";
  const filtered = rows.filter((user) => {
    if (!searchTerm) return true;
    const haystack = `${user.full_name} ${user.email} ${user.phone_number}`
      .toLowerCase()
      .trim();
    return haystack.includes(searchTerm.toLowerCase());
  });
  if (!filtered.length) {
    els.usersEmpty.hidden = false;
    els.usersTable.hidden = true;
    return;
  }
  els.usersEmpty.hidden = true;
  els.usersTable.hidden = false;
  filtered.forEach((user) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
			<td>${user.full_name || "—"}</td>
			<td>${user.email || "—"}</td>
			<td>${user.phone_number || "—"}</td>
			<td>${user.network_provider || "—"}</td>
			<td>${formatDate(user.created_at)}</td>
			<td><button class="btn ghost" data-user-id="${user.id}">View</button></td>`;
    tbody.appendChild(tr);
  });
}

function renderCustomerInsights(users) {
  if (!els.customerInsights) return;
  if (!users?.length) {
    els.customerInsights.innerHTML = `
			<div class="empty-state">
				<i class="fa-solid fa-chart-area"></i>
				<p>Insights appear once customer profiles sync.</p>
			</div>`;
    return;
  }

  const perProvider = users.reduce((acc, user) => {
    const provider = (user.network_provider || "Unknown").toLowerCase();
    acc[provider] = (acc[provider] || 0) + 1;
    return acc;
  }, {});
  const topProviders =
    Object.entries(perProvider)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(
        ([provider, count]) => `<li>${provider}: <strong>${count}</strong></li>`
      ) || [];

  const latestUsers = [...users]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
    .slice(0, 5)
    .map(
      (u) => `
				<li>
					<div>
						<strong>${u.full_name || "No name"}</strong>
						<span>${u.email || "—"}</span>
					</div>
					<span>${formatDate(u.created_at)}</span>
				</li>`
    );

  els.customerInsights.innerHTML = `
		<div class="insight-grid">
			<section>
				<h3>Top providers</h3>
				<ul>${topProviders.join("") || "<li>No data yet</li>"}</ul>
			</section>
			<section>
				<h3>Latest signups</h3>
				<ul class="insight-list">${latestUsers.join("")}</ul>
			</section>
		</div>`;
}

async function fetchOffers() {
  if (!guardSupabase()) return;
  try {
    const { data, error } = await supabase
      .from("offers")
      .select("id, title, network, price, description, created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    const rows = data ?? [];
    state.offers.clear();
    rows.forEach((offer) => state.offers.set(offer.id, offer));
    renderOffers(rows);
  } catch (error) {
    console.error("Failed to fetch offers", error);
    showToast("Unable to load offers", { type: "error" });
  }
}

function renderOffers(rows) {
  if (!els.offersTable || !els.offersEmpty) return;
  const tbody = els.offersTable.querySelector("tbody");
  tbody.innerHTML = "";
  if (!rows?.length) {
    els.offersEmpty.hidden = false;
    els.offersTable.hidden = true;
    return;
  }
  els.offersEmpty.hidden = true;
  els.offersTable.hidden = false;
  rows.forEach((offer) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
			<td>${offer.title || "Untitled"}</td>
			<td>${offer.network || "—"}</td>
			<td>${currencyFormat.format(Number(offer.price || 0))}</td>
			<td>${offer.description || "—"}</td>
			<td>${formatDate(offer.created_at)}</td>
			<td>
				<div class="table-actions">
					<button class="btn ghost offer-edit" data-offer-id="${offer.id}">
            <i class="fa-solid fa-pen"></i> Edit
          </button>
					<button class="btn ghost offer-delete" data-offer-id="${offer.id}">
						<i class="fa-solid fa-trash"></i> Delete
					</button>
				</div>
			</td>`;
    tbody.appendChild(tr);
  });
}

async function fetchSupportTickets(filter = "open") {
  if (!guardSupabase()) return;
  try {
    const query = supabase
      .from("support_tickets")
      .select(
        `id,subject,message,user_id,order_id,status,priority,assigned_to,metadata,created_at,updated_at`
      )
      .order("created_at", { ascending: false })
      .limit(200);
    if (filter) query.eq("status", filter);
    const { data, error } = await query;
    if (error) throw error;
    const rows = data ?? [];
    state.tickets.clear();
    rows.forEach((ticket) => state.tickets.set(ticket.id, ticket));
    renderSupportTickets(rows);
    renderSupportList(rows.slice(0, 4));
  } catch (error) {
    if (error?.message?.includes("relation") || error?.code === "PGRST204") {
      // table may not exist yet. Render empty state gracefully.
      renderSupportTickets([]);
      renderSupportList([]);
      console.info("No support_tickets table detected. Skipping support feed.");
      return;
    }
    console.error("Failed to fetch support tickets", error);
    showToast("Unable to load support tickets", { type: "error" });
  }
}

function renderSupportTickets(rows) {
  if (!els.supportTable || !els.supportEmpty) return;
  const tbody = els.supportTable.querySelector("tbody");
  tbody.innerHTML = "";
  if (!rows?.length) {
    els.supportEmpty.hidden = false;
    els.supportTable.hidden = true;
    return;
  }
  els.supportEmpty.hidden = true;
  els.supportTable.hidden = false;
  rows.forEach((ticket) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
			<td>${ticket.subject || `Ticket #${ticket.id}`}</td>
			<td>${resolveTicketCustomerName(ticket)}</td>
			<td>${resolveTicketOrderReference(ticket)}</td>
			<td>${resolveTicketCategory(ticket)}</td>
			<td>${ticket.priority || "medium"}</td>
			<td>${formatStatusPill(ticket.status || "open")}</td>
			<td>${formatDate(ticket.created_at)}</td>
			<td><button class="btn ghost" data-ticket-id="${ticket.id}">View</button></td>`;
    tbody.appendChild(tr);
  });
}

function renderSupportList(rows) {
  if (!els.supportList) return;
  if (!rows?.length) {
    els.supportList.innerHTML = `
			<div class="empty-state">
				<i class="fa-solid fa-inbox"></i>
				<p>No open tickets. You're all caught up!</p>
			</div>`;
    return;
  }
  els.supportList.innerHTML = rows
    .map(
      (ticket) => `
				<article class="support-item">
					<header class="support-item-header">
						<strong>${ticket.subject || `Ticket #${ticket.id}`}</strong>
						<span class="status-pill status-${ticket.status}">${
        ticket.status || "open"
      }</span>
					</header>
					<p>${resolveTicketCategory(ticket)} · ${ticket.priority || "medium"}</p>
					<div class="support-meta">
						<span><i class="fa-solid fa-user"></i> ${resolveTicketCustomerName(
              ticket
            )}</span>
						<span><i class="fa-solid fa-clock"></i> ${formatDate(ticket.created_at)}</span>
					</div>
					<div class="support-actions">
						<button class="btn ghost" data-ticket-id="${ticket.id}">Open</button>
						<button class="btn primary" data-ticket-id="${ticket.id}">Resolve</button>
					</div>
				</article>`
    )
    .join("\n");
}

// -- Event handlers -------------------------------------------------------

function bindNavigation() {
  els.navItems.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state.currentSection === btn.dataset.section) return;
      setSection(btn.dataset.section);
    });
  });
}

function bindRefreshers() {
  const refreshMap = {
    orders: () => fetchRecentOrders(els.ordersStatusFilter?.value ?? "all"),
    "orders-provider": () => fetchRecentOrders("all"),
    support: () => fetchSupportTickets("open"),
    "support-full": () =>
      fetchSupportTickets(els.supportFilter?.value ?? "open"),
    offers: () => fetchOffers(),
    users: () => fetchUsers(els.usersSearch?.value ?? ""),
  };

  els.refreshButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.refresh || btn.dataset.kpi;
      const handler = refreshMap[key];
      if (handler) handler();
      else if (
        key === "revenue" ||
        key === "orders" ||
        key === "fulfillment" ||
        key === "customers"
      ) {
        fetchMetrics();
      }
    });
  });

  els.sidebarRefresh?.addEventListener("click", refreshAll);
  els.workspaceRefresh?.addEventListener("click", refreshAll);
}

function bindTables() {
  els.ordersTable?.addEventListener("click", handleOrderTableClick);
  els.ordersTimelineTable?.addEventListener("click", handleOrderTableClick);
  els.offersTable?.addEventListener("click", handleOffersTableClick);
}

function handleOrderTableClick(event) {
  const target = event.target.closest("button[data-order-id]");
  if (!target) return;
  const orderId = target.dataset.orderId;
  const order =
    state.orders.get(orderId) ||
    state.ordersTimeline.find((o) => `${o.id}` === `${orderId}`);
  if (!order) {
    showToast("Order not found in cache", { type: "error" });
    return;
  }
  openOrderDrawer(order);
}

function handleOffersTableClick(event) {
  const editBtn = event.target.closest(".offer-edit");
  if (editBtn) {
    const offerId = editBtn.dataset.offerId;
    const offer = state.offers.get(Number(offerId));
    if (!offer) return;
    openOfferModal(offer);
    return;
  }
  const deleteBtn = event.target.closest(".offer-delete");
  if (deleteBtn) {
    const offerId = deleteBtn.dataset.offerId;
    deleteOffer(Number(offerId));
  }
}

function bindFilters() {
  els.ordersStatusFilter?.addEventListener("change", (e) => {
    fetchRecentOrders(e.target.value);
  });
  els.ordersSearch?.addEventListener("input", (e) => {
    renderOrdersTimeline(state.ordersTimeline, e.target.value);
  });
  els.usersSearch?.addEventListener("input", (e) => {
    renderUsers(Array.from(state.users.values()), e.target.value);
  });
  els.supportFilter?.addEventListener("change", (e) => {
    fetchSupportTickets(e.target.value);
  });
}

function bindGlobalSearch() {
  if (!els.globalSearch) return;
  els.globalSearch.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleGlobalSearch(event.target.value);
    }
  });
}

function bindCommandPalette() {
  els.openCommandPalette?.addEventListener("click", () => {
    openCommandPalette();
  });
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openCommandPalette();
    }
    if (event.key === "Escape") {
      closeCommandPalette();
      closeOfferModal();
      closeOrderDrawer();
      hideToast();
    }
  });
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (target?.dataset?.close === "command-palette") {
      closeCommandPalette();
    }
  });
}

function openCommandPalette() {
  if (!els.commandPalette) return;
  els.commandPalette.hidden = false;
  els.commandPalette.setAttribute("aria-hidden", "false");
  els.commandInput?.focus();
  populateCommandList();
}

function closeCommandPalette() {
  if (!els.commandPalette) return;
  els.commandPalette.hidden = true;
  els.commandPalette.setAttribute("aria-hidden", "true");
  els.commandInput?.blur();
}

function populateCommandList() {
  if (!els.commandList) return;
  const commands = [
    { label: "Go to Overview", action: () => setSection("overview") },
    { label: "Go to Orders", action: () => setSection("orders") },
    { label: "Go to Offers", action: () => setSection("offers") },
    { label: "Refresh data", action: refreshAll },
    { label: "Create offer", action: () => openOfferModal() },
    { label: "Sign out", action: signOut },
  ];
  els.commandList.innerHTML = commands
    .map(
      (command, index) => `
				<li>
					<button class="command-item" data-command-index="${index}">
						${command.label}
					</button>
				</li>`
    )
    .join("\n");
  els.commandList.querySelectorAll(".command-item").forEach((btn) =>
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.commandIndex);
      const command = commands[idx];
      if (command) command.action();
      closeCommandPalette();
    })
  );
}

function handleGlobalSearch(query) {
  if (!query) {
    showToast("Search query is empty", { type: "error" });
    return;
  }
  const matchOrder = state.ordersTimeline.find((order) => {
    const customerName = resolveCustomerName(order);
    const customerEmail = resolveCustomerEmail(order);
    const customerPhone = resolveRecipientPhone(order);
    const haystack =
      `${order.payment_reference} ${customerEmail} ${customerName} ${customerPhone}`.toLowerCase();
    return haystack.includes(query.toLowerCase());
  });
  if (matchOrder) {
    openOrderDrawer(matchOrder);
    showToast("Showing first matching order", { type: "success" });
    return;
  }
  showToast("No matching order found", { type: "error" });
}

// -- Auth ----------------------------------------------------------------

async function handleLogin(event) {
  event.preventDefault();
  if (!guardSupabase()) return;
  const email = document.getElementById("admin-email")?.value?.trim();
  const password = document.getElementById("admin-password")?.value?.trim();
  if (!email || !password) {
    showToast("Enter email and password", { type: "error" });
    return;
  }
  try {
    showLoading("Signing in…");
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    hideLoading();
    if (error) throw error;
    if (!data?.user) {
      showToast("No user returned from Supabase", { type: "error" });
      return;
    }
    if (!isAdmin(data.user)) {
      showToast("Access restricted. Admin role required.", { type: "error" });
      await supabase.auth.signOut();
      return;
    }
    showToast("Welcome back!", { type: "success" });
  } catch (error) {
    hideLoading();
    console.error("Login failed", error);
    showToast(error.message || "Failed to sign in", { type: "error" });
  }
}

async function handleResetPassword(event) {
  event.preventDefault();
  if (!guardSupabase()) return;
  const email = document.getElementById("admin-email")?.value?.trim();
  if (!email) {
    showToast("Enter your email first", { type: "error" });
    return;
  }
  try {
    showLoading("Sending reset link…");
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    hideLoading();
    if (error) throw error;
    showToast("Check your inbox for the reset link");
  } catch (error) {
    hideLoading();
    showToast(error.message || "Unable to send reset link", { type: "error" });
  }
}

async function signOut() {
  if (!guardSupabase()) return;
  try {
    showLoading("Signing out…");
    const { error } = await supabase.auth.signOut();
    hideLoading();
    if (error) throw error;
    showToast("You have been signed out");
  } catch (error) {
    hideLoading();
    console.error("Sign out failed", error);
    showToast("Failed to sign out", { type: "error" });
  }
}

function handleAuthChange(event, session) {
  state.session = session;
  if (!session?.user) {
    setAppVisibility(false);
    toggleBootOverlay(false);
    return;
  }
  if (!isAdmin(session.user)) {
    showToast("You don't have the admin role.", { type: "error" });
    supabase?.auth?.signOut();
    setAppVisibility(false);
    toggleBootOverlay(false);
    return;
  }
  updateAdminProfile(session.user);
  setAppVisibility(true);
  toggleBootOverlay(false);
  initializeDashboard();
}

async function initializeAuth() {
  if (!guardSupabase()) {
    toggleBootOverlay(false);
    return;
  }
  toggleBootOverlay(true);
  const {
    data: { session },
  } = await supabase.auth.getSession();
  handleAuthChange("INIT", session);
  supabase.auth.onAuthStateChange(handleAuthChange);
}

// -- Dashboard bootstrap --------------------------------------------------

async function initializeDashboard() {
  updateSettingsSummary();
  await refreshAll();
}

async function refreshAll() {
  fetchMetrics();
  fetchRecentOrders(els.ordersStatusFilter?.value ?? "all");
  fetchOrdersTimeline(els.ordersSearch?.value ?? "");
  fetchUsers(els.usersSearch?.value ?? "");
  fetchOffers();
  fetchSupportTickets(els.supportFilter?.value ?? "open");
}

function updateSettingsSummary() {
  if (els.settingSupabaseUrl)
    els.settingSupabaseUrl.textContent = SUPABASE_URL || "Not configured";
  if (els.settingPaystackKey) {
    const key =
      window?.PAYSTACK_PUBLIC_KEY ||
      document.querySelector("meta[name='paystack-key']")?.content ||
      "Not provided";
    els.settingPaystackKey.textContent = key;
  }
}

// -- Offer modal ----------------------------------------------------------

function openOfferModal(offer = null) {
  if (!els.offerModal) return;
  els.offerModal.hidden = false;
  els.offerModal.setAttribute("aria-hidden", "false");
  if (offer) {
    els.offerModalTitle.textContent = "Edit offer";
    els.offerId.value = offer.id;
    els.offerTitle.value = offer.title || "";
    els.offerNetwork.value = offer.network || "";
    els.offerPrice.value = offer.price || "";
    els.offerDescription.value = offer.description || "";
  } else {
    els.offerModalTitle.textContent = "Create offer";
    els.offerForm.reset();
    els.offerId.value = "";
  }
  setTimeout(() => els.offerTitle?.focus(), 100);
}

function closeOfferModal() {
  if (!els.offerModal) return;
  els.offerModal.hidden = true;
  els.offerModal.setAttribute("aria-hidden", "true");
}

async function handleOfferSubmit(event) {
  event.preventDefault();
  if (!guardSupabase()) return;
  const payload = {
    title: els.offerTitle?.value?.trim(),
    network: els.offerNetwork?.value?.trim()?.toLowerCase(),
    price: Number(els.offerPrice?.value || 0),
    description: els.offerDescription?.value?.trim() || null,
  };
  if (!payload.title || !payload.network) {
    showToast("Offer title and network are required", { type: "error" });
    return;
  }
  try {
    showLoading("Saving offer…");
    const offerId = els.offerId?.value;
    if (offerId) {
      const { error } = await supabase
        .from("offers")
        .update(payload)
        .eq("id", offerId);
      if (error) throw error;
      showToast("Offer updated");
    } else {
      const { error } = await supabase.from("offers").insert(payload);
      if (error) throw error;
      showToast("Offer created");
    }
    closeOfferModal();
    fetchOffers();
  } catch (error) {
    console.error("Offer save failed", error);
    showToast(error.message || "Unable to save offer", { type: "error" });
  } finally {
    hideLoading();
  }
}

async function deleteOffer(offerId) {
  if (!guardSupabase()) return;
  if (!confirm("Are you sure you want to delete this offer?")) return;
  try {
    showLoading("Deleting offer…");
    const { error } = await supabase.from("offers").delete().eq("id", offerId);
    if (error) throw error;
    showToast("Offer deleted successfully");
    fetchOffers();
  } catch (error) {
    console.error("Delete offer failed", error);
    showToast("Failed to delete offer", { type: "error" });
  } finally {
    hideLoading();
  }
}

document.addEventListener("click", (event) => {
  const closeTarget = event.target?.dataset?.close;
  if (!closeTarget) return;
  if (closeTarget === "offer-modal") closeOfferModal();
  if (closeTarget === "order-drawer") closeOrderDrawer();
});

// -- Order drawer ---------------------------------------------------------

function openOrderDrawer(order) {
  if (!els.orderDrawer) return;
  els.orderDrawer.hidden = false;
  els.orderDrawer.setAttribute("aria-hidden", "false");

  const customerName = resolveCustomerName(order);
  const customerEmail = resolveCustomerEmail(order);
  const customerPhone = resolveRecipientPhone(order);
  const statuses = resolveOrderStatuses(order);
  const statusHtml = statuses.length
    ? statuses.join(" ")
    : formatStatusPill("unknown");

  els.drawerOrderRef.textContent =
    order.payment_reference || `Order #${order.id}`;
  els.drawerCustomerName.textContent = customerName;
  els.drawerCustomerEmail.textContent = customerEmail;
  els.drawerCustomerPhone.textContent = customerPhone;
  els.drawerProvider.textContent = order.offer_provider || "—";
  els.drawerBundle.textContent = order.offer_name || "—";
  els.drawerAmount.textContent = currencyFormat.format(
    Number(order.amount || 0)
  );
  els.drawerStatus.innerHTML = statusHtml;
  els.drawerCreated.textContent = formatDate(order.created_at);
  els.drawerPaymentRef.textContent = order.payment_reference || "—";
  els.drawerMarkSuccess.dataset.orderId = order.id;
  els.drawerMarkFailed.dataset.orderId = order.id;
  els.drawerResendReceipt.dataset.orderId = order.id;
}

function closeOrderDrawer() {
  if (!els.orderDrawer) return;
  els.orderDrawer.hidden = true;
  els.orderDrawer.setAttribute("aria-hidden", "true");
}

async function updateOrderStatus(orderId, status) {
  if (!guardSupabase()) return;
  try {
    showLoading("Updating order status…");

    // Determine which status field to update based on the status value
    let updateData = {};
    if (
      status === "completed" ||
      status === "fulfilled" ||
      status === "success"
    ) {
      updateData.order_status = "completed";
      updateData.fulfillment_status = "completed";
    } else if (
      status === "failed" ||
      status === "declined" ||
      status === "canceled"
    ) {
      updateData.order_status = "failed";
      updateData.fulfillment_status = "failed";
    } else {
      updateData.order_status = status;
    }

    const { error } = await supabase
      .from("orders")
      .update(updateData)
      .eq("id", orderId);
    hideLoading();
    if (error) throw error;
    showToast(`Order marked as ${status}`);
    closeOrderDrawer();
    refreshAll();
  } catch (error) {
    hideLoading();
    console.error("Failed to update order", error);
    showToast("Unable to update order status", { type: "error" });
  }
}

async function resendReceipt(orderId) {
  if (!guardSupabase()) return;
  try {
    showLoading("Resending receipt…");
    const { error } = await supabase.functions.invoke("resend-receipt", {
      body: { order_id: orderId },
    });
    hideLoading();
    if (error) throw error;
    showToast("Receipt sent to customer", { type: "success" });
  } catch (error) {
    hideLoading();
    console.error("Failed to resend receipt", error);
    showToast(error.message || "Unable to resend receipt", { type: "error" });
  }
}

els.drawerMarkSuccess?.addEventListener("click", (event) => {
  updateOrderStatus(event.target.dataset.orderId, "success");
});

els.drawerMarkFailed?.addEventListener("click", (event) => {
  updateOrderStatus(event.target.dataset.orderId, "failed");
});

els.drawerResendReceipt?.addEventListener("click", (event) => {
  resendReceipt(event.target.dataset.orderId);
});

// -- CSV Export -----------------------------------------------------------

els.ordersExport?.addEventListener("click", () => {
  if (!state.ordersTimeline.length) {
    showToast("No orders to export", { type: "error" });
    return;
  }
  const headers = [
    "payment_reference",
    "customer_name",
    "customer_email",
    "customer_phone",
    "offer_provider",
    "offer_name",
    "amount",
    "order_status",
    "payment_status",
    "fulfillment_status",
    "created_at",
  ];
  const csv = [headers.join(",")]
    .concat(
      state.ordersTimeline.map((order) => {
        const row = {
          payment_reference: order.payment_reference || "",
          customer_name: resolveCustomerName(order),
          customer_email: resolveCustomerEmail(order),
          customer_phone: resolveRecipientPhone(order),
          offer_provider: order.offer_provider || "",
          offer_name: order.offer_name || "",
          amount: order.amount || "",
          order_status: order.order_status || "",
          payment_status: order.payment_status || "",
          fulfillment_status: order.fulfillment_status || "",
          created_at: order.created_at || "",
        };
        return headers
          .map((key) => {
            const value = row[key] ?? "";
            const sanitized = `${value}`.replace(/"/g, '""');
            return `"${sanitized}"`;
          })
          .join(",");
      })
    )
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `expressdata-orders-${Date.now()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showToast("Orders exported", { type: "success" });
});

// -- Password toggle -----------------------------------------------------

document.addEventListener("click", (event) => {
  const toggle = event.target.closest(".password-toggle");
  if (!toggle) return;
  const targetId = toggle.dataset.target;
  const input = document.getElementById(targetId);
  if (!input) return;
  if (input.type === "password") {
    input.type = "text";
    toggle.innerHTML = '<i class="fa-regular fa-eye-slash"></i>';
  } else {
    input.type = "password";
    toggle.innerHTML = '<i class="fa-regular fa-eye"></i>';
  }
});

// -- Entry point ---------------------------------------------------------

function init() {
  bindNavigation();
  bindRefreshers();
  bindTables();
  bindFilters();
  bindGlobalSearch();
  bindCommandPalette();

  els.loginForm?.addEventListener("submit", handleLogin);
  els.resetPasswordLink?.addEventListener("click", handleResetPassword);
  els.sidebarLogout?.addEventListener("click", signOut);
  els.createOfferBtn?.addEventListener("click", () => openOfferModal());
  els.offerForm?.addEventListener("submit", handleOfferSubmit);

  initializeAuth();
}

document.addEventListener("DOMContentLoaded", init);
