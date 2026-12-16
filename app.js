// ============================================================================
// NEXORA SUITE - APP.JS (GRÁFICOS INTERACTIVOS + TENDENCIAS + ANALÍTICA)
// Administradora principal: nexoraec@yahoo.com
// Cuenta interna de pruebas con acceso completo: nexoraecpruebas@yahoo.com
// ============================================================================

(function () {
  "use strict";

  const NEXORA_CONFIG = Object.freeze({
    APP_NAME: "Nexora Suite",
    ADMIN_EMAIL: "nexoraec@yahoo.com",
    SAAS_TEST_ADMIN_EMAIL: "nexoraecpruebas@yahoo.com",
    SUPABASE_URL: "https://fmsjkibcczmjsxoodzae.supabase.co",
    SUPABASE_ANON_KEY: "sb_publishable_JY2cBrl5RAp1dqbjgTC3SA_-DAKJknF",
    EDGE_FUNCTION_EMAIL: "enviar-licencia-correo",
    WHATSAPP_NUMBER: "593999140028",
    APP_PORTAL_URL: "https://funeraria.nexoraec.com/app.html",
    REDIRECT_URL_AFTER_LOGIN: "",
    SESSION_STORAGE_KEY: "nexora_suite_active_session_v1",
    PENDING_LICENSE_KEY: "nexora_suite_pending_license_v1",
    WORKSPACE_TABLE: "nexora_workspace_datos"
  });

  const IVA_RATE = 0.15;

  const CATALOGO_CONTRATACION = Object.freeze({
    servicios: {
      "Inhumación Integral": 650,
      "Cremación con Sala": 580,
      "Traslado Nacional": 320,
      "Plan Exequial Preventivo": 450,
      "Servicio Personalizado (Ver monto extra)": 0
    },
    salas: {
      "Sin Sala (Solo Traslado / Cremación)": 0,
      "Sala Estándar (24 horas)": 180,
      "Sala VIP / Capilla Privada (24 horas)": 340
    },
    cofres: {
      "Cofre Básico Madera": 220,
      "Cofre Ejecutivo Cedro": 480,
      "Urna Ceremonial / Básica": 140,
      "Sin Cofre / Provisto por familia": 0
    },
    traslados: {
      "Traslado Urbano Local": 75,
      "Traslado Interprovincial": 195,
      "Sin Traslado": 0
    },
    adicionales: {
      "Cafetería y Atención Familiar Básica": 90,
      "Arreglos Florales y Coche Fúnebre": 160,
      "Sin Adicionales": 0
    }
  });

  const OPCIONES_OBITUARIO = Object.freeze({
    horariosVelacion: [
      "Desde hoy (10:00 - 22:00)",
      "Velación 24 horas continuas",
      "Desde hoy a las 14:00",
      "Por confirmar"
    ],
    ceremonias: [
      "Misa de cuerpo presente — Capilla del Camposanto",
      "Ceremonia religiosa — Mañana 15:00",
      "Acompañamiento y despedida privada",
      "Por confirmar"
    ],
    destinos: [
      "Camposanto Parque del Recuerdo",
      "Crematorio Metropolitano",
      "Cementerio General / Municipal",
      "Camposanto Monteolivo",
      "Otro destino (especificar)"
    ],
    mensajes: [
      "Quienes amamos no se van; caminan a nuestro lado cada día. Paz en su tumba.",
      "Su ejemplo de bondad y entrega permanecerá por siempre en el corazón de su familia.",
      "Elevamos nuestras oraciones por el eterno descanso de su alma y consuelo para los suyos."
    ]
  });

  const NEXORA_MODULES = Object.freeze([
    {
      id: "proformas",
      title: "Proformas y Cotizaciones",
      badge: "Comercial",
      desc: "Cotiza servicio, sala, cofre/urna, traslado, adicionales, abono inicial, IVA (15%), saldo pendiente y QR de contratación.",
      minTier: "esencial",
      requiredPlanLabel: "Plan Esencial"
    },
    {
      id: "expedientes",
      title: "Expedientes y Clientes",
      badge: "Operación",
      desc: "Gestiona expedientes del fallecido y familiar, checklist de trámites legales, etapa del servicio, saldo y emisión rápida de obituario.",
      minTier: "esencial",
      requiredPlanLabel: "Plan Esencial"
    },
    {
      id: "obituario",
      title: "Obituario Digital QR",
      badge: "Atención",
      desc: "Emite esquelas digitales con velación, ceremonia, destino final, envío por WhatsApp y código QR para compartir con familiares.",
      minTier: "esencial",
      requiredPlanLabel: "Plan Esencial"
    },
    {
      id: "salas",
      title: "Salas de Velación",
      badge: "Salas",
      desc: "Controla disponibilidad, ocupación por familia, horarios de ingreso/salida y estado de desinfección.",
      minTier: "esencial",
      requiredPlanLabel: "Plan Esencial"
    },
    {
      id: "inventario",
      title: "Inventario Cofres y Urnas",
      badge: "Stock",
      desc: "Registra tu inventario para la venta por SKU y bodega; al concretar compras o ventas se descuenta automáticamente de los saldos.",
      minTier: "corporativo",
      requiredPlanLabel: "Plan Corporativo"
    },
    {
      id: "facturacion",
      title: "Facturación y Gastos",
      badge: "Finanzas",
      desc: "Registra comprobantes reales con IVA, abonos/cobros, costos operativos, descarga automática de SKU y ganancia neta.",
      minTier: "corporativo",
      requiredPlanLabel: "Plan Corporativo"
    },
    {
      id: "reportes",
      title: "Reportes Ejecutivos",
      badge: "Gerencia",
      desc: "Consolidado de ingresos, IVA, gastos operativos, ganancia neta, saldo por cobrar, gráficos interactivos, tendencias y alertas operativas.",
      minTier: "corporativo",
      requiredPlanLabel: "Plan Corporativo"
    },
    {
      id: "multibodega",
      title: "Multi-Bodega y Sucursales",
      badge: "Sedes",
      desc: "Registra traslados de cofres, urnas o insumos entre sedes/bodegas y actualiza los saldos por ubicación.",
      minTier: "corporativo",
      requiredPlanLabel: "Plan Corporativo"
    }
  ]);

  const TIER_RANK = Object.freeze({
    esencial: 1,
    corporativo: 2
  });

  let adminLicensesCache = [];
  let recoveryHandled = false;
  let currentDashboardState = null;
  let activeSystemUser = null;
  let memoryWorkspaceCache = null;
  let lastSyncStatusText = "Sincronizado";
  let pendingLogoDataUrl = "";
  let miCuentaLogoDataUrl = "";
  let isMiCuentaViewOpen = false;
  let lastActiveModuleId = "proformas";
  let selectedReportKpiKey = "ingresos";

  function savePersistedSession(user) {
    if (!user || !user.email) return;
    try {
      localStorage.setItem(
        NEXORA_CONFIG.SESSION_STORAGE_KEY,
        JSON.stringify({ uid: user.id || null, email: normalizeEmail(user.email) })
      );
    } catch (_) {}
  }

  function readPersistedSession() {
    try {
      const raw = localStorage.getItem(NEXORA_CONFIG.SESSION_STORAGE_KEY) || sessionStorage.getItem(NEXORA_CONFIG.SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.email) {
        return { id: parsed.uid || null, email: normalizeEmail(parsed.email) };
      }
    } catch (_) {}
    return null;
  }

  function injectInteractiveChartStyles() {
    if (document.getElementById("nexora-interactive-kpi-styles")) return;
    const style = document.createElement("style");
    style.id = "nexora-interactive-kpi-styles";
    style.textContent = [
      ".kpi-card-interactive{position:relative;cursor:pointer;overflow:visible;transition:transform 0.2s ease,box-shadow 0.2s ease,border-color 0.2s ease,background 0.2s ease;}",
      ".kpi-card-interactive:hover,.kpi-card-interactive:focus-within{transform:translateY(-2px);box-shadow:0 12px 24px rgba(2,6,23,0.34);border-color:#60a5fa;}",
      ".kpi-card-selected{border-color:#38bdf8 !important;box-shadow:0 0 0 2px rgba(56,189,248,0.35),0 12px 24px rgba(2,6,23,0.36) !important;background:linear-gradient(145deg,#0d2342 0%,#122e56 100%) !important;}",
      ".kpi-bar-fill{transform-box:fill-box;transform-origin:left center;transition:transform 0.45s ease,filter 0.2s ease;}",
      ".kpi-card-interactive:hover .kpi-bar-fill{filter:brightness(1.15);}",
      ".kpi-ring-arc{transform-box:fill-box;transform-origin:center;transition:stroke-dasharray 0.45s ease,transform 0.35s ease;}",
      ".kpi-card-interactive:hover .kpi-ring-arc{transform:rotate(10deg) scale(1.04);}",
      ".kpi-action-chip{display:inline-flex;align-items:center;gap:0.25rem;margin-top:0.45rem;padding:0.24rem 0.58rem;border-radius:6px;background:rgba(30,64,175,0.65);border:1px solid rgba(147,197,253,0.45);color:#ffffff;font-size:0.72rem;font-weight:700;cursor:pointer;}",
      ".kpi-action-chip:hover,.kpi-action-chip:focus{background:#2563eb;color:#ffffff;border-color:#bfdbfe;outline:none;}",
      ".exec-drilldown-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:1rem;margin-top:1rem;}",
      ".exec-chart-panel{background:#09162b;color:#f8fafc;border:1px solid rgba(148,163,184,0.25);border-radius:14px;padding:1rem 1.15rem;}",
      ".exec-table{width:100%;border-collapse:collapse;font-size:0.8rem;margin-top:0.5rem;}",
      ".exec-table th,.exec-table td{padding:0.45rem 0.55rem;text-align:left;border-bottom:1px solid rgba(148,163,184,0.16);}",
      ".exec-table th{color:#93c5fd;font-weight:700;}"
    ].join("");
    document.head.appendChild(style);
  }

  function animateReportChartsInBox(box) {
    if (!box) return;
    const applyVisuals = function () {
      box.querySelectorAll("[data-target-scale]").forEach(function (el) {
        const rawTarget = Number(el.getAttribute("data-target-scale"));
        const safeScale = Number.isFinite(rawTarget) ? Math.max(0.05, Math.min(1, rawTarget)) : 0.05;
        el.style.transformBox = "fill-box";
        el.style.transformOrigin = "left center";
        el.style.transform = "scaleX(" + safeScale + ")";
      });

      box.querySelectorAll("[data-target-dash]").forEach(function (el) {
        const targetDash = el.getAttribute("data-target-dash");
        if (targetDash) {
          el.style.transformBox = "fill-box";
          el.style.transformOrigin = "center";
          el.setAttribute("stroke-dasharray", targetDash);
        }
      });
    };

    applyVisuals();
    requestAnimationFrame(applyVisuals);
  }

  window.nexoraOnKpiClick = function (kpiKey, targetModuleId, detailText, cardEl, goDirectly) {
    selectedReportKpiKey = kpiKey || "ingresos";
    if (goDirectly && targetModuleId) {
      window.nexoraSelectModule(targetModuleId);
      return;
    }

    const box = document.getElementById("module-workspace-box");
    if (box) {
      box.querySelectorAll(".kpi-card-interactive").forEach(function (c) {
        c.classList.remove("kpi-card-selected");
      });
    }
    if (cardEl) {
      cardEl.classList.add("kpi-card-selected");
    }

    const readBar = document.getElementById("kpi-interactive-readout");
    if (readBar && detailText) {
      readBar.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;">' +
          '<span>' + escapeHtml(detailText) + '</span>' +
          (targetModuleId
            ? '<button type="button" class="btn-back" data-go-module="' + escapeHtml(targetModuleId) + '" style="padding:0.28rem 0.7rem;font-size:0.76rem;background:#1d4ed8;color:#ffffff;border-color:#60a5fa;">Abrir módulo</button>'
            : '') +
        '</div>';
    }

    const detailPanel = document.getElementById("reportes-drilldown-panel");
    if (detailPanel) {
      detailPanel.style.display = "";
      animateReportChartsInBox(detailPanel);
    }
  };

  function createEmptyEmpresaInfo() {
    return {
      razonSocial: "",
      ruc: "",
      correo: "",
      telefonos: "",
      direccion: "",
      logo: ""
    };
  }

  function createEmptyWorkspace() {
    return {
      empresa: createEmptyEmpresaInfo(),
      proformas: [],
      expedientes: [],
      obituarios: [],
      salas: [],
      inventario: [],
      facturas: [],
      transferencias: []
    };
  }

  function normalizeWorkspaceShape(raw) {
    const base = createEmptyWorkspace();
    if (!raw || typeof raw !== "object") return base;
    const emp = raw.empresa && typeof raw.empresa === "object" ? raw.empresa : {};
    return {
      empresa: {
        razonSocial: String(emp.razonSocial || "").trim(),
        ruc: String(emp.ruc || "").trim(),
        correo: String(emp.correo || "").trim(),
        telefonos: String(emp.telefonos || "").trim(),
        direccion: String(emp.direccion || "").trim(),
        logo: typeof emp.logo === "string" ? emp.logo : ""
      },
      proformas: Array.isArray(raw.proformas) ? raw.proformas : [],
      expedientes: Array.isArray(raw.expedientes) ? raw.expedientes : [],
      obituarios: Array.isArray(raw.obituarios) ? raw.obituarios : [],
      salas: Array.isArray(raw.salas) ? raw.salas : [],
      inventario: Array.isArray(raw.inventario) ? raw.inventario : [],
      facturas: Array.isArray(raw.facturas) ? raw.facturas : [],
      transferencias: Array.isArray(raw.transferencias) ? raw.transferencias : []
    };
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function roundMoney(num) {
    const n = Number(num);
    if (!Number.isFinite(n)) return 0;
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function resolvePlanTier(planName) {
    const p = String(planName || "").toLowerCase();
    if (p.includes("demo") || p.includes("corporativo")) return "corporativo";
    return "esencial";
  }

  function getPlanLimitsDescription(info) {
    const p = String((info && info.plan) || "").toLowerCase();
    if (p.includes("demo")) {
      return "Demo Completa (3 días): Todos los 8 módulos habilitados con sincronización en la nube por cuenta.";
    }
    const tier = resolvePlanTier(info && info.plan);
    if (tier === "corporativo") {
      return "Plan Corporativo ($79/mes): Usuarios y sucursales ilimitados • Los 8 módulos activos con datos sincronizados entre dispositivos.";
    }
    return "Plan Esencial ($39/mes): Hasta 3 usuarios • 1 sede principal • Módulos activos sincronizados en la nube por cuenta.";
  }

  function getSupabaseClient() {
    if (window.nexoraSbClient) {
      return window.nexoraSbClient;
    }
    try {
      if (window.supabase && typeof window.supabase.createClient === "function") {
        window.nexoraSbClient = window.supabase.createClient(
          NEXORA_CONFIG.SUPABASE_URL,
          NEXORA_CONFIG.SUPABASE_ANON_KEY,
          {
            auth: {
              persistSession: true,
              autoRefreshToken: true,
              detectSessionInUrl: true
            }
          }
        );
        return window.nexoraSbClient;
      }
    } catch (err) {
      console.warn("Supabase no inicializado:", err);
    }
    return null;
  }

  function normalizeEmail(value) {
    return String(value || "").trim().toLowerCase();
  }

  function normalizeCompanyName(value) {
    return String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
  }

  function getActiveWorkspaceEmail() {
    return normalizeEmail(
      (currentDashboardState && currentDashboardState.email) ||
        (activeSystemUser && activeSystemUser.email) ||
        ""
    );
  }

  function isAdminEmail(email) {
    return normalizeEmail(email) === normalizeEmail(NEXORA_CONFIG.ADMIN_EMAIL);
  }

  function isSaasTestAdminEmail(email) {
    return normalizeEmail(email) === normalizeEmail(NEXORA_CONFIG.SAAS_TEST_ADMIN_EMAIL);
  }

  function hasLocalAccountWithEmailOrCompany(email, companyName) {
    const targetEmail = normalizeEmail(email);
    const targetCompany = normalizeCompanyName(companyName);
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith("nexora_suite_account_data_v3_")) continue;
        const storedEmail = normalizeEmail(decodeURIComponent(key.replace("nexora_suite_account_data_v3_", "")));
        if (targetEmail && storedEmail === targetEmail) {
          return "Ya existe una cuenta registrada con el correo " + targetEmail + ".";
        }
        if (targetCompany) {
          const parsed = normalizeWorkspaceShape(JSON.parse(localStorage.getItem(key) || "{}"));
          if (parsed.empresa && normalizeCompanyName(parsed.empresa.razonSocial) === targetCompany) {
            return "Ya existe una empresa registrada con el nombre '" + companyName.trim() + "'.";
          }
        }
      }
    } catch (_) {}
    return "";
  }

  async function clearActiveSystemSession(signOutRemote) {
    activeSystemUser = null;
    currentDashboardState = null;
    memoryWorkspaceCache = null;
    isMiCuentaViewOpen = false;
    miCuentaLogoDataUrl = "";
    lastActiveModuleId = "proformas";
    lastSyncStatusText = "Sesión cerrada";

    try {
      localStorage.removeItem(NEXORA_CONFIG.SESSION_STORAGE_KEY);
      sessionStorage.removeItem(NEXORA_CONFIG.SESSION_STORAGE_KEY);
    } catch (_) {}

    if (signOutRemote) {
      const sb = getSupabaseClient();
      if (sb) {
        try {
          await sb.auth.signOut({ scope: "local" });
        } catch (_) {
          try {
            await sb.auth.signOut();
          } catch (__) {}
        }
      }
    }

    updateHeaderSessionButton(null);
  }

  function bindReturnToModuleButtons() {
    const dash = document.getElementById("view-dashboard");
    if (!dash) return;
    dash.querySelectorAll("button, a").forEach(function (el) {
      const txt = String(el.textContent || "").trim().toLowerCase();
      if (
        txt.includes("regresar al módulo") ||
        txt.includes("regresar al modulo") ||
        txt.includes("volver a módulos") ||
        txt.includes("volver a modulos") ||
        txt.includes("ir a proformas")
      ) {
        el.onclick = function (e) {
          if (e) e.preventDefault();
          window.nexoraCloseMiCuenta();
        };
      }
    });
  }

  function collapseDuplicateSessionCardInsideDashboard() {
    const dash = document.getElementById("view-dashboard");
    if (!dash) return;

    const welcomeEl = document.getElementById("user-welcome-text");
    const detailsEl = document.getElementById("user-license-details");
    const badgeEl = document.getElementById("user-plan-badge");
    const limitsEl = document.getElementById("user-plan-limits-text");

    [welcomeEl, detailsEl, badgeEl, limitsEl].forEach(function (target) {
      if (!target) return;
      let node = target.parentElement;
      while (node && node !== dash) {
        const hasModSidebar = Boolean(node.querySelector && node.querySelector("#user-modules-sidebar"));
        const hasModBox = Boolean(node.querySelector && node.querySelector("#module-workspace-box"));
        const hasBanner = Boolean(node.querySelector && node.querySelector("#empresa-banner-container"));
        if (!hasModSidebar && !hasModBox && !hasBanner) {
          const prev = node.previousElementSibling;
          const next = node.nextElementSibling;
          const isCardLike =
            node.tagName === "DIV" ||
            node.tagName === "SECTION" ||
            node.tagName === "HEADER" ||
            node.tagName === "ASIDE";
          if (isCardLike && (prev || next)) {
            node.style.display = "none";
            break;
          }
        }
        node = node.parentElement;
      }
    });
  }

  function hideInternalDuplicateLogoutButtons() {
    const views = ["view-dashboard", "view-admin"];
    views.forEach(function (viewId) {
      const extraBtn = document.getElementById("btn-inline-logout-" + viewId);
      if (extraBtn) extraBtn.remove();

      const container = document.getElementById(viewId);
      if (!container) return;

      container.querySelectorAll("button, a").forEach(function (el) {
        if (el.id === "btn-top-login") return;
        const txt = String(el.textContent || "").trim().toLowerCase();
        const onclickAttr = String(el.getAttribute("onclick") || "").toLowerCase();
        if (txt === "cerrar sesión" || txt === "cerrar sesion" || onclickAttr.includes("nexoralogout")) {
          el.style.display = "none";
        }
      });
    });

    if (currentDashboardState) {
      collapseDuplicateSessionCardInsideDashboard();
    }
  }

  function updateHeaderSessionButton(user) {
    const loginBtn = document.getElementById("btn-top-login");
    const navLinks = document.getElementById("header-nav-links");
    const demoBtn = document.getElementById("btn-top-demo");
    const loginGoMainBtn = document.getElementById("btn-login-go-main");

    hideInternalDuplicateLogoutButtons();

    if (user && user.email) {
      if (navLinks) navLinks.style.display = "none";
      if (demoBtn) demoBtn.style.display = "none";
      if (loginGoMainBtn) loginGoMainBtn.style.display = "none";
      if (loginBtn) {
        loginBtn.style.display = "";
        loginBtn.textContent = "Cerrar Sesión";
        loginBtn.onclick = function () {
          window.nexoraLogout();
        };
      }
    } else {
      if (navLinks) navLinks.style.display = "";
      if (demoBtn) demoBtn.style.display = "";
      if (loginGoMainBtn) loginGoMainBtn.style.display = "";
      if (loginBtn) {
        loginBtn.style.display = "";
        loginBtn.textContent = "Ingresar al sistema";
        loginBtn.onclick = function () {
          window.nexoraOpenLoginView();
        };
      }
    }
  }

  function showStatusMessage(elementId, message, variant) {
    const box = document.getElementById(elementId);
    if (!box) return;
    box.textContent = message;
    box.className = "status-msg show " + (variant || "success");
  }

  function clearStatusMessage(elementId) {
    const box = document.getElementById(elementId);
    if (!box) return;
    box.textContent = "";
    box.className = "status-msg";
  }

  function normalizeLicenseCode(value) {
    return String(value || "").trim().toUpperCase();
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function validatePassword(password, email) {
    const pwd = String(password || "");
    if (pwd.length < 8) {
      return "La contraseña debe tener al menos 8 caracteres.";
    }
    if (!/[A-Za-z]/.test(pwd) || !/[0-9]/.test(pwd)) {
      return "La contraseña debe incluir al menos una letra y un número.";
    }
    if (email && pwd.toLowerCase() === normalizeEmail(email)) {
      return "La contraseña no puede ser igual a tu correo electrónico.";
    }
    return "";
  }

  function generateLicenseCode(prefix) {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let partA = "";
    let partB = "";
    for (let i = 0; i < 4; i++) {
      partA += chars.charAt(Math.floor(Math.random() * chars.length));
      partB += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return (prefix || "NXR") + "-" + partA + "-" + partB;
  }

  function formatDateShort(isoStr) {
    if (!isoStr) return "—";
    try {
      return new Date(isoStr).toLocaleDateString("es-EC", {
        year: "numeric",
        month: "short",
        day: "2-digit"
      });
    } catch (_) {
      return String(isoStr);
    }
  }

  function formatWhatsAppPhone(rawPhone) {
    let digits = String(rawPhone || "").replace(/\D/g, "");
    if (!digits) return "";
    if (digits.startsWith("00")) {
      digits = digits.slice(2);
    }
    if (digits.length === 10 && digits.startsWith("0")) {
      return "593" + digits.slice(1);
    }
    if (digits.length === 9 && digits.startsWith("9")) {
      return "593" + digits;
    }
    return digits;
  }

  function openWhatsAppToRecipient(recipientPhone, messageText) {
    const phone = formatWhatsAppPhone(recipientPhone);
    if (!phone) {
      const urlNoPhone = "https://api.whatsapp.com/send?text=" + encodeURIComponent(messageText);
      window.open(urlNoPhone, "_blank", "noopener,noreferrer");
      return;
    }
    const url = "https://wa.me/" + phone + "?text=" + encodeURIComponent(messageText);
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function openWhatsAppAdmin(messageText) {
    openWhatsAppToRecipient(NEXORA_CONFIG.WHATSAPP_NUMBER, messageText);
  }

  function selectPlanOption(planName) {
    if (!planName) return;
    const selectEl = document.getElementById("plan-select");
    if (!selectEl) return;
    const target = String(planName).trim().toLowerCase();
    for (let i = 0; i < selectEl.options.length; i++) {
      if (selectEl.options[i].value.toLowerCase() === target) {
        selectEl.value = selectEl.options[i].value;
        return;
      }
    }
  }

  function readAndResizeLogoFile(file, maxSize, callback) {
    if (!file) {
      callback("");
      return;
    }
    const reader = new FileReader();
    reader.onload = function (ev) {
      const img = new Image();
      img.onload = function () {
        const size = maxSize || 160;
        const canvas = document.createElement("canvas");
        let w = img.width || size;
        let h = img.height || size;
        if (w > h && w > size) {
          h = Math.round((h * size) / w);
          w = size;
        } else if (h >= w && h > size) {
          w = Math.round((w * size) / h);
          h = size;
        }
        canvas.width = Math.max(1, w);
        canvas.height = Math.max(1, h);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        try {
          callback(canvas.toDataURL("image/png", 0.85));
        } catch (_) {
          callback(String(ev.target.result || ""));
        }
      };
      img.onerror = function () {
        callback("");
      };
      img.src = String(ev.target.result || "");
    };
    reader.onerror = function () {
      callback("");
    };
    reader.readAsDataURL(file);
  }

  function injectOnboardingEmpresaFields() {
    const demoPass = document.getElementById("demo-password");
    if (demoPass && !document.getElementById("demo-empresa-extra")) {
      const demoParent = demoPass.closest(".form-group") || demoPass.parentElement;
      const wrap = document.createElement("div");
      wrap.id = "demo-empresa-extra";
      wrap.innerHTML =
        '<div class="workspace-grid-2" style="margin-top:0.5rem;">' +
          '<div class="form-group"><label>RUC de la empresa</label><input type="text" id="demo-ruc" placeholder="1790000000001" /></div>' +
          '<div class="form-group"><label>Teléfono(s)</label><input type="text" id="demo-telefonos" placeholder="099... / 02..." /></div>' +
        '</div>' +
        '<div class="workspace-grid-2">' +
          '<div class="form-group"><label>Dirección</label><input type="text" id="demo-direccion" placeholder="Ciudad, sector, calles" /></div>' +
          '<div class="form-group"><label>Logo de la empresa (opcional)</label><input type="file" id="demo-logo-file" accept="image/*" /></div>' +
        '</div>';
      if (demoParent && demoParent.parentElement) {
        demoParent.parentElement.insertBefore(wrap, demoParent.nextSibling);
      }
      const fileEl = document.getElementById("demo-logo-file");
      if (fileEl) {
        fileEl.addEventListener("change", function (e) {
          const f = e.target && e.target.files && e.target.files[0];
          readAndResizeLogoFile(f, 160, function (dataUrl) {
            pendingLogoDataUrl = dataUrl;
          });
        });
      }
    }

    const regPass = document.getElementById("reg-password");
    if (regPass && !document.getElementById("reg-empresa-extra")) {
      const regParent = regPass.closest(".form-group") || regPass.parentElement;
      const wrapReg = document.createElement("div");
      wrapReg.id = "reg-empresa-extra";
      wrapReg.innerHTML =
        '<div class="workspace-grid-2" style="margin-top:0.5rem;">' +
          '<div class="form-group"><label>RUC de la empresa</label><input type="text" id="reg-ruc" placeholder="1790000000001" /></div>' +
          '<div class="form-group"><label>Teléfono(s)</label><input type="text" id="reg-telefonos" placeholder="099... / 02..." /></div>' +
        '</div>' +
        '<div class="workspace-grid-2">' +
          '<div class="form-group"><label>Dirección</label><input type="text" id="reg-direccion" placeholder="Ciudad, sector, calles" /></div>' +
          '<div class="form-group"><label>Logo de la empresa (opcional)</label><input type="file" id="reg-logo-file" accept="image/*" /></div>' +
        '</div>';
      if (regParent && regParent.parentElement) {
        regParent.parentElement.insertBefore(wrapReg, regParent.nextSibling);
      }
      const regFileEl = document.getElementById("reg-logo-file");
      if (regFileEl) {
        regFileEl.addEventListener("change", function (e) {
          const f = e.target && e.target.files && e.target.files[0];
          readAndResizeLogoFile(f, 160, function (dataUrl) {
            pendingLogoDataUrl = dataUrl;
          });
        });
      }
    }
  }

  function getAccountStorageKey(email) {
    const norm = normalizeEmail(email);
    if (!norm) return "";
    return "nexora_suite_account_data_v3_" + encodeURIComponent(norm);
  }

  function readLocalWorkspace(email) {
    const key = getAccountStorageKey(email);
    if (!key) return createEmptyWorkspace();
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        return normalizeWorkspaceShape(JSON.parse(raw));
      }
    } catch (_) {}
    return createEmptyWorkspace();
  }

  function writeLocalWorkspace(email, data) {
    const key = getAccountStorageKey(email);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(normalizeWorkspaceShape(data)));
    } catch (_) {}
  }

  function ensureEmpresaDefaults(data) {
    const clean = normalizeWorkspaceShape(data);
    if (!clean.empresa.razonSocial && currentDashboardState && currentDashboardState.clientName) {
      clean.empresa.razonSocial = String(currentDashboardState.clientName).trim();
    }
    if (!clean.empresa.correo && getActiveWorkspaceEmail()) {
      clean.empresa.correo = getActiveWorkspaceEmail();
    }
    return clean;
  }

  async function syncWorkspaceFromCloud(email) {
    const normEmail = normalizeEmail(email);
    if (!normEmail) {
      memoryWorkspaceCache = createEmptyWorkspace();
      lastSyncStatusText = "Sin cuenta activa";
      return memoryWorkspaceCache;
    }

    const localData = readLocalWorkspace(normEmail);
    memoryWorkspaceCache = localData;
    lastSyncStatusText = "Cargando nube...";

    const sb = getSupabaseClient();
    if (!sb) {
      lastSyncStatusText = "Solo caché local";
      return memoryWorkspaceCache;
    }

    try {
      const res = await sb
        .from(NEXORA_CONFIG.WORKSPACE_TABLE)
        .select("workspace_json, updated_at")
        .eq("user_email", normEmail)
        .maybeSingle();

      if (!res.error && res.data && res.data.workspace_json) {
        const cloudData = normalizeWorkspaceShape(res.data.workspace_json);
        memoryWorkspaceCache = cloudData;
        writeLocalWorkspace(normEmail, cloudData);
        lastSyncStatusText = "Nube sincronizada";
        return cloudData;
      }

      if (res.error) {
        console.warn("Error consultando workspace en Supabase:", res.error.message);
        lastSyncStatusText = "Caché local (revisar RLS)";
      } else {
        lastSyncStatusText = "Cuenta nueva en nube";
      }
    } catch (err) {
      console.warn("No se pudo cargar workspace desde Supabase:", err);
      lastSyncStatusText = "Caché local";
    }

    return memoryWorkspaceCache;
  }

  async function pushWorkspaceToCloud(email, data) {
    const normEmail = normalizeEmail(email);
    if (!normEmail) return;

    const clean = normalizeWorkspaceShape(data);
    memoryWorkspaceCache = clean;
    writeLocalWorkspace(normEmail, clean);

    const sb = getSupabaseClient();
    if (!sb) {
      lastSyncStatusText = "Guardado local";
      return;
    }

    lastSyncStatusText = "Guardando en nube...";
    try {
      const uid = (activeSystemUser && activeSystemUser.id) || null;
      const res = await sb.from(NEXORA_CONFIG.WORKSPACE_TABLE).upsert(
        {
          user_email: normEmail,
          user_id: uid,
          workspace_json: clean,
          updated_at: new Date().toISOString()
        },
        { onConflict: "user_email" }
      );
      if (res.error) {
        console.warn("Error guardando workspace en Supabase:", res.error.message);
        lastSyncStatusText = "Guardado local (error nube)";
      } else {
        lastSyncStatusText = "Guardado en nube";
      }
    } catch (err) {
      console.warn("No se pudo sincronizar workspace con Supabase:", err);
      lastSyncStatusText = "Guardado local";
    }
  }

  function getWorkspaceData() {
    const email = getActiveWorkspaceEmail();
    if (!email) return createEmptyWorkspace();
    if (!memoryWorkspaceCache) {
      memoryWorkspaceCache = readLocalWorkspace(email);
    }
    return normalizeWorkspaceShape(memoryWorkspaceCache);
  }

  async function saveWorkspaceData(data) {
    const email = getActiveWorkspaceEmail();
    if (!email) return;
    const clean = normalizeWorkspaceShape(data);
    memoryWorkspaceCache = clean;
    writeLocalWorkspace(email, clean);
    await pushWorkspaceToCloud(email, clean);
  }

  function buildDatalistHtml(listId, optionsArray) {
    const unique = Array.from(new Set((optionsArray || []).map(function (v) {
      return String(v || "").trim();
    }).filter(Boolean)));
    return (
      '<datalist id="' + escapeHtml(listId) + '">' +
        unique.map(function (opt) {
          return '<option value="' + escapeHtml(opt) + '"></option>';
        }).join("") +
      '</datalist>'
    );
  }

  function syncSalaFromRelatedModule(data, salaRaw, familiaRaw, horarioRaw, estadoPreferido) {
    const salaNombre = String(salaRaw || "").trim();
    if (!salaNombre) return;
    const lower = salaNombre.toLowerCase();
    if (
      lower.startsWith("sin sala") ||
      lower.includes("domicilio") ||
      lower.includes("vía pública") ||
      lower.includes("via publica")
    ) {
      return;
    }

    const familia = String(familiaRaw || "—").trim() || "—";
    const horario = String(horarioRaw || "—").trim() || "—";
    const estado = estadoPreferido || "Ocupada";

    const idx = data.salas.findIndex(function (s) {
      return String(s.sala || "").trim().toLowerCase() === lower;
    });

    if (idx >= 0) {
      data.salas[idx].estado = estado;
      if (familia && familia !== "—") data.salas[idx].familia = familia;
      if (horario && horario !== "—") data.salas[idx].ingreso = horario;
    } else {
      data.salas.unshift({
        id: "SAL-" + Math.floor(100 + Math.random() * 900),
        sala: salaNombre,
        estado: estado,
        familia: familia,
        ingreso: horario,
        salida: "Por confirmar",
        responsableAseo: "Por asignar"
      });
    }
  }

  function getMergedSalasList(wData) {
    const map = new Map();
    (wData.salas || []).forEach(function (s) {
      const key = String(s.sala || "").trim().toLowerCase();
      if (!key) return;
      map.set(key, Object.assign({ origenRegistro: "Salas de Velación" }, s));
    });

    (wData.proformas || []).forEach(function (p) {
      const salaNom = String(p.sala || "").trim();
      const lower = salaNom.toLowerCase();
      if (!salaNom || lower.startsWith("sin sala")) return;
      if (!map.has(lower)) {
        map.set(lower, {
          id: "SAL-PRF-" + escapeHtml(p.id || ""),
          sala: salaNom,
          estado: "Ocupada",
          familia: p.cliente || p.fallecido || "—",
          ingreso: p.velacionHora || p.fecha || "—",
          salida: "Por confirmar",
          responsableAseo: "Por asignar",
          origenRegistro: "Proforma " + (p.numeroDocumento || p.id || "")
        });
      }
    });

    (wData.obituarios || []).forEach(function (o) {
      const salaNom = String(o.sala || "").trim();
      const lower = salaNom.toLowerCase();
      if (!salaNom || lower.includes("domicilio")) return;
      if (!map.has(lower)) {
        map.set(lower, {
          id: "SAL-OBI-" + escapeHtml(o.id || ""),
          sala: salaNom,
          estado: "Ocupada",
          familia: "Familia de " + (o.nombre || "—"),
          ingreso: o.velacion || "—",
          salida: "Por confirmar",
          responsableAseo: "Por asignar",
          origenRegistro: "Obituario " + (o.id || "")
        });
      }
    });

    return Array.from(map.values());
  }

  window.nexoraFillExpedienteFromProforma = function (proformaId) {
    if (!proformaId) return;
    const wData = getWorkspaceData();
    const p = wData.proformas.find(function (x) { return x.id === proformaId; });
    if (!p) return;
    const docLabel = p.numeroDocumento || p.id;
    const fall = document.getElementById("exp-fallecido");
    const fam = document.getElementById("exp-familiar");
    const ci = document.getElementById("exp-cedula");
    const tel = document.getElementById("exp-contacto");
    const mail = document.getElementById("exp-correo");
    const saldo = document.getElementById("exp-saldo");
    const lugar = document.getElementById("exp-lugar-fall");
    const obs = document.getElementById("exp-obs");

    if (fall && p.fallecido) fall.value = p.fallecido;
    if (fam) fam.value = p.cliente || "";
    if (ci) ci.value = p.identificacion || "";
    if (tel) tel.value = p.telefono || "";
    if (mail) mail.value = p.correo || "";
    if (saldo) saldo.value = Number(p.saldoPendiente || 0).toFixed(2);
    if (lugar && p.sala && !String(p.sala).toLowerCase().startsWith("sin sala")) {
      lugar.value = p.sala;
    }
    if (obs) {
      obs.value = "Doc/Proforma " + docLabel + " (" + p.servicio + " • " + p.sala + " • Total $" + Number(p.total || 0).toFixed(2) + ")";
    }
  };

  window.nexoraFillObituarioFromSource = function (sourceToken) {
    if (!sourceToken) return;
    const wData = getWorkspaceData();
    const parts = String(sourceToken).split("::");
    const kind = parts[0];
    const recId = parts[1];

    const nom = document.getElementById("obi-nombre");
    const fec = document.getElementById("obi-fechas");
    const sal = document.getElementById("obi-sala");
    const vel = document.getElementById("obi-velacion");

    if (kind === "EXP") {
      const e = wData.expedientes.find(function (x) { return x.id === recId; });
      if (!e) return;
      if (nom) nom.value = e.fallecido || "";
      if (fec && e.fechaFallecimiento) fec.value = "Partida: " + e.fechaFallecimiento;
      if (sal && e.lugarFallecimiento) sal.value = e.lugarFallecimiento;
    } else if (kind === "PRF") {
      const p = wData.proformas.find(function (x) { return x.id === recId; });
      if (!p) return;
      if (nom) nom.value = p.fallecido || p.cliente || "";
      if (sal && p.sala && !String(p.sala).toLowerCase().startsWith("sin sala")) sal.value = p.sala;
      if (vel && p.velacionHora) vel.value = p.velacionHora;
    }
  };

  window.nexoraFillFacturaFromProforma = function (proformaId) {
    if (!proformaId) return;
    const wData = getWorkspaceData();
    const p = wData.proformas.find(function (x) { return x.id === proformaId; });
    if (!p) return;
    const docNum = p.numeroDocumento || p.id;
    const numEl = document.getElementById("fac-numero");
    const cliEl = document.getElementById("fac-cliente");
    const subEl = document.getElementById("fac-subtotal");
    const aboEl = document.getElementById("fac-abono");
    const skuEl = document.getElementById("fac-sku-descuento");
    const yaDescEl = document.getElementById("fac-ya-descontado");

    if (numEl) numEl.value = docNum;
    if (cliEl) cliEl.value = p.cliente || "";
    if (subEl) subEl.value = Number(p.subtotal || 0).toFixed(2);
    if (aboEl) aboEl.value = Number(p.abono || 0).toFixed(2);
    if (skuEl && p.skuVinculado) skuEl.value = p.skuVinculado;
    if (yaDescEl) yaDescEl.value = p.stockDescontado ? "1" : "0";
    window.nexoraRefreshFacturaPreview();
  };

  function compactField(val, maxLen) {
    return String(val || "")
      .replace(/\|/g, "/")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, maxLen || 60);
  }

  function buildQrShareLink(compactPayloadObj) {
    const p = compactPayloadObj || {};
    let pipeText = "";
    if (p.t === "OBI") {
      pipeText = [
        "OBI",
        compactField(p.id, 16),
        compactField(p.e, 60),
        compactField(p.n, 36),
        compactField(p.s, 28),
        compactField(p.v, 24),
        compactField(p.d, 28)
      ].join("|");
    } else {
      pipeText = [
        "PRF",
        compactField(p.id, 18),
        compactField(p.e, 60),
        compactField(p.c, 32),
        compactField(p.s, 28),
        Number(p.tot || 0).toFixed(2),
        Number(p.sal || 0).toFixed(2)
      ].join("|");
    }
    return NEXORA_CONFIG.APP_PORTAL_URL + "?q=" + encodeURIComponent(pipeText);
  }

  function buildQrImageUrl(targetUrl) {
    return (
      "https://api.qrserver.com/v1/create-qr-code/?size=220x220&ecc=L&margin=4&data=" +
      encodeURIComponent(targetUrl)
    );
  }

  function buildQrFallbackUrl(targetUrl) {
    return (
      "https://quickchart.io/qr?size=220&ecLevel=L&margin=4&text=" +
      encodeURIComponent(targetUrl)
    );
  }

  function renderQrWidgetHtml(targetUrl, captionText) {
    const primarySrc = buildQrImageUrl(targetUrl);
    const backupSrc = buildQrFallbackUrl(targetUrl);
    return (
      '<div style="text-align:center;flex-shrink:0;">' +
        '<a href="' + escapeHtml(targetUrl) + '" target="_blank" rel="noopener noreferrer" title="Abrir enlace del código QR" style="display:inline-block;text-decoration:none;">' +
          '<img src="' + escapeHtml(primarySrc) + '" ' +
            'onerror="if(!this.dataset.fb){this.dataset.fb=1;this.src=\'' + escapeHtml(backupSrc) + '\';}" ' +
            'alt="Código QR escaneable" ' +
            'style="width:112px;height:112px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;padding:4px;display:block;" />' +
        '</a>' +
        '<a href="' + escapeHtml(targetUrl) + '" target="_blank" rel="noopener noreferrer" style="display:block;font-size:0.7rem;color:#1d4ed8;font-weight:700;margin-top:0.25rem;text-decoration:underline;">' +
          escapeHtml(captionText || "Abrir enlace QR") +
        '</a>' +
      '</div>'
    );
  }

  function renderPublicQrVerificationModal(rawQrParam) {
    const rawStr = String(rawQrParam || "").trim();
    const parts = rawStr.split("|");
    const kind = parts[0] || "";

    const existing = document.getElementById("nexora-public-qr-banner");
    if (existing) existing.remove();

    const host = document.getElementById("view-principal") || document.body;
    const card = document.createElement("div");
    card.id = "nexora-public-qr-banner";
    card.style.cssText =
      "max-width:720px;margin:1.25rem auto;padding:1.25rem 1.4rem;background:#ffffff;border:2px solid #1d4ed8;border-radius:14px;box-shadow:0 12px 30px rgba(15,23,42,0.14);color:#0f172a;";

    if (kind === "OBI") {
      card.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.75rem;">' +
          '<div>' +
            '<span class="pill-tag">Obituario Digital Verificado</span>' +
            '<h3 style="margin-top:0.35rem;font-size:1.25rem;color:#0f172a;">En memoria de ' + escapeHtml(parts[3] || "") + '</h3>' +
            (parts[2] ? '<p style="font-size:0.84rem;color:#1d4ed8;font-weight:700;">' + escapeHtml(parts[2]) + '</p>' : '') +
          '</div>' +
          '<button type="button" class="btn-back" onclick="document.getElementById(\'nexora-public-qr-banner\').remove()">Cerrar</button>' +
        '</div>' +
        '<div style="margin-top:0.75rem;padding:0.85rem;background:#f8fafc;border-radius:10px;border:1px solid #e2e8f0;font-size:0.9rem;line-height:1.55;">' +
          '<div><strong>Código:</strong> ' + escapeHtml(parts[1] || "—") + '</div>' +
          '<div><strong>Sala / Velación:</strong> ' + escapeHtml(parts[4] || "—") + ' (' + escapeHtml(parts[5] || "Por confirmar") + ')</div>' +
          '<div><strong>Destino final:</strong> ' + escapeHtml(parts[6] || "Por confirmar") + '</div>' +
        '</div>';
    } else if (kind === "PRF") {
      card.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.75rem;">' +
          '<div>' +
            '<span class="pill-tag">Proforma / Contratación Verificada</span>' +
            '<h3 style="margin-top:0.35rem;font-size:1.22rem;color:#0f172a;">Documento ' + escapeHtml(parts[1] || "") + '</h3>' +
            (parts[2] ? '<p style="font-size:0.84rem;color:#1d4ed8;font-weight:700;">' + escapeHtml(parts[2]) + '</p>' : '') +
          '</div>' +
          '<button type="button" class="btn-back" onclick="document.getElementById(\'nexora-public-qr-banner\').remove()">Cerrar</button>' +
        '</div>' +
        '<div style="margin-top:0.75rem;padding:0.85rem;background:#f8fafc;border-radius:10px;border:1px solid #e2e8f0;font-size:0.9rem;line-height:1.55;">' +
          '<div><strong>Familiar / Cliente:</strong> ' + escapeHtml(parts[3] || "—") + '</div>' +
          '<div><strong>Servicio contratado:</strong> ' + escapeHtml(parts[4] || "—") + '</div>' +
          '<div><strong>Total:</strong> <strong style="color:#1d4ed8;">$' + Number(parts[5] || 0).toFixed(2) + ' USD</strong> • <strong>Saldo pendiente:</strong> $' + Number(parts[6] || 0).toFixed(2) + ' USD</div>' +
        '</div>';
    } else {
      card.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.75rem;">' +
          '<div><span class="pill-tag">Verificación QR</span><h3 style="margin-top:0.35rem;font-size:1.15rem;">Documento verificado en ' + escapeHtml(NEXORA_CONFIG.APP_NAME) + '</h3></div>' +
          '<button type="button" class="btn-back" onclick="document.getElementById(\'nexora-public-qr-banner\').remove()">Cerrar</button>' +
        '</div>' +
        '<p style="font-size:0.9rem;color:#475569;margin-top:0.5rem;">Código escaneado correctamente.</p>';
    }

    host.insertBefore(card, host.firstChild);
  }

  function getEmpresaInitials(name) {
    const parts = String(name || "NS").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "NS";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function renderEmpresaBanner() {
    const host = document.getElementById("empresa-banner-container");
    if (!host || !currentDashboardState) return;
    const emp = ensureEmpresaDefaults(getWorkspaceData()).empresa;
    const info = currentDashboardState;
    const isExpired = info.estado === "vencida";

    const companyTitle = emp.razonSocial || info.clientName || "Empresa";

    const logoHtml = emp.logo
      ? '<img src="' +
        escapeHtml(emp.logo) +
        '" alt="Logo empresa" style="width:52px;height:52px;object-fit:contain;border-radius:50%;background:#ffffff;padding:4px;border:2px solid rgba(147,197,253,0.45);flex-shrink:0;" />'
      : '<div style="width:52px;height:52px;border-radius:50%;background:linear-gradient(135deg,#2563eb 0%,#1d4ed8 100%);color:#ffffff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1.1rem;letter-spacing:0.03em;flex-shrink:0;border:2px solid rgba(147,197,253,0.45);">' +
        escapeHtml(getEmpresaInitials(companyTitle)) +
        "</div>";

    const contactParts = [];
    if (emp.ruc) contactParts.push('RUC: <strong style="color:#f8fafc;">' + escapeHtml(emp.ruc) + "</strong>");
    else contactParts.push("RUC no registrado");
    if (emp.telefonos) contactParts.push("Tel: " + escapeHtml(emp.telefonos));
    if (emp.correo || info.email) contactParts.push(escapeHtml(emp.correo || info.email));
    if (emp.direccion) contactParts.push(escapeHtml(emp.direccion));

    const actionBtnLabel = isMiCuentaViewOpen ? "Regresar al módulo" : "Mi Cuenta";
    const actionBtnHandler = isMiCuentaViewOpen ? "nexoraCloseMiCuenta()" : "nexoraOpenMiCuenta()";

    host.style.width = "100%";
    host.style.boxSizing = "border-box";

    host.innerHTML =
      '<div style="width:100%;box-sizing:border-box;margin:0 0 0.95rem 0;">' +
        '<div style="width:100%;box-sizing:border-box;background:linear-gradient(120deg,#091426 0%,#0f223f 55%,#132a4e 100%);color:#f8fafc;border:1px solid rgba(148,163,184,0.28);border-radius:14px;padding:1rem 1.35rem;display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;overflow:hidden;box-shadow:0 8px 24px rgba(2,6,23,0.14);">' +
          '<div style="display:flex;align-items:center;gap:1rem;min-width:260px;flex:1 1 auto;">' +
            logoHtml +
            '<div style="line-height:1.3;min-width:0;">' +
              '<div style="font-size:1.28rem;font-weight:800;letter-spacing:0.02em;color:#ffffff;text-transform:uppercase;">' +
                escapeHtml(companyTitle) +
              "</div>" +
              '<div style="font-size:0.86rem;font-weight:500;color:#7dd3fc;margin-top:0.16rem;">' +
                contactParts.join(' <span style="color:#64748b;">|</span> ') +
              "</div>" +
              '<div style="display:flex;align-items:center;gap:0.55rem;flex-wrap:wrap;margin-top:0.4rem;font-size:0.78rem;color:#cbd5e1;">' +
                '<span style="font-weight:700;background:#1d4ed8;color:#ffffff;padding:0.15rem 0.6rem;border-radius:999px;">' +
                  escapeHtml(isExpired ? "Caducada" : info.plan) +
                "</span>" +
                '<span>Código: <strong style="color:#f8fafc;">' + escapeHtml(info.licenseCode) + "</strong></span>" +
                '<span>• Vence: <strong style="color:#f8fafc;">' + escapeHtml(formatDateShort(info.fechaVencimiento)) + "</strong></span>" +
              "</div>" +
            "</div>" +
          "</div>" +
          '<div style="display:flex;align-items:center;gap:0.5rem;flex-shrink:0;">' +
            '<button type="button" class="btn-back" style="padding:0.48rem 1rem;font-size:0.82rem;font-weight:700;background:#1e293b;color:#f8fafc;border-color:#64748b;border-radius:8px;white-space:nowrap;" onclick="' +
              actionBtnHandler +
            '">' +
              escapeHtml(actionBtnLabel) +
            "</button>" +
          "</div>" +
        "</div>" +
      "</div>";

    bindReturnToModuleButtons();
    collapseDuplicateSessionCardInsideDashboard();
  }

  window.nexoraOpenMiCuenta = function () {
    if (!currentDashboardState) return;
    isMiCuentaViewOpen = true;
    renderEmpresaBanner();

    document.querySelectorAll(".sidebar-mod-btn").forEach(function (btn) {
      btn.classList.remove("active");
    });

    const box = document.getElementById("module-workspace-box");
    if (!box) return;

    const emp = ensureEmpresaDefaults(getWorkspaceData()).empresa;
    miCuentaLogoDataUrl = emp.logo || "";

    const previewLogoHtml = miCuentaLogoDataUrl
      ? '<img id="micuenta-logo-preview" src="' + escapeHtml(miCuentaLogoDataUrl) + '" alt="Vista previa logo" style="width:68px;height:68px;object-fit:contain;border-radius:10px;border:1px solid #cbd5e1;background:#ffffff;padding:4px;" />'
      : '<div id="micuenta-logo-preview" style="width:68px;height:68px;border-radius:10px;border:1px dashed #94a3b8;background:#f8fafc;color:#475569;display:flex;align-items:center;justify-content:center;font-size:0.74rem;font-weight:700;">Sin logo</div>';

    box.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.75rem;">' +
        '<div>' +
          '<span class="pill-tag" style="margin-bottom:0.3rem;">Mi Cuenta</span>' +
          '<h3 style="font-size:1.25rem;font-weight:800;color:#0f172a;">Datos de Empresa y Cuenta</h3>' +
          '<p style="font-size:0.86rem;color:#475569;margin-top:0.15rem;">Actualiza razón social, RUC, teléfonos, correo, dirección o logo cuando lo requieras.</p>' +
        '</div>' +
        '<button type="button" class="btn-back" onclick="nexoraCloseMiCuenta()">Regresar al módulo</button>' +
      '</div>' +
      '<form onsubmit="nexoraSaveMiCuenta(event)">' +
        '<div class="workspace-grid-3">' +
          '<div class="form-group"><label>Razón social / Nombre comercial</label><input type="text" id="mc-razon" value="' + escapeHtml(emp.razonSocial) + '" required /></div>' +
          '<div class="form-group"><label>RUC</label><input type="text" id="mc-ruc" value="' + escapeHtml(emp.ruc) + '" placeholder="1790000000001" /></div>' +
          '<div class="form-group"><label>Teléfono(s)</label><input type="text" id="mc-telefonos" value="' + escapeHtml(emp.telefonos) + '" placeholder="099... / 02..." /></div>' +
        '</div>' +
        '<div class="workspace-grid-2">' +
          '<div class="form-group"><label>Correo de contacto</label><input type="email" id="mc-correo" value="' + escapeHtml(emp.correo) + '" /></div>' +
          '<div class="form-group"><label>Dirección</label><input type="text" id="mc-direccion" value="' + escapeHtml(emp.direccion) + '" placeholder="Ciudad, sector, calles" /></div>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:1rem;flex-wrap:wrap;margin-bottom:0.9rem;padding:0.65rem;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">' +
          previewLogoHtml +
          '<div style="flex:1;min-width:220px;">' +
            '<label style="display:block;font-size:0.82rem;font-weight:700;color:#334155;margin-bottom:0.3rem;">Logo de la empresa</label>' +
            '<input type="file" id="mc-logo-file" accept="image/*" />' +
            '<div style="margin-top:0.35rem;">' +
              '<button type="button" class="btn-back" style="padding:0.24rem 0.65rem;font-size:0.75rem;" onclick="nexoraClearMiCuentaLogo()">Quitar logo</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div id="mc-status" class="status-msg"></div>' +
        '<div style="display:flex;gap:0.6rem;flex-wrap:wrap;">' +
          '<button type="submit" class="btn-navy">Guardar Cambios de Empresa</button>' +
          '<button type="button" class="btn-back" onclick="nexoraCloseMiCuenta()">Regresar al módulo</button>' +
        '</div>' +
      '</form>';

    bindReturnToModuleButtons();

    const fileInput = document.getElementById("mc-logo-file");
    if (fileInput) {
      fileInput.addEventListener("change", function (ev) {
        const f = ev.target && ev.target.files && ev.target.files[0];
        readAndResizeLogoFile(f, 160, function (dataUrl) {
          miCuentaLogoDataUrl = dataUrl;
          const prev = document.getElementById("micuenta-logo-preview");
          if (prev && dataUrl) {
            prev.outerHTML = '<img id="micuenta-logo-preview" src="' + escapeHtml(dataUrl) + '" alt="Vista previa logo" style="width:68px;height:68px;object-fit:contain;border-radius:10px;border:1px solid #cbd5e1;background:#ffffff;padding:4px;" />';
          }
        });
      });
    }
  };

  window.nexoraClearMiCuentaLogo = function () {
    miCuentaLogoDataUrl = "";
    const prev = document.getElementById("micuenta-logo-preview");
    if (prev) {
      prev.outerHTML = '<div id="micuenta-logo-preview" style="width:68px;height:68px;border-radius:10px;border:1px dashed #94a3b8;background:#f8fafc;color:#475569;display:flex;align-items:center;justify-content:center;font-size:0.74rem;font-weight:700;">Sin logo</div>';
    }
  };

  window.nexoraCloseMiCuenta = function () {
    isMiCuentaViewOpen = false;
    renderEmpresaBanner();
    const targetMod = lastActiveModuleId || "proformas";
    window.nexoraSelectModule(targetMod);
  };

  window.nexoraSaveMiCuenta = async function (event) {
    event.preventDefault();
    const data = ensureEmpresaDefaults(getWorkspaceData());
    data.empresa = {
      razonSocial: String(document.getElementById("mc-razon")?.value || "").trim(),
      ruc: String(document.getElementById("mc-ruc")?.value || "").trim(),
      telefonos: String(document.getElementById("mc-telefonos")?.value || "").trim(),
      correo: String(document.getElementById("mc-correo")?.value || "").trim(),
      direccion: String(document.getElementById("mc-direccion")?.value || "").trim(),
      logo: miCuentaLogoDataUrl || ""
    };
    if (currentDashboardState && data.empresa.razonSocial) {
      currentDashboardState.clientName = data.empresa.razonSocial;
      const welcomeEl = document.getElementById("user-welcome-text");
      if (welcomeEl) {
        welcomeEl.textContent = "Sesión de " + currentDashboardState.clientName + " (" + currentDashboardState.email + ")";
      }
    }
    await saveWorkspaceData(data);
    renderEmpresaBanner();
    showStatusMessage("mc-status", "Datos de la empresa guardados y sincronizados en el banner, proformas y reportes.", "success");
  };

  function buildEmpresaSummaryLine(emp) {
    const e = emp || createEmptyEmpresaInfo();
    const parts = [];
    if (e.razonSocial) parts.push(e.razonSocial);
    if (e.ruc) parts.push("RUC: " + e.ruc);
    if (e.telefonos) parts.push("Tel: " + e.telefonos);
    if (e.correo) parts.push(e.correo);
    if (e.direccion) parts.push(e.direccion);
    return parts.join(" • ");
  }

  function descontarSaldoInventarioPorSku(data, skuRaw, cantidadRaw) {
    const sku = String(skuRaw || "").trim().toUpperCase();
    const cant = Math.max(1, Math.floor(Number(cantidadRaw || 1)));
    if (!sku || !data || !Array.isArray(data.inventario)) {
      return { descontado: false, sku: sku, cantidad: 0, saldoRestante: null, sinStock: false };
    }
    const idx = data.inventario.findIndex(function (item) {
      return String(item.sku || "").trim().toUpperCase() === sku;
    });
    if (idx < 0) {
      return { descontado: false, sku: sku, cantidad: 0, saldoRestante: null, sinStock: false };
    }
    const actual = Math.max(0, Math.floor(Number(data.inventario[idx].stock || 0)));
    if (actual <= 0) {
      return { descontado: false, sku: sku, cantidad: 0, saldoRestante: 0, sinStock: true };
    }
    const aplicado = Math.min(actual, cant);
    const nuevoSaldo = Math.max(0, actual - aplicado);
    data.inventario[idx].stock = nuevoSaldo;
    return {
      descontado: aplicado > 0,
      sku: sku,
      cantidad: aplicado,
      saldoRestante: nuevoSaldo,
      sinStock: false
    };
  }

  function getKnownSedesList(wData) {
    const set = new Set(["Matriz", "Sucursal Norte", "Sucursal Sur"]);
    (wData.inventario || []).forEach(function (i) {
      if (i && i.sede) set.add(String(i.sede).trim());
    });
    (wData.transferencias || []).forEach(function (t) {
      if (t && t.origen) set.add(String(t.origen).trim());
      if (t && t.destino) set.add(String(t.destino).trim());
    });
    return Array.from(set).filter(Boolean);
  }

  async function blockInactiveOrExpiredSession(email, reasonMessage) {
    await clearActiveSystemSession(true);
    window.nexoraGoView("view-login");

    const loginEmail = document.getElementById("login-correo");
    const loginPass = document.getElementById("login-password");
    if (loginEmail && email) loginEmail.value = email;
    if (loginPass) loginPass.value = "";

    showStatusMessage(
      "login-status",
      reasonMessage || "Tu período de prueba o licencia ha vencido o está inactiva. Contacta por WhatsApp para activar un plan.",
      "error"
    );
  }

  window.nexoraGoView = function (viewId, options) {
    const opts = options || {};
    const targetId = document.getElementById(viewId) ? viewId : "view-principal";

    document.querySelectorAll(".view-section").forEach(function (section) {
      const isActive = section.id === targetId;
      section.style.display = isActive ? "block" : "none";
      section.classList.toggle("active", isActive);
    });

    hideInternalDuplicateLogoutButtons();
    bindReturnToModuleButtons();
    injectOnboardingEmpresaFields();

    if (opts.planName) {
      selectPlanOption(opts.planName);
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.nexoraGoMain = async function () {
    if (activeSystemUser || currentDashboardState) {
      window.nexoraGoView("view-dashboard");
      return;
    }
    if (window.location.search || window.location.hash) {
      window.history.replaceState({}, "", window.location.pathname);
    }
    window.nexoraGoView("view-principal");
  };

  window.nexoraGoSection = async function (sectionId) {
    window.nexoraGoView("view-principal");
    setTimeout(function () {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 30);
  };

  window.nexoraOpenLoginView = async function () {
    clearStatusMessage("login-status");
    const emailInput = document.getElementById("login-correo");
    const passInput = document.getElementById("login-password");
    if (emailInput) emailInput.value = "";
    if (passInput) passInput.value = "";
    window.nexoraGoView("view-login");
    setTimeout(function () {
      if (emailInput) emailInput.focus();
    }, 50);
  };

  window.nexoraBuyWhatsApp = async function (event) {
    if (event) event.preventDefault();
    clearStatusMessage("compra-status");

    const planSelect = document.getElementById("plan-select");
    const modalitySelect = document.getElementById("compra-modalidad");
    const nameInput = document.getElementById("compra-nombre");
    const emailInput = document.getElementById("compra-correo");

    const selectedOpt =
      planSelect && planSelect.selectedIndex >= 0
        ? planSelect.options[planSelect.selectedIndex]
        : null;

    const plan = planSelect ? String(planSelect.value || "Plan Esencial").trim() : "Plan Esencial";
    const precio = selectedOpt ? Number(selectedOpt.dataset.precio || 39) : 39;
    const modalidad = modalitySelect
      ? String(modalitySelect.value || "Transferencia bancaria local (Ecuador)").trim()
      : "Transferencia bancaria local (Ecuador)";
    const isInternational = modalidad.toLowerCase().includes("internacional");
    const nombre = nameInput ? String(nameInput.value || "").trim() : "";
    const correo = emailInput ? normalizeEmail(emailInput.value) : "";

    if (!nombre) {
      showStatusMessage("compra-status", "Ingresa tu nombre completo o el nombre de tu empresa.", "error");
      if (nameInput) nameInput.focus();
      return;
    }
    if (!isValidEmail(correo)) {
      showStatusMessage("compra-status", "Ingresa un correo electrónico válido.", "error");
      if (emailInput) emailInput.focus();
      return;
    }

    const codigo = generateLicenseCode("NXR");
    showStatusMessage("compra-status", "Generando solicitud " + codigo + " y abriendo WhatsApp...", "warning");

    const sb = getSupabaseClient();
    if (sb) {
      try {
        await sb.rpc("nexora_registrar_solicitud_transferencia", {
          p_codigo: codigo,
          p_plan: plan,
          p_monto_usd: precio,
          p_nombre_comprador: nombre,
          p_correo_comprador: correo,
          p_modalidad_pago: isInternational
            ? "transferencia_internacional"
            : "transferencia_local_ec"
        });
      } catch (err) {
        console.warn("No se pudo registrar la solicitud en Supabase:", err);
      }
    }

    try {
      localStorage.setItem(
        NEXORA_CONFIG.PENDING_LICENSE_KEY,
        JSON.stringify({
          codigo: codigo,
          correo: correo,
          plan: plan,
          modalidad: modalidad,
          fecha: new Date().toISOString()
        })
      );
    } catch (_) {}

    const regEmail = document.getElementById("reg-correo");
    const regCode = document.getElementById("reg-codigo");
    if (regEmail && !regEmail.value) regEmail.value = correo;
    if (regCode && !regCode.value) regCode.value = codigo;

    const lines = [
      "Hola, deseo comprar una licencia de *" + NEXORA_CONFIG.APP_NAME + "*.",
      "• *Plan seleccionado:* " + plan + " ($" + precio.toFixed(2) + " USD / mes)",
      "• *Modalidad de transferencia:* " + modalidad,
      "• *Titular / Empresa:* " + nombre,
      "• *Correo de activación:* " + correo,
      "• *Código de solicitud:* " + codigo,
      "",
      "Por favor envíame los datos de cuenta bancaria para realizar la transferencia y enviarte el comprobante."
    ];

    openWhatsAppAdmin(lines.join("\n"));
    showStatusMessage(
      "compra-status",
      "Solicitud " + codigo + " generada. Envía tu comprobante por WhatsApp; al aprobar el pago recibirás tu código por correo.",
      "success"
    );
  };

  window.nexoraDemo = async function (event) {
    if (event) event.preventDefault();
    clearStatusMessage("demo-status");

    const sb = getSupabaseClient();
    if (!sb) {
      showStatusMessage("demo-status", "No se pudo conectar con Supabase. Recarga la página.", "error");
      return;
    }

    const orgInput = document.getElementById("demo-organizacion");
    const emailInput = document.getElementById("demo-correo");
    const passInput = document.getElementById("demo-password");
    const submitBtn = document.getElementById("btn-submit-demo");

    const org = orgInput ? String(orgInput.value || "").trim() : "";
    const email = emailInput ? normalizeEmail(emailInput.value) : "";
    const password = String(passInput ? passInput.value || "" : "");
    const ruc = String(document.getElementById("demo-ruc")?.value || "").trim();
    const telefonos = String(document.getElementById("demo-telefonos")?.value || "").trim();
    const direccion = String(document.getElementById("demo-direccion")?.value || "").trim();
    const logo = pendingLogoDataUrl || "";

    if (!org) {
      showStatusMessage("demo-status", "El nombre de la funeraria o empresa es obligatorio.", "error");
      if (orgInput) orgInput.focus();
      return;
    }
    if (!isValidEmail(email)) {
      showStatusMessage("demo-status", "El correo electrónico es obligatorio y debe ser válido.", "error");
      if (emailInput) emailInput.focus();
      return;
    }
    if (isAdminEmail(email)) {
      showStatusMessage("demo-status", "Este correo pertenece a la administración del sistema.", "error");
      return;
    }

    const dupLocalMsg = hasLocalAccountWithEmailOrCompany(email, org);
    if (dupLocalMsg) {
      showStatusMessage("demo-status", dupLocalMsg + " Usa otro nombre de empresa o correo electrónico.", "error");
      return;
    }

    const pwdError = validatePassword(password, email);
    if (pwdError) {
      showStatusMessage("demo-status", pwdError, "error");
      return;
    }

    if (submitBtn) submitBtn.disabled = true;
    showStatusMessage("demo-status", "Creando cuenta demo completa (3 días, 8 módulos activos)...", "warning");

    try {
      await sb.auth.signOut();
      const demoCode = generateLicenseCode("DEMO");

      const rpcRes = await sb.rpc("nexora_crear_demo_3dias", {
        p_organizacion: org,
        p_correo: email,
        p_codigo: demoCode
      });

      if (rpcRes.error || !rpcRes.data || rpcRes.data.ok !== true) {
        showStatusMessage(
          "demo-status",
          (rpcRes.data && rpcRes.data.mensaje) ||
            (rpcRes.error && rpcRes.error.message) ||
            "Este nombre de empresa o correo ya está registrado.",
          "error"
        );
        return;
      }

      const finalCode = rpcRes.data.codigo || demoCode;
      const finalPlan = "Demo Completa (3 Días)";
      const finalExpire = rpcRes.data.fecha_vencimiento || new Date(Date.now() + 72 * 3600 * 1000).toISOString();

      const sign = await sb.auth.signUp({
        email: email,
        password: password,
        options: {
          data: {
            nombre_cliente: org,
            plan: finalPlan,
            codigo_licencia: finalCode
          }
        }
      });

      if (sign.error) {
        if (String(sign.error.message || "").toLowerCase().includes("already registered")) {
          showStatusMessage(
            "demo-status",
            "Este correo electrónico ya tiene una cuenta creada. Inicia sesión en 'Ingresar al sistema'.",
            "error"
          );
          return;
        }
        showStatusMessage("demo-status", "No se pudo crear la cuenta demo: " + sign.error.message, "error");
        return;
      }

      const initialWorkspace = createEmptyWorkspace();
      initialWorkspace.empresa = {
        razonSocial: org,
        ruc: ruc,
        telefonos: telefonos,
        direccion: direccion,
        correo: email,
        logo: logo
      };
      pendingLogoDataUrl = "";
      writeLocalWorkspace(email, initialWorkspace);

      let activeUser = sign.data?.user || null;
      if (!sign.data?.session) {
        const loginNow = await sb.auth.signInWithPassword({ email: email, password: password });
        if (loginNow.data?.user) {
          activeUser = loginNow.data.user;
        }
      }

      if (activeUser && (sign.data?.session || (await sb.auth.getSession())?.data?.session)) {
        savePersistedSession(activeUser);
        updateHeaderSessionButton(activeUser);
        await pushWorkspaceToCloud(email, initialWorkspace);
        await handleAuthenticatedUser(activeUser);
      } else {
        const loginEmail = document.getElementById("login-correo");
        if (loginEmail) loginEmail.value = email;
        window.nexoraGoView("view-login");
        showStatusMessage(
          "login-status",
          "Cuenta demo creada para " + org + " (" + finalCode + " — vence " + formatDateShort(finalExpire) + "). Inicia sesión para probar los 8 módulos.",
          "success"
        );
      }
    } catch (err) {
      console.error("Error creando cuenta demo:", err);
      showStatusMessage("demo-status", "Error de conexión al crear la cuenta demo.", "error");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  };

  window.nexoraRegisterLicense = async function (event) {
    if (event) event.preventDefault();
    clearStatusMessage("registro-status");

    const sb = getSupabaseClient();
    if (!sb) {
      showStatusMessage("registro-status", "No se pudo conectar con Supabase. Recarga la página.", "error");
      return;
    }

    const email = normalizeEmail(document.getElementById("reg-correo")?.value);
    const code = normalizeLicenseCode(document.getElementById("reg-codigo")?.value);
    const password = String(document.getElementById("reg-password")?.value || "");
    const ruc = String(document.getElementById("reg-ruc")?.value || "").trim();
    const telefonos = String(document.getElementById("reg-telefonos")?.value || "").trim();
    const direccion = String(document.getElementById("reg-direccion")?.value || "").trim();
    const logo = pendingLogoDataUrl || "";

    if (!isValidEmail(email)) {
      showStatusMessage("registro-status", "Ingresa un correo electrónico válido.", "error");
      return;
    }
    if (!code || code.length < 5) {
      showStatusMessage("registro-status", "Ingresa un código de licencia válido.", "error");
      return;
    }
    const pwdError = validatePassword(password, email);
    if (pwdError) {
      showStatusMessage("registro-status", pwdError, "error");
      return;
    }

    showStatusMessage("registro-status", "Validando código de licencia...", "warning");

    try {
      const res = await sb.rpc("nexora_validar_licencia_organizacion", {
        p_correo: email,
        p_codigo: code
      });

      if (res.error || !res.data || res.data.ok !== true) {
        showStatusMessage(
          "registro-status",
          (res.data && res.data.mensaje) ||
            (res.error && res.error.message) ||
            "Licencia aún no aprobada o datos incorrectos.",
          "error"
        );
        return;
      }

      const orgName = String(res.data.nombre_comprador || "").trim();
      const sign = await sb.auth.signUp({
        email: email,
        password: password,
        options: {
          data: {
            nombre_cliente: orgName,
            plan: res.data.plan || "Plan Esencial",
            codigo_licencia: code
          }
        }
      });

      if (sign.error) {
        if (String(sign.error.message || "").toLowerCase().includes("already registered")) {
          showStatusMessage(
            "registro-status",
            "Este correo ya tiene una cuenta registrada. Inicia sesión con tu clave actual.",
            "error"
          );
          return;
        }
        showStatusMessage("registro-status", "No se pudo crear la cuenta: " + sign.error.message, "error");
        return;
      }

      const initialWorkspace = createEmptyWorkspace();
      initialWorkspace.empresa = {
        razonSocial: orgName,
        ruc: ruc,
        telefonos: telefonos,
        direccion: direccion,
        correo: email,
        logo: logo
      };
      pendingLogoDataUrl = "";
      writeLocalWorkspace(email, initialWorkspace);

      await sb.rpc("nexora_marcar_licencia_usada", {
        p_codigo: code,
        p_organizacion_id: res.data.organizacion_id || null
      });

      try {
        localStorage.removeItem(NEXORA_CONFIG.PENDING_LICENSE_KEY);
      } catch (_) {}

      const loginEmail = document.getElementById("login-correo");
      if (loginEmail) loginEmail.value = email;

      window.nexoraGoView("view-login");
      showStatusMessage(
        "login-status",
        "Cuenta creada correctamente para " + email + ". Inicia sesión ahora.",
        "success"
      );
    } catch (err) {
      console.error("Error validando licencia:", err);
      showStatusMessage("registro-status", "Error inesperado al validar la licencia.", "error");
    }
  };

  window.nexoraForgotPassword = async function () {
    clearStatusMessage("login-status");
    const sb = getSupabaseClient();
    if (!sb) {
      showStatusMessage("login-status", "Supabase no disponible. Recarga la página.", "error");
      return;
    }

    const emailInput = document.getElementById("login-correo");
    const email = normalizeEmail(emailInput?.value);

    if (!isValidEmail(email)) {
      showStatusMessage(
        "login-status",
        "Escribe primero tu correo electrónico arriba y luego pulsa ¿Olvidaste tu contraseña?",
        "error"
      );
      return;
    }

    showStatusMessage("login-status", "Enviando correo de recuperación a " + email + "...", "warning");

    try {
      const res = await sb.auth.resetPasswordForEmail(email, {
        redirectTo: NEXORA_CONFIG.APP_PORTAL_URL
      });
      if (res.error) {
        showStatusMessage("login-status", "No se pudo enviar el correo: " + res.error.message, "error");
        return;
      }
      showStatusMessage(
        "login-status",
        "Correo de recuperación enviado a " + email + ". Revisa tu bandeja de entrada o Spam.",
        "success"
      );
    } catch (err) {
      console.error("Error enviando recuperación:", err);
      showStatusMessage("login-status", "Error de red al solicitar recuperación.", "error");
    }
  };

  window.nexoraSaveRecoveredPassword = async function (event) {
    if (event) event.preventDefault();
    clearStatusMessage("reset-status");

    const sb = getSupabaseClient();
    if (!sb) return;

    const pass1 = String(document.getElementById("reset-new-password")?.value || "").trim();
    const pass2 = String(document.getElementById("reset-confirm-password")?.value || "").trim();

    const pwdError = validatePassword(pass1, "");
    if (pwdError) {
      showStatusMessage("reset-status", pwdError, "error");
      return;
    }
    if (pass1 !== pass2) {
      showStatusMessage("reset-status", "Las dos contraseñas no coinciden.", "error");
      return;
    }

    showStatusMessage("reset-status", "Guardando nueva contraseña...", "warning");

    try {
      const res = await sb.auth.updateUser({ password: pass1 });
      if (res.error || !res.data?.user) {
        showStatusMessage(
          "reset-status",
          "Error al guardar la contraseña: " + ((res.error && res.error.message) || "Sesión expirada"),
          "error"
        );
        return;
      }
      document.getElementById("reset-new-password").value = "";
      document.getElementById("reset-confirm-password").value = "";
      savePersistedSession(res.data.user);
      updateHeaderSessionButton(res.data.user);
      await handleAuthenticatedUser(res.data.user);
    } catch (err) {
      console.error("Error actualizando contraseña:", err);
      showStatusMessage("reset-status", "Error inesperado al guardar contraseña.", "error");
    }
  };

  async function handleAuthenticatedUser(user) {
    if (!user) return;
    const sb = getSupabaseClient();
    savePersistedSession(user);

    if (isAdminEmail(user.email)) {
      activeSystemUser = user;
      updateHeaderSessionButton(user);
      await window.nexoraOpenAdminPanel();
      return;
    }

    const saasTestAdmin = isSaasTestAdminEmail(user.email);
    const meta = user.user_metadata || {};

    let licStatus = {
      ok: true,
      plan: saasTestAdmin ? "Plan Corporativo" : (meta.plan || "Demo Completa (3 Días)"),
      codigo: saasTestAdmin ? "NXR-FULL-ACCESS" : (meta.codigo_licencia || "Verificada"),
      estado: "activa",
      fecha_vencimiento: null,
      dias_restantes: null,
      alerta_3dias: false
    };

    if (sb && !saasTestAdmin) {
      try {
        const rpcLic = await sb.rpc("nexora_estado_licencia_cliente", {
          p_correo: user.email
        });
        if (!rpcLic.error && rpcLic.data) {
          licStatus = rpcLic.data;
        }
      } catch (e) {
        console.warn("No se pudo verificar estado de licencia:", e);
      }
    }

    const estadoLic = String(licStatus.estado || "").toLowerCase();
    const isExpiredByDate =
      Boolean(licStatus.fecha_vencimiento) &&
      new Date(licStatus.fecha_vencimiento).getTime() <= Date.now();

    if (!saasTestAdmin && (licStatus.ok === false || estadoLic === "vencida" || estadoLic === "inactiva" || isExpiredByDate)) {
      await blockInactiveOrExpiredSession(
        user.email,
        "Tu demo o licencia para " + user.email + " se encuentra vencida o inactiva. Comunícate por WhatsApp para activar un plan."
      );
      return;
    }

    activeSystemUser = user;
    updateHeaderSessionButton(user);
    await syncWorkspaceFromCloud(user.email);

    const wsEmpresa = ensureEmpresaDefaults(getWorkspaceData()).empresa;
    const displayCompanyName =
      wsEmpresa.razonSocial ||
      (saasTestAdmin ? "Cuenta Operativa Completa" : (meta.nombre_cliente || user.email));

    renderClientDashboard({
      email: user.email,
      clientName: displayCompanyName,
      plan: saasTestAdmin ? "Plan Corporativo" : (licStatus.plan || meta.plan || "Demo Completa (3 Días)"),
      licenseCode: saasTestAdmin ? "NXR-FULL-ACCESS" : (licStatus.codigo || meta.codigo_licencia || "Verificada"),
      estado: licStatus.estado || "activa",
      fechaVencimiento: licStatus.fecha_vencimiento || null,
      diasRestantes: licStatus.dias_restantes,
      alerta3Dias: Boolean(licStatus.alerta_3dias)
    });
  }

  function calcularDesgloseActual() {
    const srv = document.getElementById("prof-servicio")?.value || "Inhumación Integral";
    const sala = document.getElementById("prof-sala")?.value || "Sin Sala (Solo Traslado / Cremación)";
    const cofre = document.getElementById("prof-cofre")?.value || "Cofre Básico Madera";
    const traslado = document.getElementById("prof-traslado")?.value || "Traslado Urbano Local";
    const adicional = document.getElementById("prof-adicional")?.value || "Sin Adicionales";
    const extraRaw = Number(document.getElementById("prof-extra")?.value || 0);
    const abonoRaw = Number(document.getElementById("prof-abono")?.value || 0);

    const pExtra = roundMoney(Math.max(0, Number.isFinite(extraRaw) ? extraRaw : 0));
    const pSrv = roundMoney(CATALOGO_CONTRATACION.servicios[srv] || 0);
    const pSala = roundMoney(CATALOGO_CONTRATACION.salas[sala] || 0);
    const pCofre = roundMoney(CATALOGO_CONTRATACION.cofres[cofre] || 0);
    const pTras = roundMoney(CATALOGO_CONTRATACION.traslados[traslado] || 0);
    const pAdi = roundMoney(CATALOGO_CONTRATACION.adicionales[adicional] || 0);

    const subtotal = roundMoney(pSrv + pSala + pCofre + pTras + pAdi + pExtra);
    const iva = roundMoney(subtotal * IVA_RATE);
    const total = roundMoney(subtotal + iva);
    const abono = roundMoney(Math.min(total, Math.max(0, Number.isFinite(abonoRaw) ? abonoRaw : 0)));
    const saldoPendiente = roundMoney(Math.max(0, total - abono));

    return { srv, pSrv, sala, pSala, cofre, pCofre, traslado, pTras, adicional, pAdi, pExtra, subtotal, iva, total, abono, saldoPendiente };
  }

  window.nexoraRefreshDesglose = function () {
    const box = document.getElementById("prof-desglose-box");
    if (!box) return;
    const d = calcularDesgloseActual();
    const emp = ensureEmpresaDefaults(getWorkspaceData()).empresa;
    const docRef = String(document.getElementById("prof-doc-ref")?.value || "").trim();

    const empHeaderHtml =
      '<div style="margin-bottom:0.65rem;padding-bottom:0.55rem;border-bottom:1px solid rgba(148,163,184,0.25);">' +
        '<div style="font-size:0.92rem;font-weight:800;color:#93c5fd;">' + escapeHtml(emp.razonSocial || NEXORA_CONFIG.APP_NAME) + '</div>' +
        '<div style="font-size:0.78rem;color:#cbd5e1;">' +
          (emp.ruc ? 'RUC: <strong>' + escapeHtml(emp.ruc) + '</strong> • ' : '') +
          (emp.telefonos ? 'Tel: ' + escapeHtml(emp.telefonos) + ' • ' : '') +
          (emp.correo ? emp.correo : '') +
        '</div>' +
        (emp.direccion ? '<div style="font-size:0.76rem;color:#94a3b8;">Dirección: ' + escapeHtml(emp.direccion) + '</div>' : '') +
        (docRef ? '<div style="font-size:0.78rem;color:#fde68a;margin-top:0.2rem;">Documento / Factura / Proforma Ref.: <strong>' + escapeHtml(docRef) + '</strong></div>' : '') +
      '</div>';

    box.innerHTML =
      '<div class="saved-list-item" style="margin-bottom:0.9rem;background:#0b1f3d;color:#f8fafc;border-color:rgba(148,163,184,0.28);">' +
        empHeaderHtml +
        '<div style="font-weight:800;margin-bottom:0.45rem;color:#ffffff;">Desglose financiero y saldo de contratación</div>' +
        '<div style="display:flex;justify-content:space-between;font-size:0.82rem;color:#cbd5e1;"><span>Servicio (' + escapeHtml(d.srv) + ')</span><span>$' + d.pSrv.toFixed(2) + '</span></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:0.82rem;color:#cbd5e1;"><span>Sala (' + escapeHtml(d.sala) + ')</span><span>$' + d.pSala.toFixed(2) + '</span></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:0.82rem;color:#cbd5e1;"><span>Cofre / Urna (' + escapeHtml(d.cofre) + ')</span><span>$' + d.pCofre.toFixed(2) + '</span></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:0.82rem;color:#cbd5e1;"><span>Traslado (' + escapeHtml(d.traslado) + ')</span><span>$' + d.pTras.toFixed(2) + '</span></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:0.82rem;color:#cbd5e1;"><span>Adicionales (' + escapeHtml(d.adicional) + ')</span><span>$' + d.pAdi.toFixed(2) + '</span></div>' +
        (d.pExtra > 0
          ? '<div style="display:flex;justify-content:space-between;font-size:0.82rem;color:#cbd5e1;"><span>Otros rubros / trámites</span><span>$' + d.pExtra.toFixed(2) + '</span></div>'
          : '') +
        '<div style="display:flex;justify-content:space-between;font-size:0.85rem;color:#ffffff;margin-top:0.4rem;padding-top:0.4rem;border-top:1px solid rgba(148,163,184,0.22);"><span>Subtotal</span><strong>$' + d.subtotal.toFixed(2) + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:0.84rem;color:#cbd5e1;"><span>IVA (15%)</span><strong>$' + d.iva.toFixed(2) + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:0.98rem;color:#93c5fd;margin-top:0.35rem;padding-top:0.35rem;border-top:1px solid rgba(148,163,184,0.22);"><span>Total del servicio</span><strong>$' + d.total.toFixed(2) + ' USD</strong></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:0.84rem;color:#86efac;"><span>Abono / anticipo recibido</span><strong>-$' + d.abono.toFixed(2) + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:0.94rem;color:' + (d.saldoPendiente > 0 ? '#fde68a' : '#86efac') + ';"><span>Saldo pendiente por cobrar</span><strong>$' + d.saldoPendiente.toFixed(2) + ' USD</strong></div>' +
      '</div>';
  };

  window.nexoraRefreshFacturaPreview = function () {
    const box = document.getElementById("fac-preview-box");
    if (!box) return;
    const rawSub = Number(document.getElementById("fac-subtotal")?.value);
    const rawGas = Number(document.getElementById("fac-gasto")?.value);
    const abonoStr = String(document.getElementById("fac-abono")?.value ?? "").trim();
    const rawAbo = Number(abonoStr);

    const subtotal = roundMoney(Math.max(0, Number.isFinite(rawSub) ? rawSub : 0));
    const gasto = roundMoney(Math.max(0, Number.isFinite(rawGas) ? rawGas : 0));
    const iva = roundMoney(subtotal * IVA_RATE);
    const total = roundMoney(subtotal + iva);
    const abonoEfectivo = abonoStr === ""
      ? total
      : roundMoney(Math.min(total, Math.max(0, Number.isFinite(rawAbo) ? rawAbo : 0)));
    const saldo = roundMoney(Math.max(0, total - abonoEfectivo));
    const margenNeto = roundMoney(subtotal - gasto);
    const margenPct = subtotal > 0 ? roundMoney((margenNeto / subtotal) * 100) : 0;

    box.innerHTML =
      '<div class="saved-list-item" style="margin-bottom:0.9rem;background:#0b1f3d;color:#f8fafc;border-color:rgba(148,163,184,0.28);">' +
        '<div style="font-weight:800;margin-bottom:0.4rem;color:#ffffff;">Cálculo automático del comprobante</div>' +
        '<div style="display:flex;justify-content:space-between;font-size:0.83rem;color:#cbd5e1;"><span>Subtotal servicio</span><strong>$' + subtotal.toFixed(2) + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:0.83rem;color:#cbd5e1;"><span>IVA (15%)</span><strong>$' + iva.toFixed(2) + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:0.9rem;color:#93c5fd;"><span>Total facturado</span><strong>$' + total.toFixed(2) + ' USD</strong></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:0.83rem;color:#86efac;"><span>Monto cobrado / abonado</span><strong>$' + abonoEfectivo.toFixed(2) + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:0.83rem;color:#fde68a;margin-bottom:0.35rem;"><span>Saldo por cobrar</span><strong>$' + saldo.toFixed(2) + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:0.83rem;color:#cbd5e1;padding-top:0.35rem;border-top:1px solid rgba(148,163,184,0.22);"><span>Costos / gastos operativos</span><strong>-$' + gasto.toFixed(2) + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:0.92rem;color:' + (margenNeto >= 0 ? '#86efac' : '#fca5a5') + ';"><span>Ganancia neta (' + margenPct.toFixed(1) + '%)</span><strong>$' + margenNeto.toFixed(2) + ' USD</strong></div>' +
      '</div>';
  };

  window.nexoraSaveProforma = async function (event) {
    event.preventDefault();
    const cliente = String(document.getElementById("prof-cliente")?.value || "").trim();
    if (!cliente) return;
    const d = calcularDesgloseActual();
    const skuVinculado = String(document.getElementById("prof-sku")?.value || "").trim().toUpperCase();
    const docRef = String(document.getElementById("prof-doc-ref")?.value || "").trim();
    const velacionHora = String(document.getElementById("prof-velacion")?.value || "Por confirmar").trim();
    const data = ensureEmpresaDefaults(getWorkspaceData());
    const empresaSnapshot = Object.assign({}, data.empresa);

    const invRes = skuVinculado
      ? descontarSaldoInventarioPorSku(data, skuVinculado, 1)
      : { descontado: false, sinStock: false };

    const generatedId = "PRF-" + Math.floor(1000 + Math.random() * 9000);
    data.proformas.unshift({
      id: generatedId,
      numeroDocumento: docRef || generatedId,
      empresa: empresaSnapshot,
      cliente: cliente,
      fallecido: String(document.getElementById("prof-fallecido")?.value || "").trim(),
      identificacion: String(document.getElementById("prof-identificacion")?.value || "").trim(),
      telefono: String(document.getElementById("prof-telefono")?.value || "").trim(),
      correo: String(document.getElementById("prof-correo")?.value || "").trim(),
      servicio: d.srv,
      sala: d.sala,
      cofre: d.cofre,
      skuVinculado: skuVinculado,
      stockDescontado: Boolean(invRes.descontado),
      stockSinSaldo: Boolean(invRes.sinStock),
      traslado: d.traslado,
      adicional: d.adicional,
      extraMonto: d.pExtra,
      velacionHora: velacionHora,
      subtotal: d.subtotal,
      iva: d.iva,
      total: d.total,
      abono: d.abono,
      saldoPendiente: d.saldoPendiente,
      estado: d.saldoPendiente > 0 ? "Abono / Saldo Pendiente" : "Pagado / Contratado",
      fecha: new Date().toLocaleDateString("es-EC")
    });

    syncSalaFromRelatedModule(data, d.sala, cliente, velacionHora, "Ocupada");

    await saveWorkspaceData(data);
    window.nexoraSelectModule("proformas");
  };

  window.nexoraProformaToExpediente = function (proformaId) {
    window.nexoraSelectModule("expedientes");
    setTimeout(function () {
      const picker = document.getElementById("exp-from-proforma");
      if (picker) picker.value = proformaId;
      window.nexoraFillExpedienteFromProforma(proformaId);
    }, 20);
  };

  window.nexoraProformaToFactura = function (proformaId) {
    window.nexoraSelectModule("facturacion");
    setTimeout(function () {
      const picker = document.getElementById("fac-from-proforma");
      if (picker) picker.value = proformaId;
      window.nexoraFillFacturaFromProforma(proformaId);
    }, 20);
  };

  window.nexoraSendProformaWhatsApp = async function (proformaId) {
    const wData = getWorkspaceData();
    const idx = wData.proformas.findIndex(function (x) { return x.id === proformaId; });
    if (idx < 0) return;
    const p = wData.proformas[idx];

    let clientPhone = String(p.telefono || "").trim();
    if (!clientPhone) {
      const entered = window.prompt(
        "Esta proforma no tiene un número de WhatsApp registrado para " + p.cliente + ".\nIngresa el número celular del cliente (ej: 0991234567):",
        ""
      );
      if (!entered || !String(entered).trim()) return;
      clientPhone = String(entered).trim();
      wData.proformas[idx].telefono = clientPhone;
      await saveWorkspaceData(wData);
      window.nexoraSelectModule("proformas");
    }

    const emp = p.empresa || wData.empresa || createEmptyEmpresaInfo();
    const docLabel = p.numeroDocumento || p.id;
    const qrLink = buildQrShareLink({
      t: "PRF",
      id: docLabel,
      e: emp.razonSocial || NEXORA_CONFIG.APP_NAME,
      r: emp.ruc || "",
      c: p.cliente,
      fa: p.fallecido || "",
      s: p.servicio,
      sa: p.sala,
      tot: Number(p.total || 0),
      sal: Number(p.saldoPendiente || 0),
      fe: p.fecha || ""
    });

    const msg = [
      "*PROFORMA / CONTRATO — " + (emp.razonSocial || NEXORA_CONFIG.APP_NAME).toUpperCase() + " (" + docLabel + ")*",
      emp.ruc ? "• *RUC:* " + emp.ruc : "",
      emp.telefonos ? "• *Teléfonos empresa:* " + emp.telefonos : "",
      emp.correo ? "• *Correo empresa:* " + emp.correo : "",
      emp.direccion ? "• *Dirección empresa:* " + emp.direccion : "",
      "--------------------------------",
      "• *Familiar / Cliente:* " + p.cliente,
      p.fallecido ? "• *Fallecido/a:* " + p.fallecido : "",
      "• *Servicio:* " + p.servicio,
      "• *Sala:* " + p.sala,
      "• *Cofre / Urna:* " + p.cofre,
      "• *Traslado:* " + p.traslado,
      "• *Adicionales:* " + p.adicional,
      "• *Velación:* " + (p.velacionHora || "Por confirmar"),
      "• *Subtotal:* $" + Number(p.subtotal || 0).toFixed(2) + " | *IVA (15%):* $" + Number(p.iva || 0).toFixed(2),
      "• *TOTAL:* *$" + Number(p.total || 0).toFixed(2) + " USD*",
      "• *Abono:* $" + Number(p.abono || 0).toFixed(2) + " | *Saldo:* $" + Number(p.saldoPendiente || 0).toFixed(2),
      "",
      "• *Verificación digital:* " + qrLink
    ].filter(Boolean).join("\n");

    openWhatsAppToRecipient(clientPhone, msg);
  };

  window.nexoraSaveExpediente = async function (event) {
    event.preventDefault();
    const fallecido = String(document.getElementById("exp-fallecido")?.value || "").trim();
    const familiar = String(document.getElementById("exp-familiar")?.value || "").trim();
    if (!fallecido || !familiar) return;
    const rawSaldo = Number(document.getElementById("exp-saldo")?.value);
    const saldoSafe = Number.isFinite(rawSaldo) && rawSaldo > 0 ? roundMoney(rawSaldo) : 0;
    const lugarFall = String(document.getElementById("exp-lugar-fall")?.value || "").trim();
    const etapa = String(document.getElementById("exp-etapa")?.value || "Ingreso de expediente").trim();
    const data = getWorkspaceData();
    data.expedientes.unshift({
      id: "EXP-" + Math.floor(1000 + Math.random() * 9000),
      fallecido: fallecido,
      cedulaFallecido: String(document.getElementById("exp-ci-fall")?.value || "").trim(),
      fechaFallecimiento:
        String(document.getElementById("exp-fecha-fall")?.value || "").trim() ||
        new Date().toLocaleDateString("es-EC"),
      lugarFallecimiento: lugarFall,
      familiar: familiar,
      parentesco: String(document.getElementById("exp-parentesco")?.value || "Familiar").trim(),
      cedulaFamiliar: String(document.getElementById("exp-cedula")?.value || "").trim(),
      contacto: String(document.getElementById("exp-contacto")?.value || "").trim(),
      correo: String(document.getElementById("exp-correo")?.value || "").trim(),
      direccion: String(document.getElementById("exp-direccion")?.value || "").trim(),
      etapa: etapa,
      saldoPendiente: saldoSafe,
      certDefuncion: Boolean(document.getElementById("exp-doc-cert")?.checked),
      ordenSepelio: Boolean(document.getElementById("exp-doc-orden")?.checked),
      observaciones: String(document.getElementById("exp-obs")?.value || "").trim()
    });

    if (lugarFall && lugarFall.toLowerCase().includes("sala")) {
      syncSalaFromRelatedModule(data, lugarFall, familiar, etapa, "Ocupada");
    }

    await saveWorkspaceData(data);
    window.nexoraSelectModule("expedientes");
  };

  window.nexoraExpedienteToObituario = function (expedienteId) {
    window.nexoraSelectModule("obituario");
    setTimeout(function () {
      const token = "EXP::" + expedienteId;
      const picker = document.getElementById("obi-from-record");
      if (picker) picker.value = token;
      window.nexoraFillObituarioFromSource(token);
    }, 20);
  };

  window.nexoraSaveObituario = async function (event) {
    event.preventDefault();
    const nombre = String(document.getElementById("obi-nombre")?.value || "").trim();
    const sala = String(document.getElementById("obi-sala")?.value || "").trim();
    if (!nombre || !sala) return;
    const velacion = String(document.getElementById("obi-velacion")?.value || "").trim() || "Por confirmar";
    const data = getWorkspaceData();
    data.obituarios.unshift({
      id: "OBI-" + Math.floor(1000 + Math.random() * 9000),
      nombre: nombre,
      fechasVida: String(document.getElementById("obi-fechas")?.value || "").trim() || "Paz en su tumba",
      sala: sala,
      velacion: velacion,
      ceremonia: String(document.getElementById("obi-ceremonia")?.value || "").trim() || "Por confirmar",
      destinoFinal: String(document.getElementById("obi-destino")?.value || "").trim() || "Por confirmar",
      mensaje: String(document.getElementById("obi-mensaje")?.value || "").trim() || "Siempre en el recuerdo de su familia."
    });

    syncSalaFromRelatedModule(data, sala, "Familia de " + nombre, velacion, "Ocupada");

    await saveWorkspaceData(data);
    window.nexoraSelectModule("obituario");
  };

  window.nexoraSendObituarioWhatsApp = function (obituarioId) {
    const wData = getWorkspaceData();
    const o = wData.obituarios.find(function (x) { return x.id === obituarioId; });
    if (!o) return;
    const emp = wData.empresa || createEmptyEmpresaInfo();
    const qrLink = buildQrShareLink({
      t: "OBI",
      id: o.id,
      e: emp.razonSocial || NEXORA_CONFIG.APP_NAME,
      n: o.nombre,
      f: o.fechasVida,
      s: o.sala,
      v: o.velacion,
      c: o.ceremonia,
      d: o.destinoFinal,
      m: o.mensaje
    });

    const msg = [
      emp.razonSocial ? "*" + emp.razonSocial.toUpperCase() + "*" : "",
      "*OBITUARIO DIGITAL — EN MEMORIA DE " + o.nombre.toUpperCase() + "*",
      "(" + o.fechasVida + ")",
      "• *Velación:* " + o.sala + " — " + o.velacion,
      "• *Ceremonia:* " + o.ceremonia,
      "• *Destino final:* " + o.destinoFinal,
      "",
      "_" + o.mensaje + "_",
      "",
      "• *Ver esquela digital:* " + qrLink
    ].filter(Boolean).join("\n");
    openWhatsAppToRecipient("", msg);
  };

  window.nexoraSaveSala = async function (event) {
    event.preventDefault();
    const salaNombre = String(document.getElementById("sala-nombre")?.value || "").trim();
    if (!salaNombre) return;
    const data = getWorkspaceData();
    const newEntry = {
      id: "SAL-" + Math.floor(100 + Math.random() * 900),
      sala: salaNombre,
      estado: String(document.getElementById("sala-estado")?.value || "Disponible").trim(),
      familia: String(document.getElementById("sala-familia")?.value || "—").trim(),
      ingreso: String(document.getElementById("sala-ingreso")?.value || "—").trim(),
      salida: String(document.getElementById("sala-salida")?.value || "—").trim(),
      responsableAseo: String(document.getElementById("sala-aseo")?.value || "—").trim()
    };

    const existingIdx = data.salas.findIndex(function (s) {
      return String(s.sala || "").trim().toLowerCase() === salaNombre.toLowerCase();
    });
    if (existingIdx >= 0) {
      newEntry.id = data.salas[existingIdx].id;
      data.salas[existingIdx] = newEntry;
    } else {
      data.salas.unshift(newEntry);
    }
    await saveWorkspaceData(data);
    window.nexoraSelectModule("salas");
  };

  window.nexoraSetSalaEstado = async function (salaId, nextEstado, salaNombreFallback) {
    const data = getWorkspaceData();
    let idx = data.salas.findIndex(function (s) { return s.id === salaId; });
    if (idx < 0 && salaNombreFallback) {
      idx = data.salas.findIndex(function (s) {
        return String(s.sala || "").trim().toLowerCase() === String(salaNombreFallback).trim().toLowerCase();
      });
    }
    if (idx < 0 && salaNombreFallback) {
      data.salas.unshift({
        id: "SAL-" + Math.floor(100 + Math.random() * 900),
        sala: String(salaNombreFallback).trim(),
        estado: nextEstado,
        familia: "—",
        ingreso: "—",
        salida: "—",
        responsableAseo: "—"
      });
    } else if (idx >= 0) {
      data.salas[idx].estado = nextEstado;
      if (nextEstado === "Disponible") {
        data.salas[idx].familia = "—";
      }
    }
    await saveWorkspaceData(data);
    window.nexoraSelectModule("salas");
  };

  window.nexoraSaveInventario = async function (event) {
    event.preventDefault();
    const sku = String(document.getElementById("inv-sku")?.value || "").trim().toUpperCase();
    const modelo = String(document.getElementById("inv-modelo")?.value || "").trim();
    if (!sku || !modelo) return;
    const sede = String(document.getElementById("inv-sede")?.value || "Matriz").trim();
    const data = getWorkspaceData();
    const itemObj = {
      id: "INV-" + Math.floor(100 + Math.random() * 900),
      sku: sku,
      modelo: modelo,
      categoria: String(document.getElementById("inv-categoria")?.value || "Cofre Madera").trim(),
      sede: sede,
      stock: Math.max(0, Math.floor(Number(document.getElementById("inv-stock")?.value || 0))),
      stockMin: Math.max(0, Math.floor(Number(document.getElementById("inv-min")?.value || 2))),
      costo: roundMoney(Math.max(0, Number(document.getElementById("inv-costo")?.value || 0))),
      precioVenta: roundMoney(Math.max(0, Number(document.getElementById("inv-precio")?.value || 0)))
    };

    const idx = data.inventario.findIndex(function (i) {
      return (
        String(i.sku || "").toUpperCase() === sku &&
        String(i.sede || "").trim().toLowerCase() === sede.toLowerCase()
      );
    });
    if (idx >= 0) {
      itemObj.id = data.inventario[idx].id;
      data.inventario[idx] = itemObj;
    } else {
      data.inventario.unshift(itemObj);
    }
    await saveWorkspaceData(data);
    window.nexoraSelectModule("inventario");
  };

  window.nexoraAdjustStock = async function (sku, delta, sedeOptional) {
    const data = getWorkspaceData();
    const idx = data.inventario.findIndex(function (i) {
      const sameSku = String(i.sku || "").toUpperCase() === String(sku || "").toUpperCase();
      if (!sedeOptional) return sameSku;
      return sameSku && String(i.sede || "").trim().toLowerCase() === String(sedeOptional).trim().toLowerCase();
    });
    if (idx < 0) return;
    data.inventario[idx].stock = Math.max(0, Number(data.inventario[idx].stock || 0) + Number(delta || 0));
    await saveWorkspaceData(data);
    window.nexoraSelectModule("inventario");
  };

  window.nexoraSaveFactura = async function (event) {
    event.preventDefault();
    const comprobante = String(document.getElementById("fac-numero")?.value || "").trim();
    const cliente = String(document.getElementById("fac-cliente")?.value || "").trim();
    if (!comprobante || !cliente) return;

    const rawSub = Number(document.getElementById("fac-subtotal")?.value);
    const rawGas = Number(document.getElementById("fac-gasto")?.value);
    const abonoStr = String(document.getElementById("fac-abono")?.value ?? "").trim();
    const rawAbo = Number(abonoStr);

    const subtotal = roundMoney(Math.max(0, Number.isFinite(rawSub) ? rawSub : 0));
    const iva = roundMoney(subtotal * IVA_RATE);
    const total = roundMoney(subtotal + iva);
    const montoCobrado = abonoStr === ""
      ? total
      : roundMoney(Math.min(total, Math.max(0, Number.isFinite(rawAbo) ? rawAbo : 0)));
    const saldoPorCobrar = roundMoney(Math.max(0, total - montoCobrado));
    const gastoOperativo = roundMoney(Math.max(0, Number.isFinite(rawGas) ? rawGas : 0));
    const skuDescuento = String(document.getElementById("fac-sku-descuento")?.value || "").trim().toUpperCase();
    const yaDescontado = String(document.getElementById("fac-ya-descontado")?.value || "0") === "1";

    const data = ensureEmpresaDefaults(getWorkspaceData());

    let descontadoAhora = false;
    if (skuDescuento && !yaDescontado) {
      const invRes = descontarSaldoInventarioPorSku(data, skuDescuento, 1);
      descontadoAhora = Boolean(invRes.descontado);
    }

    data.facturas.unshift({
      id: "FAC-" + Math.floor(1000 + Math.random() * 9000),
      empresa: Object.assign({}, data.empresa),
      comprobante: comprobante,
      cliente: cliente,
      pago: String(document.getElementById("fac-pago")?.value || "Transferencia").trim(),
      subtotal: subtotal,
      iva: iva,
      total: total,
      montoCobrado: montoCobrado,
      saldoPorCobrar: saldoPorCobrar,
      gastoOperativo: gastoOperativo,
      margenNeto: roundMoney(subtotal - gastoOperativo),
      skuUsado: skuDescuento,
      stockDescontado: descontadoAhora || yaDescontado,
      detalleGasto: String(document.getElementById("fac-detalle-gasto")?.value || "").trim(),
      fecha: new Date().toLocaleDateString("es-EC")
    });
    await saveWorkspaceData(data);
    window.nexoraSelectModule("facturacion");
  };

  window.nexoraSaveTransferencia = async function (event) {
    event.preventDefault();
    const origen = String(document.getElementById("trf-origen")?.value || "").trim();
    const destino = String(document.getElementById("trf-destino")?.value || "").trim();
    const item = String(document.getElementById("trf-item")?.value || "").trim().toUpperCase();
    if (!origen || !destino || !item) return;

    const cantidad = Math.max(1, Math.floor(Number(document.getElementById("trf-cantidad")?.value || 1)));
    const data = getWorkspaceData();

    const origIdx = data.inventario.findIndex(function (i) {
      return (
        String(i.sku || "").toUpperCase() === item &&
        String(i.sede || "").trim().toLowerCase() === origen.toLowerCase()
      );
    });
    const fallbackIdx = origIdx >= 0
      ? origIdx
      : data.inventario.findIndex(function (i) { return String(i.sku || "").toUpperCase() === item; });

    if (fallbackIdx >= 0) {
      const srcItem = data.inventario[fallbackIdx];
      const stockActual = Math.max(0, Math.floor(Number(srcItem.stock || 0)));
      const mover = Math.min(stockActual, cantidad);

      if (mover > 0) {
        if (mover >= stockActual && origIdx >= 0) {
          srcItem.sede = destino;
        } else {
          srcItem.stock = Math.max(0, stockActual - mover);
          const destIdx = data.inventario.findIndex(function (i) {
            return (
              String(i.sku || "").toUpperCase() === item &&
              String(i.sede || "").trim().toLowerCase() === destino.toLowerCase()
            );
          });
          if (destIdx >= 0) {
            data.inventario[destIdx].stock = Math.max(0, Number(data.inventario[destIdx].stock || 0) + mover);
          } else {
            data.inventario.unshift({
              id: "INV-" + Math.floor(100 + Math.random() * 900),
              sku: srcItem.sku,
              modelo: srcItem.modelo,
              categoria: srcItem.categoria,
              sede: destino,
              stock: mover,
              stockMin: srcItem.stockMin,
              costo: srcItem.costo,
              precioVenta: srcItem.precioVenta
            });
          }
        }
      }
    }

    data.transferencias.unshift({
      id: "TRF-" + Math.floor(100 + Math.random() * 900),
      origen: origen,
      destino: destino,
      item: item,
      cantidad: cantidad,
      responsable: String(document.getElementById("trf-responsable")?.value || "Logística").trim(),
      motivo: String(document.getElementById("trf-motivo")?.value || "Reposición de sede").trim(),
      fecha: new Date().toLocaleDateString("es-EC")
    });
    await saveWorkspaceData(data);
    window.nexoraSelectModule("multibodega");
  };

  function renderSelectOptions(mapObj, selectedVal) {
    return Object.keys(mapObj).map(function (key) {
      const price = mapObj[key];
      const sel = key === selectedVal ? " selected" : "";
      const safeKey = escapeHtml(key);
      return '<option value="' + safeKey + '"' + sel + '>' + safeKey + ' (+$' + Number(price).toFixed(2) + ')</option>';
    }).join("");
  }

  function buildExecutiveHeaderHtml(mod, countLabel, statusLabel) {
    return (
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.75rem;flex-wrap:wrap;">' +
        '<div>' +
          '<span class="pill-tag" style="margin-bottom:0.25rem;">' + escapeHtml(mod.badge) + '</span>' +
          '<h3 style="font-size:1.22rem;font-weight:800;color:#0f172a;">' + escapeHtml(mod.title) + '</h3>' +
        '</div>' +
      '</div>' +
      '<p style="font-size:0.88rem;color:#475569;margin-top:0.25rem;">' + escapeHtml(mod.desc) + '</p>' +
      '<div class="exec-module-summary" style="margin-top:0.65rem;margin-bottom:0.85rem;">' +
        '<div class="exec-highlight-card"><small>Estado del módulo</small><strong>' + escapeHtml(statusLabel) + '</strong><span>' + escapeHtml(lastSyncStatusText) + '</span></div>' +
        '<div class="exec-highlight-card"><small>Registros en cuenta</small><strong>' + escapeHtml(countLabel) + '</strong><span>Aislado por empresa</span></div>' +
        '<div class="exec-highlight-card"><small>Cobertura del plan</small><strong>' + escapeHtml(currentDashboardState.plan) + '</strong><span>' + escapeHtml(currentDashboardState.licenseCode) + '</span></div>' +
      '</div>'
    );
  }

  window.nexoraSelectModule = function (moduleId) {
    if (!currentDashboardState) return;
    isMiCuentaViewOpen = false;
    lastActiveModuleId = moduleId;
    renderEmpresaBanner();

    const mod = NEXORA_MODULES.find(function (m) { return m.id === moduleId; }) || NEXORA_MODULES[0];
    const isExpired = currentDashboardState.estado === "vencida";
    const activeTier = resolvePlanTier(currentDashboardState.plan);
    const activeRank = isExpired ? 0 : (TIER_RANK[activeTier] || 1);
    const neededRank = TIER_RANK[mod.minTier] || 1;
    const isUnlocked = !isExpired && activeRank >= neededRank;

    document.querySelectorAll(".sidebar-mod-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.dataset.modId === mod.id);
    });

    const box = document.getElementById("module-workspace-box");
    if (!box) return;

    if (!isUnlocked) {
      box.innerHTML =
        buildExecutiveHeaderHtml(mod, "Bloqueado", "Plan Corporativo") +
        '<p style="font-size:0.9rem;color:#334155;margin-bottom:1rem;">Este módulo forma parte del <strong>Plan Corporativo ($79/mes)</strong> o de la <strong>Demo Completa de 3 días</strong>.</p>' +
        '<button type="button" class="btn-blue" onclick="nexoraGoView(\'view-comprar\', { planName: \'Plan Corporativo\' })">Ver Plan Corporativo</button>';
      return;
    }

    const wData = ensureEmpresaDefaults(getWorkspaceData());
    const emp = wData.empresa || createEmptyEmpresaInfo();

    if (mod.id === "proformas") {
      const skuOptions = '<option value="">Seleccionar cofre/urna de inventario (opcional)</option>' +
        wData.inventario.map(function (i) {
          return '<option value="' + escapeHtml(i.sku) + '">' + escapeHtml(i.sku) + ' — ' + escapeHtml(i.modelo) + ' [' + escapeHtml(i.sede) + '] (Stock: ' + Number(i.stock) + ')</option>';
        }).join("");

      const listHtml = wData.proformas.length
        ? wData.proformas.map(function (p) {
            const pEmp = p.empresa || emp;
            const empLine = buildEmpresaSummaryLine(pEmp);
            const docLabel = p.numeroDocumento || p.id;
            const qrShareUrl = buildQrShareLink({
              t: "PRF",
              id: docLabel,
              e: pEmp.razonSocial || NEXORA_CONFIG.APP_NAME,
              r: pEmp.ruc || "",
              c: p.cliente,
              fa: p.fallecido || "",
              s: p.servicio,
              sa: p.sala,
              tot: Number(p.total || 0),
              sal: Number(p.saldoPendiente || 0),
              fe: p.fecha || ""
            });
            const saldoBadge = Number(p.saldoPendiente || 0) > 0
              ? ' • <span style="color:#b45309;font-weight:700;">Saldo: $' + Number(p.saldoPendiente).toFixed(2) + '</span>'
              : ' • <span style="color:#15803d;font-weight:700;">Pagado</span>';
            const phoneLabel = p.telefono ? ' • WhatsApp cliente: ' + escapeHtml(p.telefono) : ' • <span style="color:#b45309;">Sin teléfono cliente</span>';
            const skuBadge = p.skuVinculado
              ? '<br/><span style="font-size:0.8rem;color:' + (p.stockSinSaldo ? '#b45309' : '#1d4ed8') + ';font-weight:600;">SKU vinculado: ' + escapeHtml(p.skuVinculado) + (p.stockDescontado ? ' (saldo descontado en bodega)' : (p.stockSinSaldo ? ' (sin stock disponible al emitir)' : '')) + '</span>'
              : "";

            return (
              '<div class="saved-list-item" style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;">' +
                '<div style="flex:1;min-width:240px;">' +
                  (empLine ? '<div style="font-size:0.76rem;color:#1e3a8a;background:#eff6ff;padding:0.28rem 0.55rem;border-radius:6px;margin-bottom:0.35rem;font-weight:600;">Emisor: ' + escapeHtml(empLine) + '</div>' : '') +
                  '<strong style="color:#0f172a;">' + escapeHtml(docLabel) + ' — ' + escapeHtml(p.cliente) + '</strong> (' + escapeHtml(p.fecha) + ')' + saldoBadge + phoneLabel + '<br/>' +
                  (p.fallecido ? '<span style="font-size:0.82rem;color:#334155;">Fallecido/a: <strong>' + escapeHtml(p.fallecido) + '</strong></span><br/>' : '') +
                  '<span style="color:#475569;">' + escapeHtml(p.servicio) + ' • ' + escapeHtml(p.sala) + ' • ' + escapeHtml(p.cofre) + '</span><br/>' +
                  '<strong style="color:#1d4ed8;">Total: $' + Number(p.total || 0).toFixed(2) + ' USD</strong>' +
                  skuBadge +
                  '<div style="display:flex;gap:0.45rem;flex-wrap:wrap;margin-top:0.45rem;">' +
                    '<button type="button" class="btn-green" style="padding:0.34rem 0.75rem;font-size:0.78rem;" onclick="nexoraSendProformaWhatsApp(\'' + escapeHtml(p.id) + '\')">Enviar al cliente por WhatsApp</button>' +
                    '<button type="button" class="btn-navy" style="padding:0.34rem 0.75rem;font-size:0.78rem;" onclick="nexoraProformaToFactura(\'' + escapeHtml(p.id) + '\')">Emitir Factura / Contrato</button>' +
                    '<button type="button" class="btn-back" style="padding:0.34rem 0.75rem;font-size:0.78rem;" onclick="nexoraProformaToExpediente(\'' + escapeHtml(p.id) + '\')">Emitir Expediente</button>' +
                  '</div>' +
                '</div>' +
                renderQrWidgetHtml(qrShareUrl, "Abrir enlace QR") +
              '</div>'
            );
          }).join("")
        : '<p style="font-size:0.86rem;color:#64748b;margin-top:0.5rem;">Aún no hay proformas ni contrataciones registradas en esta cuenta.</p>';

      box.innerHTML =
        buildExecutiveHeaderHtml(mod, wData.proformas.length + " registrados", "Habilitado") +
        '<form onsubmit="nexoraSaveProforma(event)">' +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>N.º Proforma / Factura de referencia</label><input type="text" id="prof-doc-ref" placeholder="Ej. PRF-001-102 o 001-001-000000120" oninput="nexoraRefreshDesglose()" /></div>' +
            '<div class="form-group"><label>Familiar responsable / cliente</label><input type="text" id="prof-cliente" placeholder="Nombre y apellido" required /></div>' +
            '<div class="form-group"><label>Nombre del fallecido/a</label><input type="text" id="prof-fallecido" placeholder="Opcional al cotizar" /></div>' +
          '</div>' +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>Cédula / RUC</label><input type="text" id="prof-identificacion" placeholder="Cédula o RUC" /></div>' +
            '<div class="form-group"><label>Teléfono WhatsApp del cliente</label><input type="text" id="prof-telefono" placeholder="0991234567" required /></div>' +
            '<div class="form-group"><label>Correo electrónico</label><input type="email" id="prof-correo" placeholder="correo@ejemplo.com" /></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Tipo de servicio exequial</label><select id="prof-servicio" onchange="nexoraRefreshDesglose()">' + renderSelectOptions(CATALOGO_CONTRATACION.servicios, "Inhumación Integral") + '</select></div>' +
            '<div class="form-group"><label>Sala de velación</label><select id="prof-sala" onchange="nexoraRefreshDesglose()">' + renderSelectOptions(CATALOGO_CONTRATACION.salas, "Sala Estándar (24 horas)") + '</select></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Cofre / Urna</label><select id="prof-cofre" onchange="nexoraRefreshDesglose()">' + renderSelectOptions(CATALOGO_CONTRATACION.cofres, "Cofre Básico Madera") + '</select></div>' +
            '<div class="form-group"><label>Traslado</label><select id="prof-traslado" onchange="nexoraRefreshDesglose()">' + renderSelectOptions(CATALOGO_CONTRATACION.traslados, "Traslado Urbano Local") + '</select></div>' +
          '</div>' +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>Adicionales (flores / cafetería)</label><select id="prof-adicional" onchange="nexoraRefreshDesglose()">' + renderSelectOptions(CATALOGO_CONTRATACION.adicionales, "Cafetería y Atención Familiar Básica") + '</select></div>' +
            '<div class="form-group"><label>Otros rubros / trámites (USD)</label><input type="number" step="0.01" min="0" id="prof-extra" value="0" oninput="nexoraRefreshDesglose()" /></div>' +
            '<div class="form-group"><label>Abono / anticipo (USD)</label><input type="number" step="0.01" min="0" id="prof-abono" value="0" oninput="nexoraRefreshDesglose()" /></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Horario / fecha de velación</label><input type="text" id="prof-velacion" list="list-prof-velacion" placeholder="Ej. Hoy desde las 14:00" />' + buildDatalistHtml("list-prof-velacion", OPCIONES_OBITUARIO.horariosVelacion) + '</div>' +
            '<div class="form-group"><label>Descontar cofre/urna de inventario (SKU)</label><select id="prof-sku">' + skuOptions + '</select></div>' +
          '</div>' +
          '<div id="prof-desglose-box"></div>' +
          '<button type="submit" class="btn-navy">Guardar Proforma y Generar QR</button>' +
        '</form>' +
        '<div style="margin-top:1.1rem;"><strong style="font-size:0.92rem;color:#0f172a;">Proformas registradas</strong>' + listHtml + '</div>';

      window.nexoraRefreshDesglose();
    } else if (mod.id === "expedientes") {
      const profPickerHtml = wData.proformas.length
        ? '<div class="form-group" style="background:#eff6ff;padding:0.65rem;border-radius:8px;border:1px solid #bfdbfe;">' +
            '<label style="color:#1e3a8a;">Cargar datos desde una Proforma registrada (autocompleta familiar, fallecido, contacto y saldo)</label>' +
            '<select id="exp-from-proforma" onchange="nexoraFillExpedienteFromProforma(this.value)">' +
              '<option value="">Seleccionar proforma para rellenar automáticamente...</option>' +
              wData.proformas.map(function (p) {
                return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.numeroDocumento || p.id) + ' — ' + escapeHtml(p.cliente) + (p.fallecido ? ' (Fallecido: ' + escapeHtml(p.fallecido) + ')' : '') + ' • Saldo $' + Number(p.saldoPendiente || 0).toFixed(2) + '</option>';
              }).join("") +
            '</select>' +
          '</div>'
        : "";

      const expHtml = wData.expedientes.length
        ? wData.expedientes.map(function (e) {
            const docs = [
              e.certDefuncion ? "Cert. Defunción ✓" : "Cert. Defunción pendiente",
              e.ordenSepelio ? "Orden Sepelio/Crem. ✓" : "Orden pendiente"
            ].join(" • ");
            return (
              '<div class="saved-list-item">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">' +
                  '<div><strong style="color:#0f172a;">' + escapeHtml(e.id) + ' — ' + escapeHtml(e.fallecido) + '</strong> • <span style="color:#1d4ed8;font-weight:700;">' + escapeHtml(e.etapa) + '</span></div>' +
                  '<button type="button" class="btn-back" style="padding:0.3rem 0.7rem;font-size:0.78rem;" onclick="nexoraExpedienteToObituario(\'' + escapeHtml(e.id) + '\')">Emitir Obituario QR</button>' +
                '</div>' +
                '<span style="color:#475569;">Familiar: ' + escapeHtml(e.familiar) + ' (' + escapeHtml(e.parentesco) + ') • CI: ' + escapeHtml(e.cedulaFamiliar || "—") + ' • Tel: ' + escapeHtml(e.contacto || "—") + '</span><br/>' +
                '<span style="font-size:0.8rem;color:#64748b;">Trámites: ' + escapeHtml(docs) + ' • Saldo: <strong>$' + Number(e.saldoPendiente || 0).toFixed(2) + ' USD</strong></span>' +
              '</div>'
            );
          }).join("")
        : '<p style="font-size:0.86rem;color:#64748b;margin-top:0.5rem;">Aún no hay expedientes registrados en esta cuenta.</p>';

      box.innerHTML =
        buildExecutiveHeaderHtml(mod, wData.expedientes.length + " expedientes", "Habilitado") +
        '<form onsubmit="nexoraSaveExpediente(event)">' +
          profPickerHtml +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>Nombre del fallecido/a</label><input type="text" id="exp-fallecido" placeholder="Nombre completo" required /></div>' +
            '<div class="form-group"><label>Cédula del fallecido/a</label><input type="text" id="exp-ci-fall" placeholder="Cédula o pasaporte" /></div>' +
            '<div class="form-group"><label>Fecha de fallecimiento</label><input type="text" id="exp-fecha-fall" placeholder="DD/MM/AAAA" /></div>' +
          '</div>' +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>Lugar de fallecimiento</label><input type="text" id="exp-lugar-fall" list="list-exp-lugar" placeholder="Hospital, clínica, domicilio o sala" />' + buildDatalistHtml("list-exp-lugar", ["Hospital / Clínica", "Domicilio familiar", "Vía pública"]) + '</div>' +
            '<div class="form-group"><label>Familiar responsable</label><input type="text" id="exp-familiar" placeholder="Nombre del familiar" required /></div>' +
            '<div class="form-group"><label>Parentesco</label><input type="text" id="exp-parentesco" list="list-exp-parentesco" placeholder="Ej. Hijo/a, Cónyuge" />' + buildDatalistHtml("list-exp-parentesco", ["Cónyuge", "Hijo/a", "Padre / Madre", "Hermano/a", "Otro familiar"]) + '</div>' +
          '</div>' +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>Cédula del familiar</label><input type="text" id="exp-cedula" placeholder="Número de cédula" /></div>' +
            '<div class="form-group"><label>Teléfono de contacto</label><input type="text" id="exp-contacto" placeholder="099..." /></div>' +
            '<div class="form-group"><label>Correo electrónico</label><input type="email" id="exp-correo" placeholder="correo@ejemplo.com" /></div>' +
          '</div>' +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>Etapa del servicio</label><select id="exp-etapa"><option value="Ingreso de expediente">Ingreso de expediente</option><option value="Traslado en curso">Traslado en curso</option><option value="Velación en sala">Velación en sala</option><option value="Ceremonia / Sepelio / Cremación">Ceremonia / Sepelio / Cremación</option><option value="Trámites y cierre">Trámites y cierre</option></select></div>' +
            '<div class="form-group"><label>Saldo pendiente (USD)</label><input type="number" step="0.01" min="0" id="exp-saldo" value="0.00" /></div>' +
            '<div class="form-group"><label>Dirección / Sector</label><input type="text" id="exp-direccion" placeholder="Sector, calles principales" /></div>' +
          '</div>' +
          '<div style="display:flex;gap:1.25rem;flex-wrap:wrap;margin-bottom:0.85rem;font-size:0.86rem;color:#334155;">' +
            '<label style="display:inline-flex;align-items:center;gap:0.4rem;cursor:pointer;"><input type="checkbox" id="exp-doc-cert" /> Certificado médico / defunción verificado</label>' +
            '<label style="display:inline-flex;align-items:center;gap:0.4rem;cursor:pointer;"><input type="checkbox" id="exp-doc-orden" /> Orden de inhumación o cremación</label>' +
          '</div>' +
          '<div class="form-group"><label>Observaciones del caso</label><input type="text" id="exp-obs" placeholder="Notas de coordinación, cortejo, documentos..." /></div>' +
          '<button type="submit" class="btn-navy">Guardar Expediente</button>' +
        '</form>' +
        '<div style="margin-top:1.1rem;"><strong style="font-size:0.92rem;color:#0f172a;">Expedientes registrados</strong>' + expHtml + '</div>';
    } else if (mod.id === "obituario") {
      const mergedSalas = getMergedSalasList(wData);
      const salaChoices = Array.from(new Set([].concat(
        mergedSalas.map(function (s) { return String(s.sala || "").trim(); }),
        ["Sala VIP / Capilla", "Sala Estándar", "Domicilio familiar"]
      ).filter(Boolean)));

      const sourceOpts = []
        .concat(wData.expedientes.map(function (e) {
          return '<option value="EXP::' + escapeHtml(e.id) + '">Expediente ' + escapeHtml(e.id) + ' — ' + escapeHtml(e.fallecido) + ' (Familiar: ' + escapeHtml(e.familiar) + ')</option>';
        }))
        .concat(wData.proformas.map(function (p) {
          return '<option value="PRF::' + escapeHtml(p.id) + '">Proforma ' + escapeHtml(p.numeroDocumento || p.id) + ' — ' + escapeHtml(p.fallecido || p.cliente) + ' (' + escapeHtml(p.sala) + ')</option>';
        }));

      const sourcePickerHtml = sourceOpts.length
        ? '<div class="form-group" style="background:#eff6ff;padding:0.65rem;border-radius:8px;border:1px solid #bfdbfe;">' +
            '<label style="color:#1e3a8a;">Cargar datos desde Expediente o Proforma guardada</label>' +
            '<select id="obi-from-record" onchange="nexoraFillObituarioFromSource(this.value)">' +
              '<option value="">Seleccionar expediente o proforma para autocompletar...</option>' +
              sourceOpts.join("") +
            '</select>' +
          '</div>'
        : "";

      const obiHtml = wData.obituarios.length
        ? wData.obituarios.map(function (o) {
            const qrShareUrl = buildQrShareLink({
              t: "OBI",
              id: o.id,
              e: emp.razonSocial || NEXORA_CONFIG.APP_NAME,
              n: o.nombre,
              f: o.fechasVida,
              s: o.sala,
              v: o.velacion,
              c: o.ceremonia,
              d: o.destinoFinal,
              m: o.mensaje
            });
            return (
              '<div class="saved-list-item" style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;">' +
                '<div style="flex:1;min-width:240px;">' +
                  '<strong style="color:#0f172a;">' + escapeHtml(o.id) + ' — ' + escapeHtml(o.nombre) + '</strong> (' + escapeHtml(o.fechasVida) + ')<br/>' +
                  '<span style="color:#475569;">Sala: ' + escapeHtml(o.sala) + ' • Velación: ' + escapeHtml(o.velacion) + ' • Destino: ' + escapeHtml(o.destinoFinal) + '</span><br/>' +
                  '<button type="button" class="btn-green" style="padding:0.34rem 0.75rem;font-size:0.78rem;margin-top:0.4rem;" onclick="nexoraSendObituarioWhatsApp(\'' + escapeHtml(o.id) + '\')">Compartir Esquela por WhatsApp</button>' +
                '</div>' +
                renderQrWidgetHtml(qrShareUrl, "Abrir esquela QR") +
              '</div>'
            );
          }).join("")
        : '<p style="font-size:0.86rem;color:#64748b;margin-top:0.5rem;">Aún no hay obituarios emitidos en esta cuenta.</p>';

      box.innerHTML =
        buildExecutiveHeaderHtml(mod, wData.obituarios.length + " esquelas", "Habilitado") +
        '<form onsubmit="nexoraSaveObituario(event)">' +
          sourcePickerHtml +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Nombre en memoria</label><input type="text" id="obi-nombre" placeholder="Nombre completo" required /></div>' +
            '<div class="form-group"><label>Fechas / Año de partida</label><input type="text" id="obi-fechas" placeholder="Ej. 1952 - 2026" /></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Sala o lugar de velación</label><input type="text" id="obi-sala" list="list-obi-sala" placeholder="Elige o escribe sala (Ej. Sala VIP / Capilla)" required />' + buildDatalistHtml("list-obi-sala", salaChoices) + '</div>' +
            '<div class="form-group"><label>Horario de velación</label><input type="text" id="obi-velacion" list="list-obi-velacion" placeholder="Elige o escribe horario (Ej. Desde hoy 11:00)" />' + buildDatalistHtml("list-obi-velacion", OPCIONES_OBITUARIO.horariosVelacion) + '</div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Lugar, fecha y hora de ceremonia</label><input type="text" id="obi-ceremonia" list="list-obi-ceremonia" placeholder="Elige o escribe ceremonia (Ej. Mañana 15:00 — Capilla)" />' + buildDatalistHtml("list-obi-ceremonia", OPCIONES_OBITUARIO.ceremonias) + '</div>' +
            '<div class="form-group"><label>Camposanto / Crematorio de destino</label><input type="text" id="obi-destino" list="list-obi-destino" placeholder="Elige o escribe destino final" />' + buildDatalistHtml("list-obi-destino", OPCIONES_OBITUARIO.destinos) + '</div>' +
          '</div>' +
          '<div class="form-group"><label>Mensaje de condolencia</label><input type="text" id="obi-mensaje" list="list-obi-mensaje" placeholder="Elige una plantilla o escribe tu mensaje para la esquela digital" />' + buildDatalistHtml("list-obi-mensaje", OPCIONES_OBITUARIO.mensajes) + '</div>' +
          '<button type="submit" class="btn-navy">Generar Obituario Digital QR</button>' +
        '</form>' +
        '<div style="margin-top:1.1rem;"><strong style="font-size:0.92rem;color:#0f172a;">Obituarios emitidos</strong>' + obiHtml + '</div>';
    } else if (mod.id === "salas") {
      const mergedSalas = getMergedSalasList(wData);
      const dispCount = mergedSalas.filter(function (s) { return s.estado === "Disponible"; }).length;
      const ocupCount = mergedSalas.filter(function (s) { return s.estado === "Ocupada"; }).length;
      const aseoCount = mergedSalas.filter(function (s) { return s.estado === "En desinfección"; }).length;

      const salasHtml = mergedSalas.length
        ? mergedSalas.map(function (s) {
            const colorEstado = s.estado === "Disponible" ? "#15803d" : (s.estado === "Ocupada" ? "#1d4ed8" : "#b45309");
            const origenBadge = s.origenRegistro && s.origenRegistro !== "Salas de Velación"
              ? ' • <span style="font-size:0.75rem;background:#eff6ff;color:#1d4ed8;padding:0.12rem 0.45rem;border-radius:6px;font-weight:700;">Vinculada desde ' + escapeHtml(s.origenRegistro) + '</span>'
              : "";
            return (
              '<div class="saved-list-item">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">' +
                  '<div><strong style="color:#0f172a;">' + escapeHtml(s.sala) + '</strong> • <strong style="color:' + colorEstado + ';">' + escapeHtml(s.estado) + '</strong>' + origenBadge + '</div>' +
                  '<div style="display:flex;gap:0.35rem;flex-wrap:wrap;">' +
                    '<button type="button" class="btn-back" style="padding:0.25rem 0.6rem;font-size:0.75rem;" onclick="nexoraSetSalaEstado(\'' + escapeHtml(s.id) + '\', \'En desinfección\', \'' + escapeHtml(s.sala) + '\')">Aseo</button>' +
                    '<button type="button" class="btn-green" style="padding:0.25rem 0.6rem;font-size:0.75rem;" onclick="nexoraSetSalaEstado(\'' + escapeHtml(s.id) + '\', \'Disponible\', \'' + escapeHtml(s.sala) + '\')">Liberar</button>' +
                  '</div>' +
                '</div>' +
                '<span style="color:#475569;">Familia: ' + escapeHtml(s.familia) + ' • Ingreso: ' + escapeHtml(s.ingreso) + ' • Salida: ' + escapeHtml(s.salida) + ' • Aseo: ' + escapeHtml(s.responsableAseo) + '</span>' +
              '</div>'
            );
          }).join("")
        : '<p style="font-size:0.86rem;color:#64748b;margin-top:0.5rem;">Aún no hay salas registradas en esta cuenta. Registra tus salas arriba o asigna una sala en Proformas.</p>';

      box.innerHTML =
        buildExecutiveHeaderHtml(mod, dispCount + " disp. / " + ocupCount + " ocup. / " + aseoCount + " aseo", "Habilitado") +
        '<form onsubmit="nexoraSaveSala(event)">' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Nombre / número de sala</label><input type="text" id="sala-nombre" list="list-salas-nombres" placeholder="Ej. Sala VIP 1 o Sala Estándar (24 horas)" required />' + buildDatalistHtml("list-salas-nombres", ["Sala Estándar (24 horas)", "Sala VIP / Capilla Privada (24 horas)", "Sala VIP 1", "Sala 2"]) + '</div>' +
            '<div class="form-group"><label>Estado actual</label><select id="sala-estado"><option value="Disponible">Disponible</option><option value="Ocupada">Ocupada</option><option value="En desinfección">En desinfección</option></select></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Familia / expediente asignado</label><input type="text" id="sala-familia" placeholder="Familia o código" /></div>' +
            '<div class="form-group"><label>Responsable de desinfección</label><input type="text" id="sala-aseo" placeholder="Nombre del responsable" /></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Fecha y hora de ingreso</label><input type="text" id="sala-ingreso" placeholder="Ej. 14/12/2026 11:00" /></div>' +
            '<div class="form-group"><label>Fecha y hora estimada de salida</label><input type="text" id="sala-salida" placeholder="Ej. 15/12/2026 11:00" /></div>' +
          '</div>' +
          '<button type="submit" class="btn-navy">Guardar / Actualizar Estado de Sala</button>' +
        '</form>' +
        '<div style="margin-top:1.1rem;"><strong style="font-size:0.92rem;color:#0f172a;">Salas registradas y asignadas</strong>' + salasHtml + '</div>';
    } else if (mod.id === "inventario") {
      const totalUnidadesInv = wData.inventario.reduce(function (acc, i) {
        return acc + Math.max(0, Number(i.stock || 0));
      }, 0);
      const lowStockCount = wData.inventario.filter(function (i) { return Number(i.stock) <= Number(i.stockMin); }).length;
      const totalCostoInv = roundMoney(wData.inventario.reduce(function (acc, i) {
        return acc + Number(i.stock || 0) * Number(i.costo || 0);
      }, 0));

      const invHtml = wData.inventario.length
        ? wData.inventario.map(function (i) {
            const isLow = Number(i.stock) <= Number(i.stockMin);
            const margenUnit = roundMoney(Number(i.precioVenta || 0) - Number(i.costo || 0));
            return (
              '<div class="saved-list-item" style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;' + (isLow ? 'border-color:#fca5a5;background:#fef2f2;' : '') + '">' +
                '<div>' +
                  '<strong style="color:#0f172a;">' + escapeHtml(i.sku) + ' — ' + escapeHtml(i.modelo) + '</strong> (' + escapeHtml(i.categoria) + ' • ' + escapeHtml(i.sede) + ') ' +
                  (isLow ? '<span style="background:#dc2626;color:#ffffff;font-size:0.7rem;font-weight:800;padding:0.15rem 0.5rem;border-radius:999px;">STOCK BAJO</span>' : '') +
                  '<br/><span style="color:#475569;">Saldo disponible: <strong style="color:#0f172a;">' + Number(i.stock) + '</strong> (Mín: ' + Number(i.stockMin) + ') • Costo: $' + Number(i.costo).toFixed(2) + ' • Venta: $' + Number(i.precioVenta).toFixed(2) + ' • Margen unit.: <strong>$' + margenUnit.toFixed(2) + '</strong></span>' +
                '</div>' +
                '<div style="display:flex;gap:0.35rem;">' +
                  '<button type="button" class="btn-back" style="padding:0.3rem 0.65rem;" onclick="nexoraAdjustStock(\'' + escapeHtml(i.sku) + '\', -1, \'' + escapeHtml(i.sede) + '\')">-1</button>' +
                  '<button type="button" class="btn-back" style="padding:0.3rem 0.65rem;" onclick="nexoraAdjustStock(\'' + escapeHtml(i.sku) + '\', 1, \'' + escapeHtml(i.sede) + '\')">+1</button>' +
                '</div>' +
              '</div>'
            );
          }).join("")
        : '<p style="font-size:0.86rem;color:#64748b;margin-top:0.5rem;">Aún no hay cofres ni urnas en el inventario de esta cuenta. Registra tus saldos iniciales arriba para la venta.</p>';

      box.innerHTML =
        buildExecutiveHeaderHtml(mod, totalUnidadesInv + " uds • $" + totalCostoInv.toFixed(2) + " costo", lowStockCount + " alerta(s)") +
        '<form onsubmit="nexoraSaveInventario(event)">' +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>Código SKU</label><input type="text" id="inv-sku" placeholder="COF-CED-01" required /></div>' +
            '<div class="form-group"><label>Modelo / descripción</label><input type="text" id="inv-modelo" placeholder="Cofre Cedro con Manijas" required /></div>' +
            '<div class="form-group"><label>Categoría</label><select id="inv-categoria"><option value="Cofre Madera">Cofre Madera</option><option value="Cofre Metálico">Cofre Metálico</option><option value="Urna Ceremonial">Urna Ceremonial</option><option value="Insumo Exequial">Insumo Exequial</option></select></div>' +
          '</div>' +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>Sede / Bodega</label><input type="text" id="inv-sede" list="list-inv-sedes" placeholder="Matriz" />' + buildDatalistHtml("list-inv-sedes", getKnownSedesList(wData)) + '</div>' +
            '<div class="form-group"><label>Saldo inicial para la venta</label><input type="number" id="inv-stock" min="0" value="5" required /></div>' +
            '<div class="form-group"><label>Stock mínimo alerta</label><input type="number" id="inv-min" min="0" value="2" required /></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Costo unitario (USD)</label><input type="number" step="0.01" id="inv-costo" min="0" placeholder="320.00" /></div>' +
            '<div class="form-group"><label>Precio de venta (USD)</label><input type="number" step="0.01" id="inv-precio" min="0" placeholder="580.00" /></div>' +
          '</div>' +
          '<button type="submit" class="btn-navy">Guardar Ítem en Inventario</button>' +
        '</form>' +
        '<div style="margin-top:1.1rem;"><strong style="font-size:0.92rem;color:#0f172a;">Saldos registrados en bodega</strong>' + invHtml + '</div>';
    } else if (mod.id === "facturacion") {
      const profFacPickerHtml = wData.proformas.length
        ? '<div class="form-group" style="background:#eff6ff;padding:0.65rem;border-radius:8px;border:1px solid #bfdbfe;">' +
            '<label style="color:#1e3a8a;">Cargar datos desde una Proforma registrada (autocompleta comprobante, cliente, subtotal, abono y SKU)</label>' +
            '<select id="fac-from-proforma" onchange="nexoraFillFacturaFromProforma(this.value)">' +
              '<option value="">Seleccionar proforma para facturar...</option>' +
              wData.proformas.map(function (p) {
                return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.numeroDocumento || p.id) + ' — ' + escapeHtml(p.cliente) + ' (Subtotal $' + Number(p.subtotal || 0).toFixed(2) + ')</option>';
              }).join("") +
            '</select>' +
          '</div>'
        : "";

      const skuOptions = '<option value="">Sin descuento de inventario</option>' +
        wData.inventario.map(function (i) {
          return '<option value="' + escapeHtml(i.sku) + '">' + escapeHtml(i.sku) + ' — ' + escapeHtml(i.modelo) + ' [' + escapeHtml(i.sede) + '] (Saldo: ' + Number(i.stock) + ')</option>';
        }).join("");

      const facHtml = wData.facturas.length
        ? wData.facturas.map(function (f) {
            return (
              '<div class="saved-list-item">' +
                '<strong style="color:#0f172a;">' + escapeHtml(f.comprobante) + ' — ' + escapeHtml(f.cliente) + '</strong> (' + escapeHtml(f.pago) + ' • ' + escapeHtml(f.fecha || "") + ')<br/>' +
                '<span style="color:#475569;">Subtotal: $' + Number(f.subtotal).toFixed(2) + ' • IVA: $' + Number(f.iva).toFixed(2) + ' • Total: $' + Number(f.total).toFixed(2) + ' • Cobrado: $' + Number(f.montoCobrado ?? f.total).toFixed(2) + ' • Saldo: $' + Number(f.saldoPorCobrar ?? 0).toFixed(2) + '</span><br/>' +
                '<span style="color:#475569;">Gasto: $' + Number(f.gastoOperativo).toFixed(2) + ' • <strong style="color:#15803d;">Ganancia neta: $' + Number(f.margenNeto).toFixed(2) + '</strong></span>' +
                (f.skuUsado ? '<br/><span style="font-size:0.8rem;color:#1d4ed8;">Cofre/Urna en venta: ' + escapeHtml(f.skuUsado) + (f.stockDescontado ? ' (descontado de bodega)' : '') + '</span>' : '') +
              '</div>'
            );
          }).join("")
        : '<p style="font-size:0.86rem;color:#64748b;margin-top:0.5rem;">Aún no hay comprobantes ni registros de gastos en esta cuenta.</p>';

      box.innerHTML =
        buildExecutiveHeaderHtml(mod, wData.facturas.length + " registros", "Habilitado") +
        '<form onsubmit="nexoraSaveFactura(event)">' +
          profFacPickerHtml +
          '<input type="hidden" id="fac-ya-descontado" value="0" />' +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>N.º de comprobante / proforma real</label><input type="text" id="fac-numero" placeholder="001-001-000000125" required /></div>' +
            '<div class="form-group"><label>Cliente / Razón social</label><input type="text" id="fac-cliente" placeholder="Nombre o empresa" required /></div>' +
            '<div class="form-group"><label>Forma de pago</label><select id="fac-pago"><option value="Transferencia">Transferencia</option><option value="Efectivo">Efectivo</option><option value="Tarjeta">Tarjeta</option><option value="Crédito / Convenio">Crédito / Convenio</option></select></div>' +
          '</div>' +
          '<div class="workspace-grid-4">' +
            '<div class="form-group"><label>Subtotal servicio (USD)</label><input type="number" step="0.01" id="fac-subtotal" min="0" placeholder="850.00" oninput="nexoraRefreshFacturaPreview()" required /></div>' +
            '<div class="form-group"><label>Gastos operativos (USD)</label><input type="number" step="0.01" id="fac-gasto" min="0" placeholder="310.00" oninput="nexoraRefreshFacturaPreview()" required /></div>' +
            '<div class="form-group"><label>Monto cobrado (USD)</label><input type="number" step="0.01" id="fac-abono" min="0" placeholder="Vacío = total" oninput="nexoraRefreshFacturaPreview()" /></div>' +
            '<div class="form-group"><label>Descontar saldo de bodega (SKU)</label><select id="fac-sku-descuento">' + skuOptions + '</select></div>' +
          '</div>' +
          '<div class="form-group"><label>Detalle de gastos operativos</label><input type="text" id="fac-detalle-gasto" list="list-fac-gasto" placeholder="Elige concepto o escribe (traslado, arreglos, trámites, cafetería)" />' + buildDatalistHtml("list-fac-gasto", ["Traslado, arreglos florales y trámites", "Cafetería, atención familiar y logística", "Cremación / inhumación y mantenimiento"]) + '</div>' +
          '<div id="fac-preview-box"></div>' +
          '<button type="submit" class="btn-navy">Registrar Factura y Costos</button>' +
        '</form>' +
        '<div style="margin-top:1.1rem;"><strong style="font-size:0.92rem;color:#0f172a;">Comprobantes registrados</strong>' + facHtml + '</div>';

      window.nexoraRefreshFacturaPreview();
    } else if (mod.id === "reportes") {
      injectInteractiveChartStyles();

      const ingresos = roundMoney(wData.facturas.reduce(function (acc, f) { return acc + Number(f.subtotal || 0); }, 0));
      const ivaTotal = roundMoney(wData.facturas.reduce(function (acc, f) { return acc + Number(f.iva || 0); }, 0));
      const totalFacturado = roundMoney(ingresos + ivaTotal);
      const gastos = roundMoney(wData.facturas.reduce(function (acc, f) { return acc + Number(f.gastoOperativo || 0); }, 0));
      const gananciaNeta = roundMoney(ingresos - gastos);
      const cobradoFacturas = roundMoney(wData.facturas.reduce(function (acc, f) { return acc + Number(f.montoCobrado ?? f.total ?? 0); }, 0));
      const abonoProformas = roundMoney(wData.proformas.reduce(function (acc, p) { return acc + Number(p.abono || 0); }, 0));
      const cobradoTotal = roundMoney(cobradoFacturas + abonoProformas);
      const saldoFacturas = roundMoney(wData.facturas.reduce(function (acc, f) { return acc + Number(f.saldoPorCobrar || 0); }, 0));
      const saldoProformas = roundMoney(wData.proformas.reduce(function (acc, p) { return acc + Number(p.saldoPendiente || 0); }, 0));
      const saldoTotalPorCobrar = roundMoney(saldoFacturas + saldoProformas);
      const margenNum = ingresos > 0 ? Math.max(0, Math.min(100, roundMoney((gananciaNeta / ingresos) * 100))) : 0;
      const margenPct = margenNum.toFixed(1);
      const ticketNum = wData.facturas.length > 0 ? roundMoney(ingresos / wData.facturas.length) : 0;
      const ticketPromedio = ticketNum.toFixed(2);
      const lowStock = wData.inventario.filter(function (i) { return Number(i.stock) <= Number(i.stockMin); }).length;
      const empLine = buildEmpresaSummaryLine(emp);

      const maxFin = Math.max(ingresos, totalFacturado, gastos, Math.max(0, gananciaNeta), ticketNum, 1);
      const scaleIng = (ingresos / maxFin).toFixed(3);
      const scaleFac = (totalFacturado / maxFin).toFixed(3);
      const scaleGas = (gastos / maxFin).toFixed(3);
      const scaleGan = (Math.max(0, gananciaNeta) / maxFin).toFixed(3);
      const scaleTkt = (ticketNum / maxFin).toFixed(3);
      const scaleMar = (margenNum / 100).toFixed(3);

      const totalCart = Math.max(cobradoTotal + saldoTotalPorCobrar, 0.01);
      const pctCob = Math.round((cobradoTotal / totalCart) * 100);
      const pctPend = Math.max(0, 100 - pctCob);
      const rMini = 13;
      const cMini = 2 * Math.PI * rMini;
      const dashCobTarget = ((pctCob / 100) * cMini).toFixed(2) + " " + cMini.toFixed(2);
      const dashZero = "0 " + cMini.toFixed(2);

      const totalInvItems = Math.max(wData.inventario.length, 1);
      const pctAlertas = Math.min(100, Math.round((lowStock / totalInvItems) * 100));
      const scaleAle = (pctAlertas / 100).toFixed(3);

      function buildKpiCard(key, title, valueText, scaleVal, fillHex, detailMsg, targetMod, actionLabel) {
        const pctLabel = Math.round(Number(scaleVal) * 100);
        const isSel = selectedReportKpiKey === key ? " kpi-card-selected" : "";
        return (
          '<div class="kpi-card kpi-card-interactive' + isSel + '" tabindex="0" role="button" ' +
            'onclick="nexoraOnKpiClick(\'' + escapeHtml(key) + '\', \'' + escapeHtml(targetMod) + '\', \'' + escapeHtml(detailMsg) + '\', this, false)" ' +
            'onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();nexoraOnKpiClick(\'' + escapeHtml(key) + '\', \'' + escapeHtml(targetMod) + '\', \'' + escapeHtml(detailMsg) + '\', this, false);}">' +
            '<small>' + escapeHtml(title) + '</small>' +
            '<strong>' + escapeHtml(valueText) + '</strong>' +
            '<svg viewBox="0 0 140 16" width="100%" height="16" style="margin-top:0.4rem;display:block;" aria-hidden="true">' +
              '<rect x="0" y="4" width="140" height="8" rx="4" fill="rgba(148,163,184,0.22)" />' +
              '<rect class="kpi-bar-fill" data-target-scale="' + escapeHtml(scaleVal) + '" x="0" y="4" width="140" height="8" rx="4" fill="' + fillHex + '" style="transform:scaleX(0.05);" />' +
            '</svg>' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.35rem;flex-wrap:wrap;margin-top:0.25rem;">' +
              '<span style="font-size:0.72rem;color:#cbd5e1;">' + pctLabel + '% ref.</span>' +
              '<button type="button" class="kpi-action-chip" data-go-module="' + escapeHtml(targetMod) + '" onclick="event.stopPropagation();nexoraSelectModule(\'' + escapeHtml(targetMod) + '\');">' + escapeHtml(actionLabel || "Ver detalle") + '</button>' +
            '</div>' +
          '</div>'
        );
      }

      const detailSaldo = "Saldo por cobrar: $" + saldoTotalPorCobrar.toFixed(2) + " (" + pctPend + "% pendiente) vs. Cobrado: $" + cobradoTotal.toFixed(2) + " (" + pctCob + "%).";
      const carteraSelClass = selectedReportKpiKey === "cartera" ? " kpi-card-selected" : "";
      const carteraCardHtml =
        '<div class="kpi-card kpi-card-interactive' + carteraSelClass + '" tabindex="0" role="button" ' +
          'onclick="nexoraOnKpiClick(\'cartera\', \'facturacion\', \'' + escapeHtml(detailSaldo) + '\', this, false)" ' +
          'onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();nexoraOnKpiClick(\'cartera\', \'facturacion\', \'' + escapeHtml(detailSaldo) + '\', this, false);}">' +
          '<small>Saldo por Cobrar</small>' +
          '<strong>$' + saldoTotalPorCobrar.toFixed(2) + '</strong>' +
          '<div style="display:flex;align-items:center;gap:0.55rem;margin-top:0.35rem;">' +
            '<svg viewBox="0 0 34 34" width="32" height="32" style="flex-shrink:0;" aria-hidden="true">' +
              '<circle cx="17" cy="17" r="' + rMini + '" fill="none" stroke="rgba(148,163,184,0.25)" stroke-width="5" />' +
              '<circle class="kpi-ring-arc" data-target-dash="' + escapeHtml(dashCobTarget) + '" cx="17" cy="17" r="' + rMini + '" fill="none" stroke="#f59e0b" stroke-width="5" ' +
                'stroke-dasharray="' + dashZero + '" transform="rotate(-90 17 17)" />' +
            '</svg>' +
            '<div style="font-size:0.73rem;color:#cbd5e1;line-height:1.25;">Cobrado: $' + cobradoTotal.toFixed(2) + ' (' + pctCob + '%)</div>' +
          '</div>' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.35rem;flex-wrap:wrap;margin-top:0.25rem;">' +
            '<span style="font-size:0.72rem;color:#fde68a;">' + pctPend + '% pendiente</span>' +
            '<button type="button" class="kpi-action-chip" data-go-module="facturacion" onclick="event.stopPropagation();nexoraSelectModule(\'facturacion\');">Ver cartera</button>' +
          '</div>' +
        '</div>';

      const maxBarChart = Math.max(ingresos, gastos, Math.max(0, gananciaNeta), 1);
      const hIng = Math.max(8, Math.round((ingresos / maxBarChart) * 90));
      const hGas = Math.max(8, Math.round((gastos / maxBarChart) * 90));
      const hGan = Math.max(8, Math.round((Math.max(0, gananciaNeta) / maxBarChart) * 90));

      const rDonut = 30;
      const cDonut = 2 * Math.PI * rDonut;
      const arcCob = ((pctCob / 100) * cDonut).toFixed(2);
      const arcPen = ((pctPend / 100) * cDonut).toFixed(2);

      const trendSeries = wData.facturas.slice(0, 6).reverse();
      const maxTrendVal = Math.max.apply(
        null,
        [1].concat(
          trendSeries.map(function (f) {
            return Math.max(
              Number(f.subtotal || 0),
              Number(f.gastoOperativo || 0),
              Number(f.subtotal || 0) - Number(f.gastoOperativo || 0),
              0
            );
          })
        )
      );

      const trendPoints = trendSeries.map(function (f, idx) {
        const x = trendSeries.length === 1 ? 150 : 35 + idx * (220 / (trendSeries.length - 1));
        const val = Math.max(0, Number(f.subtotal || 0) - Number(f.gastoOperativo || 0));
        const y = 95 - Math.round((val / maxTrendVal) * 70);
        return {
          x: x,
          y: y,
          label: String(f.comprobante || ("#" + (idx + 1))).slice(-6),
          val: val
        };
      });

      const polylineStr = trendPoints.map(function (pt) { return pt.x + "," + pt.y; }).join(" ");
      const dotsSvg = trendPoints.map(function (pt) {
        return (
          '<g>' +
            '<circle cx="' + pt.x + '" cy="' + pt.y + '" r="4" fill="#38bdf8" />' +
            '<text x="' + pt.x + '" y="' + Math.max(10, pt.y - 7) + '" text-anchor="middle" fill="#e2e8f0" font-size="8" font-weight="700">$' + pt.val.toFixed(0) + '</text>' +
            '<text x="' + pt.x + '" y="112" text-anchor="middle" fill="#94a3b8" font-size="8">' + escapeHtml(pt.label) + '</text>' +
          '</g>'
        );
      }).join("");

      const trendPanelHtml =
        '<div class="exec-chart-panel" style="margin-top:1rem;">' +
          '<strong style="font-size:0.9rem;color:#ffffff;">Tendencia de Ganancia Neta por Comprobante</strong>' +
          (trendPoints.length > 0
            ? '<svg viewBox="0 0 290 122" width="100%" height="122" style="margin-top:0.5rem;display:block;" aria-hidden="true">' +
                '<line x1="25" y1="95" x2="265" y2="95" stroke="rgba(148,163,184,0.35)" stroke-width="1" />' +
                (trendPoints.length > 1
                  ? '<polyline fill="none" stroke="#4ade80" stroke-width="2.5" points="' + polylineStr + '" />'
                  : '') +
                dotsSvg +
              '</svg>'
            : '<p style="font-size:0.82rem;color:#94a3b8;margin-top:0.45rem;">Agrega comprobantes en Facturación y Gastos para visualizar la curva de tendencia.</p>') +
        '</div>';

      const rowsHtml = wData.facturas.length
        ? wData.facturas.slice(0, 6).map(function (f) {
            const sub = Number(f.subtotal || 0);
            const gas = Number(f.gastoOperativo || 0);
            const net = roundMoney(sub - gas);
            return (
              '<tr>' +
                '<td><strong>' + escapeHtml(f.comprobante || f.id) + '</strong></td>' +
                '<td>' + escapeHtml(f.cliente || "—") + '</td>' +
                '<td>$' + sub.toFixed(2) + '</td>' +
                '<td style="color:#fbbf24;">$' + gas.toFixed(2) + '</td>' +
                '<td style="color:#4ade80;"><strong>$' + net.toFixed(2) + '</strong></td>' +
              '</tr>'
            );
          }).join("")
        : '<tr><td colspan="5" style="color:#94a3b8;">Registra comprobantes en Facturación y Gastos para ver el detalle por operación.</td></tr>';

      const drilldownHtml =
        '<div id="reportes-drilldown-panel" class="exec-drilldown-grid">' +
          '<div class="exec-chart-panel">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">' +
              '<strong style="font-size:0.9rem;color:#ffffff;">Ingresos, Gastos y Ganancia Neta</strong>' +
              '<button type="button" class="btn-back" data-go-module="facturacion" style="padding:0.25rem 0.65rem;font-size:0.74rem;background:#1d4ed8;color:#ffffff;border-color:#93c5fd;" onclick="event.stopPropagation();nexoraSelectModule(\'facturacion\');">Gestionar facturas</button>' +
            '</div>' +
            '<svg viewBox="0 0 260 132" width="100%" height="132" style="margin-top:0.5rem;display:block;" aria-hidden="true">' +
              '<line x1="20" y1="108" x2="245" y2="108" stroke="rgba(148,163,184,0.35)" stroke-width="1" />' +
              '<rect x="38" y="' + (108 - hIng) + '" width="42" height="' + hIng + '" rx="4" fill="#3b82f6" />' +
              '<text x="59" y="' + Math.max(12, 102 - hIng) + '" text-anchor="middle" fill="#e2e8f0" font-size="9" font-weight="700">$' + ingresos.toFixed(0) + '</text>' +
              '<text x="59" y="122" text-anchor="middle" fill="#94a3b8" font-size="9">Ingresos</text>' +
              '<rect x="109" y="' + (108 - hGas) + '" width="42" height="' + hGas + '" rx="4" fill="#f59e0b" />' +
              '<text x="130" y="' + Math.max(12, 102 - hGas) + '" text-anchor="middle" fill="#fde68a" font-size="9" font-weight="700">$' + gastos.toFixed(0) + '</text>' +
              '<text x="130" y="122" text-anchor="middle" fill="#94a3b8" font-size="9">Gastos</text>' +
              '<rect x="180" y="' + (108 - hGan) + '" width="42" height="' + hGan + '" rx="4" fill="#22c55e" />' +
              '<text x="201" y="' + Math.max(12, 102 - hGan) + '" text-anchor="middle" fill="#86efac" font-size="9" font-weight="700">$' + Math.max(0, gananciaNeta).toFixed(0) + '</text>' +
              '<text x="201" y="122" text-anchor="middle" fill="#94a3b8" font-size="9">Ganancia</text>' +
            '</svg>' +
          '</div>' +
          '<div class="exec-chart-panel">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">' +
              '<strong style="font-size:0.9rem;color:#ffffff;">Cobrado vs. Saldo por Cobrar</strong>' +
              '<button type="button" class="btn-back" data-go-module="proformas" style="padding:0.25rem 0.65rem;font-size:0.74rem;background:#1d4ed8;color:#ffffff;border-color:#93c5fd;" onclick="event.stopPropagation();nexoraSelectModule(\'proformas\');">Ver proformas</button>' +
            '</div>' +
            '<div style="display:flex;align-items:center;gap:1rem;margin-top:0.55rem;flex-wrap:wrap;">' +
              '<svg viewBox="0 0 84 84" width="84" height="84" style="flex-shrink:0;" aria-hidden="true">' +
                '<circle cx="42" cy="42" r="' + rDonut + '" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="11" />' +
                '<circle cx="42" cy="42" r="' + rDonut + '" fill="none" stroke="#22c55e" stroke-width="11" ' +
                  'stroke-dasharray="' + arcCob + ' ' + cDonut.toFixed(2) + '" transform="rotate(-90 42 42)" />' +
                '<circle cx="42" cy="42" r="' + rDonut + '" fill="none" stroke="#f59e0b" stroke-width="11" ' +
                  'stroke-dasharray="' + arcPen + ' ' + cDonut.toFixed(2) + '" stroke-dashoffset="-' + arcCob + '" transform="rotate(-90 42 42)" />' +
                '<text x="42" y="45" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="800">' + pctCob + '%</text>' +
              '</svg>' +
              '<div style="font-size:0.8rem;line-height:1.55;">' +
                '<div><span style="color:#22c55e;font-weight:800;">● Cobrado:</span> $' + cobradoTotal.toFixed(2) + ' (' + pctCob + '%)</div>' +
                '<div><span style="color:#f59e0b;font-weight:800;">● Por cobrar:</span> $' + saldoTotalPorCobrar.toFixed(2) + ' (' + pctPend + '%)</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        trendPanelHtml +
        '<div class="exec-chart-panel" style="margin-top:1rem;">' +
          '<strong style="font-size:0.9rem;color:#ffffff;">Resumen por Comprobante</strong>' +
          '<div style="overflow-x:auto;">' +
            '<table class="exec-table">' +
              '<thead><tr><th>Comprobante</th><th>Cliente</th><th>Ingreso Neto</th><th>Gasto</th><th>Ganancia</th></tr></thead>' +
              '<tbody>' + rowsHtml + '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>';

      box.innerHTML =
        buildExecutiveHeaderHtml(mod, wData.facturas.length + " servicios facturados", "Habilitado") +
        '<div id="kpi-interactive-readout" class="saved-list-item" style="margin-bottom:0.85rem;background:#0b1f3d;color:#e2e8f0;border-color:rgba(148,163,184,0.3);font-size:0.84rem;">' +
          'Haz clic o pasa el cursor por cualquier tarjeta azul para inspeccionar el indicador o abrir su módulo.' +
        '</div>' +
        (empLine
          ? '<div class="saved-list-item" style="margin-bottom:0.85rem;background:#f8fafc;border-color:#cbd5e1;"><strong style="color:#0f172a;">Reporte emitido por:</strong> ' + escapeHtml(empLine) + '</div>'
          : "") +
        '<div class="kpi-grid">' +
          buildKpiCard(
            "ingresos",
            "Ingresos Netos (Sin IVA)",
            "$" + ingresos.toFixed(2),
            scaleIng,
            "#60a5fa",
            "Ingresos netos (sin IVA): $" + ingresos.toFixed(2) + " en " + wData.facturas.length + " comprobante(s).",
            "facturacion",
            "Facturación"
          ) +
          buildKpiCard(
            "facturado",
            "Total Facturado (Con IVA)",
            "$" + totalFacturado.toFixed(2),
            scaleFac,
            "#38bdf8",
            "Total facturado: $" + totalFacturado.toFixed(2) + " (Subtotal $" + ingresos.toFixed(2) + " + IVA 15% $" + ivaTotal.toFixed(2) + ").",
            "facturacion",
            "Facturación"
          ) +
          buildKpiCard(
            "gastos",
            "Gastos Operativos",
            "$" + gastos.toFixed(2),
            scaleGas,
            "#fbbf24",
            "Gastos operativos registrados: $" + gastos.toFixed(2) + (ingresos > 0 ? " (" + ((gastos / ingresos) * 100).toFixed(1) + "% de ingresos netos)." : "."),
            "facturacion",
            "Ver gastos"
          ) +
          buildKpiCard(
            "ganancia",
            "Ganancia Neta Real",
            "$" + gananciaNeta.toFixed(2),
            scaleGan,
            "#4ade80",
            "Ganancia neta real: $" + gananciaNeta.toFixed(2) + " (Ingresos netos $" + ingresos.toFixed(2) + " - Gastos $" + gastos.toFixed(2) + ").",
            "facturacion",
            "Ver margen"
          ) +
          carteraCardHtml +
          buildKpiCard(
            "margen",
            "Margen Neto",
            margenPct + "%",
            scaleMar,
            "#34d399",
            "Margen neto sobre ingresos sin IVA: " + margenPct + "% ($" + gananciaNeta.toFixed(2) + " de $" + ingresos.toFixed(2) + ").",
            "facturacion",
            "Facturación"
          ) +
          buildKpiCard(
            "ticket",
            "Ticket Promedio",
            "$" + ticketPromedio,
            scaleTkt,
            "#93c5fd",
            "Ticket promedio por factura: $" + ticketPromedio + " (" + wData.facturas.length + " factura(s) emitida(s)).",
            "proformas",
            "Proformas"
          ) +
          buildKpiCard(
            "alertas",
            "Expedientes / Alertas Stock",
            wData.expedientes.length + " / " + lowStock,
            scaleAle,
            lowStock > 0 ? "#f87171" : "#4ade80",
            "Expedientes activos: " + wData.expedientes.length + " • Ítems con stock bajo o en mínimo: " + lowStock + " de " + wData.inventario.length + ".",
            "inventario",
            "Inventario"
          ) +
        '</div>' +
        drilldownHtml;

      animateReportChartsInBox(box);
    } else if (mod.id === "multibodega") {
      const sedesList = getKnownSedesList(wData);
      const skuDatalist = buildDatalistHtml(
        "list-trf-skus",
        (wData.inventario || []).map(function (i) { return String(i.sku || "").trim(); })
      );

      const trfHtml = wData.transferencias.length
        ? wData.transferencias.map(function (t) {
            return (
              '<div class="saved-list-item">' +
                '<strong style="color:#0f172a;">' + escapeHtml(t.id) + ' (' + escapeHtml(t.fecha) + ')</strong> — ' + escapeHtml(t.origen) + ' → <strong style="color:#1d4ed8;">' + escapeHtml(t.destino) + '</strong><br/>' +
                '<span style="color:#475569;">Ítem: ' + escapeHtml(t.item) + ' (Cant: ' + Number(t.cantidad) + ') • Responsable: ' + escapeHtml(t.responsable) + '</span>' +
              '</div>'
            );
          }).join("")
        : '<p style="font-size:0.86rem;color:#64748b;margin-top:0.5rem;">Aún no hay transferencias entre sedes o bodegas registradas.</p>';

      box.innerHTML =
        buildExecutiveHeaderHtml(mod, wData.transferencias.length + " traslados", "Habilitado") +
        '<form onsubmit="nexoraSaveTransferencia(event)">' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Sucursal / Bodega de origen</label><input type="text" id="trf-origen" list="list-trf-sedes" placeholder="Elige o escribe origen (Ej. Matriz)" required /></div>' +
            '<div class="form-group"><label>Sucursal / Bodega de destino</label><input type="text" id="trf-destino" list="list-trf-sedes" placeholder="Elige o escribe destino (Ej. Sucursal Norte)" required /></div>' +
          '</div>' +
          buildDatalistHtml("list-trf-sedes", sedesList) +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>Cofre / Urna / Insumo (SKU)</label><input type="text" id="trf-item" list="list-trf-skus" placeholder="Elige o escribe SKU" required />' + skuDatalist + '</div>' +
            '<div class="form-group"><label>Cantidad</label><input type="number" id="trf-cantidad" min="1" value="1" required /></div>' +
            '<div class="form-group"><label>Responsable de traslado</label><input type="text" id="trf-responsable" placeholder="Nombre del encargado" /></div>' +
          '</div>' +
          '<div class="form-group"><label>Motivo del movimiento</label><input type="text" id="trf-motivo" list="list-trf-motivos" placeholder="Elige o escribe motivo del movimiento" />' + buildDatalistHtml("list-trf-motivos", ["Reabastecimiento por velación en sucursal", "Reposición de inventario por baja existencia", "Traslado para ceremonia o cremación"]) + '</div>' +
          '<button type="submit" class="btn-navy">Registrar Transferencia</button>' +
        '</form>' +
        '<div style="margin-top:1.1rem;"><strong style="font-size:0.92rem;color:#0f172a;">Movimientos registrados</strong>' + trfHtml + '</div>';
    }
  };

  function ensureEmpresaBannerContainer() {
    const dash = document.getElementById("view-dashboard");
    if (!dash) return null;
    let banner = document.getElementById("empresa-banner-container");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "empresa-banner-container";
      dash.insertBefore(banner, dash.firstChild);
    }
    return banner;
  }

  function renderClientDashboard(info) {
    currentDashboardState = info;
    isMiCuentaViewOpen = false;
    lastActiveModuleId = "proformas";
    ensureEmpresaBannerContainer();
    renderEmpresaBanner();
    hideInternalDuplicateLogoutButtons();

    const badgeEl = document.getElementById("user-plan-badge");
    const welcomeEl = document.getElementById("user-welcome-text");
    const detailsEl = document.getElementById("user-license-details");
    const alertBox = document.getElementById("client-expiration-alert");
    const limitsEl = document.getElementById("user-plan-limits-text");
    const sidebarEl = document.getElementById("user-modules-sidebar");

    const isExpired = info.estado === "vencida";
    const activeTier = resolvePlanTier(info.plan);
    const activeRank = isExpired ? 0 : (TIER_RANK[activeTier] || 1);

    if (badgeEl) badgeEl.textContent = isExpired ? "Licencia Caducada" : info.plan;
    if (welcomeEl) welcomeEl.textContent = "Sesión de " + info.clientName + " (" + info.email + ")";

    if (alertBox) {
      if (isExpired) {
        alertBox.style.display = "block";
        alertBox.className = "status-msg show error";
        alertBox.innerHTML = "<strong>Tu licencia ha caducado.</strong> Contacta a administración para renovar tu plan.";
      } else if (info.alerta3Dias && info.diasRestantes !== null) {
        alertBox.style.display = "block";
        alertBox.className = "status-msg show warning";
        alertBox.innerHTML = "<strong>Aviso importante:</strong> Tu acceso vence en <strong>" + escapeHtml(info.diasRestantes) + " día(s)</strong> (" + escapeHtml(formatDateShort(info.fechaVencimiento)) + ").";
      } else {
        alertBox.style.display = "none";
      }
    }

    if (detailsEl) {
      detailsEl.innerHTML =
        "<div><strong>Usuario:</strong> " + escapeHtml(info.email) + "</div>" +
        "<div><strong>Plan:</strong> " + escapeHtml(info.plan) + "</div>" +
        "<div><strong>Código:</strong> " + escapeHtml(info.licenseCode) + "</div>" +
        "<div><strong>Vence:</strong> " + escapeHtml(formatDateShort(info.fechaVencimiento)) + "</div>";
    }

    if (limitsEl) {
      limitsEl.textContent = isExpired
        ? "Licencia vencida: renueva tu plan para reactivar los módulos."
        : getPlanLimitsDescription(info);
    }

    if (sidebarEl) {
      sidebarEl.innerHTML = NEXORA_MODULES.map(function (mod) {
        const neededRank = TIER_RANK[mod.minTier] || 1;
        const unlocked = !isExpired && activeRank >= neededRank;
        return (
          '<button type="button" class="sidebar-mod-btn ' + (unlocked ? "" : "locked") + '" ' +
            'data-mod-id="' + escapeHtml(mod.id) + '" ' +
            'onclick="nexoraSelectModule(\'' + escapeHtml(mod.id) + '\')">' +
            '<span>' + escapeHtml(mod.title) + '</span>' +
            '<span class="sidebar-mod-tag">' + (unlocked ? "Activo" : "Corporativo") + '</span>' +
          '</button>'
        );
      }).join("");
    }

    window.nexoraGoView("view-dashboard");
    window.nexoraSelectModule("proformas");
  }

  window.nexoraLogin = async function (event) {
    if (event) event.preventDefault();
    clearStatusMessage("login-status");

    const sb = getSupabaseClient();
    if (!sb) {
      showStatusMessage("login-status", "No se pudo conectar con Supabase. Recarga la página.", "error");
      return;
    }

    const email = normalizeEmail(document.getElementById("login-correo")?.value);
    const password = String(document.getElementById("login-password")?.value || "");
    const submitBtn = document.getElementById("btn-submit-login");

    if (!isValidEmail(email) || !password) {
      showStatusMessage("login-status", "Ingresa tu correo y contraseña.", "error");
      return;
    }

    if (submitBtn) submitBtn.disabled = true;
    showStatusMessage("login-status", "Verificando credenciales...", "warning");

    try {
      const loginPromise = sb.auth.signInWithPassword({ email: email, password: password });
      const timeoutPromise = new Promise(function (_, reject) {
        setTimeout(function () {
          reject(new Error("Tiempo de espera agotado al conectar con Supabase."));
        }, 12000);
      });

      const res = await Promise.race([loginPromise, timeoutPromise]);
      if (res.error || !res.data || !res.data.user) {
        showStatusMessage("login-status", "Acceso denegado: " + ((res.error && res.error.message) || "Credenciales inválidas"), "error");
        return;
      }

      clearStatusMessage("login-status");
      savePersistedSession(res.data.user);
      updateHeaderSessionButton(res.data.user);
      await handleAuthenticatedUser(res.data.user);
    } catch (err) {
      console.error("Error al iniciar sesión:", err);
      showStatusMessage("login-status", err && err.message ? err.message : "Error de conexión.", "error");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  };

  window.nexoraOpenAdminPanel = async function () {
    const sb = getSupabaseClient();
    if (!sb) return;
    const userRes = await sb.auth.getUser();
    const currentUser = userRes?.data?.user || activeSystemUser;
    if (!isAdminEmail(currentUser?.email || "")) {
      showStatusMessage("login-status", "Acceso exclusivo para la administradora principal nexoraec@yahoo.com.", "error");
      return;
    }
    activeSystemUser = currentUser;
    savePersistedSession(currentUser);
    updateHeaderSessionButton(currentUser);
    window.nexoraGoView("view-admin");
    await window.nexoraAdminRefresh();
  };

  window.nexoraAdminRefresh = async function () {
    clearStatusMessage("admin-status");
    const sb = getSupabaseClient();
    if (!sb) return;
    const listContainer = document.getElementById("admin-licenses-list");
    if (listContainer) listContainer.innerHTML = "<p style='color:#64748b;'>Cargando solicitudes y licencias...</p>";

    try {
      const res = await sb.rpc("nexora_admin_listar_licencias");
      if (res.error) {
        const msg = String(res.error.message || "No se pudieron cargar las licencias.");
        if (listContainer) listContainer.innerHTML = "";
        showStatusMessage(
          "admin-status",
          msg.includes("created_at")
            ? "La función en Supabase referencia 'l.created_at' que no existe en tu tabla. Actualiza el ORDER BY en nexora_admin_listar_licencias en Supabase."
            : msg,
          "error"
        );
        return;
      }
      if (!res.data || res.data.ok !== true) {
        if (listContainer) listContainer.innerHTML = "";
        showStatusMessage("admin-status", (res.data && res.data.mensaje) || "No se pudieron cargar las licencias.", "error");
        return;
      }
      adminLicensesCache = Array.isArray(res.data.licencias) ? res.data.licencias : [];
      renderAdminLicensesTable(adminLicensesCache);
    } catch (err) {
      console.error("Error cargando licencias admin:", err);
      if (listContainer) listContainer.innerHTML = "";
      showStatusMessage("admin-status", "Error de red al consultar licencias.", "error");
    }
  };

  window.nexoraAdminFilter = function (filterType) {
    if (!filterType || filterType === "todas") {
      renderAdminLicensesTable(adminLicensesCache);
      return;
    }
    const filtered = adminLicensesCache.filter(function (item) {
      const est = String(item.estado || "").toLowerCase();
      if (filterType === "pendientes") return est.includes("pendiente");
      if (filterType === "por_vencer") {
        return (est === "aprobada" || est === "activa" || est === "usada") && item.dias_restantes !== null && item.dias_restantes <= 3;
      }
      if (filterType === "vencidas") return est === "vencida";
      return true;
    });
    renderAdminLicensesTable(filtered);
  };

  function renderAdminLicensesTable(items) {
    const container = document.getElementById("admin-licenses-list");
    if (!container) return;
    if (!items || items.length === 0) {
      container.innerHTML = "<p style='color:#64748b;font-size:0.9rem;'>No hay registros en esta categoría.</p>";
      return;
    }

    container.innerHTML = items.map(function (lic) {
      const estado = String(lic.estado || "pendiente").toLowerCase();
      const isPending = estado.includes("pendiente");
      const safeCode = escapeHtml(lic.codigo || "");
      const safeEmail = escapeHtml(lic.correo_comprador || "");
      const safeName = escapeHtml(lic.nombre_comprador || "Cliente");
      const safePlan = escapeHtml(lic.plan || "Plan Esencial");

      return (
        '<div class="saved-list-item">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.45rem;">' +
            '<strong style="color:#0f172a;">' + safeCode + ' — ' + safePlan + ' ($' + Number(lic.monto_usd || 0).toFixed(2) + ')</strong>' +
            '<span class="pill-tag">' + escapeHtml(estado.toUpperCase()) + '</span>' +
          '</div>' +
          '<p style="font-size:0.86rem;color:#334155;margin-bottom:0.25rem;"><strong>Cliente:</strong> ' + safeName + ' (' + safeEmail + ')</p>' +
          '<p style="font-size:0.82rem;color:#64748b;margin-bottom:0.75rem;"><strong>Período:</strong> ' + escapeHtml((lic.modalidad_periodo || "mensual").toUpperCase()) + ' | <strong>Vence:</strong> ' + escapeHtml(formatDateShort(lic.fecha_vencimiento)) + '</p>' +
          '<div style="display:flex;gap:0.5rem;flex-wrap:wrap;">' +
            '<button type="button" class="btn-green" style="padding:0.45rem 0.85rem;font-size:0.8rem;" onclick="nexoraAdminApprove(\'' + safeCode + '\', \'mensual\')">' + (isPending ? "Aprobar Mensual (30d)" : "Renovar Mensual (+30d)") + '</button>' +
            '<button type="button" class="btn-navy" style="padding:0.45rem 0.85rem;font-size:0.8rem;" onclick="nexoraAdminApprove(\'' + safeCode + '\', \'anual\')">' + (isPending ? "Aprobar Anual (365d)" : "Renovar Anual (+365d)") + '</button>' +
            '<button type="button" class="btn-back" style="padding:0.45rem 0.85rem;font-size:0.8rem;" onclick="nexoraAdminSendMailClient(\'' + safeCode + '\')">Enviar por Correo</button>' +
          '</div>' +
        '</div>'
      );
    }).join("");
  }

  window.nexoraAdminApprove = async function (codigo, periodo) {
    clearStatusMessage("admin-status");
    const sb = getSupabaseClient();
    if (!sb) return;
    showStatusMessage("admin-status", "Activando licencia " + codigo + " (" + periodo + ")...", "warning");
    try {
      const res = await sb.rpc("nexora_admin_aprobar_licencia", { p_codigo: codigo, p_periodo: periodo });
      if (res.error || !res.data || res.data.ok !== true) {
        showStatusMessage("admin-status", (res.data && res.data.mensaje) || "No se pudo aprobar la licencia.", "error");
        return;
      }
      await window.nexoraAdminRefresh();
      showStatusMessage("admin-status", "Licencia " + res.data.codigo + " aprobada hasta el " + formatDateShort(res.data.fecha_vencimiento) + ".", "success");
    } catch (err) {
      console.error("Error aprobando licencia:", err);
      showStatusMessage("admin-status", "Error inesperado al aprobar la licencia.", "error");
    }
  };

  window.nexoraAdminSendMailClient = function (codigo) {
    const lic = adminLicensesCache.find(function (item) {
      return String(item.codigo || "").toUpperCase() === String(codigo || "").toUpperCase();
    });
    if (!lic) return;
    const subject = "Licencia Activada — " + NEXORA_CONFIG.APP_NAME + " (" + lic.codigo + ")";
    const body = [
      "Estimado/a " + (lic.nombre_comprador || "Cliente") + ",",
      "Tu licencia de " + NEXORA_CONFIG.APP_NAME + " ya está activa.",
      "• Plan: " + (lic.plan || "Plan Esencial"),
      "• Código: " + lic.codigo,
      "• Válida hasta: " + formatDateShort(lic.fecha_vencimiento),
      "Activa tu cuenta aquí: " + NEXORA_CONFIG.APP_PORTAL_URL + "?modo=activar"
    ].join("\n");
    window.location.href = "mailto:" + encodeURIComponent(lic.correo_comprador) + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
  };

  window.nexoraLogout = async function () {
    await clearActiveSystemSession(true);
    window.nexoraOpenLoginView();
  };

  document.addEventListener("DOMContentLoaded", async function () {
    document.addEventListener("click", function (ev) {
      const btn = ev.target && ev.target.closest ? ev.target.closest("[data-go-module]") : null;
      if (!btn) return;
      ev.preventDefault();
      ev.stopPropagation();
      const targetMod = btn.getAttribute("data-go-module");
      if (targetMod && currentDashboardState) {
        window.nexoraSelectModule(targetMod);
      }
    });

    injectInteractiveChartStyles();
    hideInternalDuplicateLogoutButtons();
    bindReturnToModuleButtons();
    injectOnboardingEmpresaFields();

    const sb = getSupabaseClient();
    const rawHash = window.location.hash || "";
    const isRecoveryInUrl = rawHash.includes("type=recovery");
    const hasAuthTokensInHash = rawHash.includes("access_token=") || isRecoveryInUrl;

    if (sb && hasAuthTokensInHash) {
      await new Promise(function (resolve) { setTimeout(resolve, 400); });
      const sessionRes = await sb.auth.getSession();
      const user = sessionRes?.data?.session?.user || null;
      if (user) {
        window.history.replaceState({}, "", window.location.pathname);
        if (isRecoveryInUrl) {
          recoveryHandled = true;
          window.nexoraGoView("view-reset-password");
          return;
        }
        await handleAuthenticatedUser(user);
        return;
      }
    }

    const persisted = readPersistedSession();
    let restoredUser = null;

    if (sb) {
      try {
        const sessionRes = await sb.auth.getSession();
        restoredUser = sessionRes?.data?.session?.user || null;
      } catch (_) {}
    }

    if (!restoredUser && persisted && persisted.email) {
      restoredUser = {
        id: persisted.id || null,
        email: persisted.email,
        user_metadata: {}
      };
    }

    if (restoredUser && restoredUser.email) {
      await handleAuthenticatedUser(restoredUser);
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const qrToken = params.get("q") || params.get("qr") || "";
    const modo = (params.get("modo") || "").toLowerCase();
    const plan = params.get("plan") || "";

    if (modo === "login") { window.nexoraOpenLoginView(); return; }
    if (modo === "demo") { window.nexoraGoView("view-demo"); return; }
    if (modo === "activar") { window.nexoraGoView("view-activar"); return; }
    if (modo === "comprar") { window.nexoraGoView("view-comprar", { planName: plan }); return; }

    window.nexoraGoView("view-principal");
    if (qrToken) {
      renderPublicQrVerificationModal(qrToken);
    }
  });
})();