// ============================================================================
// NEXORA SUITE - APP.JS (DATOS AISLADOS POR CUENTA + DESGLOSE + QR CONTRATO)
// Administradora principal: nexoraec@yahoo.com
// ============================================================================

(function () {
  "use strict";

  const NEXORA_CONFIG = {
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
  };

  const CATALOGO_CONTRATACION = {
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
  };

  const NEXORA_MODULES = [
    {
      id: "proformas",
      title: "Proformas y Cotizaciones",
      desc: "Configura el servicio según tu necesidad y presupuesto, revisa el desglose campo por campo y emite el QR de contratación.",
      minTier: "esencial",
      requiredPlanLabel: "Plan Esencial"
    },
    {
      id: "expedientes",
      title: "Expedientes y Clientes",
      desc: "Registro completo de expedientes exequiales, datos del fallecido, familiar responsable, contacto y etapa.",
      minTier: "esencial",
      requiredPlanLabel: "Plan Esencial"
    },
    {
      id: "obituario",
      title: "Obituario Digital QR",
      desc: "Genera esquelas digitales con datos de velación, sala, ceremonias y código QR compartible.",
      minTier: "esencial",
      requiredPlanLabel: "Plan Esencial"
    },
    {
      id: "salas",
      title: "Salas de Velación",
      desc: "Control de ocupación en tiempo real, horarios y protocolo de desinfección.",
      minTier: "profesional",
      requiredPlanLabel: "Plan Profesional"
    },
    {
      id: "inventario",
      title: "Inventario Cofres y Urnas",
      desc: "Control de existencias, entradas, salidas y alertas de stock mínimo.",
      minTier: "profesional",
      requiredPlanLabel: "Plan Profesional"
    },
    {
      id: "facturacion",
      title: "Facturación y Gastos",
      desc: "Comprobantes con impuestos automáticos y registro de costos por servicio.",
      minTier: "profesional",
      requiredPlanLabel: "Plan Profesional"
    },
    {
      id: "reportes",
      title: "Reportes Ejecutivos",
      desc: "Ingresos facturados, gastos, margen y ganancia neta por servicio.",
      minTier: "profesional",
      requiredPlanLabel: "Plan Profesional"
    },
    {
      id: "multibodega",
      title: "Multi-Bodega y Sucursales",
      desc: "Transferencias entre sedes, bodegas múltiples y usuarios ilimitados.",
      minTier: "corporativo",
      requiredPlanLabel: "Plan Corporativo"
    }
  ];

  const ADMIN_SAMPLE_DATA = {
    proformas: [
      {
        id: "PRF-2041",
        cliente: "Diego Cevallos Paredes",
        identificacion: "1712345678",
        telefono: "0998412309",
        correo: "diego.cevallos@correo.ec",
        servicio: "Inhumación Integral",
        sala: "Sala VIP / Capilla Privada (24 horas)",
        cofre: "Cofre Ejecutivo Cedro",
        traslado: "Traslado Urbano Local",
        adicional: "Arreglos Florales y Coche Fúnebre",
        subtotal: 1505.0,
        iva: 225.75,
        total: 1730.75,
        estado: "Contratado",
        fecha: "11/12/2026"
      }
    ],
    expedientes: [
      {
        id: "EXP-1088",
        fallecido: "Sra. Blanca Lucía Paredes de Cevallos",
        fechaFallecimiento: "11/12/2026",
        familiar: "Diego Cevallos Paredes",
        parentesco: "Hijo/a",
        cedulaFamiliar: "1712345678",
        contacto: "0998412309",
        correo: "diego.cevallos@correo.ec",
        direccion: "Av. Amazonas y Colón, Quito",
        etapa: "Velación en Sala VIP",
        observaciones: "Certificado médico entregado y sala habilitada."
      }
    ],
    obituarios: [
      {
        id: "OBI-501",
        nombre: "Sra. Blanca Lucía Paredes de Cevallos",
        fechasVida: "1948 - 2026",
        sala: "Sala VIP / Capilla Privada",
        velacion: "11/12/2026 desde las 10:00",
        ceremonia: "12/12/2026 • 14:30 Misa y Sepelio",
        mensaje: "Su ejemplo de amor y entrega permanecerá por siempre en nuestros corazones."
      }
    ]
  };

  const TIER_RANK = {
    esencial: 1,
    profesional: 2,
    corporativo: 3
  };

  let adminLicensesCache = [];
  let recoveryHandled = false;
  let currentDashboardState = null;
  let activeSystemUser = null;

  function resolvePlanTier(planName) {
    const p = String(planName || "").toLowerCase();
    if (p.includes("corporativo")) return "corporativo";
    if (p.includes("profesional") && !p.includes("demo")) return "profesional";
    return "esencial";
  }

  function getPlanLimitsDescription(info) {
    if (info && info.forceAllLocked) {
      return "Modo Prueba Administradora SaaS: Todos los módulos están desactivados para probar el flujo.";
    }
    const tier = resolvePlanTier(info && info.plan);
    if (tier === "corporativo") {
      return "Límites activos: Usuarios y sucursales ilimitados • Todos los módulos desbloqueados.";
    }
    if (tier === "profesional") {
      return "Límites activos: Hasta 6 usuarios con roles • 1 sede principal • Módulos operativos y financieros desbloqueados.";
    }
    return "Plan Esencial (Básico): Hasta 2 usuarios • 1 sede • Módulos básicos activos (Proformas, Expedientes y Obituario QR).";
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
      return isoStr;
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
        loginBtn.textContent = "Admin SaaS (Prueba)";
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

  // Datos aislados por cuenta: cada usuario tiene su propio espacio
  function getAccountStorageKey(email) {
    const norm = normalizeEmail(email || (currentDashboardState && currentDashboardState.email) || "invitado");
    return "nexora_suite_account_data_v2_" + encodeURIComponent(norm);
  }

  function getWorkspaceData() {
    const email = (currentDashboardState && currentDashboardState.email) || "";
    const key = getAccountStorageKey(email);
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.proformas) && Array.isArray(parsed.expedientes) && Array.isArray(parsed.obituarios)) {
          return parsed;
        }
      }
    } catch (_) {}

    // Solo la administradora principal o la cuenta de prueba SaaS inician con datos de demostración;
    // cualquier cuenta creada de cliente inicia en 0 datos.
    if (isAdminEmail(email) || isSaasTestAdminEmail(email)) {
      const seed = JSON.parse(JSON.stringify(ADMIN_SAMPLE_DATA));
      saveWorkspaceData(seed);
      return seed;
    }

    const empty = { proformas: [], expedientes: [], obituarios: [] };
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
    const emailInput = document.getElementById("login-correo");
    const passInput = document.getElementById("login-password");
    if (emailInput && normalizeEmail(emailInput.value) === normalizeEmail(NEXORA_CONFIG.SAAS_TEST_ADMIN_EMAIL)) {
      emailInput.value = "";
    }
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

  window.nexoraSupportWhatsApp = function () {
    openWhatsAppMessage(
      "Hola, necesito asistencia sobre *" +
        NEXORA_CONFIG.APP_NAME +
        "* (transferencia, licencia o acceso)."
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
    const precio = selectedOpt ? Number(selectedOpt.dataset.precio || 29) : 29;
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
      "• *Código de solicitud:* " + codigo
    ];

    if (isInternational) {
      lines.push("• *Compra internacional:* Quedo atento a los datos bancarios internacionales.");
    }

    lines.push(
      "",
      "Por favor envíame los datos de cuenta bancaria para realizar la transferencia y enviarte el comprobante."
    );

    openWhatsAppMessage(lines.join("\n"));
    showStatusMessage(
      "compra-status",
      "Solicitud " + codigo + " generada. Envía tu comprobante por WhatsApp; al aprobar el pago recibirás tu código por correo.",
      "success"
    );
  };

  // ==========================================================================
  // DEMO REAL DE 3 DÍAS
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
      if (orgInput) orgInput.focus();
      return;
    }
    if (!isValidEmail(email)) {
      showStatusMessage("demo-status", "Ingresa un correo electrónico válido.", "error");
      if (emailInput) emailInput.focus();
      return;
    }
    if (isAdminEmail(email)) {
      showStatusMessage("demo-status", "Este correo pertenece a la administración del sistema.", "error");
      return;
    }

    const pwdError = validateUniquePassword(password, email);
    if (pwdError) {
      showStatusMessage("demo-status", pwdError, "error");
      if (passInput) passInput.focus();
      return;
    }

    if (submitBtn) submitBtn.disabled = true;
    showStatusMessage("demo-status", "Verificando correo y creando cuenta demo (Plan Esencial)...", "warning");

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
      const finalPlan = "Demo 3 Días (Plan Esencial)";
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
            "Este correo electrónico ya tiene una cuenta creada. No se permiten correos duplicados; inicia sesión en 'Iniciar Sesión'.",
            "error"
          );
          return;
        }
        showStatusMessage(
          "demo-status",
          "No se pudo crear la cuenta demo: " + sign.error.message,
          "error"
        );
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
          "Cuenta demo creada (" + finalCode + " — Plan Esencial hasta " + formatDateShort(finalExpire) + "). Inicia sesión para ver las funciones básicas.",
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
        showStatusMessage(
          "registro-status",
          "No se pudo crear la cuenta: " + sign.error.message,
          "error"
        );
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
      if (emailInput) emailInput.focus();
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
        "Correo de recuperación enviado a " + email + ". Abre tu bandeja (o Spam) y haz clic en el enlace para crear tu nueva contraseña.",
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
  // MANEJO DE SESIÓN AUTENTICADA Y PANEL CON MÓDULOS A LA IZQUIERDA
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
      plan: saasTestAdmin ? "Administradora SaaS (Prueba)" : (meta.plan || "Demo 3 Días (Plan Esencial)"),
      codigo: saasTestAdmin ? "SAAS-ADMIN-TEST" : (meta.codigo_licencia || "Verificada"),
      estado: saasTestAdmin ? "modulos_desactivados" : "activa",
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

    if (NEXORA_CONFIG.REDIRECT_URL_AFTER_LOGIN && licStatus.estado !== "vencida" && !saasTestAdmin) {
      window.location.href = NEXORA_CONFIG.REDIRECT_URL_AFTER_LOGIN;
      return;
    }

    renderClientDashboard({
      email: user.email,
      clientName: saasTestAdmin ? "Administradora SaaS (Prueba)" : (meta.nombre_cliente || user.email),
      plan: saasTestAdmin ? "Administradora SaaS (Módulos Desactivados)" : (licStatus.plan || meta.plan || "Demo 3 Días (Plan Esencial)"),
      licenseCode: saasTestAdmin ? "SAAS-ADMIN-TEST" : (licStatus.codigo || meta.codigo_licencia || "Verificada"),
      estado: saasTestAdmin ? "desactivado" : (licStatus.estado || "activa"),
      fechaVencimiento: licStatus.fecha_vencimiento || null,
      diasRestantes: licStatus.dias_restantes,
      alerta3Dias: Boolean(licStatus.alerta_3dias),
      forceAllLocked: saasTestAdmin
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
    const iva = Number((subtotal * 0.15).toFixed(2));
    const total = Number((subtotal + iva).toFixed(2));

    return {
      srv, pSrv,
      sala, pSala,
      cofre, pCofre,
      traslado, pTras,
      adicional, pAdi,
      subtotal, iva, total
    };
  }

  window.nexoraRefreshDesglose = function () {
    const box = document.getElementById("prof-desglose-box");
    if (!box) return;
    const d = calcularDesgloseActual();

    box.innerHTML =
      '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:0.9rem 1rem;margin-bottom:1rem;">' +
        '<div style="font-weight:800;font-size:0.88rem;margin-bottom:0.5rem;color:#0f172a;">Desglose detallado campo por campo (según elección):</div>' +
        '<div style="display:grid;gap:0.3rem;font-size:0.84rem;color:#334155;">' +
          '<div style="display:flex;justify-content:space-between;"><span>Servicio: <strong>' + d.srv + '</strong></span><strong>$' + d.pSrv.toFixed(2) + '</strong></div>' +
          '<div style="display:flex;justify-content:space-between;"><span>Sala de velación: <strong>' + d.sala + '</strong></span><strong>$' + d.pSala.toFixed(2) + '</strong></div>' +
          '<div style="display:flex;justify-content:space-between;"><span>Cofre / Urna: <strong>' + d.cofre + '</strong></span><strong>$' + d.pCofre.toFixed(2) + '</strong></div>' +
          '<div style="display:flex;justify-content:space-between;"><span>Traslado: <strong>' + d.traslado + '</strong></span><strong>$' + d.pTras.toFixed(2) + '</strong></div>' +
          '<div style="display:flex;justify-content:space-between;"><span>Adicionales: <strong>' + d.adicional + '</strong></span><strong>$' + d.pAdi.toFixed(2) + '</strong></div>' +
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
    const identificacion = String(document.getElementById("prof-identificacion")?.value || "").trim();
    const telefono = String(document.getElementById("prof-telefono")?.value || "").trim();
    const correo = String(document.getElementById("prof-correo")?.value || "").trim();
    const velacionHora = String(document.getElementById("prof-velacion")?.value || "Por confirmar").trim();
    if (!cliente) return;

    const d = calcularDesgloseActual();
    const data = getWorkspaceData();
    const item = {
      id: "PRF-" + Math.floor(1000 + Math.random() * 9000),
      cliente: cliente,
      identificacion: identificacion,
      telefono: telefono,
      correo: correo,
      servicio: d.srv,
      sala: d.sala,
      cofre: d.cofre,
      traslado: d.traslado,
      adicional: d.adicional,
      velacionHora: velacionHora,
      subtotal: d.subtotal,
      iva: d.iva,
      total: d.total,
      estado: "Contratado",
      fecha: new Date().toLocaleDateString("es-EC")
    };
    data.proformas.unshift(item);
    saveWorkspaceData(data);
    window.nexoraSelectModule("proformas");
  };

  window.nexoraSendProformaWhatsApp = function (proformaId) {
    const wData = getWorkspaceData();
    const p = wData.proformas.find(function (x) { return x.id === proformaId; });
    if (!p) return;

    const msg = [
      "*CONTRATACIÓN / PROFORMA — NEXORA SUITE (" + p.id + ")*",
      "• *Cliente / Familiar:* " + p.cliente,
      "• *Servicio:* " + p.servicio + " ($" + (CATALOGO_CONTRATACION.servicios[p.servicio] || 0).toFixed(2) + ")",
      "• *Sala:* " + p.sala + " ($" + (CATALOGO_CONTRATACION.salas[p.sala] || 0).toFixed(2) + ")",
      "• *Cofre / Urna:* " + p.cofre + " ($" + (CATALOGO_CONTRATACION.cofres[p.cofre] || 0).toFixed(2) + ")",
      "• *Traslado:* " + p.traslado + " ($" + (CATALOGO_CONTRATACION.traslados[p.traslado] || 0).toFixed(2) + ")",
      "• *Adicionales:* " + p.adicional + " ($" + (CATALOGO_CONTRATACION.adicionales[p.adicional] || 0).toFixed(2) + ")",
      "• *Velación:* " + (p.velacionHora || "Por confirmar"),
      "• *Subtotal:* $" + Number(p.subtotal || 0).toFixed(2) + " | *IVA:* $" + Number(p.iva || 0).toFixed(2),
      "• *TOTAL:* *$" + Number(p.total || 0).toFixed(2) + " USD*"
    ].join("\n");
    openWhatsAppMessage(msg);
  };

  window.nexoraSaveExpediente = function (event) {
    event.preventDefault();
    const fallecido = String(document.getElementById("exp-fallecido")?.value || "").trim();
    const fechaFallecimiento = String(document.getElementById("exp-fecha-fall")?.value || "").trim();
    const familiar = String(document.getElementById("exp-familiar")?.value || "").trim();
    const parentesco = String(document.getElementById("exp-parentesco")?.value || "Familiar").trim();
    const cedulaFamiliar = String(document.getElementById("exp-cedula")?.value || "").trim();
    const contacto = String(document.getElementById("exp-contacto")?.value || "").trim();
    const correo = String(document.getElementById("exp-correo")?.value || "").trim();
    const direccion = String(document.getElementById("exp-direccion")?.value || "").trim();
    const etapa = String(document.getElementById("exp-etapa")?.value || "Ingreso de expediente").trim();
    const observaciones = String(document.getElementById("exp-obs")?.value || "").trim();
    if (!fallecido || !familiar) return;

    const data = getWorkspaceData();
    data.expedientes.unshift({
      id: "EXP-" + Math.floor(1000 + Math.random() * 9000),
      fallecido: fallecido,
      fechaFallecimiento: fechaFallecimiento || new Date().toLocaleDateString("es-EC"),
      familiar: familiar,
      parentesco: parentesco,
      cedulaFamiliar: cedulaFamiliar,
      contacto: contacto,
      correo: correo,
      direccion: direccion,
      etapa: etapa,
      observaciones: observaciones
    });
    saveWorkspaceData(data);
    window.nexoraSelectModule("expedientes");
  };

  window.nexoraSaveObituario = function (event) {
    event.preventDefault();
    const nombre = String(document.getElementById("obi-nombre")?.value || "").trim();
    const fechasVida = String(document.getElementById("obi-fechas")?.value || "").trim();
    const sala = String(document.getElementById("obi-sala")?.value || "").trim();
    const velacion = String(document.getElementById("obi-velacion")?.value || "").trim();
    const ceremonia = String(document.getElementById("obi-ceremonia")?.value || "").trim();
    const mensaje = String(document.getElementById("obi-mensaje")?.value || "").trim();
    if (!nombre || !sala) return;

    const data = getWorkspaceData();
    data.obituarios.unshift({
      id: "OBI-" + Math.floor(1000 + Math.random() * 9000),
      nombre: nombre,
      fechasVida: fechasVida || "Paz en su tumba",
      sala: sala,
      velacion: velacion || "Por confirmar",
      ceremonia: ceremonia || "Por confirmar",
      mensaje: mensaje || "Siempre en el recuerdo de su familia."
    });
    saveWorkspaceData(data);
    window.nexoraSelectModule("obituario");
  };

  function renderSelectOptions(mapObj, selectedVal) {
    return Object.keys(mapObj).map(function (key) {
      const price = mapObj[key];
      const sel = key === selectedVal ? ' selected' : '';
      return '<option value="' + key + '"' + sel + '>' + key + ' (+$' + Number(price).toFixed(2) + ')</option>';
    }).join("");
  }

  window.nexoraSelectModule = function (moduleId) {
    if (!currentDashboardState) return;

    const mod = NEXORA_MODULES.find(function (m) { return m.id === moduleId; }) || NEXORA_MODULES[0];
    const isExpired = currentDashboardState.estado === "vencida";
    const activeTier = resolvePlanTier(currentDashboardState.plan);
    const activeRank = isExpired ? 0 : (TIER_RANK[activeTier] || 1);
    const neededRank = TIER_RANK[mod.minTier] || 1;
    const isUnlocked = !currentDashboardState.forceAllLocked && !isExpired && activeRank >= neededRank;

    document.querySelectorAll(".sidebar-mod-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.dataset.modId === mod.id);
    });

    const box = document.getElementById("module-workspace-box");
    if (!box) return;

    if (!isUnlocked) {
      const motivoBadge = currentDashboardState.forceAllLocked
        ? "MÓDULO DESACTIVADO • CUENTA PRUEBA ADMIN SAAS"
        : "MÓDULO BLOQUEADO EN TU PLAN ACTUAL";

      box.innerHTML =
        '<div style="padding:0.5rem 0;">' +
          '<span style="display:inline-block;background:#fee2e2;color:#991b1b;font-size:0.74rem;font-weight:700;padding:0.25rem 0.65rem;border-radius:999px;margin-bottom:0.6rem;">' + motivoBadge + '</span>' +
          '<h3 style="font-size:1.15rem;font-weight:800;margin-bottom:0.4rem;">' + mod.title + '</h3>' +
          '<p style="font-size:0.9rem;color:#475569;margin-bottom:0.85rem;">' + mod.desc + '</p>' +
          '<p style="font-size:0.88rem;color:#1e293b;margin-bottom:1.1rem;">Este módulo está desactivado en esta cuenta de prueba (requiere <strong>' + mod.requiredPlanLabel + '</strong> o ingreso con la Administradora Principal).</p>' +
          '<div style="display:flex;gap:0.6rem;flex-wrap:wrap;">' +
            '<button type="button" class="btn-blue" onclick="nexoraSwitchToMainAdminLogin()">Ingresar con Administradora Principal</button>' +
          '</div>' +
        '</div>';
      box.scrollIntoView({ behavior: "smooth", block: "nearest" });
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
                  '<div style="margin-bottom:0.35rem;"><strong>' + p.id + '</strong> — <strong>' + p.cliente + '</strong> (' + p.fecha + ') • <span style="color:#15803d;font-weight:700;">' + (p.estado || "Contratado") + '</span></div>' +
                  '<div style="font-size:0.8rem;color:#334155;">' +
                    '• Servicio: ' + p.servicio + ' ($' + Number(CATALOGO_CONTRATACION.servicios[p.servicio] || 0).toFixed(2) + ')<br/>' +
                    '• Sala: ' + p.sala + ' ($' + Number(CATALOGO_CONTRATACION.salas[p.sala] || 0).toFixed(2) + ')<br/>' +
                    '• Cofre/Urna: ' + p.cofre + ' ($' + Number(CATALOGO_CONTRATACION.cofres[p.cofre] || 0).toFixed(2) + ')<br/>' +
                    '• Traslado: ' + p.traslado + ' ($' + Number(CATALOGO_CONTRATACION.traslados[p.traslado] || 0).toFixed(2) + ')<br/>' +
                    '• Adicional: ' + p.adicional + ' ($' + Number(CATALOGO_CONTRATACION.adicionales[p.adicional] || 0).toFixed(2) + ')<br/>' +
                    '• Velación: ' + (p.velacionHora || "Por confirmar") +
                  '</div>' +
                  '<div style="margin-top:0.4rem;font-size:0.86rem;color:#0f172a;">' +
                    'Subtotal: $' + Number(p.subtotal || 0).toFixed(2) + ' • IVA: $' + Number(p.iva || 0).toFixed(2) + ' • <strong>TOTAL: $' + Number(p.total || 0).toFixed(2) + ' USD</strong>' +
                  '</div>' +
                  '<div style="margin-top:0.55rem;">' +
                    '<button type="button" class="btn-green" style="padding:0.35rem 0.75rem;font-size:0.78rem;" onclick="nexoraSendProformaWhatsApp(\'' + p.id + '\')">Enviar detalle por WhatsApp</button>' +
                  '</div>' +
                '</div>' +
                '<div style="text-align:center;">' +
                  '<img src="' + qrUrl + '" alt="QR Contratación" style="width:105px;height:105px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;padding:3px;" />' +
                  '<div style="font-size:0.7rem;color:#475569;margin-top:0.2rem;font-weight:600;">QR de Contratación</div>' +
                '</div>' +
              '</div>'
            );
          }).join("")
        : '<p style="font-size:0.83rem;color:#64748b;margin-top:0.5rem;">No hay proformas ni contrataciones registradas en esta cuenta (0 registros).</p>';

      box.innerHTML =
        '<h3 style="font-size:1.1rem;font-weight:800;margin-bottom:0.25rem;">' + mod.title + '</h3>' +
        '<p style="font-size:0.85rem;color:#475569;margin-bottom:1rem;">' + mod.desc + '</p>' +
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
                '<div><strong>' + e.id + '</strong> — Fallecido/a: <strong>' + e.fallecido + '</strong> (Fallecimiento: ' + e.fechaFallecimiento + ') • <span style="color:#1d4ed8;font-weight:700;">' + e.etapa + '</span></div>' +
                '<div style="font-size:0.8rem;color:#334155;margin-top:0.25rem;">Familiar: <strong>' + e.familiar + '</strong> (' + e.parentesco + ' • CI: ' + (e.cedulaFamiliar || "—") + ') • Tel: ' + (e.contacto || "—") + ' • Correo: ' + (e.correo || "—") + '</div>' +
                '<div style="font-size:0.79rem;color:#64748b;margin-top:0.2rem;">Dirección/Sector: ' + (e.direccion || "—") + (e.observaciones ? ' • Obs: ' + e.observaciones : '') + '</div>' +
              '</div>'
            );
          }).join("")
        : '<p style="font-size:0.83rem;color:#64748b;margin-top:0.5rem;">No hay expedientes registrados en esta cuenta (0 registros).</p>';

      box.innerHTML =
        '<h3 style="font-size:1.1rem;font-weight:800;margin-bottom:0.25rem;">' + mod.title + '</h3>' +
        '<p style="font-size:0.85rem;color:#475569;margin-bottom:1rem;">' + mod.desc + '</p>' +
        '<form onsubmit="nexoraSaveExpediente(event)">' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Nombre completo del fallecido/a</label><input type="text" id="exp-fallecido" placeholder="Nombre completo" required /></div>' +
            '<div class="form-group"><label>Fecha de fallecimiento</label><input type="text" id="exp-fecha-fall" placeholder="DD/MM/AAAA" /></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Familiar responsable</label><input type="text" id="exp-familiar" placeholder="Nombre del familiar" required /></div>' +
            '<div class="form-group"><label>Parentesco</label><input type="text" id="exp-parentesco" placeholder="Ej. Hijo/a, Cónyuge" /></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Cédula del familiar</label><input type="text" id="exp-cedula" placeholder="Número de cédula" /></div>' +
            '<div class="form-group"><label>Teléfono de contacto</label><input type="text" id="exp-contacto" placeholder="099..." /></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Correo electrónico</label><input type="email" id="exp-correo" placeholder="correo@ejemplo.com" /></div>' +
            '<div class="form-group"><label>Etapa del servicio</label>' +
              '<select id="exp-etapa">' +
                '<option value="Ingreso de expediente">Ingreso de expediente</option>' +
                '<option value="Traslado en curso">Traslado en curso</option>' +
                '<option value="Velación en sala">Velación en sala</option>' +
                '<option value="Ceremonia / Sepelio / Cremación">Ceremonia / Sepelio / Cremación</option>' +
                '<option value="Expediente cerrado">Expediente cerrado</option>' +
              '</select>' +
            '</div>' +
          '</div>' +
          '<div class="form-group"><label>Dirección / Sector de velación o domicilio</label><input type="text" id="exp-direccion" placeholder="Sector, calles principales" /></div>' +
          '<div class="form-group"><label>Observaciones y documentación legal</label><input type="text" id="exp-obs" placeholder="Certificado médico, cédula, notas..." /></div>' +
          '<button type="submit" class="btn-blue" style="padding:0.55rem 1.15rem;font-size:0.86rem;">Guardar Expediente Completo</button>' +
        '</form>' +
        '<div style="margin-top:1.25rem;"><strong style="font-size:0.88rem;">Expedientes registrados (' + wData.expedientes.length + '):</strong>' + expHtml + '</div>';
    } else if (mod.id === "obituario") {
      const obiHtml = wData.obituarios.length
        ? wData.obituarios.map(function (o) {
            const qrPayload = "OBITUARIO NEXORA SUITE (" + o.id + "): " + o.nombre + " (" + o.fechasVida + ") | Sala: " + o.sala + " | Velación: " + o.velacion + " | Ceremonia: " + o.ceremonia;
            const qrUrl = buildQrImageUrl(qrPayload);
            return (
              '<div class="saved-list-item" style="display:flex;justify-content:space-between;align-items:center;gap:0.85rem;flex-wrap:wrap;">' +
                '<div style="flex:1;min-width:220px;">' +
                  '<strong>' + o.id + ' — En memoria de ' + o.nombre + '</strong> (' + o.fechasVida + ')<br/>' +
                  '<span style="font-size:0.81rem;color:#334155;">Sala / Lugar: <strong>' + o.sala + '</strong> • Velación: ' + o.velacion + '<br/>Ceremonia: ' + o.ceremonia + '</span><br/>' +
                  '<em style="font-size:0.8rem;color:#475569;">"' + o.mensaje + '"</em>' +
                '</div>' +
                '<div style="text-align:center;">' +
                  '<img src="' + qrUrl + '" alt="QR Obituario" style="width:95px;height:95px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;padding:3px;" />' +
                  '<div style="font-size:0.7rem;color:#475569;margin-top:0.2rem;font-weight:600;">QR Esquela</div>' +
                '</div>' +
              '</div>'
            );
          }).join("")
        : '<p style="font-size:0.83rem;color:#64748b;margin-top:0.5rem;">No hay obituarios registrados en esta cuenta (0 registros).</p>';

      box.innerHTML =
        '<h3 style="font-size:1.1rem;font-weight:800;margin-bottom:0.25rem;">' + mod.title + '</h3>' +
        '<p style="font-size:0.85rem;color:#475569;margin-bottom:1rem;">' + mod.desc + '</p>' +
        '<form onsubmit="nexoraSaveObituario(event)">' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Nombre en memoria</label><input type="text" id="obi-nombre" placeholder="Nombre completo" required /></div>' +
            '<div class="form-group"><label>Fechas / Año de partida</label><input type="text" id="obi-fechas" placeholder="Ej. 1952 - 2026" /></div>' +
          '</div>' +
          '<div class="workspace-grid-2">' +
            '<div class="form-group"><label>Sala o lugar de velación</label><input type="text" id="obi-sala" placeholder="Ej. Sala VIP / Capilla" required /></div>' +
            '<div class="form-group"><label>Horario de velación</label><input type="text" id="obi-velacion" placeholder="Ej. Desde hoy 11:00" /></div>' +
          '</div>' +
          '<div class="form-group"><label>Lugar, fecha y hora de ceremonia / sepelio</label><input type="text" id="obi-ceremonia" placeholder="Ej. Mañana 15:00 — Camposanto" /></div>' +
          '<div class="form-group"><label>Mensaje de condolencia / dedicatoria</label><input type="text" id="obi-mensaje" placeholder="Mensaje para la esquela digital" /></div>' +
          '<button type="submit" class="btn-blue" style="padding:0.55rem 1.15rem;font-size:0.86rem;">Generar Obituario Digital y QR</button>' +
        '</form>' +
        '<div style="margin-top:1.25rem;"><strong style="font-size:0.88rem;">Obituarios digitales emitidos (' + wData.obituarios.length + '):</strong>' + obiHtml + '</div>';
    } else {
      box.innerHTML =
        '<h3 style="font-size:1.1rem;font-weight:800;margin-bottom:0.25rem;">' + mod.title + '</h3>' +
        '<p style="font-size:0.86rem;color:#334155;">' + mod.desc + ' — Módulo operativo desbloqueado en tu <strong>' + currentDashboardState.plan + '</strong>.</p>';
    }

    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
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
      badgeEl.textContent = info.forceAllLocked
        ? "Admin SaaS (Prueba • Módulos Off)"
        : (isExpired ? "Licencia Caducada" : info.plan);
    }
    if (welcomeEl) {
      welcomeEl.textContent = "Sesión de " + info.clientName + " (" + info.email + ")";
    }

    if (alertBox) {
      if (info.forceAllLocked) {
        alertBox.style.display = "block";
        alertBox.className = "status-msg show warning";
        alertBox.innerHTML =
          "<strong>Cuenta de Prueba Administradora SaaS:</strong> Todos los módulos están desactivados. Para salir del sistema solo debes usar <strong>Cerrar sesión</strong> (regresa a Iniciar Sesión). " +
          '<button type="button" class="link-btn" onclick="nexoraSwitchToMainAdminLogin()">Ingresar con Administradora Principal</button>';
      } else if (isExpired) {
        alertBox.style.display = "block";
        alertBox.className = "status-msg show error";
        alertBox.innerHTML = "<strong>Tu licencia ha caducado.</strong> Contacta a administración para renovar tu plan.";
      } else if (info.alerta3Dias && info.diasRestantes !== null) {
        alertBox.style.display = "block";
        alertBox.className = "status-msg show warning";
        alertBox.innerHTML =
          "<strong>Aviso importante:</strong> Tu acceso vence en <strong>" +
          info.diasRestantes +
          " día(s)</strong> (" +
          formatDateShort(info.fechaVencimiento) +
          ").";
      } else {
        alertBox.style.display = "none";
      }
    }

    if (detailsEl) {
      detailsEl.innerHTML =
        "<div><strong>Usuario:</strong> " + info.email + "</div>" +
        "<div><strong>Rol / Plan:</strong> " + info.plan + "</div>" +
        "<div><strong>Código:</strong> " + info.licenseCode + "</div>" +
        "<div><strong>Vence:</strong> " + formatDateShort(info.fechaVencimiento) + "</div>";
    }

    if (limitsEl) {
      limitsEl.textContent = isExpired
        ? "Licencia vencida: renueva tu plan para reactivar los módulos."
        : getPlanLimitsDescription(info);
    }

    if (sidebarEl) {
      sidebarEl.innerHTML = NEXORA_MODULES.map(function (mod) {
        const neededRank = TIER_RANK[mod.minTier] || 1;
        const unlocked = !info.forceAllLocked && !isExpired && activeRank >= neededRank;
        return (
          '<button type="button" class="sidebar-mod-btn ' + (unlocked ? "" : "locked") + '" ' +
            'data-mod-id="' + mod.id + '" ' +
            'onclick="nexoraSelectModule(\'' + mod.id + '\')">' +
            '<span class="sidebar-mod-name">' + mod.title + '</span>' +
            '<span class="sidebar-mod-tag">' + (unlocked ? "Activo" : (info.forceAllLocked ? "Off" : mod.requiredPlanLabel.replace("Plan ", ""))) + '</span>' +
          '</button>'
        );
      }).join("");
    }

    window.nexoraGoView("view-dashboard");
    window.nexoraSelectModule("proformas");
  }

  // ==========================================================================
  // INICIO DE SESIÓN CON CONTRASEÑA
  // ==========================================================================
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
          reject(new Error("Tiempo de espera agotado al conectar con Supabase. Revisa tu conexión e intenta de nuevo."));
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
      showStatusMessage(
        "login-status",
        err && err.message ? err.message : "Error de conexión al iniciar sesión.",
        "error"
      );
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  };

  // ==========================================================================
  // PANEL DE ADMINISTRADORA PRINCIPAL (EXCLUSIVO PARA nexoraec@yahoo.com)
  // ==========================================================================
  window.nexoraOpenAdminPanel = async function () {
    const sb = getSupabaseClient();
    if (!sb) {
      showStatusMessage("login-status", "Supabase no disponible.", "error");
      return;
    }

    const userRes = await sb.auth.getUser();
    const currentUser = userRes?.data?.user || activeSystemUser;
    const currentEmail = currentUser?.email || "";
    if (!isAdminEmail(currentEmail)) {
      showStatusMessage(
        "login-status",
        "Acceso exclusivo para la administradora principal nexoraec@yahoo.com.",
        "error"
      );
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
    if (listContainer) {
      listContainer.innerHTML = "<p>Cargando solicitudes y licencias...</p>";
    }

    try {
      const res = await sb.rpc("nexora_admin_listar_licencias");
      if (res.error || !res.data || res.data.ok !== true) {
        showStatusMessage(
          "admin-status",
          (res.data && res.data.mensaje) ||
            (res.error && res.error.message) ||
            "No se pudieron cargar las licencias.",
          "error"
        );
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
        return (
          (est === "aprobada" || est === "activa" || est === "usada") &&
          item.dias_restantes !== null &&
          item.dias_restantes <= 3
        );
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

    container.innerHTML = items
      .map(function (lic) {
        const estado = String(lic.estado || "pendiente").toLowerCase();
        const isPending = estado.includes("pendiente");
        const isExpiringSoon =
          !isPending &&
          estado !== "vencida" &&
          lic.dias_restantes !== null &&
          lic.dias_restantes <= 3;

        let badgeStyle = "background:#e2e8f0;color:#1e293b;";
        let badgeLabel = estado.toUpperCase();

        if (isPending) {
          badgeStyle = "background:#fef3c7;color:#92400e;";
          badgeLabel = "PENDIENTE DE PAGO";
        } else if (estado === "vencida") {
          badgeStyle = "background:#fee2e2;color:#991b1b;";
          badgeLabel = "VENCIDA";
        } else if (isExpiringSoon) {
          badgeStyle = "background:#ffedd5;color:#9a3412;";
          badgeLabel = "VENCE EN " + lic.dias_restantes + " DÍA(S)";
        } else {
          badgeStyle = "background:#dcfce7;color:#166534;";
          badgeLabel = "ACTIVA (" + (lic.dias_restantes || 0) + "d)";
        }

        const safeCode = String(lic.codigo || "");
        const safeEmail = String(lic.correo_comprador || "");
        const safeName = String(lic.nombre_comprador || "Cliente");
        const safePlan = String(lic.plan || "Plan Esencial");

        return (
          '<div class="admin-lic-card" style="border:1px solid #e2e8f0;border-radius:8px;padding:1rem;margin-bottom:0.85rem;background:#ffffff;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.45rem;">' +
          '<strong>' + safeCode + ' — ' + safePlan + ' ($' + Number(lic.monto_usd || 0).toFixed(2) + ')</strong>' +
          '<span style="font-size:0.75rem;font-weight:700;padding:0.25rem 0.6rem;border-radius:999px;' + badgeStyle + '">' + badgeLabel + '</span>' +
          "</div>" +
          '<p style="font-size:0.86rem;color:#334155;margin-bottom:0.25rem;"><strong>Cliente:</strong> ' + safeName + ' (' + safeEmail + ")</p>" +
          '<p style="font-size:0.82rem;color:#64748b;margin-bottom:0.75rem;"><strong>Período:</strong> ' +
          (lic.modalidad_periodo || "mensual").toUpperCase() +
          " | <strong>Vence:</strong> " +
          formatDateShort(lic.fecha_vencimiento) +
          "</p>" +
          '<div style="display:flex;gap:0.5rem;flex-wrap:wrap;">' +
          '<button type="button" class="btn-green" style="padding:0.45rem 0.85rem;font-size:0.8rem;" onclick="nexoraAdminApprove(\'' + safeCode + '\', \'mensual\')">' +
          (isPending ? "Aprobar Mensual (30d) + Enviar" : "Renovar Mensual (+30d)") +
          "</button>" +
          '<button type="button" class="btn-blue" style="padding:0.45rem 0.85rem;font-size:0.8rem;" onclick="nexoraAdminApprove(\'' + safeCode + '\', \'anual\')">' +
          (isPending ? "Aprobar Anual (365d) + Enviar" : "Renovar Anual (+365d)") +
          "</button>" +
          '<button type="button" class="btn-back" style="padding:0.45rem 0.85rem;font-size:0.8rem;" onclick="nexoraAdminSendMailClient(\'' + safeCode + '\')">Enviar por Correo</button>' +
          "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  window.nexoraAdminApprove = async function (codigo, periodo) {
    clearStatusMessage("admin-status");
    const sb = getSupabaseClient();
    if (!sb) return;

    showStatusMessage(
      "admin-status",
      "Activando licencia " + codigo + " (" + periodo + ") y enviando notificación...",
      "warning"
    );

    try {
      const res = await sb.rpc("nexora_admin_aprobar_licencia", {
        p_codigo: codigo,
        p_periodo: periodo
      });

      if (res.error || !res.data || res.data.ok !== true) {
        showStatusMessage(
          "admin-status",
          (res.data && res.data.mensaje) ||
            (res.error && res.error.message) ||
            "No se pudo aprobar la licencia.",
          "error"
        );
        return;
      }

      const info = res.data;
      let autoEmailSent = false;

      try {
        const edgeRes = await sb.functions.invoke(NEXORA_CONFIG.EDGE_FUNCTION_EMAIL, {
          body: {
            tipo: "activacion_licencia",
            codigo: info.codigo,
            plan: info.plan,
            nombre_comprador: info.nombre_comprador,
            correo_comprador: info.correo_comprador,
            modalidad_periodo: info.modalidad_periodo,
            dias_vigencia: info.dias_vigencia,
            fecha_vencimiento: info.fecha_vencimiento,
            enlace_activacion: NEXORA_CONFIG.APP_PORTAL_URL + "?modo=activar"
          }
        });
        if (!edgeRes.error) {
          autoEmailSent = true;
        }
      } catch (edgeErr) {
        console.warn("Edge Function de correo aún no desplegada, usando respaldo:", edgeErr);
      }

      await window.nexoraAdminRefresh();

      if (autoEmailSent) {
        showStatusMessage(
          "admin-status",
          "Licencia " +
            info.codigo +
            " aprobada (" +
            info.modalidad_periodo +
            ", vence " +
            formatDateShort(info.fecha_vencimiento) +
            ") y enviada automáticamente al correo " +
            info.correo_comprador +
            ".",
          "success"
        );
      } else {
        showStatusMessage(
          "admin-status",
          "Licencia " +
            info.codigo +
            " aprobada hasta el " +
            formatDateShort(info.fecha_vencimiento) +
            ". Abriendo correo listo para enviar a " +
            info.correo_comprador +
            ".",
          "success"
        );
        window.nexoraAdminSendMailClient(info.codigo);
      }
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
      "",
      "Tu pago ha sido confirmado y tu licencia de " + NEXORA_CONFIG.APP_NAME + " ya está activa.",
      "",
      "• Plan: " + (lic.plan || "Plan Esencial"),
      "• Modalidad: " + (lic.modalidad_periodo || "mensual").toUpperCase(),
      "• Código de licencia: " + lic.codigo,
      "• Correo registrado: " + lic.correo_comprador,
      "• Válida hasta: " + formatDateShort(lic.fecha_vencimiento),
      "",
      "Para crear tu contraseña e ingresar al sistema, abre este enlace:",
      NEXORA_CONFIG.APP_PORTAL_URL + "?modo=activar",
      "",
      "Nota: Recibirás una alerta 3 días antes del vencimiento para renovar tu licencia a tiempo.",
      "",
      "Atentamente,",
      "Administración — " + NEXORA_CONFIG.APP_NAME
    ].join("\n");

    const mailtoUrl =
      "mailto:" +
      encodeURIComponent(lic.correo_comprador) +
      "?subject=" +
      encodeURIComponent(subject) +
      "&body=" +
      encodeURIComponent(body);

    window.location.href = mailtoUrl;
  };

  // ==========================================================================
  // CIERRE DE SESIÓN
  // ==========================================================================
  window.nexoraLogout = async function () {
    const sb = getSupabaseClient();
    activeSystemUser = null;
    currentDashboardState = null;

    try {
      if (sb) await sb.auth.signOut();
    } catch (_) {}

    try {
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
          const lbl = document.getElementById("reset-user-label");
          if (lbl) {
            lbl.textContent = "Nueva contraseña para " + session.user.email + " (mínimo 8 caracteres, letras y números).";
          }
          window.nexoraGoView("view-reset-password");
        }
      });
    }

    if (sb && hasAuthTokensInHash) {
      await new Promise(function (resolve) {
        setTimeout(resolve, 400);
      });
      if (recoveryHandled) return;

      const sessionRes = await sb.auth.getSession();
      const user = sessionRes?.data?.session?.user || null;
      if (user) {
        window.history.replaceState({}, "", window.location.pathname);
        if (isRecoveryInUrl) {
          const lbl = document.getElementById("reset-user-label");
          if (lbl) {
            lbl.textContent = "Nueva contraseña para " + user.email + " (mínimo 8 caracteres, letras y números).";
          }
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
      const existingUser = existing?.data?.session?.user || null;
      updateHeaderSessionButton(existingUser);
    }

    if (modo === "login") {
      window.nexoraOpenLoginView();
      return;
    }
    if (modo === "demo") {
      window.nexoraGoView("view-demo");
      return;
    }
    if (modo === "activar") {
      window.nexoraGoView("view-activar");
      return;
    }
    if (modo === "comprar") {
      window.nexoraGoView("view-comprar", { planName: plan });
      return;
    }
    if (modo === "admin") {
      await window.nexoraOpenAdminPanel();
      return;
    }

    window.nexoraGoView("view-principal");
  });
})();