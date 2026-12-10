// ============================================================================
// NEXORA SUITE - APP.JS COMPLETO
// Flujo de compra por transferencia bancaria vía WhatsApp (Ecuador e Internacional),
// registro de solicitud en Supabase, validación de licencia, creación de cuenta,
// control de sesión aislada y navegación por pestañas.
// ============================================================================

const NEXORA_CONFIG = {
  APP_NAME: "Nexora Suite",
  SUPABASE_URL: "https://fmsjkibcczmjsxoodzae.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_JY2cBrl5RAp1dqbjgTC3SA_-DAKJknF",
  WHATSAPP_NUMBER: "593999140028", // Formato internacional sin '+' ni espacios
  REDIRECT_URL_AFTER_LOGIN: "", // Opcional: ej. "sistema.html" o "panel.html"
  SESSION_STORAGE_KEY: "nexora_suite_active_session_v1",
  PENDING_LICENSE_KEY: "nexora_suite_pending_license_v1"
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
// UTILIDADES DE INTERFAZ, FORMATO Y VALIDACIÓN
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

function cleanWhatsAppPhone(phone) {
  return String(phone || "").replace(/\D/g, "");
}

function openWhatsAppWithMessage(messageText) {
  const cleanPhone = cleanWhatsAppPhone(NEXORA_CONFIG.WHATSAPP_NUMBER);
  if (!cleanPhone) {
    setStatusMessage(
      "compra-status",
      "Configura tu número de WhatsApp en NEXORA_CONFIG.WHATSAPP_NUMBER dentro de app.js.",
      "error"
    );
    return;
  }
  const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(messageText)}`;
  window.open(waUrl, "_blank", "noopener,noreferrer");
}

function switchTab(targetTabId) {
  const tabButtons = document.querySelectorAll(".tab-btn");
  const tabPanels = document.querySelectorAll(".tab-panel");

  tabButtons.forEach((btn) => {
    const isMatch = btn.dataset.tab === targetTabId;
    btn.classList.toggle("active", isMatch);
    btn.setAttribute("aria-selected", String(isMatch));
  });

  tabPanels.forEach((panel) => {
    panel.classList.toggle("active", panel.id === targetTabId);
  });
}

// ============================================================================
// FLUJO 1: COMPRA POR TRANSFERENCIA BANCARIA VÍA WHATSAPP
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

  const planName = planSelect ? String(planSelect.value || "Plan Mensual").trim() : "Plan Mensual";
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
    priceUsd,
    validityDays,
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
    `Hola, deseo adquirir una licencia de *${NEXORA_CONFIG.APP_NAME}*.`,
    `• *Plan seleccionado:* ${payload.planName} ($${payload.priceUsd.toFixed(2)} USD / ${payload.validityDays} días)`,
    `• *Modalidad de pago:* ${payload.modalityLabel}`,
    `• *Titular / Empresa:* ${payload.buyerName}`,
    `• *Correo de activación:* ${payload.buyerEmail}`,
    `• *Código de solicitud:* ${payload.licenseCode}`
  ];

  if (payload.isInternational) {
    lines.push(
      `• *Compra internacional:* Quedo atento a las instrucciones de transferencia internacional y tiempos de acreditación.`
    );
  }

  lines.push(
    ``,
    `Por favor envíame los datos de cuenta bancaria para realizar la transferencia y enviarte el comprobante.`
  );

  return lines.join("\n");
}

async function handleWhatsAppPurchaseClick() {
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
      "Ingresa un correo electrónico válido donde recibirás y activarás tu cuenta.",
      "error"
    );
    document.getElementById("compra-correo")?.focus();
    return;
  }

  const licenseCode = generateLicenseCode();
  const fullPayload = { ...data, licenseCode };

  setStatusMessage(
    "compra-status",
    `Registrando solicitud ${licenseCode} y preparando chat de WhatsApp...`,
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
  if (regEmailInput && !regEmailInput.value) {
    regEmailInput.value = data.buyerEmail;
  }
  if (regCodeInput && !regCodeInput.value) {
    regCodeInput.value = licenseCode;
  }

  const waMessage = buildWhatsAppTransferMessage(fullPayload);
  openWhatsAppWithMessage(waMessage);

  if (dbResult.saved) {
    setStatusMessage(
      "compra-status",
      `Solicitud ${licenseCode} guardada. Envía tu comprobante por WhatsApp; una vez verificado el pago, activa tu cuenta en la pestaña "Crear cuenta con licencia".`,
      "success"
    );
  } else {
    setStatusMessage(
      "compra-status",
      `WhatsApp abierto con el código de referencia ${licenseCode}. Envía tu comprobante para activar tu licencia.`,
      "success"
    );
  }
}

// ============================================================================
// FLUJO 2: VALIDACIÓN DE LICENCIA APROBADA Y CREACIÓN DE CUENTA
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
    setStatusMessage(
      "registro-status",
      "La contraseña debe tener al menos 6 caracteres.",
      "error"
    );
    return;
  }

  setStatusMessage("registro-status", "Validando estado de pago y código de licencia...", "warning");

  try {
    const { data: validation, error: rpcError } = await supabase.rpc(
      "nexora_validar_licencia_organizacion",
      {
        p_correo: email,
        p_codigo: code
      }
    );

    if (rpcError) {
      setStatusMessage(
        "registro-status",
        `Error al consultar la licencia en base de datos: ${rpcError.message}`,
        "error"
      );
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
      setStatusMessage(
        "registro-status",
        `No se pudo crear la cuenta de acceso: ${signUpError.message}`,
        "error"
      );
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
    if (loginEmailInput) {
      loginEmailInput.value = email;
    }

    switchTab("tab-login");
    setStatusMessage(
      "login-status",
      `Cuenta creada con éxito para ${email} (${validation.plan || "Licencia Activa"}). Ingresa ahora con tu contraseña.`,
      "success"
    );
  } catch (err) {
    console.error("Error en registro con licencia:", err);
    setStatusMessage(
      "registro-status",
      "Ocurrió un error inesperado al validar la licencia. Intenta nuevamente.",
      "error"
    );
  }
}

// ============================================================================
// FLUJO 3: INICIO DE SESIÓN, AISLAMIENTO DE SESIÓN Y CIERRE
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
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      setStatusMessage("login-status", `Acceso denegado: ${error.message}`, "error");
      return;
    }

    if (!data || !data.user) {
      setStatusMessage("login-status", "No se pudo recuperar la sesión del usuario.", "error");
      return;
    }

    saveIsolatedSessionMarker(data.user);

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

function saveIsolatedSessionMarker(user) {
  try {
    const marker = {
      uid: user.id,
      email: user.email,
      loginAt: new Date().toISOString()
    };
    sessionStorage.setItem(NEXORA_CONFIG.SESSION_STORAGE_KEY, JSON.stringify(marker));
  } catch (_) {}
}

function renderAuthenticatedDashboard(user) {
  if (!user) return;

  const authContainer = document.getElementById("auth-container");
  const dashboardContainer = document.getElementById("dashboard-container");

  if (authContainer) authContainer.style.display = "none";
  if (dashboardContainer) dashboardContainer.classList.add("active");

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
      <p><strong>Estado:</strong> Habilitado para operar en ${NEXORA_CONFIG.APP_NAME}</p>
    `;
  }
}

