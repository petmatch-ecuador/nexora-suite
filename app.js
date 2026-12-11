// ============================================================================
// NEXORA SUITE - APP.JS COMPLETO (INICIO EN PANTALLA PRINCIPAL + DEMO ESENCIAL)
// Administradora autorizada: nexoraec@yahoo.com
// ============================================================================

(function () {
  "use strict";

  const NEXORA_CONFIG = {
    APP_NAME: "Nexora Suite",
    ADMIN_EMAIL: "nexoraec@yahoo.com",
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

  const NEXORA_MODULES = [
    {
      id: "proformas",
      title: "Proformas y Cotizaciones Rápidas",
      desc: "Calcula paquetes de inhumación, cremación y traslados y envíalos por WhatsApp o correo.",
      minTier: "esencial",
      requiredPlanLabel: "Plan Esencial"
    },
    {
      id: "expedientes",
      title: "Expedientes y Directorio de Clientes",
      desc: "Registro de servicios exequiales, familiares responsables y documentación básica.",
      minTier: "esencial",
      requiredPlanLabel: "Plan Esencial"
    },
    {
      id: "obituario",
      title: "Obituario Digital con Código QR",
      desc: "Genera esquelas digitales compartibles para las familias.",
      minTier: "esencial",
      requiredPlanLabel: "Plan Esencial"
    },
    {
      id: "salas",
      title: "Salas de Velación y Desinfección",
      desc: "Control de ocupación en tiempo real, horarios y protocolo de desinfección.",
      minTier: "profesional",
      requiredPlanLabel: "Plan Profesional"
    },
    {
      id: "inventario",
      title: "Inventario de Cofres, Urnas y Suministros",
      desc: "Control de existencias, entradas, salidas y alertas de stock mínimo.",
      minTier: "profesional",
      requiredPlanLabel: "Plan Profesional"
    },
    {
      id: "facturacion",
      title: "Facturación y Gastos Operativos",
      desc: "Comprobantes con impuestos automáticos y registro de costos por servicio.",
      minTier: "profesional",
      requiredPlanLabel: "Plan Profesional"
    },
    {
      id: "reportes",
      title: "Reportes Ejecutivos y Rentabilidad",
      desc: "Ingresos facturados, gastos, margen y ganancia neta por servicio.",
      minTier: "profesional",
      requiredPlanLabel: "Plan Profesional"
    },
    {
      id: "multibodega",
      title: "Multi-Bodega y Múltiples Sucursales",
      desc: "Transferencias entre sedes, bodegas múltiples y usuarios ilimitados.",
      minTier: "corporativo",
      requiredPlanLabel: "Plan Corporativo"
    }
  ];

  const TIER_RANK = {
    esencial: 1,
    profesional: 2,
    corporativo: 3
  };

  let adminLicensesCache = [];
  let recoveryHandled = false;

  function resolvePlanTier(planName) {
    const p = String(planName || "").toLowerCase();
    if (p.includes("corporativo")) return "corporativo";
    if (p.includes("profesional") && !p.includes("demo")) return "profesional";
    return "esencial";
  }

  function getPlanLimitsDescription(tier) {
    if (tier === "corporativo") {
      return "Límites activos: Usuarios y sucursales ilimitados • Todos los módulos desbloqueados.";
    }
    if (tier === "profesional") {
      return "Límites activos: Hasta 6 usuarios con roles • 1 sede principal • Módulos operativos y financieros desbloqueados.";
    }
    return "Límites activos (Plan Esencial / Básico): Hasta 2 usuarios • 1 sede • Módulos básicos habilitados (Proformas, Expedientes y Obituario QR).";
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

  function isAdminEmail(email) {
    return normalizeEmail(email) === normalizeEmail(NEXORA_CONFIG.ADMIN_EMAIL);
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

  function updateHeaderSessionButton(user) {
    const loginBtn = document.getElementById("btn-top-login");
    if (!loginBtn) return;
    if (user && user.email) {
      loginBtn.textContent = isAdminEmail(user.email) ? "Panel Admin" : "Mi Sistema";
      loginBtn.onclick = async function () {
        await handleAuthenticatedUser(user);
      };
    } else {
      loginBtn.textContent = "Iniciar Sesión";
      loginBtn.onclick = function () {
        window.nexoraGoView("view-login");
      };
    }
  }

  // ==========================================================================
  // NAVEGACIÓN ENTRE VISTAS
  // ==========================================================================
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

    const codigo = generateLicenseCode("NXR");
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
        " generada. Envía tu comprobante por WhatsApp; al aprobar el pago recibirás tu código por correo.",
      "success"
    );
  };

  // ==========================================================================
  // DEMO REAL DE 3 DÍAS — SIEMPRE ACTIVA PLAN ESENCIAL (BÁSICO) SIN DUPLICADOS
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
  // ACTIVACIÓN DE LICENCIA Y CREACIÓN DE CUENTA DEL CLIENTE
  // ==========================================================================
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
      showStatusMessage(
        "registro-status",
        "Error inesperado al validar la licencia.",
        "error"
      );
    }
  };

  // ==========================================================================
  // RECUPERACIÓN DE CONTRASEÑA (¿OLVIDASTE TU CONTRASEÑA?)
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

    showStatusMessage(
      "login-status",
      "Enviando correo de recuperación a " + email + "...",
      "warning"
    );

    try {
      const res = await sb.auth.resetPasswordForEmail(email, {
        redirectTo: NEXORA_CONFIG.APP_PORTAL_URL
      });

      if (res.error) {
        showStatusMessage(
          "login-status",
          "No se pudo enviar el correo: " + res.error.message,
          "error"
        );
        return;
      }

      showStatusMessage(
        "login-status",
        "Correo de recuperación enviado a " +
          email +
          ". Abre tu bandeja (o Spam) y haz clic en el enlace para crear tu nueva contraseña.",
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
  // MANEJO DE SESIÓN AUTENTICADA Y CONTROL DE MÓDULOS POR PLAN
  // ==========================================================================
  async function handleAuthenticatedUser(user) {
    if (!user) return;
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

    const meta = user.user_metadata || {};
    let licStatus = {
      ok: true,
      plan: meta.plan || "Demo 3 Días (Plan Esencial)",
      codigo: meta.codigo_licencia || "Verificada",
      estado: "activa",
      fecha_vencimiento: null,
      dias_restantes: null,
      alerta_3dias: false
    };

    if (sb) {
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

    if (NEXORA_CONFIG.REDIRECT_URL_AFTER_LOGIN && licStatus.estado !== "vencida") {
      window.location.href = NEXORA_CONFIG.REDIRECT_URL_AFTER_LOGIN;
      return;
    }

    renderClientDashboard({
      email: user.email,
      clientName: meta.nombre_cliente || user.email,
      plan: licStatus.plan || meta.plan || "Demo 3 Días (Plan Esencial)",
      licenseCode: licStatus.codigo || meta.codigo_licencia || "Verificada",
      estado: licStatus.estado || "activa",
      fechaVencimiento: licStatus.fecha_vencimiento || null,
      diasRestantes: licStatus.dias_restantes,
      alerta3Dias: Boolean(licStatus.alerta_3dias)
    });
  }

  window.nexoraOpenModule = function (moduleId, isUnlocked, requiredPlanLabel) {
    const box = document.getElementById("module-workspace-box");
    if (!box) return;

    const mod = NEXORA_MODULES.find(function (m) { return m.id === moduleId; });
    if (!mod) return;

    box.style.display = "block";
    if (!isUnlocked) {
      box.innerHTML =
        '<p style="color:#991b1b;font-weight:700;">Módulo bloqueado en tu plan actual (' + mod.title + ')</p>' +
        '<p style="font-size:0.86rem;color:#334155;">Esta función está disponible a partir del <strong>' + requiredPlanLabel + '</strong>. ' +
        '<button type="button" class="link-btn" onclick="nexoraGoView(\'view-comprar\', { planName: \'' + requiredPlanLabel + '\' })">Solicitar actualización de plan por WhatsApp</button></p>';
      return;
    }

    box.innerHTML =
      '<p style="color:#1e40af;font-weight:700;">Módulo activo: ' + mod.title + '</p>' +
      '<p style="font-size:0.86rem;color:#334155;">' + mod.desc + ' (Entorno operativo listo para registrar movimientos).</p>';
  };

  function renderClientDashboard(info) {
    const badgeEl = document.getElementById("user-plan-badge");
    const welcomeEl = document.getElementById("user-welcome-text");
    const detailsEl = document.getElementById("user-license-details");
    const alertBox = document.getElementById("client-expiration-alert");
    const limitsEl = document.getElementById("user-plan-limits-text");
    const modulesEl = document.getElementById("user-modules-container");
    const workspaceBox = document.getElementById("module-workspace-box");

    if (workspaceBox) workspaceBox.style.display = "none";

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
        alertBox.innerHTML =
          "<strong>Tu licencia ha caducado.</strong> Todos los módulos están suspendidos hasta adquirir o renovar tu plan. " +
          '<button type="button" class="link-btn" onclick="nexoraGoView(\'view-comprar\')">Adquirir plan por WhatsApp ahora</button>';
      } else if (info.alerta3Dias && info.diasRestantes !== null) {
        alertBox.style.display = "block";
        alertBox.className = "status-msg show warning";
        alertBox.innerHTML =
          "<strong>Aviso importante:</strong> Tu acceso vence en <strong>" +
          info.diasRestantes +
          " día(s)</strong> (" +
          formatDateShort(info.fechaVencimiento) +
          "). Adquiere tu licencia definitiva a tiempo para conservar tus datos. " +
          '<button type="button" class="link-btn" onclick="nexoraGoView(\'view-comprar\')">Activar plan por WhatsApp</button>';
      } else {
        alertBox.style.display = "none";
      }
    }

    if (detailsEl) {
      detailsEl.innerHTML =
        "<p><strong>Usuario:</strong> " + info.email + "</p>" +
        "<p><strong>Plan activo:</strong> " + info.plan + "</p>" +
        "<p><strong>Código de licencia:</strong> " + info.licenseCode + "</p>" +
        "<p><strong>Estado:</strong> " + String(info.estado || "activa").toUpperCase() + "</p>" +
        "<p><strong>Fecha de vencimiento:</strong> " + formatDateShort(info.fechaVencimiento) + "</p>";
    }

    if (limitsEl) {
      limitsEl.textContent = isExpired
        ? "Licencia vencida: renueva tu plan para reactivar los módulos."
        : getPlanLimitsDescription(activeTier);
    }

    if (modulesEl) {
      modulesEl.innerHTML = NEXORA_MODULES.map(function (mod) {
        const neededRank = TIER_RANK[mod.minTier] || 1;
        const unlocked = !isExpired && activeRank >= neededRank;
        return (
          '<div class="suite-mod-card ' + (unlocked ? "" : "locked") + '">' +
            '<div>' +
              '<div class="suite-mod-header">' +
                '<span class="suite-mod-title">' + mod.title + '</span>' +
                '<span class="suite-mod-pill ' + (unlocked ? "" : "locked") + '">' +
                  (unlocked ? "ACTIVO" : mod.requiredPlanLabel) +
                '</span>' +
              '</div>' +
              '<p class="suite-mod-desc" style="margin-top:0.35rem;">' + mod.desc + '</p>' +
            '</div>' +
            '<button type="button" class="' + (unlocked ? "btn-blue" : "btn-back") + '" ' +
              'style="padding:0.45rem 0.8rem;font-size:0.8rem;width:100%;" ' +
              'onclick="nexoraOpenModule(\'' + mod.id + '\', ' + unlocked + ', \'' + mod.requiredPlanLabel + '\')">' +
              (unlocked ? "Abrir Módulo" : "Disponible en " + mod.requiredPlanLabel) +
            '</button>' +
          '</div>'
        );
      }).join("");
    }

    window.nexoraGoView("view-dashboard");
  }

  // ==========================================================================
  // INICIO DE SESIÓN CON CONTRASEÑA
  // ==========================================================================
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
  // PANEL DE ADMINISTRADORA (EXCLUSIVO PARA nexoraec@yahoo.com)
  // ==========================================================================
  window.nexoraOpenAdminPanel = async function () {
    const sb = getSupabaseClient();
    if (!sb) {
      showStatusMessage("login-status", "Supabase no disponible.", "error");
      return;
    }

    const userRes = await sb.auth.getUser();
    const currentEmail = userRes?.data?.user?.email || "";
    if (!isAdminEmail(currentEmail)) {
      showStatusMessage(
        "login-status",
        "Acceso exclusivo para la administradora nexoraec@yahoo.com.",
        "error"
      );
      return;
    }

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
  // CIERRE DE SESIÓN Y ARRANQUE SIEMPRE EN PANTALLA PRINCIPAL
  // ==========================================================================
  window.nexoraLogout = async function () {
    const sb = getSupabaseClient();
    try {
      if (sb) await sb.auth.signOut();
    } catch (_) {}

    try {
      sessionStorage.removeItem(NEXORA_CONFIG.SESSION_STORAGE_KEY);
    } catch (_) {}

    updateHeaderSessionButton(null);
    window.nexoraGoMain();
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
      window.nexoraGoView("view-login");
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

    // Por defecto al entrar o recargar la página siempre abre la Pantalla Principal
    window.nexoraGoView("view-principal");
  });
})();