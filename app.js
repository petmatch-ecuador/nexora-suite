// ============================================================================
// NEXORA SUITE - APP.JS (OPTIMIZADO • 8 MÓDULOS + 2 PLANES + DEMO COMPLETA)
// Administradora principal: nexoraec@yahoo.com
// Cuenta de pruebas con todos los módulos activos: nexoraecpruebas@yahoo.com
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
    USED_PWD_STORAGE_KEY: "nexora_suite_used_pwd_v1",
    PENDING_LICENSE_KEY: "nexora_suite_pending_license_v1"
  });

  const IVA_RATE = 0.15;

  const CATALOGO_CONTRATACION = Object.freeze({
    servicios: {
      "Inhumación Integral": 650,
      "Cremación con Sala": 580,
      "Traslado Nacional": 320,
      "Plan Exequial Preventivo": 450
    },
    salas: {
      "Sin Sala (Solo Traslado / Cremación)": 0,
      "Sala Estándar (24 horas)": 180,
      "Sala VIP / Capilla Privada (24 horas)": 340
    },
    cofres: {
      "Cofre Básico Madera": 220,
      "Cofre Ejecutivo Cedro": 480,
      "Urna Ceremonial / Básica": 140
    },
    traslados: {
      "Traslado Urbano Local": 75,
      "Traslado Interprovincial": 195
    },
    adicionales: {
      "Cafetería y Atención Familiar Básica": 90,
      "Arreglos Florales y Coche Fúnebre": 160,
      "Sin Adicionales": 0
    }
  });

  const NEXORA_MODULES = Object.freeze([
    {
      id: "proformas",
      title: "Proformas y Cotizaciones",
      desc: "Configura servicio, sala, cofre/urna, traslado y adicionales con desglose campo por campo, IVA y código QR de contratación.",
      minTier: "esencial",
      requiredPlanLabel: "Plan Esencial"
    },
    {
      id: "expedientes",
      title: "Expedientes y Clientes",
      desc: "Registro completo de expedientes exequiales, datos del fallecido, familiar responsable, contacto, etapa y documentación.",
      minTier: "esencial",
      requiredPlanLabel: "Plan Esencial"
    },
    {
      id: "obituario",
      title: "Obituario Digital QR",
      desc: "Genera esquelas digitales con datos de velación, sala, ceremonias, dedicatoria y código QR compartible.",
      minTier: "esencial",
      requiredPlanLabel: "Plan Esencial"
    },
    {
      id: "salas",
      title: "Salas de Velación",
      desc: "Control de ocupación en tiempo real, horarios de ingreso/salida y protocolo de desinfección.",
      minTier: "esencial",
      requiredPlanLabel: "Plan Esencial"
    },
    {
      id: "inventario",
      title: "Inventario Cofres y Urnas",
      desc: "Control de existencias por SKU, entradas, salidas, costos, precios de venta y alertas de stock mínimo.",
      minTier: "corporativo",
      requiredPlanLabel: "Plan Corporativo"
    },
    {
      id: "facturacion",
      title: "Facturación y Gastos",
      desc: "Comprobantes con impuestos automáticos y registro de costos/gastos operativos por servicio.",
      minTier: "corporativo",
      requiredPlanLabel: "Plan Corporativo"
    },
    {
      id: "reportes",
      title: "Reportes Ejecutivos",
      desc: "Ingresos facturados, gastos operativos, margen y ganancia neta consolidada.",
      minTier: "corporativo",
      requiredPlanLabel: "Plan Corporativo"
    },
    {
      id: "multibodega",
      title: "Multi-Bodega y Sucursales",
      desc: "Transferencias entre sedes, bodegas múltiples y gestión de sucursales.",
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

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function resolvePlanTier(planName) {
    const p = String(planName || "").toLowerCase();
    if (p.includes("demo") || p.includes("corporativo")) return "corporativo";
    return "esencial";
  }

  function getPlanLimitsDescription(info) {
    const p = String((info && info.plan) || "").toLowerCase();
    if (p.includes("demo")) {
      return "Demo Completa (3 días): Todos los 8 módulos habilitados con espacio limpio (0 registros iniciales) para probar con casos reales.";
    }
    const tier = resolvePlanTier(info && info.plan);
    if (tier === "corporativo") {
      return "Plan Corporativo ($79/mes): Usuarios y sucursales ilimitados • Los 8 módulos activos (Inventario, Facturación/Gastos, Reportes y Multi-Bodega).";
    }
    return "Plan Esencial ($39/mes): Hasta 3 usuarios • 1 sede principal • Módulos activos: Proformas QR, Expedientes, Obituario QR y Salas de Velación.";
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

  function isAdminEmail(email) {
    return normalizeEmail(email) === normalizeEmail(NEXORA_CONFIG.ADMIN_EMAIL);
  }

  function isSaasTestAdminEmail(email) {
    return normalizeEmail(email) === normalizeEmail(NEXORA_CONFIG.SAAS_TEST_ADMIN_EMAIL);
  }

  function isInsideSystemView() {
    const dash = document.getElementById("view-dashboard");
    const admin = document.getElementById("view-admin");
    const inDash = dash && dash.classList.contains("active");
    const inAdmin = admin && admin.classList.contains("active");
    return Boolean(activeSystemUser || inDash || inAdmin);
  }

  function syncSystemNavigationLock() {
    const locked = isInsideSystemView();
    const navLinks = document.getElementById("header-nav-links");
    const demoBtn = document.getElementById("btn-top-demo");
    const loginGoMainBtn = document.getElementById("btn-login-go-main");

    if (navLinks) navLinks.style.display = locked ? "none" : "";
    if (demoBtn) demoBtn.style.display = locked ? "none" : "";
    if (loginGoMainBtn) loginGoMainBtn.style.display = locked ? "none" : "";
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

  function validateUniquePassword(password, email) {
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
    try {
      const seen = JSON.parse(localStorage.getItem(NEXORA_CONFIG.USED_PWD_STORAGE_KEY) || "[]");
      const signature = btoa(unescape(encodeURIComponent(pwd))).slice(0, 32);
      if (Array.isArray(seen) && seen.includes(signature)) {
        return "Esta contraseña ya fue utilizada anteriormente. Escribe una clave nueva y diferente.";
      }
    } catch (_) {}
    return "";
  }

  function rememberPasswordSignature(password) {
    try {
      const pwd = String(password || "");
      if (!pwd) return;
      const seen = JSON.parse(localStorage.getItem(NEXORA_CONFIG.USED_PWD_STORAGE_KEY) || "[]");
      const signature = btoa(unescape(encodeURIComponent(pwd))).slice(0, 32);
      if (!seen.includes(signature)) {
        seen.push(signature);
        localStorage.setItem(NEXORA_CONFIG.USED_PWD_STORAGE_KEY, JSON.stringify(seen.slice(-20)));
      }
    } catch (_) {}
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

  function openWhatsAppMessage(messageText) {
    const phone = String(NEXORA_CONFIG.WHATSAPP_NUMBER || "").replace(/\D/g, "");
    if (!phone) return;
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

  function updateHeaderSessionButton(user) {
    const loginBtn = document.getElementById("btn-top-login");
    if (!loginBtn) return;
    if (user && user.email) {
      if (isAdminEmail(user.email)) {
        loginBtn.textContent = "Panel Admin";
      } else if (isSaasTestAdminEmail(user.email)) {
        loginBtn.textContent = "Admin Pruebas (Full)";
      } else {
        loginBtn.textContent = "Mi Sistema";
      }
      loginBtn.onclick = async function () {
        await handleAuthenticatedUser(user);
      };
    } else {
      loginBtn.textContent = "Iniciar Sesión";
      loginBtn.onclick = function () {
        window.nexoraOpenLoginView();
      };
    }
    syncSystemNavigationLock();
  }

  // Espacio de datos aislado por cuenta: inicia vacío (0 registros) en cuentas nuevas/demo
  function getAccountStorageKey(email) {
    const norm = normalizeEmail(email || (currentDashboardState && currentDashboardState.email) || "invitado");
    return "nexora_suite_account_data_v3_" + encodeURIComponent(norm);
  }

  function getWorkspaceData() {
    const email = (currentDashboardState && currentDashboardState.email) || "";
    const key = getAccountStorageKey(email);
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return {
            proformas: Array.isArray(parsed.proformas) ? parsed.proformas : [],
            expedientes: Array.isArray(parsed.expedientes) ? parsed.expedientes : [],
            obituarios: Array.isArray(parsed.obituarios) ? parsed.obituarios : [],
            salas: Array.isArray(parsed.salas) ? parsed.salas : [],
            inventario: Array.isArray(parsed.inventario) ? parsed.inventario : [],
            facturas: Array.isArray(parsed.facturas) ? parsed.facturas : [],
            transferencias: Array.isArray(parsed.transferencias) ? parsed.transferencias : []
          };
        }
      }
    } catch (_) {}

    const empty = {
      proformas: [],
      expedientes: [],
      obituarios: [],
      salas: [],
      inventario: [],
      facturas: [],
      transferencias: []
    };
    saveWorkspaceData(empty);
    return empty;
  }

  function saveWorkspaceData(data) {
    const email = (currentDashboardState && currentDashboardState.email) || "";
    const key = getAccountStorageKey(email);
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (_) {}
  }

  function buildQrImageUrl(payloadText) {
    return "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=" + encodeURIComponent(payloadText);
  }

  // ==========================================================================
  // NAVEGACIÓN ENTRE VISTAS
  // ==========================================================================
  window.nexoraGoView = function (viewId, options) {
    const opts = options || {};

    if (viewId === "view-principal" && isInsideSystemView()) {
      if (activeSystemUser && isAdminEmail(activeSystemUser.email)) {
        window.nexoraOpenAdminPanel();
      } else {
        window.nexoraGoView("view-dashboard");
      }
      return;
    }

    const targetId = document.getElementById(viewId) ? viewId : "view-principal";

    document.querySelectorAll(".view-section").forEach(function (section) {
      const isActive = section.id === targetId;
      section.style.display = isActive ? "block" : "none";
      section.classList.toggle("active", isActive);
    });

    if (opts.planName) {
      selectPlanOption(opts.planName);
    }

    syncSystemNavigationLock();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.nexoraGoMain = function () {
    if (isInsideSystemView()) {
      if (activeSystemUser && isAdminEmail(activeSystemUser.email)) {
        window.nexoraOpenAdminPanel();
      } else {
        window.nexoraGoView("view-dashboard");
      }
      return;
    }
    if (window.location.search || window.location.hash) {
      window.history.replaceState({}, "", window.location.pathname);
    }
    window.nexoraGoView("view-principal");
  };

  window.nexoraGoSection = function (sectionId) {
    if (isInsideSystemView()) return;
    window.nexoraGoView("view-principal");
    setTimeout(function () {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 30);
  };

  window.nexoraOpenLoginView = function () {
    clearStatusMessage("login-status");
    const passInput = document.getElementById("login-password");
    if (passInput) passInput.value = "";
    window.nexoraGoView("view-login");
  };

  window.nexoraSwitchToMainAdminLogin = async function () {
    const sb = getSupabaseClient();
    activeSystemUser = null;
    try {
      if (sb) await sb.auth.signOut();
      sessionStorage.removeItem(NEXORA_CONFIG.SESSION_STORAGE_KEY);
    } catch (_) {}

    updateHeaderSessionButton(null);
    clearStatusMessage("login-status");

    const emailInput = document.getElementById("login-correo");
    const passInput = document.getElementById("login-password");
    if (emailInput) emailInput.value = NEXORA_CONFIG.ADMIN_EMAIL;
    if (passInput) {
      passInput.value = "";
      setTimeout(function () { passInput.focus(); }, 60);
    }

    window.nexoraGoView("view-login");
    showStatusMessage(
      "login-status",
      "Sesión anterior cerrada. Ingresa la contraseña de " + NEXORA_CONFIG.ADMIN_EMAIL + " para entrar al Panel de Administradora.",
      "warning"
    );
  };

  // ==========================================================================
  // COMPRA POR TRANSFERENCIA VÍA WHATSAPP
  // ==========================================================================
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

    openWhatsAppMessage(lines.join("\n"));
    showStatusMessage(
      "compra-status",
      "Solicitud " + codigo + " generada. Envía tu comprobante por WhatsApp; al aprobar el pago recibirás tu código por correo.",
      "success"
    );
  };

  // ==========================================================================
  // DEMO COMPLETA DE 3 DÍAS
  // ==========================================================================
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
    const password = passInput ? String(passInput.value || "") : "";

    if (!org) {
      showStatusMessage("demo-status", "Ingresa el nombre de tu funeraria o empresa.", "error");
      return;
    }
    if (!isValidEmail(email)) {
      showStatusMessage("demo-status", "Ingresa un correo electrónico válido.", "error");
      return;
    }
    if (isAdminEmail(email)) {
      showStatusMessage("demo-status", "Este correo pertenece a la administración del sistema.", "error");
      return;
    }

    const pwdError = validateUniquePassword(password, email);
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
            "Este correo ya está registrado o no se pudo habilitar la demo.",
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
            "Este correo electrónico ya tiene una cuenta creada. Inicia sesión en 'Iniciar Sesión'.",
            "error"
          );
          return;
        }
        showStatusMessage("demo-status", "No se pudo crear la cuenta demo: " + sign.error.message, "error");
        return;
      }

      rememberPasswordSignature(password);

      let activeUser = sign.data?.user || null;
      if (!sign.data?.session) {
        const loginNow = await sb.auth.signInWithPassword({ email: email, password: password });
        if (loginNow.data?.user) {
          activeUser = loginNow.data.user;
        }
      }

      if (activeUser && (sign.data?.session || (await sb.auth.getSession())?.data?.session)) {
        updateHeaderSessionButton(activeUser);
        await handleAuthenticatedUser(activeUser);
      } else {
        const loginEmail = document.getElementById("login-correo");
        if (loginEmail) loginEmail.value = email;
        window.nexoraGoView("view-login");
        showStatusMessage(
          "login-status",
          "Cuenta demo creada (" + finalCode + " — vence " + formatDateShort(finalExpire) + "). Inicia sesión para probar los 8 módulos.",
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

  // ==========================================================================
  // ACTIVACIÓN DE LICENCIA
  // ==========================================================================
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

    if (!isValidEmail(email)) {
      showStatusMessage("registro-status", "Ingresa un correo electrónico válido.", "error");
      return;
    }
    if (!code || code.length < 5) {
      showStatusMessage("registro-status", "Ingresa un código de licencia válido.", "error");
      return;
    }
    const pwdError = validateUniquePassword(password, email);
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

      const sign = await sb.auth.signUp({
        email: email,
        password: password,
        options: {
          data: {
            nombre_cliente: res.data.nombre_comprador || "",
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

      rememberPasswordSignature(password);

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

  // ==========================================================================
  // RECUPERACIÓN DE CONTRASEÑA
  // ==========================================================================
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

    const pwdError = validateUniquePassword(pass1, "");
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
      rememberPasswordSignature(pass1);
      document.getElementById("reset-new-password").value = "";
      document.getElementById("reset-confirm-password").value = "";
      updateHeaderSessionButton(res.data.user);
      await handleAuthenticatedUser(res.data.user);
    } catch (err) {
      console.error("Error actualizando contraseña:", err);
      showStatusMessage("reset-status", "Error inesperado al guardar contraseña.", "error");
    }
  };

  // ==========================================================================
  // SESIÓN AUTENTICADA Y RENDERIZADO DE LOS 8 MÓDULOS COMPLETOS
  // ==========================================================================
  async function handleAuthenticatedUser(user) {
    if (!user) return;
    activeSystemUser = user;
    const sb = getSupabaseClient();

    try {
      sessionStorage.setItem(
        NEXORA_CONFIG.SESSION_STORAGE_KEY,
        JSON.stringify({ uid: user.id, email: user.email })
      );
    } catch (_) {}

    if (isAdminEmail(user.email)) {
      await window.nexoraOpenAdminPanel();
      return;
    }

    const saasTestAdmin = isSaasTestAdminEmail(user.email);
    const meta = user.user_metadata || {};

    let licStatus = {
      ok: true,
      plan: saasTestAdmin ? "Plan Corporativo" : (meta.plan || "Demo Completa (3 Días)"),
      codigo: saasTestAdmin ? "SAAS-PRUEBAS-FULL" : (meta.codigo_licencia || "Verificada"),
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
        if (!rpcLic.error && rpcLic.data && rpcLic.data.ok) {
          licStatus = rpcLic.data;
        }
      } catch (e) {
        console.warn("No se pudo verificar estado de licencia:", e);
      }
    }

    renderClientDashboard({
      email: user.email,
      clientName: saasTestAdmin ? "Pruebas Completas (nexoraecpruebas)" : (meta.nombre_cliente || user.email),
      plan: saasTestAdmin ? "Plan Corporativo" : (licStatus.plan || meta.plan || "Demo Completa (3 Días)"),
      licenseCode: saasTestAdmin ? "SAAS-PRUEBAS-FULL" : (licStatus.codigo || meta.codigo_licencia || "Verificada"),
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

    const pSrv = CATALOGO_CONTRATACION.servicios[srv] || 0;
    const pSala = CATALOGO_CONTRATACION.salas[sala] || 0;
    const pCofre = CATALOGO_CONTRATACION.cofres[cofre] || 0;
    const pTras = CATALOGO_CONTRATACION.traslados[traslado] || 0;
    const pAdi = CATALOGO_CONTRATACION.adicionales[adicional] || 0;

    const subtotal = pSrv + pSala + pCofre + pTras + pAdi;
    const iva = Number((subtotal * IVA_RATE).toFixed(2));
    const total = Number((subtotal + iva).toFixed(2));

    return { srv, pSrv, sala, pSala, cofre, pCofre, traslado, pTras, adicional, pAdi, subtotal, iva, total };
  }

  window.nexoraRefreshDesglose = function () {
    const box = document.getElementById("prof-desglose-box");
    if (!box) return;
    const d = calcularDesgloseActual();

    box.innerHTML =
      '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:0.9rem 1rem;margin-bottom:1rem;">' +
        '<div style="font-weight:800;font-size:0.88rem;margin-bottom:0.5rem;color:#0f172a;">Desglose detallado campo por campo:</div>' +
        '<div style="display:grid;gap:0.3rem;font-size:0.84rem;color:#334155;">' +
          '<div style="display:flex;justify-content:space-between;"><span>Servicio: <strong>' + escapeHtml(d.srv) + '</strong></span><strong>$' + d.pSrv.toFixed(2) + '</strong></div>' +
          '<div style="display:flex;justify-content:space-between;"><span>Sala de velación: <strong>' + escapeHtml(d.sala) + '</strong></span><strong>$' + d.pSala.toFixed(2) + '</strong></div>' +
          '<div style="display:flex;justify-content:space-between;"><span>Cofre / Urna: <strong>' + escapeHtml(d.cofre) + '</strong></span><strong>$' + d.pCofre.toFixed(2) + '</strong></div>' +
          '<div style="display:flex;justify-content:space-between;"><span>Traslado: <strong>' + escapeHtml(d.traslado) + '</strong></span><strong>$' + d.pTras.toFixed(2) + '</strong></div>' +
          '<div style="display:flex;justify-content:space-between;"><span>Adicionales: <strong>' + escapeHtml(d.adicional) + '</strong></span><strong>$' + d.pAdi.toFixed(2) + '</strong></div>' +
          '<hr style="border:none;border-top:1px solid #e2e8f0;margin:0.3rem 0;" />' +
          '<div style="display:flex;justify-content:space-between;"><span>Subtotal</span><strong>$' + d.subtotal.toFixed(2) + '</strong></div>' +
          '<div style="display:flex;justify-content:space-between;"><span>IVA (15%)</span><strong>$' + d.iva.toFixed(2) + '</strong></div>' +
          '<div style="display:flex;justify-content:space-between;font-size:0.98rem;color:#1d4ed8;"><span>TOTAL A PAGAR</span><strong>$' + d.total.toFixed(2) + ' USD</strong></div>' +
        '</div>' +
      '</div>';
  };

  window.nexoraSaveProforma = function (event) {
    event.preventDefault();
    const cliente = String(document.getElementById("prof-cliente")?.value || "").trim();
    if (!cliente) return;
    const d = calcularDesgloseActual();
    const data = getWorkspaceData();
    data.proformas.unshift({
      id: "PRF-" + Math.floor(1000 + Math.random() * 9000),
      cliente: cliente,
      identificacion: String(document.getElementById("prof-identificacion")?.value || "").trim(),
      telefono: String(document.getElementById("prof-telefono")?.value || "").trim(),
      correo: String(document.getElementById("prof-correo")?.value || "").trim(),
      servicio: d.srv,
      sala: d.sala,
      cofre: d.cofre,
      traslado: d.traslado,
      adicional: d.adicional,
      velacionHora: String(document.getElementById("prof-velacion")?.value || "Por confirmar").trim(),
      subtotal: d.subtotal,
      iva: d.iva,
      total: d.total,
      estado: "Contratado",
      fecha: new Date().toLocaleDateString("es-EC")
    });
    saveWorkspaceData(data);
    window.nexoraSelectModule("proformas");
  };

  window.nexoraSendProformaWhatsApp = function (proformaId) {
    const wData = getWorkspaceData();
    const p = wData.proformas.find(function (x) { return x.id === proformaId; });
    if (!p) return;
    const msg = [
      "*CONTRATACIÓN / PROFORMA — NEXORA SUITE (" + p.id + ")*",
      "• *Cliente:* " + p.cliente,
      "• *Servicio:* " + p.servicio,
      "• *Sala:* " + p.sala,
      "• *Cofre / Urna:* " + p.cofre,
      "• *Traslado:* " + p.traslado,
      "• *Adicionales:* " + p.adicional,
      "• *Velación:* " + (p.velacionHora || "Por confirmar"),
      "• *TOTAL:* *$" + Number(p.total || 0).toFixed(2) + " USD*"
    ].join("\n");
    openWhatsAppMessage(msg);
  };

  window.nexoraSaveExpediente = function (event) {
    event.preventDefault();
    const fallecido = String(document.getElementById("exp-fallecido")?.value || "").trim();
    const familiar = String(document.getElementById("exp-familiar")?.value || "").trim();
    if (!fallecido || !familiar) return;
    const data = getWorkspaceData();
    data.expedientes.unshift({
      id: "EXP-" + Math.floor(1000 + Math.random() * 9000),
      fallecido: fallecido,
      cedulaFallecido: String(document.getElementById("exp-ci-fall")?.value || "").trim(),
      fechaFallecimiento: String(document.getElementById("exp-fecha-fall")?.value || "").trim() || new Date().toLocaleDateString("es-EC"),
      lugarFallecimiento: String(document.getElementById("exp-lugar-fall")?.value || "").trim(),
      familiar: familiar,
      parentesco: String(document.getElementById("exp-parentesco")?.value || "Familiar").trim(),
      cedulaFamiliar: String(document.getElementById("exp-cedula")?.value || "").trim(),
      contacto: String(document.getElementById("exp-contacto")?.value || "").trim(),
      correo: String(document.getElementById("exp-correo")?.value || "").trim(),
      direccion: String(document.getElementById("exp-direccion")?.value || "").trim(),
      etapa: String(document.getElementById("exp-etapa")?.value || "Ingreso de expediente").trim(),
      observaciones: String(document.getElementById("exp-obs")?.value || "").trim()
    });
    saveWorkspaceData(data);
    window.nexoraSelectModule("expedientes");
  };

  window.nexoraSaveObituario = function (event) {
    event.preventDefault();
    const nombre = String(document.getElementById("obi-nombre")?.value || "").trim();
    const sala = String(document.getElementById("obi-sala")?.value || "").trim();
    if (!nombre || !sala) return;
    const data = getWorkspaceData();
    data.obituarios.unshift({
      id: "OBI-" + Math.floor(1000 + Math.random() * 9000),
      nombre: nombre,
      fechasVida: String(document.getElementById("obi-fechas")?.value || "").trim() || "Paz en su tumba",
      sala: sala,
      velacion: String(document.getElementById("obi-velacion")?.value || "").trim() || "Por confirmar",
      ceremonia: String(document.getElementById("obi-ceremonia")?.value || "").trim() || "Por confirmar",
      destinoFinal: String(document.getElementById("obi-destino")?.value || "").trim() || "Por confirmar",
      mensaje: String(document.getElementById("obi-mensaje")?.value || "").trim() || "Siempre en el recuerdo de su familia."
    });
    saveWorkspaceData(data);
    window.nexoraSelectModule("obituario");
  };

  window.nexoraSaveSala = function (event) {
    event.preventDefault();
    const salaNombre = String(document.getElementById("sala-nombre")?.value || "").trim();
    if (!salaNombre) return;
    const data = getWorkspaceData();
    data.salas.unshift({
      id: "SAL-" + Math.floor(100 + Math.random() * 900),
      sala: salaNombre,
      estado: String(document.getElementById("sala-estado")?.value || "Disponible").trim(),
      familia: String(document.getElementById("sala-familia")?.value || "—").trim(),
      ingreso: String(document.getElementById("sala-ingreso")?.value || "—").trim(),
      salida: String(document.getElementById("sala-salida")?.value || "—").trim(),
      responsableAseo: String(document.getElementById("sala-aseo")?.value || "—").trim()
    });
    saveWorkspaceData(data);
    window.nexoraSelectModule("salas");
  };

  window.nexoraSaveInventario = function (event) {
    event.preventDefault();
    const sku = String(document.getElementById("inv-sku")?.value || "").trim().toUpperCase();
    const modelo = String(document.getElementById("inv-modelo")?.value || "").trim();
    if (!sku || !modelo) return;
    const data = getWorkspaceData();
    data.inventario.unshift({
      id: "INV-" + Math.floor(100 + Math.random() * 900),
      sku: sku,
      modelo: modelo,
      categoria: String(document.getElementById("inv-categoria")?.value || "Cofre Madera").trim(),
      sede: String(document.getElementById("inv-sede")?.value || "Matriz").trim(),
      stock: Number(document.getElementById("inv-stock")?.value || 0),
      stockMin: Number(document.getElementById("inv-min")?.value || 2),
      costo: Number(document.getElementById("inv-costo")?.value || 0),
      precioVenta: Number(document.getElementById("inv-precio")?.value || 0)
    });
    saveWorkspaceData(data);
    window.nexoraSelectModule("inventario");
  };

  window.nexoraSaveFactura = function (event) {
    event.preventDefault();
    const comprobante = String(document.getElementById("fac-numero")?.value || "").trim();
    const cliente = String(document.getElementById("fac-cliente")?.value || "").trim();
    if (!comprobante || !cliente) return;
    const subtotal = Number(document.getElementById("fac-subtotal")?.value || 0);
    const iva = Number((subtotal * IVA_RATE).toFixed(2));
    const total = Number((subtotal + iva).toFixed(2));
    const gastoOperativo = Number(document.getElementById("fac-gasto")?.value || 0);
    const data = getWorkspaceData();
    data.facturas.unshift({
      id: "FAC-" + Math.floor(1000 + Math.random() * 9000),
      comprobante: comprobante,
      cliente: cliente,
      pago: String(document.getElementById("fac-pago")?.value || "Transferencia").trim(),
      subtotal: subtotal,
      iva: iva,
      total: total,
      gastoOperativo: gastoOperativo,
      margenNeto: Number((subtotal - gastoOperativo).toFixed(2)),
      detalleGasto: String(document.getElementById("fac-detalle-gasto")?.value || "").trim()
    });
    saveWorkspaceData(data);
    window.nexoraSelectModule("facturacion");
  };

  window.nexoraSaveTransferencia = function (event) {
    event.preventDefault();
    const origen = String(document.getElementById("trf-origen")?.value || "").trim();
    const destino = String(document.getElementById("trf-destino")?.value || "").trim();
    const item = String(document.getElementById("trf-item")?.value || "").trim();
    if (!origen || !destino || !item) return;
    const data = getWorkspaceData();
    data.transferencias.unshift({
      id: "TRF-" + Math.floor(100 + Math.random() * 900),
      origen: origen,
      destino: destino,
      item: item,
      cantidad: Number(document.getElementById("trf-cantidad")?.value || 1),
      responsable: String(document.getElementById("trf-responsable")?.value || "Logística").trim(),
      motivo: String(document.getElementById("trf-motivo")?.value || "Reposición de sede").trim(),
      fecha: new Date().toLocaleDateString("es-EC")
    });
    saveWorkspaceData(data);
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

  window.nexoraSelectModule = function (moduleId) {
    if (!currentDashboardState) return;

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
        '<div style="padding:0.5rem 0;">' +
          '<span style="display:inline-block;background:#fee2e2;color:#991b1b;font-size:0.74rem;font-weight:700;padding:0.25rem 0.65rem;border-radius:999px;margin-bottom:0.6rem;">MÓDULO RESERVADO PARA PLAN CORPORATIVO</span>' +
          '<h3 style="font-size:1.15rem;font-weight:800;margin-bottom:0.4rem;">' + escapeHtml(mod.title) + '</h3>' +
          '<p style="font-size:0.9rem;color:#475569;margin-bottom:0.85rem;">' + escapeHtml(mod.desc) + '</p>' +
          '<p style="font-size:0.88rem;color:#1e293b;margin-bottom:1.1rem;">Este módulo forma parte del <strong>Plan Corporativo ($79/mes)</strong> o de la <strong>Demo Completa de 3 días</strong>.</p>' +
          '<button type="button" class="btn-blue" onclick="nexoraGoView(\'view-comprar\', { planName: \'Plan Corporativo\' })">Ver Plan Corporativo</button>' +
        '</div>';
      return;
    }

    const wData = getWorkspaceData();

    if (mod.id === "proformas") {
      const listHtml = wData.proformas.length
        ? wData.proformas.map(function (p) {
            const qrPayload = [
              "NEXORA SUITE - CONTRATO " + p.id,
              "Cliente: " + p.cliente,
              "Servicio: " + p.servicio,
              "Sala: " + p.sala,
              "Cofre/Urna: " + p.cofre,
              "Traslado: " + p.traslado,
              "Adicional: " + p.adicional,
              "Velación: " + (p.velacionHora || "Por confirmar"),
              "Total: $" + Number(p.total || 0).toFixed(2) + " USD"
            ].join(" | ");
            const qrUrl = buildQrImageUrl(qrPayload);

            return (
              '<div class="saved-list-item" style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;flex-wrap:wrap;">' +
                '<div style="flex:1;min-width:240px;">' +
                  '<div style="margin-bottom:0.35rem;"><strong>' + escapeHtml(p.id) + '</strong> — <strong>' + escapeHtml(p.cliente) + '</strong> (' + escapeHtml(p.fecha) + ') • <span style="color:#15803d;font-weight:700;">' + escapeHtml(p.estado || "Contratado") + '</span></div>' +
                  '<div style="font-size:0.8rem;color:#334155;">' +
                    '• Cédula/RUC: ' + escapeHtml(p.identificacion || "—") + ' • Tel: ' + escapeHtml(p.telefono || "—") + ' • Correo: ' + escapeHtml(p.correo || "—") + '<br/>' +
                    '• Servicio: ' + escapeHtml(p.servicio) + ' ($' + Number(CATALOGO_CONTRATACION.servicios[p.servicio] || 0).toFixed(2) + ')<br/>' +
                    '• Sala: ' + escapeHtml(p.sala) + ' ($' + Number(CATALOGO_CONTRATACION.salas[p.sala] || 0).toFixed(2) + ')<br/>' +
                    '• Cofre/Urna: ' + escapeHtml(p.cofre) + ' ($' + Number(CATALOGO_CONTRATACION.cofres[p.cofre] || 0).toFixed(2) + ')<br/>' +
                    '• Traslado: ' + escapeHtml(p.traslado) + ' ($' + Number(CATALOGO_CONTRATACION.traslados[p.traslado] || 0).toFixed(2) + ')<br/>' +
                    '• Adicional: ' + escapeHtml(p.adicional) + ' ($' + Number(CATALOGO_CONTRATACION.adicionales[p.adicional] || 0).toFixed(2) + ')<br/>' +
                    '• Velación: ' + escapeHtml(p.velacionHora || "Por confirmar") +
                  '</div>' +
                  '<div style="margin-top:0.4rem;font-size:0.86rem;color:#0f172a;">' +
                    'Subtotal: $' + Number(p.subtotal || 0).toFixed(2) + ' • IVA: $' + Number(p.iva || 0).toFixed(2) + ' • <strong>TOTAL: $' + Number(p.total || 0).toFixed(2) + ' USD</strong>' +
                  '</div>' +
                  '<div style="margin-top:0.55rem;">' +
                    '<button type="button" class="btn-green" style="padding:0.35rem 0.75rem;font-size:0.78rem;" onclick="nexoraSendProformaWhatsApp(\'' + escapeHtml(p.id) + '\')">Enviar detalle por WhatsApp</button>' +
                  '</div>' +
                '</div>' +
                '<div style="text-align:center;">' +
                  '<img src="' + escapeHtml(qrUrl) + '" alt="QR Contratación" style="width:105px;height:105px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;padding:3px;" />' +
                  '<div style="font-size:0.7rem;color:#475569;margin-top:0.2rem;font-weight:600;">QR de Contratación</div>' +
                '</div>' +
              '</div>'
            );
          }).join("")
        : '<p style="font-size:0.83rem;color:#64748b;margin-top:0.5rem;">No hay proformas ni contrataciones registradas en esta cuenta (0 registros).</p>';

      box.innerHTML =
        '<h3 style="font-size:1.1rem;font-weight:800;margin-bottom:0.25rem;">' + escapeHtml(mod.title) + '</h3>' +
        '<p style="font-size:0.85rem;color:#475569;margin-bottom:1rem;">' + escapeHtml(mod.desc) + '</p>' +
        '<form onsubmit="nexoraSaveProforma(event)">' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Nombre del familiar / cliente</label><input type="text" id="prof-cliente" placeholder="Nombre y apellido" required /></div>' +
            '<div class="form-group"><label>Cédula / RUC</label><input type="text" id="prof-identificacion" placeholder="Cédula o RUC" /></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Teléfono WhatsApp</label><input type="text" id="prof-telefono" placeholder="099..." /></div>' +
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
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Adicionales (flores / cafetería)</label><select id="prof-adicional" onchange="nexoraRefreshDesglose()">' + renderSelectOptions(CATALOGO_CONTRATACION.adicionales, "Cafetería y Atención Familiar Básica") + '</select></div>' +
            '<div class="form-group"><label>Horario / fecha de velación</label><input type="text" id="prof-velacion" placeholder="Ej. Hoy desde las 14:00" /></div>' +
          '</div>' +
          '<div id="prof-desglose-box"></div>' +
          '<button type="submit" class="btn-blue" style="padding:0.6rem 1.2rem;font-size:0.86rem;">Confirmar Contratación y Generar Código QR</button>' +
        '</form>' +
        '<div style="margin-top:1.25rem;"><strong style="font-size:0.88rem;">Contrataciones y proformas emitidas (' + wData.proformas.length + '):</strong>' + listHtml + '</div>';

      window.nexoraRefreshDesglose();
    } else if (mod.id === "expedientes") {
      const expHtml = wData.expedientes.length
        ? wData.expedientes.map(function (e) {
            return (
              '<div class="saved-list-item">' +
                '<div><strong>' + escapeHtml(e.id) + '</strong> — Fallecido/a: <strong>' + escapeHtml(e.fallecido) + '</strong> (CI: ' + escapeHtml(e.cedulaFallecido || "—") + ' • Fallecimiento: ' + escapeHtml(e.fechaFallecimiento) + ' • Lugar: ' + escapeHtml(e.lugarFallecimiento || "—") + ') • <span style="color:#1d4ed8;font-weight:700;">' + escapeHtml(e.etapa) + '</span></div>' +
                '<div style="font-size:0.8rem;color:#334155;margin-top:0.25rem;">Familiar: <strong>' + escapeHtml(e.familiar) + '</strong> (' + escapeHtml(e.parentesco) + ' • CI: ' + escapeHtml(e.cedulaFamiliar || "—") + ') • Tel: ' + escapeHtml(e.contacto || "—") + ' • Correo: ' + escapeHtml(e.correo || "—") + '</div>' +
                '<div style="font-size:0.79rem;color:#64748b;margin-top:0.2rem;">Dirección/Sector: ' + escapeHtml(e.direccion || "—") + (e.observaciones ? ' • Obs: ' + escapeHtml(e.observaciones) : '') + '</div>' +
              '</div>'
            );
          }).join("")
        : '<p style="font-size:0.83rem;color:#64748b;margin-top:0.5rem;">No hay expedientes registrados en esta cuenta (0 registros).</p>';

      box.innerHTML =
        '<h3 style="font-size:1.1rem;font-weight:800;margin-bottom:0.25rem;">' + escapeHtml(mod.title) + '</h3>' +
        '<p style="font-size:0.85rem;color:#475569;margin-bottom:1rem;">' + escapeHtml(mod.desc) + '</p>' +
        '<form onsubmit="nexoraSaveExpediente(event)">' +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>Nombre completo del fallecido/a</label><input type="text" id="exp-fallecido" placeholder="Nombre completo" required /></div>' +
            '<div class="form-group"><label>Cédula del fallecido/a</label><input type="text" id="exp-ci-fall" placeholder="Cédula o pasaporte" /></div>' +
            '<div class="form-group"><label>Fecha de fallecimiento</label><input type="text" id="exp-fecha-fall" placeholder="DD/MM/AAAA" /></div>' +
          '</div>' +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>Lugar de fallecimiento</label><input type="text" id="exp-lugar-fall" placeholder="Hospital, clínica, domicilio" /></div>' +
            '<div class="form-group"><label>Familiar responsable</label><input type="text" id="exp-familiar" placeholder="Nombre del familiar" required /></div>' +
            '<div class="form-group"><label>Parentesco</label><input type="text" id="exp-parentesco" placeholder="Ej. Hijo/a, Cónyuge" /></div>' +
          '</div>' +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>Cédula del familiar</label><input type="text" id="exp-cedula" placeholder="Número de cédula" /></div>' +
            '<div class="form-group"><label>Teléfono de contacto</label><input type="text" id="exp-contacto" placeholder="099..." /></div>' +
            '<div class="form-group"><label>Correo electrónico</label><input type="email" id="exp-correo" placeholder="correo@ejemplo.com" /></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Etapa del servicio</label>' +
              '<select id="exp-etapa">' +
                '<option value="Ingreso de expediente">Ingreso de expediente</option>' +
                '<option value="Traslado en curso">Traslado en curso</option>' +
                '<option value="Velación en sala">Velación en sala</option>' +
                '<option value="Ceremonia / Sepelio / Cremación">Ceremonia / Sepelio / Cremación</option>' +
                '<option value="Expediente cerrado">Expediente cerrado</option>' +
              '</select>' +
            '</div>' +
            '<div class="form-group"><label>Dirección / Sector de velación o domicilio</label><input type="text" id="exp-direccion" placeholder="Sector, calles principales" /></div>' +
          '</div>' +
          '<div class="form-group"><label>Observaciones y documentación legal</label><input type="text" id="exp-obs" placeholder="Certificado médico, cédula, notas..." /></div>' +
          '<button type="submit" class="btn-blue" style="padding:0.55rem 1.15rem;font-size:0.86rem;">Guardar Expediente Completo</button>' +
        '</form>' +
        '<div style="margin-top:1.25rem;"><strong style="font-size:0.88rem;">Expedientes registrados (' + wData.expedientes.length + '):</strong>' + expHtml + '</div>';
    } else if (mod.id === "obituario") {
      const obiHtml = wData.obituarios.length
        ? wData.obituarios.map(function (o) {
            const qrPayload = "OBITUARIO NEXORA SUITE (" + o.id + "): " + o.nombre + " (" + o.fechasVida + ") | Sala: " + o.sala + " | Velación: " + o.velacion + " | Ceremonia: " + o.ceremonia + " | Destino: " + o.destinoFinal;
            const qrUrl = buildQrImageUrl(qrPayload);
            return (
              '<div class="saved-list-item" style="display:flex;justify-content:space-between;align-items:center;gap:0.85rem;flex-wrap:wrap;">' +
                '<div style="flex:1;min-width:220px;">' +
                  '<strong>' + escapeHtml(o.id) + ' — En memoria de ' + escapeHtml(o.nombre) + '</strong> (' + escapeHtml(o.fechasVida) + ')<br/>' +
                  '<span style="font-size:0.81rem;color:#334155;">Sala / Lugar: <strong>' + escapeHtml(o.sala) + '</strong> • Velación: ' + escapeHtml(o.velacion) + '<br/>Ceremonia: ' + escapeHtml(o.ceremonia) + ' • Destino: ' + escapeHtml(o.destinoFinal) + '</span><br/>' +
                  '<em style="font-size:0.8rem;color:#475569;">"' + escapeHtml(o.mensaje) + '"</em>' +
                '</div>' +
                '<div style="text-align:center;">' +
                  '<img src="' + escapeHtml(qrUrl) + '" alt="QR Obituario" style="width:95px;height:95px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;padding:3px;" />' +
                  '<div style="font-size:0.7rem;color:#475569;margin-top:0.2rem;font-weight:600;">QR Esquela</div>' +
                '</div>' +
              '</div>'
            );
          }).join("")
        : '<p style="font-size:0.83rem;color:#64748b;margin-top:0.5rem;">No hay obituarios registrados en esta cuenta (0 registros).</p>';

      box.innerHTML =
        '<h3 style="font-size:1.1rem;font-weight:800;margin-bottom:0.25rem;">' + escapeHtml(mod.title) + '</h3>' +
        '<p style="font-size:0.85rem;color:#475569;margin-bottom:1rem;">' + escapeHtml(mod.desc) + '</p>' +
        '<form onsubmit="nexoraSaveObituario(event)">' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Nombre en memoria</label><input type="text" id="obi-nombre" placeholder="Nombre completo" required /></div>' +
            '<div class="form-group"><label>Fechas / Año de partida</label><input type="text" id="obi-fechas" placeholder="Ej. 1952 - 2026" /></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Sala o lugar de velación</label><input type="text" id="obi-sala" placeholder="Ej. Sala VIP / Capilla" required /></div>' +
            '<div class="form-group"><label>Horario de velación</label><input type="text" id="obi-velacion" placeholder="Ej. Desde hoy 11:00" /></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Lugar, fecha y hora de ceremonia</label><input type="text" id="obi-ceremonia" placeholder="Ej. Mañana 15:00 — Capilla" /></div>' +
            '<div class="form-group"><label>Camposanto / Crematorio de destino</label><input type="text" id="obi-destino" placeholder="Ej. Parque del Recuerdo / Crematorio" /></div>' +
          '</div>' +
          '<div class="form-group"><label>Mensaje de condolencia / dedicatoria</label><input type="text" id="obi-mensaje" placeholder="Mensaje para la esquela digital" /></div>' +
          '<button type="submit" class="btn-blue" style="padding:0.55rem 1.15rem;font-size:0.86rem;">Generar Obituario Digital y QR</button>' +
        '</form>' +
        '<div style="margin-top:1.25rem;"><strong style="font-size:0.88rem;">Obituarios digitales emitidos (' + wData.obituarios.length + '):</strong>' + obiHtml + '</div>';
    } else if (mod.id === "salas") {
      const salasHtml = wData.salas.length
        ? wData.salas.map(function (s) {
            return (
              '<div class="saved-list-item">' +
                '<strong>' + escapeHtml(s.id) + ' — ' + escapeHtml(s.sala) + '</strong> • Estado: <strong>' + escapeHtml(s.estado) + '</strong><br/>' +
                '<span style="font-size:0.8rem;color:#334155;">Familia: ' + escapeHtml(s.familia) + ' • Ingreso: ' + escapeHtml(s.ingreso) + ' • Salida: ' + escapeHtml(s.salida) + ' • Desinfección: ' + escapeHtml(s.responsableAseo) + '</span>' +
              '</div>'
            );
          }).join("")
        : '<p style="font-size:0.83rem;color:#64748b;margin-top:0.5rem;">No hay salas registradas en esta cuenta (0 registros).</p>';

      box.innerHTML =
        '<h3 style="font-size:1.1rem;font-weight:800;margin-bottom:0.25rem;">' + escapeHtml(mod.title) + '</h3>' +
        '<p style="font-size:0.85rem;color:#475569;margin-bottom:1rem;">' + escapeHtml(mod.desc) + '</p>' +
        '<form onsubmit="nexoraSaveSala(event)">' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Nombre / número de sala</label><input type="text" id="sala-nombre" placeholder="Ej. Sala VIP 1" required /></div>' +
            '<div class="form-group"><label>Estado actual</label><select id="sala-estado"><option value="Disponible">Disponible</option><option value="Ocupada">Ocupada</option><option value="En desinfección">En desinfección</option></select></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Familia / expediente asignado</label><input type="text" id="sala-familia" placeholder="Familia o código" /></div>' +
            '<div class="form-group"><label>Responsable de protocolo de desinfección</label><input type="text" id="sala-aseo" placeholder="Nombre del responsable" /></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Fecha y hora de ingreso</label><input type="text" id="sala-ingreso" placeholder="Ej. 11/12/2026 11:00" /></div>' +
            '<div class="form-group"><label>Fecha y hora estimada de salida</label><input type="text" id="sala-salida" placeholder="Ej. 12/12/2026 11:00" /></div>' +
          '</div>' +
          '<button type="submit" class="btn-blue" style="padding:0.55rem 1.15rem;font-size:0.86rem;">Registrar Estado de Sala</button>' +
        '</form>' +
        '<div style="margin-top:1.25rem;"><strong style="font-size:0.88rem;">Salas registradas (' + wData.salas.length + '):</strong>' + salasHtml + '</div>';
    } else if (mod.id === "inventario") {
      const invHtml = wData.inventario.length
        ? wData.inventario.map(function (i) {
            const alerta = i.stock <= i.stockMin;
            return (
              '<div class="saved-list-item">' +
                '<strong>' + escapeHtml(i.sku) + ' — ' + escapeHtml(i.modelo) + '</strong> (' + escapeHtml(i.categoria) + ' • Sede: ' + escapeHtml(i.sede) + ') • ' +
                '<span style="color:' + (alerta ? "#b91c1c" : "#15803d") + ';font-weight:700;">Stock: ' + Number(i.stock) + ' (Mín: ' + Number(i.stockMin) + (alerta ? ' — ALERTA STOCK MÍNIMO' : '') + ')</span><br/>' +
                '<span style="font-size:0.8rem;color:#334155;">Costo unitario: $' + Number(i.costo).toFixed(2) + ' • Precio sugerido: $' + Number(i.precioVenta).toFixed(2) + '</span>' +
              '</div>'
            );
          }).join("")
        : '<p style="font-size:0.83rem;color:#64748b;margin-top:0.5rem;">No hay cofres ni urnas en el inventario de esta cuenta (0 registros).</p>';

      box.innerHTML =
        '<h3 style="font-size:1.1rem;font-weight:800;margin-bottom:0.25rem;">' + escapeHtml(mod.title) + '</h3>' +
        '<p style="font-size:0.85rem;color:#475569;margin-bottom:1rem;">' + escapeHtml(mod.desc) + '</p>' +
        '<form onsubmit="nexoraSaveInventario(event)">' +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>Código SKU</label><input type="text" id="inv-sku" placeholder="COF-CED-01" required /></div>' +
            '<div class="form-group"><label>Modelo / descripción</label><input type="text" id="inv-modelo" placeholder="Cofre Cedro con Manijas" required /></div>' +
            '<div class="form-group"><label>Categoría</label><select id="inv-categoria"><option value="Cofre Madera">Cofre Madera</option><option value="Cofre Metálico">Cofre Metálico</option><option value="Urna Ceremonial">Urna Ceremonial</option><option value="Insumo Exequial">Insumo Exequial</option></select></div>' +
          '</div>' +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>Sede / Bodega</label><input type="text" id="inv-sede" placeholder="Matriz" /></div>' +
            '<div class="form-group"><label>Stock actual</label><input type="number" id="inv-stock" min="0" value="5" required /></div>' +
            '<div class="form-group"><label>Stock mínimo alerta</label><input type="number" id="inv-min" min="0" value="2" required /></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Costo unitario (USD)</label><input type="number" step="0.01" id="inv-costo" min="0" placeholder="320.00" /></div>' +
            '<div class="form-group"><label>Precio de venta (USD)</label><input type="number" step="0.01" id="inv-precio" min="0" placeholder="580.00" /></div>' +
          '</div>' +
          '<button type="submit" class="btn-blue" style="padding:0.55rem 1.15rem;font-size:0.86rem;">Guardar Ítem en Inventario</button>' +
        '</form>' +
        '<div style="margin-top:1.25rem;"><strong style="font-size:0.88rem;">Existencias registradas (' + wData.inventario.length + '):</strong>' + invHtml + '</div>';
    } else if (mod.id === "facturacion") {
      const facHtml = wData.facturas.length
        ? wData.facturas.map(function (f) {
            return (
              '<div class="saved-list-item">' +
                '<strong>Comprobante ' + escapeHtml(f.comprobante) + '</strong> — Cliente: <strong>' + escapeHtml(f.cliente) + '</strong> (' + escapeHtml(f.pago) + ')<br/>' +
                '<span style="font-size:0.8rem;color:#334155;">Subtotal: $' + Number(f.subtotal).toFixed(2) + ' • IVA (15%): $' + Number(f.iva).toFixed(2) + ' • Total: <strong>$' + Number(f.total).toFixed(2) + '</strong> • Gasto operativo: $' + Number(f.gastoOperativo).toFixed(2) + ' • <strong>Margen neto: $' + Number(f.margenNeto).toFixed(2) + '</strong></span>' +
                (f.detalleGasto ? '<div style="font-size:0.78rem;color:#64748b;">Detalle de gastos: ' + escapeHtml(f.detalleGasto) + '</div>' : '') +
              '</div>'
            );
          }).join("")
        : '<p style="font-size:0.83rem;color:#64748b;margin-top:0.5rem;">No hay comprobantes ni registros de gastos en esta cuenta (0 registros).</p>';

      box.innerHTML =
        '<h3 style="font-size:1.1rem;font-weight:800;margin-bottom:0.25rem;">' + escapeHtml(mod.title) + '</h3>' +
        '<p style="font-size:0.85rem;color:#475569;margin-bottom:1rem;">' + escapeHtml(mod.desc) + '</p>' +
        '<form onsubmit="nexoraSaveFactura(event)">' +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>N.º de comprobante</label><input type="text" id="fac-numero" placeholder="001-001-000000125" required /></div>' +
            '<div class="form-group"><label>Cliente / Razón social</label><input type="text" id="fac-cliente" placeholder="Nombre o empresa" required /></div>' +
            '<div class="form-group"><label>Forma de pago</label><select id="fac-pago"><option value="Transferencia">Transferencia</option><option value="Efectivo">Efectivo</option><option value="Tarjeta">Tarjeta</option><option value="Crédito / Convenio">Crédito / Convenio</option></select></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Subtotal del servicio (USD)</label><input type="number" step="0.01" id="fac-subtotal" min="0" placeholder="850.00" required /></div>' +
            '<div class="form-group"><label>Costos / gastos operativos del caso (USD)</label><input type="number" step="0.01" id="fac-gasto" min="0" placeholder="310.00" required /></div>' +
          '</div>' +
          '<div class="form-group"><label>Detalle de gastos operativos (flores, carroza, trámites, cafetería)</label><input type="text" id="fac-detalle-gasto" placeholder="Ej. Traslado $75 + Arreglos $120 + Trámites $115" /></div>' +
          '<button type="submit" class="btn-blue" style="padding:0.55rem 1.15rem;font-size:0.86rem;">Registrar Factura y Costos</button>' +
        '</form>' +
        '<div style="margin-top:1.25rem;"><strong style="font-size:0.88rem;">Comprobantes y costos registrados (' + wData.facturas.length + '):</strong>' + facHtml + '</div>';
    } else if (mod.id === "reportes") {
      const ingresos = wData.facturas.reduce(function (acc, f) { return acc + Number(f.subtotal || 0); }, 0);
      const gastos = wData.facturas.reduce(function (acc, f) { return acc + Number(f.gastoOperativo || 0); }, 0);
      const gananciaNeta = ingresos - gastos;
      const margenPct = ingresos > 0 ? ((gananciaNeta / ingresos) * 100).toFixed(1) : "0.0";

      box.innerHTML =
        '<h3 style="font-size:1.1rem;font-weight:800;margin-bottom:0.25rem;">' + escapeHtml(mod.title) + '</h3>' +
        '<p style="font-size:0.85rem;color:#475569;margin-bottom:1rem;">' + escapeHtml(mod.desc) + '</p>' +
        '<div class="kpi-grid">' +
          '<div class="kpi-card"><small>Ingresos (Subtotal)</small><strong>$' + ingresos.toFixed(2) + '</strong></div>' +
          '<div class="kpi-card"><small>Gastos Operativos</small><strong>$' + gastos.toFixed(2) + '</strong></div>' +
          '<div class="kpi-card"><small>Ganancia Neta</small><strong>$' + gananciaNeta.toFixed(2) + '</strong></div>' +
          '<div class="kpi-card"><small>Margen Neto</small><strong>' + margenPct + '%</strong></div>' +
        '</div>' +
        '<div class="kpi-grid">' +
          '<div class="kpi-card"><small>Contrataciones / Proformas</small><strong>' + wData.proformas.length + '</strong></div>' +
          '<div class="kpi-card"><small>Expedientes Activos</small><strong>' + wData.expedientes.length + '</strong></div>' +
          '<div class="kpi-card"><small>Obituarios QR</small><strong>' + wData.obituarios.length + '</strong></div>' +
          '<div class="kpi-card"><small>Salas Registradas</small><strong>' + wData.salas.length + '</strong></div>' +
        '</div>';
    } else if (mod.id === "multibodega") {
      const trfHtml = wData.transferencias.length
        ? wData.transferencias.map(function (t) {
            return (
              '<div class="saved-list-item">' +
                '<strong>' + escapeHtml(t.id) + ' (' + escapeHtml(t.fecha) + ')</strong> — ' + escapeHtml(t.origen) + ' → <strong>' + escapeHtml(t.destino) + '</strong><br/>' +
                '<span style="font-size:0.8rem;color:#334155;">Ítem: <strong>' + escapeHtml(t.item) + '</strong> (Cant: ' + Number(t.cantidad) + ') • Responsable: ' + escapeHtml(t.responsable) + ' • Motivo: ' + escapeHtml(t.motivo) + '</span>' +
              '</div>'
            );
          }).join("")
        : '<p style="font-size:0.83rem;color:#64748b;margin-top:0.5rem;">No hay transferencias entre sedes o bodegas registradas (0 registros).</p>';

      box.innerHTML =
        '<h3 style="font-size:1.1rem;font-weight:800;margin-bottom:0.25rem;">' + escapeHtml(mod.title) + '</h3>' +
        '<p style="font-size:0.85rem;color:#475569;margin-bottom:1rem;">' + escapeHtml(mod.desc) + '</p>' +
        '<form onsubmit="nexoraSaveTransferencia(event)">' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Sucursal / Bodega de origen</label><input type="text" id="trf-origen" placeholder="Ej. Bodega Central" required /></div>' +
            '<div class="form-group"><label>Sucursal / Bodega de destino</label><input type="text" id="trf-destino" placeholder="Ej. Sucursal Norte" required /></div>' +
          '</div>' +
          '<div class="workspace-grid-3">' +
            '<div class="form-group"><label>Cofre / Urna / Insumo</label><input type="text" id="trf-item" placeholder="Descripción o SKU" required /></div>' +
            '<div class="form-group"><label>Cantidad</label><input type="number" id="trf-cantidad" min="1" value="1" required /></div>' +
            '<div class="form-group"><label>Responsable de traslado</label><input type="text" id="trf-responsable" placeholder="Nombre del encargado" /></div>' +
          '</div>' +
          '<div class="form-group"><label>Motivo del movimiento</label><input type="text" id="trf-motivo" placeholder="Ej. Reabastecimiento por velación en sucursal" /></div>' +
          '<button type="submit" class="btn-blue" style="padding:0.55rem 1.15rem;font-size:0.86rem;">Registrar Transferencia entre Sedes</button>' +
        '</form>' +
        '<div style="margin-top:1.25rem;"><strong style="font-size:0.88rem;">Movimientos registrados (' + wData.transferencias.length + '):</strong>' + trfHtml + '</div>';
    }
  };

  function renderClientDashboard(info) {
    currentDashboardState = info;

    const badgeEl = document.getElementById("user-plan-badge");
    const welcomeEl = document.getElementById("user-welcome-text");
    const detailsEl = document.getElementById("user-license-details");
    const alertBox = document.getElementById("client-expiration-alert");
    const limitsEl = document.getElementById("user-plan-limits-text");
    const sidebarEl = document.getElementById("user-modules-sidebar");

    const isExpired = info.estado === "vencida";
    const activeTier = resolvePlanTier(info.plan);
    const activeRank = isExpired ? 0 : (TIER_RANK[activeTier] || 1);

    if (badgeEl) {
      badgeEl.textContent = isExpired ? "Licencia Caducada" : info.plan;
    }
    if (welcomeEl) {
      welcomeEl.textContent = "Sesión de " + info.clientName + " (" + info.email + ")";
    }

    if (alertBox) {
      if (isExpired) {
        alertBox.style.display = "block";
        alertBox.className = "status-msg show error";
        alertBox.innerHTML = "<strong>Tu licencia ha caducado.</strong> Contacta a administración para renovar tu plan.";
      } else if (info.alerta3Dias && info.diasRestantes !== null) {
        alertBox.style.display = "block";
        alertBox.className = "status-msg show warning";
        alertBox.innerHTML =
          "<strong>Aviso importante:</strong> Tu acceso vence en <strong>" +
          escapeHtml(info.diasRestantes) +
          " día(s)</strong> (" +
          escapeHtml(formatDateShort(info.fechaVencimiento)) +
          ").";
      } else {
        alertBox.style.display = "none";
      }
    }

    if (detailsEl) {
      detailsEl.innerHTML =
        "<div><strong>Usuario:</strong> " + escapeHtml(info.email) + "</div>" +
        "<div><strong>Rol / Plan:</strong> " + escapeHtml(info.plan) + "</div>" +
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
            '<span class="sidebar-mod-name">' + escapeHtml(mod.title) + '</span>' +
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
      const loginPromise = sb.auth.signInWithPassword({
        email: email,
        password: password
      });
      const timeoutPromise = new Promise(function (_, reject) {
        setTimeout(function () {
          reject(new Error("Tiempo de espera agotado al conectar con Supabase."));
        }, 12000);
      });

      const res = await Promise.race([loginPromise, timeoutPromise]);
      if (res.error || !res.data || !res.data.user) {
        showStatusMessage(
          "login-status",
          "Acceso denegado: " + ((res.error && res.error.message) || "Credenciales inválidas"),
          "error"
        );
        return;
      }

      clearStatusMessage("login-status");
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
    window.nexoraGoView("view-admin");
    await window.nexoraAdminRefresh();
  };

  window.nexoraAdminRefresh = async function () {
    clearStatusMessage("admin-status");
    const sb = getSupabaseClient();
    if (!sb) return;
    const listContainer = document.getElementById("admin-licenses-list");
    if (listContainer) listContainer.innerHTML = "<p>Cargando solicitudes y licencias...</p>";

    try {
      const res = await sb.rpc("nexora_admin_listar_licencias");
      if (res.error || !res.data || res.data.ok !== true) {
        showStatusMessage("admin-status", (res.data && res.data.mensaje) || "No se pudieron cargar las licencias.", "error");
        return;
      }
      adminLicensesCache = Array.isArray(res.data.licencias) ? res.data.licencias : [];
      renderAdminLicensesTable(adminLicensesCache);
    } catch (err) {
      console.error("Error cargando licencias admin:", err);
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
      container.innerHTML = "<p>No hay registros en esta categoría.</p>";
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
        '<div class="admin-lic-card" style="border:1px solid #e2e8f0;border-radius:8px;padding:1rem;margin-bottom:0.85rem;background:#ffffff;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.45rem;">' +
            '<strong>' + safeCode + ' — ' + safePlan + ' ($' + Number(lic.monto_usd || 0).toFixed(2) + ')</strong>' +
            '<span style="font-size:0.75rem;font-weight:700;padding:0.25rem 0.6rem;border-radius:999px;background:#e2e8f0;color:#1e293b;">' + escapeHtml(estado.toUpperCase()) + '</span>' +
          '</div>' +
          '<p style="font-size:0.86rem;color:#334155;margin-bottom:0.25rem;"><strong>Cliente:</strong> ' + safeName + ' (' + safeEmail + ')</p>' +
          '<p style="font-size:0.82rem;color:#64748b;margin-bottom:0.75rem;"><strong>Período:</strong> ' + escapeHtml((lic.modalidad_periodo || "mensual").toUpperCase()) + ' | <strong>Vence:</strong> ' + escapeHtml(formatDateShort(lic.fecha_vencimiento)) + '</p>' +
          '<div style="display:flex;gap:0.5rem;flex-wrap:wrap;">' +
            '<button type="button" class="btn-green" style="padding:0.45rem 0.85rem;font-size:0.8rem;" onclick="nexoraAdminApprove(\'' + safeCode + '\', \'mensual\')">' + (isPending ? "Aprobar Mensual (30d)" : "Renovar Mensual (+30d)") + '</button>' +
            '<button type="button" class="btn-blue" style="padding:0.45rem 0.85rem;font-size:0.8rem;" onclick="nexoraAdminApprove(\'' + safeCode + '\', \'anual\')">' + (isPending ? "Aprobar Anual (365d)" : "Renovar Anual (+365d)") + '</button>' +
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
    const sb = getSupabaseClient();
    activeSystemUser = null;
    currentDashboardState = null;
    try {
      if (sb) await sb.auth.signOut();
      sessionStorage.removeItem(NEXORA_CONFIG.SESSION_STORAGE_KEY);
    } catch (_) {}
    updateHeaderSessionButton(null);
    window.nexoraOpenLoginView();
  };

  document.addEventListener("DOMContentLoaded", async function () {
    const sb = getSupabaseClient();
    const rawHash = window.location.hash || "";
    const isRecoveryInUrl = rawHash.includes("type=recovery");
    const hasAuthTokensInHash = rawHash.includes("access_token=") || isRecoveryInUrl;

    if (sb) {
      sb.auth.onAuthStateChange(function (event, session) {
        updateHeaderSessionButton(session?.user || null);
        if (event === "PASSWORD_RECOVERY" && session?.user) {
          recoveryHandled = true;
          window.history.replaceState({}, "", window.location.pathname);
          window.nexoraGoView("view-reset-password");
        }
      });
    }

    if (sb && hasAuthTokensInHash) {
      await new Promise(function (resolve) { setTimeout(resolve, 400); });
      if (recoveryHandled) return;
      const sessionRes = await sb.auth.getSession();
      const user = sessionRes?.data?.session?.user || null;
      if (user) {
        window.history.replaceState({}, "", window.location.pathname);
        if (isRecoveryInUrl) {
          window.nexoraGoView("view-reset-password");
          return;
        }
        await handleAuthenticatedUser(user);
        return;
      }
    }

    const params = new URLSearchParams(window.location.search);
    const modo = (params.get("modo") || "").toLowerCase();
    const plan = params.get("plan") || "";

    if (sb) {
      const existing = await sb.auth.getSession();
      updateHeaderSessionButton(existing?.data?.session?.user || null);
    }

    if (modo === "login") { window.nexoraOpenLoginView(); return; }
    if (modo === "demo") { window.nexoraGoView("view-demo"); return; }
    if (modo === "activar") { window.nexoraGoView("view-activar"); return; }
    if (modo === "comprar") { window.nexoraGoView("view-comprar", { planName: plan }); return; }
    if (modo === "admin") { await window.nexoraOpenAdminPanel(); return; }

    window.nexoraGoView("view-principal");
  });
})();