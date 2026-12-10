// ============================================================================
// NEXORA SUITE - APP.JS COMPLETO Y OPERATIVO (100%)
// ============================================================================

const NEXORA_CONFIG = {
  APP_NAME: "Nexora Suite",
  SUPABASE_URL: "https://fmsjkibcczmjsxoodzae.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_JY2cBrl5RAp1dqbjgTC3SA_-DAKJknF",
  WHATSAPP_NUMBER: "593999140028", // Formato internacional sin '+' ni espacios
  REDIRECT_URL_AFTER_LOGIN: "", // Opcional: ej. "sistema.html"
  SESSION_STORAGE_KEY: "nexora_suite_active_session_v1",
  DEMO_STORAGE_KEY: "nexora_suite_demo_session_v1",
  PENDING_LICENSE_KEY: "nexora_suite_pending_license_v1"
};

const VIEW_LABELS = {
  "view-principal": "Pantalla Principal",
  "view-login": "Iniciar sesión",
  "view-demo": "Demo 72 Horas",
  "view-comprar": "Comprar por WhatsApp",
  "view-activar": "Activar Licencia",
  "view-dashboard": "Panel Ejecutivo"
};

// ============================================================================
// INICIALIZACIÓN SEGURA DE SUPABASE
// ============================================================================
function createSupabaseInstance() {
  try {
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      return null;
    }
    const url = String(NEXORA_CONFIG.SUPABASE_URL || "").trim();
    const key = String(NEXORA_CONFIG.SUPABASE_ANON_KEY || "").trim();
    if (!url.startsWith("https://") || key.length < 20) {
      return null;
    }
    return window.supabase.createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  } catch (err) {
    console.error("Error inicializando Supabase:", err);
    return null;
  }
}

const supabase = createSupabaseInstance();

// ============================================================================
// NAVEGACIÓN ENTRE VISTAS Y REGRESO A PANTALLA PRINCIPAL
// ============================================================================
function showOnlyView(viewId) {
  const targetId = document.getElementById(viewId) ? viewId : "view-principal";
  document.querySelectorAll(".view-section").forEach((section) => {
    const isMatch = section.id === targetId;
    section.style.display = isMatch ? "block" : "none";
    section.classList.toggle("active", isMatch);
  });

  const badge = document.getElementById("active-module-badge");
  if (badge) {
    badge.textContent = VIEW_LABELS[targetId] || "Nexora Suite";
  }
}

function selectPlanInPurchaseForm(planName, priceUsd = "", validityDays = "30") {
  const selectEl = document.getElementById("plan-select");
  if (!selectEl || !planName) return;

  const cleanPlan = String(planName).trim();
  let matched = false;

  for (const option of selectEl.options) {
    if (
      option.value.toLowerCase() === cleanPlan.toLowerCase() ||
      option.text.toLowerCase().includes(cleanPlan.toLowerCase())
    ) {
      selectEl.value = option.value;
      matched = true;
      break;
    }
  }

  if (!matched) {
    const numericPrice = Number(priceUsd);
    const formattedPrice =
      Number.isFinite(numericPrice) && numericPrice > 0
        ? numericPrice.toFixed(2)
        : "0.00";
    const opt = document.createElement("option");
    opt.value = cleanPlan;
    opt.dataset.precio = formattedPrice;
    opt.dataset.dias = validityDays || "30";
    opt.textContent =
      formattedPrice !== "0.00"
        ? `${cleanPlan} — $${formattedPrice} USD / mes`
        : cleanPlan;
    selectEl.appendChild(opt);
    selectEl.value = cleanPlan;
  }
}