async function handleLogoutClick() {
  try {
    if (supabase) {
      await supabase.auth.signOut();
    }
  } catch (err) {
    console.warn("Error al cerrar sesión en Supabase:", err);
  }

  try {
    sessionStorage.removeItem(NEXORA_CONFIG.SESSION_STORAGE_KEY);
    localStorage.removeItem("nexora_session_cache");
  } catch (_) {}

  window.location.reload();
}

// ============================================================================
// INICIALIZACIÓN DE EVENTOS DEL DOM
// ============================================================================
function bindUiEvents() {
  document.querySelectorAll(".tab-btn").forEach((button) => {
    button.addEventListener("click", () => {
      const tabId = button.dataset.tab;
      if (tabId) {
        switchTab(tabId);
      }
    });
  });

  const buyButton = document.getElementById("btn-whatsapp-compra");
  if (buyButton) {
    buyButton.addEventListener("click", handleWhatsAppPurchaseClick);
  }

  const supportButton = document.getElementById("btn-whatsapp-soporte");
  if (supportButton) {
    supportButton.addEventListener("click", () => {
      const supportMessage = [
        `Hola, necesito asistencia directa sobre *${NEXORA_CONFIG.APP_NAME}*.`,
        `Motivo: Transferencia bancaria / activación de licencia / acceso.`
      ].join("\n");
      openWhatsAppWithMessage(supportMessage);
    });
  }

  const loginForm = document.getElementById("form-login");
  if (loginForm) {
    loginForm.addEventListener("submit", handleLoginSubmit);
  }

  const registerForm = document.getElementById("form-registro-licencia");
  if (registerForm) {
    registerForm.addEventListener("submit", handleLicenseRegistrationSubmit);
  }

  const logoutButton = document.getElementById("btn-logout");
  if (logoutButton) {
    logoutButton.addEventListener("click", handleLogoutClick);
  }
}

async function restoreExistingSessionIfAny() {
  if (!supabase) return;

  try {
    const { data, error } = await supabase.auth.getSession();
    if (!error && data && data.session && data.session.user) {
      saveIsolatedSessionMarker(data.session.user);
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
  bindUiEvents();
  await restoreExistingSessionIfAny();
});