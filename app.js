// ============================================================================
// NEXORA SUITE - APP.JS COMPLETO Y CORREGIDO (SIN CONFLICTO DE 'supabase')
// ============================================================================

(function () {
  "use strict";

  const NEXORA_CONFIG = {
    APP_NAME: "Nexora Suite",
    SUPABASE_URL: "https://fmsjkibcczmjsxoodzae.supabase.co",
    SUPABASE_ANON_KEY: "sb_publishable_JY2cBrl5RAp1dqbjgTC3SA_-DAKJknF",
    WHATSAPP_NUMBER: "593999140028",
    REDIRECT_URL_AFTER_LOGIN: "",
    SESSION_STORAGE_KEY: "nexora_suite_active_session_v1",
    DEMO_STORAGE_KEY: "nexora_suite_demo_session_v1",
    PENDING_LICENSE_KEY: "nexora_suite_pending_license_v1"
  };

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
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let partA = "";
    let partB = "";
    for (let i = 0; i < 4; i++) {
      partA += chars.charAt(Math.floor(Math.random() * chars.length));
      partB += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return "NXR-" + partA + "-" + partB;
  }

  function openWhatsAppMessage(messageText) {
    const phone = String(NEXORA_CONFIG.WHATSAPP_NUMBER || "").replace(/\D/g, "");
    if (!phone) {
      showStatusMessage(
        "compra-status",
        "Número de WhatsApp no configurado en NEXORA_CONFIG.WHATSAPP_NUMBER.",
        "error"
      );
      return;
    }
    const url = "https://wa.me/" + phone + "?text=" + encodeURIComponent(messageText);
    window.open(url, "_blank", "noopener,noreferrer");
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

  window.nexoraGoView = function (viewId, options) {
    const opts = options || {};
    const targetId = document.getElementById(viewId) ? viewId : "view-principal";

    document.querySelectorAll(".view-section").forEach(function (section) {
      const isActive = section.id === targetId;
      section.style.display = isActive ? "block" : "none";
      section.classList.toggle("active", isActive);
    });

    if (opts.planName) {
      selectPlanOption(opts.planName);
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.nexoraGoMain = function () {
    if (window.location.search || window.location.hash) {
      window.history.replaceState({}, "", window.location.pathname);
    }
    window.nexoraGoView("view-principal");
  };

  window.nexoraGoSection = function (sectionId) {
    window.nexoraGoView("view-principal");
    setTimeout(function () {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 30);
  };

  window.nexoraSupportWhatsApp = function () {
    openWhatsAppMessage(
      "Hola, necesito asistencia sobre *" +
        NEXORA_CONFIG.APP_NAME +
        "* (transferencia, licencia o acceso)."
    );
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
    const precio = selectedOpt ? Number(selectedOpt.dataset.precio || 29) : 29;
    const modalidad = modalitySelect
      ? String(modalitySelect.value || "Transferencia bancaria local (Ecuador)").trim()
      : "Transferencia bancaria local (Ecuador)";
    const isInternational = modalidad.toLowerCase().includes("internacional");
    const nombre = nameInput ? String(nameInput.value || "").trim() : "";
    const correo = emailInput ? normalizeEmail(emailInput.value) : "";

    if (!nombre) {
      showStatusMessage(
        "compra-status",
        "Ingresa tu nombre completo o el nombre de tu empresa.",
        "error"
      );
      if (nameInput) nameInput.focus();
      return;
    }

    if (!isValidEmail(correo)) {
      showStatusMessage(
        "compra-status",
        "Ingresa un correo electrónico válido.",
        "error"
      );
      if (emailInput) emailInput.focus();
      return;
    }

    const codigo = generateLicenseCode();
    showStatusMessage(
      "compra-status",
      "Generando solicitud " + codigo + " y abriendo WhatsApp...",
      "warning"
    );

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
      "• *Código de solicitud:* " + codigo
    ];

    if (isInternational) {
      lines.push(
        "• *Compra internacional:* Quedo atento a los datos bancarios internacionales."
      );
    }

    lines.push(
      "",
      "Por favor envíame los datos de cuenta bancaria para realizar la transferencia y enviarte el comprobante."
    );

    openWhatsAppMessage(lines.join("\n"));
    showStatusMessage(
      "compra-status",
      "Solicitud " +
        codigo +
        " generada. Envía tu comprobante por WhatsApp y luego activa tu cuenta en 'Activar código de licencia'.",
      "success"
    );
  };

  window.nexoraDemo = function (event) {
    if (event) event.preventDefault();
    clearStatusMessage("demo-status");

    const orgInput = document.getElementById("demo-organizacion");
    const emailInput = document.getElementById("demo-correo");
    const org = orgInput ? String(orgInput.value || "").trim() : "";
    const email = emailInput ? normalizeEmail(emailInput.value) : "";

    if (!org || !isValidEmail(email)) {
      showStatusMessage(
        "demo-status",
        "Completa el nombre de tu empresa y un correo electrónico válido.",
        "error"
      );
      return;
    }

    const expires = new Date(Date.now() + 72 * 60 * 60 * 1000);
    const demoData = {
      organization: org,
      email: email,
      expiresAt: expires.toISOString()
    };

    try {
      sessionStorage.setItem(NEXORA_CONFIG.DEMO_STORAGE_KEY, JSON.stringify(demoData));
    } catch (_) {}

    if (NEXORA_CONFIG.REDIRECT_URL_AFTER_LOGIN) {
      window.location.href = NEXORA_CONFIG.REDIRECT_URL_AFTER_LOGIN;
      return;
    }

    const badgeEl = document.getElementById("user-plan-badge");
    const welcomeEl = document.getElementById("user-welcome-text");
    const detailsEl = document.getElementById("user-license-details");

    if (badgeEl) badgeEl.textContent = "Demo 72 Horas";
    if (welcomeEl) {
      welcomeEl.textContent = "Entorno demo activo para " + org + " (" + email + ")";
    }
    if (detailsEl) {
      detailsEl.innerHTML =
        "<p><strong>Organización:</strong> " +
        org +
        "</p>" +
        "<p><strong>Correo:</strong> " +
        email +
        "</p>" +
        "<p><strong>Vigencia:</strong> 72 horas (vence el " +
        expires.toLocaleString() +
        ")</p>";
    }

    window.nexoraGoView("view-dashboard");
  };

  window.nexoraRegisterLicense = async function (event) {
    if (event) event.preventDefault();
    clearStatusMessage("registro-status");

    const sb = getSupabaseClient();
    if (!sb) {
      showStatusMessage(
        "registro-status",
        "No se pudo conectar con Supabase. Recarga la página.",
        "error"
      );
      return;
    }

    const email = normalizeEmail(document.getElementById("reg-correo")?.value);
    const code = normalizeLicenseCode(document.getElementById("reg-codigo")?.value);
    const password = String(document.getElementById("reg-password")?.value || "");

    if (!isValidEmail(email)) {
      showStatusMessage("registro-status", "Ingresa un correo electrónico válido.", "error");
      return;
    }
    if (!code || code.length < 5) {
      showStatusMessage("registro-status", "Ingresa un código de licencia válido.", "error");
      return;
    }
    if (password.length < 6) {
      showStatusMessage(
        "registro-status",
        "La contraseña debe tener al menos 6 caracteres.",
        "error"
      );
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

      const sign = await sb.auth.signUp({
        email: email,
        password: password,
        options: {
          data: {
            nombre_cliente: res.data.nombre_comprador || "",
            plan: res.data.plan || "Licencia Activa",
            codigo_licencia: code
          }
        }
      });

      if (sign.error) {
        showStatusMessage(
          "registro-status",
          "No se pudo crear la cuenta: " + sign.error.message,
          "error"
        );
        return;
      }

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
      showStatusMessage(
        "registro-status",
        "Error inesperado al validar la licencia.",
        "error"
      );
    }
  };

  window.nexoraLogin = async function (event) {
    if (event) event.preventDefault();
    clearStatusMessage("login-status");

    const sb = getSupabaseClient();
    if (!sb) {
      showStatusMessage(
        "login-status",
        "No se pudo conectar con Supabase. Recarga la página.",
        "error"
      );
      return;
    }

    const email = normalizeEmail(document.getElementById("login-correo")?.value);
    const password = String(document.getElementById("login-password")?.value || "");

    if (!isValidEmail(email) || !password) {
      showStatusMessage("login-status", "Ingresa tu correo y contraseña.", "error");
      return;
    }

    showStatusMessage("login-status", "Verificando credenciales...", "warning");

    try {
      const res = await sb.auth.signInWithPassword({
        email: email,
        password: password
      });

      if (res.error || !res.data || !res.data.user) {
        showStatusMessage(
          "login-status",
          "Acceso denegado: " + ((res.error && res.error.message) || "Credenciales inválidas"),
          "error"
        );
        return;
      }

      const user = res.data.user;
      const meta = user.user_metadata || {};

      try {
        sessionStorage.setItem(
          NEXORA_CONFIG.SESSION_STORAGE_KEY,
          JSON.stringify({ uid: user.id, email: user.email })
        );
      } catch (_) {}

      if (NEXORA_CONFIG.REDIRECT_URL_AFTER_LOGIN) {
        window.location.href = NEXORA_CONFIG.REDIRECT_URL_AFTER_LOGIN;
        return;
      }

      const badgeEl = document.getElementById("user-plan-badge");
      const welcomeEl = document.getElementById("user-welcome-text");
      const detailsEl = document.getElementById("user-license-details");

      if (badgeEl) badgeEl.textContent = meta.plan || "Licencia Activa";
      if (welcomeEl) {
        welcomeEl.textContent = "Sesión activa para " + (meta.nombre_cliente || user.email);
      }
      if (detailsEl) {
        detailsEl.innerHTML =
          "<p><strong>Usuario:</strong> " +
          user.email +
          "</p>" +
          "<p><strong>Plan:</strong> " +
          (meta.plan || "Licencia Activa") +
          "</p>" +
          "<p><strong>Licencia:</strong> " +
          (meta.codigo_licencia || "Verificada") +
          "</p>";
      }

      window.nexoraGoView("view-dashboard");
    } catch (err) {
      console.error("Error al iniciar sesión:", err);
      showStatusMessage(
        "login-status",
        "Error de conexión al iniciar sesión.",
        "error"
      );
    }
  };

  window.nexoraLogout = async function () {
    const sb = getSupabaseClient();
    try {
      if (sb) await sb.auth.signOut();
    } catch (_) {}

    try {
      sessionStorage.removeItem(NEXORA_CONFIG.SESSION_STORAGE_KEY);
      sessionStorage.removeItem(NEXORA_CONFIG.DEMO_STORAGE_KEY);
    } catch (_) {}

    window.nexoraGoMain();
  };

  document.addEventListener("DOMContentLoaded", function () {
    const params = new URLSearchParams(window.location.search);
    const modo = (params.get("modo") || "").toLowerCase();
    const plan = params.get("plan") || "";

    if (modo === "login") {
      window.nexoraGoView("view-login");
    } else if (modo === "demo") {
      window.nexoraGoView("view-demo");
    } else if (modo === "activar") {
      window.nexoraGoView("view-activar");
    } else if (modo === "comprar") {
      window.nexoraGoView("view-comprar", { planName: plan });
    } else {
      window.nexoraGoView("view-principal");
    }
  });
})();