function navigateToView(viewId, options = {}) {
  if (options.planName) {
    selectPlanInPurchaseForm(options.planName, options.priceUsd, options.validityDays);
  }
  showOnlyView(viewId);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function goToMainScreen() {
  if (window.location.search) {
    window.history.replaceState({}, "", window.location.pathname);
  }
  navigateToView("view-principal");
}

function goToSectionOnPrincipal(anchorId) {
  showOnlyView("view-principal");
  const cleanId = String(anchorId || "").replace(/^#/, "");
  if (!cleanId) {
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  setTimeout(() => {
    const target = document.getElementById(cleanId);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, 30);
}

// ============================================================================
// UTILIDADES DE FORMATO Y MENSAJES
// ============================================================================
function setStatusMessage(elementId, message, variant = "success") {
  const box = document.getElementById(elementId);
  if (!box) return;
  box.textContent = message;
  box.className = `status-msg show ${variant}`;
}

function clearStatusMessage(elementId) {
  const box = document.getElementById(elementId);
  if (!box) return;
  box.textContent = "";
  box.className = "status-msg";
}

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function normalizeLicenseCode(value) {
  return String(value || "").trim().toUpperCase();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function generateLicenseCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let partA = "";
  let partB = "";
  for (let i = 0; i < 4; i++) {
    partA += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
    partB += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
  }
  return `NXR-${partA}-${partB}`;
}

function openWhatsAppWithMessage(messageText, statusTargetId = "compra-status") {
  const cleanPhone = String(NEXORA_CONFIG.WHATSAPP_NUMBER || "").replace(/\D/g, "");
  if (!cleanPhone) {
    setStatusMessage(
      statusTargetId,
      "Configura tu número de WhatsApp en NEXORA_CONFIG.WHATSAPP_NUMBER dentro de app.js.",
      "error"
    );
    return;
  }
  const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(messageText)}`;
  window.open(waUrl, "_blank", "noopener,noreferrer");
}

// ============================================================================
// FLUJO 1: COMPRA POR TRANSFERENCIA VÍA WHATSAPP
// ============================================================================
function collectPurchaseFormData() {
  const planSelect = document.getElementById("plan-select");
  const modalitySelect = document.getElementById("compra-modalidad");
  const nameInput = document.getElementById("compra-nombre");
  const emailInput = document.getElementById("compra-correo");

  const selectedOption =
    planSelect && planSelect.selectedIndex >= 0
      ? planSelect.options[planSelect.selectedIndex]
      : null;

  const planName = planSelect ? String(planSelect.value || "Plan Esencial").trim() : "Plan Esencial";
  const priceUsd = selectedOption ? Number(selectedOption.dataset.precio || 0) : 0;
  const validityDays = selectedOption ? Number(selectedOption.dataset.dias || 30) : 30;
  const modalityLabel = modalitySelect
    ? String(modalitySelect.value || "Transferencia bancaria local (Ecuador)").trim()
    : "Transferencia bancaria local (Ecuador)";

  const isInternational = modalityLabel.toLowerCase().includes("internacional");
  const modalityCode = isInternational ? "transferencia_internacional" : "transferencia_local_ec";
  const buyerName = nameInput ? String(nameInput.value || "").trim() : "";
  const buyerEmail = emailInput ? normalizeEmail(emailInput.value) : "";

  return {
    planName,
    priceUsd: Number.isFinite(priceUsd) ? priceUsd : 0,
    validityDays: Number.isFinite(validityDays) && validityDays > 0 ? validityDays : 30,
    modalityLabel,
    modalityCode,
    isInternational,
    buyerName,
    buyerEmail
  };
}

async function persistTransferRequestInSupabase(payload) {
  if (!supabase) {
    return { saved: false, reason: "supabase_not_configured" };
  }

  try {
    const { data, error } = await supabase.rpc("nexora_registrar_solicitud_transferencia", {
      p_codigo: payload.licenseCode,
      p_plan: payload.planName,
      p_monto_usd: payload.priceUsd,
      p_nombre_comprador: payload.buyerName,
      p_correo_comprador: payload.buyerEmail,
      p_modalidad_pago: payload.modalityCode
    });

    if (error) {
      console.warn("Error RPC nexora_registrar_solicitud_transferencia:", error.message);
      return { saved: false, reason: error.message };
    }
    if (data && data.ok === false) {
      return { saved: false, reason: data.mensaje || "rpc_rejected" };
    }
    return { saved: true, data };
  } catch (err) {
    console.warn("Excepción al guardar solicitud de transferencia:", err);
    return { saved: false, reason: err.message || "network_error" };
  }
}

function buildWhatsAppTransferMessage(payload) {
  const lines = [
    `Hola, deseo comprar una licencia de *${NEXORA_CONFIG.APP_NAME}*.`,
    `• *Plan seleccionado:* ${payload.planName} ($${payload.priceUsd.toFixed(2)} USD / mes)`,
    `• *Modalidad de transferencia:* ${payload.modalityLabel}`,
    `• *Titular / Empresa:* ${payload.buyerName}`,
    `• *Correo de activación:* ${payload.buyerEmail}`,
    `• *Código de solicitud:* ${payload.licenseCode}`
  ];

  if (payload.isInternational) {
    lines.push(
      `• *Compra internacional:* Quedo atento a los datos bancarios internacionales y tiempos de acreditación.`
    );
  }

  lines.push(
    ``,
    `Por favor envíame los datos de cuenta bancaria para realizar la transferencia y enviarte el comprobante.`
  );

  return lines.join("\n");
}

async function handleWhatsAppPurchaseClick(event) {
  if (event) event.preventDefault();
  clearStatusMessage("compra-status");

  const data = collectPurchaseFormData();

  if (!data.buyerName) {
    setStatusMessage(
      "compra-status",
      "Por favor ingresa tu nombre completo o el nombre de tu empresa.",
      "error"
    );
    document.getElementById("compra-nombre")?.focus();
    return;
  }

  if (!isValidEmail(data.buyerEmail)) {
    setStatusMessage(
      "compra-status",
      "Ingresa un correo electrónico válido donde recibirás y activarás tu licencia.",
      "error"
    );
    document.getElementById("compra-correo")?.focus();
    return;
  }

  const licenseCode = generateLicenseCode();
  const fullPayload = { ...data, licenseCode };

  setStatusMessage(
    "compra-status",
    `Registrando solicitud ${licenseCode} y abriendo WhatsApp...`,
    "warning"
  );

  const dbResult = await persistTransferRequestInSupabase(fullPayload);

  try {
    localStorage.setItem(
      NEXORA_CONFIG.PENDING_LICENSE_KEY,
      JSON.stringify({
        codigo: licenseCode,
        correo: data.buyerEmail,
        plan: data.planName,
        modalidad: data.modalityLabel,
        fecha: new Date().toISOString()
      })
    );
  } catch (_) {}

  const regEmailInput = document.getElementById("reg-correo");
  const regCodeInput = document.getElementById("reg-codigo");
  if (regEmailInput && !regEmailInput.value) regEmailInput.value = data.buyerEmail;
  if (regCodeInput && !regCodeInput.value) regCodeInput.value = licenseCode;

  openWhatsAppWithMessage(buildWhatsAppTransferMessage(fullPayload), "compra-status");

  if (dbResult.saved) {
    setStatusMessage(
      "compra-status",
      `Solicitud ${licenseCode} registrada. Envía tu comprobante por WhatsApp; una vez aprobado el pago, activa tu cuenta en "Activar Licencia".`,
      "success"
    );
  } else {
    setStatusMessage(
      "compra-status",
      `WhatsApp abierto con la referencia ${licenseCode}. Envía tu comprobante para activar tu licencia.`,
      "success"
    );
  }
}

// ============================================================================
// FLUJO 2: DEMO DE 72 HORAS
// ============================================================================
function handleDemoSubmit(event) {
  event.preventDefault();
  clearStatusMessage("demo-status");

  const orgName = String(document.getElementById("demo-organizacion")?.value || "").trim();
  const demoEmail = normalizeEmail(document.getElementById("demo-correo")?.value);

  if (!orgName) {
    setStatusMessage("demo-status", "Ingresa el nombre de tu funeraria u organización.", "error");
    return;
  }

  if (!isValidEmail(demoEmail)) {
    setStatusMessage("demo-status", "Ingresa un correo electrónico válido para la demo.", "error");
    return;
  }

  const now = Date.now();
  const expiresAt = now + 72 * 60 * 60 * 1000;

  const demoSession = {
    isDemo: true,
    organization: orgName,
    email: demoEmail,
    plan: "Demo 72 Horas",
    licenseCode: "DEMO-72H",
    startedAt: new Date(now).toISOString(),
    expiresAt: new Date(expiresAt).toISOString()
  };

  try {
    sessionStorage.setItem(NEXORA_CONFIG.DEMO_STORAGE_KEY, JSON.stringify(demoSession));
  } catch (_) {}

  if (NEXORA_CONFIG.REDIRECT_URL_AFTER_LOGIN) {
    window.location.href = NEXORA_CONFIG.REDIRECT_URL_AFTER_LOGIN;
    return;
  }

  renderDemoDashboard(demoSession);
}

function renderDemoDashboard(demoSession) {
  const badgeEl = document.getElementById("user-plan-badge");
  const welcomeEl = document.getElementById("user-welcome-text");
  const detailsEl = document.getElementById("user-license-details");

  if (badgeEl) badgeEl.textContent = "Demo 72 Horas";
  if (welcomeEl) {
    welcomeEl.textContent = `Entorno demo activo para ${demoSession.organization} (${demoSession.email})`;
  }
  if (detailsEl) {
    detailsEl.innerHTML = `
      <p><strong>Organización:</strong> ${demoSession.organization}</p>
      <p><strong>Correo de prueba:</strong> ${demoSession.email}</p>
      <p><strong>Vigencia:</strong> 72 horas (vence el ${new Date(demoSession.expiresAt).toLocaleString()})</p>
      <p><strong>Modo:</strong> Demostración aislada de ${NEXORA_CONFIG.APP_NAME}</p>
    `;
  }

  navigateToView("view-dashboard");
}

// ============================================================================
// FLUJO 3: VALIDACIÓN DE LICENCIA APROBADA Y CREACIÓN DE CUENTA
// ============================================================================
async function handleLicenseRegistrationSubmit(event) {
  event.preventDefault();
  clearStatusMessage("registro-status");

  if (!supabase) {
    setStatusMessage(
      "registro-status",
      "No se pudo conectar con Supabase. Recarga la página e intenta nuevamente.",
      "error"
    );
    return;
  }

  const email = normalizeEmail(document.getElementById("reg-correo")?.value);
  const code = normalizeLicenseCode(document.getElementById("reg-codigo")?.value);
  const password = String(document.getElementById("reg-password")?.value || "");

  if (!isValidEmail(email)) {
    setStatusMessage("registro-status", "Ingresa un correo electrónico válido.", "error");
    return;
  }
  if (!code || code.length < 5) {
    setStatusMessage("registro-status", "Ingresa el código de licencia asignado.", "error");
    return;
  }
  if (password.length < 6) {
    setStatusMessage("registro-status", "La contraseña debe tener al menos 6 caracteres.", "error");
    return;
  }

  setStatusMessage("registro-status", "Validando estado de pago y código de licencia...", "warning");

  try {
    const { data: validation, error: rpcError } = await supabase.rpc(
      "nexora_validar_licencia_organizacion",
      { p_correo: email, p_codigo: code }
    );

    if (rpcError) {
      setStatusMessage("registro-status", `Error al consultar la licencia: ${rpcError.message}`, "error");
      return;
    }

    if (!validation || validation.ok !== true) {
      setStatusMessage(
        "registro-status",
        (validation && validation.mensaje) ||
          "La licencia aún no está aprobada o no coincide con el correo registrado.",
        "error"
      );
      return;
    }

    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          nombre_cliente: validation.nombre_comprador || "",
          plan: validation.plan || "Licencia Activa",
          codigo_licencia: code
        }
      }
    });

    if (signUpError) {
      setStatusMessage("registro-status", `No se pudo crear la cuenta: ${signUpError.message}`, "error");
      return;
    }

    await supabase.rpc("nexora_marcar_licencia_usada", {
      p_codigo: code,
      p_organizacion_id: validation.organizacion_id || null
    });

    try {
      localStorage.removeItem(NEXORA_CONFIG.PENDING_LICENSE_KEY);
    } catch (_) {}

    const loginEmailInput = document.getElementById("login-correo");
    if (loginEmailInput) loginEmailInput.value = email;

    navigateToView("view-login");
    setStatusMessage(
      "login-status",
      `Cuenta creada para ${email} (${validation.plan || "Licencia Activa"}). Ingresa ahora con tu contraseña.`,
      "success"
    );
  } catch (err) {
    console.error("Error en registro con licencia:", err);
    setStatusMessage("registro-status", "Ocurrió un error inesperado al validar la licencia.", "error");
  }
}

// ============================================================================
// FLUJO 4: INICIO DE SESIÓN Y CIERRE DE SESIÓN
// ============================================================================
async function handleLoginSubmit(event) {
  event.preventDefault();
  clearStatusMessage("login-status");

  if (!supabase) {
    setStatusMessage(
      "login-status",
      "No se pudo conectar con Supabase. Recarga la página e intenta nuevamente.",
      "error"
    );
    return;
  }

  const email = normalizeEmail(document.getElementById("login-correo")?.value);
  const password = String(document.getElementById("login-password")?.value || "");

  if (!isValidEmail(email) || !password) {
    setStatusMessage("login-status", "Ingresa tu correo electrónico y contraseña.", "error");
    return;
  }

  setStatusMessage("login-status", "Verificando credenciales...", "warning");

  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setStatusMessage("login-status", `Acceso denegado: ${error.message}`, "error");
      return;
    }

    if (!data || !data.user) {
      setStatusMessage("login-status", "No se pudo recuperar la sesión.", "error");
      return;
    }

    try {
      sessionStorage.setItem(
        NEXORA_CONFIG.SESSION_STORAGE_KEY,
        JSON.stringify({ uid: data.user.id, email: data.user.email })
      );
    } catch (_) {}

    if (NEXORA_CONFIG.REDIRECT_URL_AFTER_LOGIN) {
      window.location.href = NEXORA_CONFIG.REDIRECT_URL_AFTER_LOGIN;
      return;
    }

    renderAuthenticatedDashboard(data.user);
  } catch (err) {
    console.error("Error al iniciar sesión:", err);
    setStatusMessage("login-status", "Error de conexión al intentar iniciar sesión.", "error");
  }
}

function renderAuthenticatedDashboard(user) {
  if (!user) return;
  const meta = user.user_metadata || {};
  const plan = meta.plan || "Licencia Activa";
  const licenseCode = meta.codigo_licencia || "Verificada";
  const clientName = meta.nombre_cliente || user.email;

  const badgeEl = document.getElementById("user-plan-badge");
  const welcomeEl = document.getElementById("user-welcome-text");
  const detailsEl = document.getElementById("user-license-details");

  if (badgeEl) badgeEl.textContent = plan;
  if (welcomeEl) welcomeEl.textContent = `Sesión activa para ${clientName} (${user.email})`;
  if (detailsEl) {
    detailsEl.innerHTML = `
      <p><strong>Usuario autenticado:</strong> ${user.email}</p>
      <p><strong>Plan:</strong> ${plan}</p>
      <p><strong>Código de licencia:</strong> ${licenseCode}</p>
      <p><strong>Estado:</strong> Habilitado en ${NEXORA_CONFIG.APP_NAME}</p>
    `;
  }

  navigateToView("view-dashboard");
}

async function handleLogoutClick() {
  try {
    if (supabase) await supabase.auth.signOut();
  } catch (err) {
    console.warn("Error al cerrar sesión:", err);
  }

  try {
    sessionStorage.removeItem(NEXORA_CONFIG.SESSION_STORAGE_KEY);
    sessionStorage.removeItem(NEXORA_CONFIG.DEMO_STORAGE_KEY);
    localStorage.removeItem("nexora_session_cache");
  } catch (_) {}

  goToMainScreen();
}

// ============================================================================
// INICIALIZACIÓN DE EVENTOS Y PARÁMETROS DE URL
// ============================================================================
function applyUrlQueryParameters() {
  const params = new URLSearchParams(window.location.search);
  const modo = (params.get("modo") || "").toLowerCase();
  const plan = params.get("plan") || "";
  const precio = params.get("precio") || "";

  if (modo === "login") {
    navigateToView("view-login");
    return true;
  }
  if (modo === "demo") {
    navigateToView("view-demo");
    return true;
  }
  if (modo === "activar") {
    navigateToView("view-activar");
    return true;
  }
  if (modo === "comprar") {
    navigateToView("view-comprar", { planName: plan, priceUsd: precio, validityDays: "30" });
    return true;
  }
  return false;
}

function bindEvents() {
  document.getElementById("brand-home-link")?.addEventListener("click", (e) => {
    e.preventDefault();
    goToMainScreen();
  });

  document.getElementById("btn-top-login")?.addEventListener("click", (e) => {
    e.preventDefault();
    navigateToView("view-login");
  });

  document.getElementById("btn-top-demo")?.addEventListener("click", (e) => {
    e.preventDefault();
    navigateToView("view-demo");
  });

  document.getElementById("hero-btn-whatsapp")?.addEventListener("click", (e) => {
    e.preventDefault();
    navigateToView("view-comprar");
  });

  document.getElementById("footer-login-link")?.addEventListener("click", (e) => {
    e.preventDefault();
    navigateToView("view-login");
  });

  // Enlaces internos de navegación (#modulos, #planes, #faq) cuando estamos en app.html
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      const href = link.getAttribute("href") || "";
      if (href.length > 1) {
        e.preventDefault();
        goToSectionOnPrincipal(href);
      }
    });
  });

  document.querySelectorAll("[data-go-view]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const target = btn.getAttribute("data-go-view");
      if (target === "view-principal") {
        goToMainScreen();
      } else if (target) {
        navigateToView(target);
      }
    });
  });

  document.querySelectorAll(".btn-comprar-plan").forEach((btn) => {
    if (btn.tagName === "BUTTON") {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        navigateToView("view-comprar", {
          planName: btn.dataset.plan || "Plan Esencial",
          priceUsd: btn.dataset.precio || "29.00",
          validityDays: btn.dataset.dias || "30"
        });
      });
    }
  });

  document.getElementById("btn-whatsapp-compra")?.addEventListener("click", handleWhatsAppPurchaseClick);

  document.getElementById("btn-whatsapp-soporte")?.addEventListener("click", (e) => {
    e.preventDefault();
    openWhatsAppWithMessage(
      `Hola, necesito asistencia directa sobre *${NEXORA_CONFIG.APP_NAME}* (transferencia, licencia o acceso).`,
      "compra-status"
    );
  });

  document.getElementById("form-login")?.addEventListener("submit", handleLoginSubmit);
  document.getElementById("form-demo")?.addEventListener("submit", handleDemoSubmit);
  document.getElementById("form-registro-licencia")?.addEventListener("submit", handleLicenseRegistrationSubmit);
  document.getElementById("btn-logout")?.addEventListener("click", handleLogoutClick);
}

async function checkInitialSession() {
  try {
    const rawDemo = sessionStorage.getItem(NEXORA_CONFIG.DEMO_STORAGE_KEY);
    if (rawDemo) {
      const parsedDemo = JSON.parse(rawDemo);
      if (parsedDemo && parsedDemo.expiresAt && Date.now() < new Date(parsedDemo.expiresAt).getTime()) {
        renderDemoDashboard(parsedDemo);
        return;
      }
      sessionStorage.removeItem(NEXORA_CONFIG.DEMO_STORAGE_KEY);
    }
  } catch (_) {}

  if (!supabase) return;

  try {
    const { data, error } = await supabase.auth.getSession();
    if (!error && data && data.session && data.session.user) {
      if (NEXORA_CONFIG.REDIRECT_URL_AFTER_LOGIN) {
        window.location.href = NEXORA_CONFIG.REDIRECT_URL_AFTER_LOGIN;
        return;
      }
      renderAuthenticatedDashboard(data.session.user);
    }
  } catch (err) {
    console.warn("No se pudo verificar la sesión existente:", err);
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  bindEvents();
  const openedFromQuery = applyUrlQueryParameters();
  if (!openedFromQuery) {
    showOnlyView("view-principal");
    await checkInitialSession();
  }
});