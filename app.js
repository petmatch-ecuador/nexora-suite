/* ============================================================================
   NEXORA SUITE — LÓGICA PRINCIPAL CONECTADA ENTRE MÓDULOS
   ============================================================================ */

const SUPABASE_URL = "https://fmsjkibcczmjsxoodzae.supabase.co";
const SUPABASE_ANON_KEY = "PEGA_AQUI_TU_CLAVE_PUBLICABLE_COMPLETA";

const supabaseClient = (
    window.supabase &&
    typeof window.supabase.createClient === "function" &&
    SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    !SUPABASE_ANON_KEY.includes("PEGA_AQUI_")
)
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
        }
    })
    : null;

const RESTRICTED_SEED_EMAIL = "nexoraec@yahoo.com";
const DEMO_DURATION_MS = 72 * 60 * 60 * 1000;

const STORAGE_KEYS = {
    ORG: "nexora_org_v2",
    PROFILE: "nexora_profile_v2",
    SALAS: "nexora_salas_v2",
    PROFORMAS: "nexora_proformas_v2",
    SERVICIOS: "nexora_servicios_v2",
    CLIENTES: "nexora_clientes_v2",
    FACTURAS: "nexora_facturas_v2",
    EGRESOS: "nexora_egresos_v2",
    PRODUCTOS: "nexora_productos_v2",
    SRI: "nexora_sri_v2",
    SECURITY: "nexora_security_v2",
    AUDIT: "nexora_audit_v2",
    SEEDED: "nexora_demo_seeded_v2",
    LICENCIAS: "nexora_licencias_organizacion_local",
    PENDING_ACTIVATION: "nexora_pending_activation_v2"
};

const PAQUETES_MERCADO = {
    ESENCIAL_INHUMACION: {
        modalidad: "INHUMACION",
        ataudVal: 350,
        salaVal: 250,
        cafeteriaVal: 120,
        nichoVal: 550,
        arregloVal: 90,
        descuentoPct: 0,
        coberturaSeguro: 0,
        nombreSeguro: "Particular",
        condiciones: "Anticipo del 50% al iniciar el servicio y saldo al cierre exequial.",
        notas: "Incluye sala estándar, cofre de madera básico, cafetería básica, destino estándar y gestión documental."
    },
    EJECUTIVO_INTEGRAL: {
        modalidad: "INHUMACION",
        ataudVal: 1250,
        salaVal: 750,
        cafeteriaVal: 260,
        nichoVal: 550,
        arregloVal: 210,
        descuentoPct: 5,
        coberturaSeguro: 0,
        nombreSeguro: "Particular",
        condiciones: "Facilidad de pago acordada con coordinación familiar; cobertura inmediata.",
        notas: "Capilla / Sala VIP, cofre ejecutivo, cafetería completa, arreglos florales y acompañamiento integral."
    },
    CREMACION_COMPLETA: {
        modalidad: "CREMACION",
        ataudVal: 220,
        salaVal: 250,
        cafeteriaVal: 120,
        nichoVal: 950,
        arregloVal: 90,
        descuentoPct: 0,
        coberturaSeguro: 0,
        nombreSeguro: "Particular",
        condiciones: "Pago conforme a protocolo de cremación y entrega de urna cineraria.",
        notas: "Incluye urna cineraria estándar, velación en sala, cafetería y proceso de cremación."
    },
    TRASLADO_NACIONAL: {
        modalidad: "TRASLADO",
        ataudVal: 680,
        salaVal: 0,
        cafeteriaVal: 0,
        nichoVal: 0,
        arregloVal: 210,
        descuentoPct: 0,
        coberturaSeguro: 0,
        nombreSeguro: "Particular",
        condiciones: "Cobertura de ruta y permisos sanitarios/traslado confirmados al emitir orden.",
        notas: "Traslado intermunicipal o nacional con cofre intermedio y gestión de trámites."
    },
    CONVENIO_COBERTURA: {
        modalidad: "PREVISION",
        ataudVal: 680,
        salaVal: 450,
        cafeteriaVal: 120,
        nichoVal: 550,
        arregloVal: 90,
        descuentoPct: 0,
        coberturaSeguro: 800,
        nombreSeguro: "Convenio Corporativo / Seguro",
        condiciones: "El saldo neto descontada la cobertura del convenio corre a cargo del contratante.",
        notas: "Servicio bajo convenio institucional con deducción de cobertura aplicable."
    }
};

let currentUser = null;
let currentOrg = null;
let currentProfile = null;
let invoiceDraftItems = [];
let proformaModalContext = null;
let facturaModalContext = null;
let chartEvolucionInstance = null;
let chartGastosInstance = null;

let sessionPolicy = {
    timeoutMinutes: 30,
    blurLockMinutes: 0
};
let lastActivityAt = Date.now();
let hiddenSinceAt = null;
let sessionTickInterval = null;
let warningModalShown = false;

function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function round2(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return 0;
    return Math.round((n + Number.EPSILON) * 100) / 100;
}

function money(val) {
    return `$${round2(val).toFixed(2)}`;
}

function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function safeUrlParam(val) {
    return encodeURIComponent(String(val ?? "").trim());
}

function parseDateSafe(val) {
    if (!val) return new Date();
    if (val instanceof Date) return isNaN(val.getTime()) ? new Date() : val;
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        const [y, m, d] = str.split("-").map(Number);
        return new Date(y, m - 1, d, 12, 0, 0);
    }
    const d = new Date(str);
    return isNaN(d.getTime()) ? new Date() : d;
}

function toIsoDateInput(val) {
    const d = parseDateSafe(val);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

function offsetIsoDate(daysOffset) {
    const d = new Date();
    d.setDate(d.getDate() + Number(daysOffset || 0));
    return toIsoDateInput(d);
}

function formatDateShort(val) {
    const d = parseDateSafe(val);
    return d.toLocaleDateString("es-EC", { year: "numeric", month: "2-digit", day: "2-digit" });
}

function formatDateTimeShort(val) {
    const d = parseDateSafe(val);
    return d.toLocaleString("es-EC", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function showFeedback(msg, type = "info") {
    const box = document.getElementById("comercial-feedback");
    if (!box) return;
    box.className = `alert alert-${type === "error" ? "error" : type === "warning" ? "warning" : "info"}`;
    box.textContent = msg;
    box.classList.remove("hidden");
    clearTimeout(showFeedback._timer);
    showFeedback._timer = setTimeout(() => {
        box.classList.add("hidden");
    }, 6000);
}

/* ============================================================================
   AISLAMIENTO POR USUARIO / ORGANIZACIÓN Y LIMPIEZA DE CACHÉ
   ============================================================================ */
function getActiveScopeKey() {
    const email = String(currentUser?.email || currentProfile?.email || "").trim().toLowerCase();
    const orgId = String(currentOrg?.id || "").trim();
    if (!email && !orgId) return "guest";
    return `${email || "user"}::${orgId || "default"}`;
}

function scopedKey(baseKey, scopeOverride = null) {
    const scope = scopeOverride || getActiveScopeKey();
    return `${baseKey}__${scope}`;
}

function getStorage(key, fallback) {
    try {
        const raw = localStorage.getItem(scopedKey(key));
        if (raw === null || raw === undefined) return fallback;
        return JSON.parse(raw);
    } catch (_) {
        return fallback;
    }
}

function setStorage(key, value) {
    try {
        localStorage.setItem(scopedKey(key), JSON.stringify(value));
    } catch (_) {}
}

function limpiarCacheOrganizacionYDatos(scopeOverride = null) {
    const scope = scopeOverride || getActiveScopeKey();
    const keysToClear = [
        STORAGE_KEYS.ORG,
        STORAGE_KEYS.PROFILE,
        STORAGE_KEYS.SALAS,
        STORAGE_KEYS.PROFORMAS,
        STORAGE_KEYS.SERVICIOS,
        STORAGE_KEYS.CLIENTES,
        STORAGE_KEYS.FACTURAS,
        STORAGE_KEYS.EGRESOS,
        STORAGE_KEYS.PRODUCTOS,
        STORAGE_KEYS.SRI,
        STORAGE_KEYS.SECURITY,
        STORAGE_KEYS.AUDIT,
        STORAGE_KEYS.SEEDED
    ];
    keysToClear.forEach((k) => {
        try {
            localStorage.removeItem(`${k}__${scope}`);
        } catch (_) {}
    });
}

function limpiarTodoEstadoEnMemoria() {
    currentUser = null;
    currentOrg = null;
    currentProfile = null;
    invoiceDraftItems = [];
    proformaModalContext = null;
    facturaModalContext = null;
    if (chartEvolucionInstance) {
        chartEvolucionInstance.destroy();
        chartEvolucionInstance = null;
    }
    if (chartGastosInstance) {
        chartGastosInstance.destroy();
        chartGastosInstance = null;
    }
}

function getSalas() { return getStorage(STORAGE_KEYS.SALAS, []); }
function setSalas(v) { setStorage(STORAGE_KEYS.SALAS, v); }

function getProformas() { return getStorage(STORAGE_KEYS.PROFORMAS, []); }
function setProformas(v) { setStorage(STORAGE_KEYS.PROFORMAS, v); }

function getServicios() { return getStorage(STORAGE_KEYS.SERVICIOS, []); }
function setServicios(v) { setStorage(STORAGE_KEYS.SERVICIOS, v); }

function getClientes() { return getStorage(STORAGE_KEYS.CLIENTES, []); }
function setClientes(v) { setStorage(STORAGE_KEYS.CLIENTES, v); }

function getFacturas() { return getStorage(STORAGE_KEYS.FACTURAS, []); }
function setFacturas(v) { setStorage(STORAGE_KEYS.FACTURAS, v); }

function getEgresos() { return getStorage(STORAGE_KEYS.EGRESOS, []); }
function setEgresos(v) { setStorage(STORAGE_KEYS.EGRESOS, v); }

function getProductos() { return getStorage(STORAGE_KEYS.PRODUCTOS, []); }
function setProductos(v) { setStorage(STORAGE_KEYS.PRODUCTOS, v); }

function getSriConfig() {
    return getStorage(STORAGE_KEYS.SRI, {
        ambiente: "1",
        regimen: "GENERAL",
        contabilidad: false,
        ruc_proveedor: "1790050912001",
        establecimiento: "001",
        punto_emision: "001",
        secuencial_actual: 12,
        firma_vigencia: offsetIsoDate(120)
    });
}
function setSriConfig(v) { setStorage(STORAGE_KEYS.SRI, v); }

function getSecurityConfig() {
    return getStorage(STORAGE_KEYS.SECURITY, {
        timeoutMinutes: 30,
        blurLockMinutes: 0
    });
}
function setSecurityConfig(v) { setStorage(STORAGE_KEYS.SECURITY, v); }

function getAuditLog() { return getStorage(STORAGE_KEYS.AUDIT, []); }
function setAuditLog(v) { setStorage(STORAGE_KEYS.AUDIT, v); }

function registrarAuditoria(evento, detalle = "") {
    if (!currentUser && !currentOrg) return;
    const logs = getAuditLog();
    const actor = (currentProfile && (currentProfile.nombre || currentProfile.email))
        || (currentUser && currentUser.email)
        || "Usuario";
    logs.unshift({
        id: uid("aud"),
        fecha: new Date().toISOString(),
        usuario: actor,
        evento,
        detalle
    });
    setAuditLog(logs.slice(0, 120));
    renderAuditoriaSeguridad();
}

/* ============================================================================
   LIMPIEZA DE DEMOS VENCIDAS (72 HORAS) — nexora_limpiar_demos_vencidos()
   ============================================================================ */
async function nexora_limpiar_demos_vencidos() {
    let remotasLimpiadas = 0;
    if (supabaseClient) {
        try {
            const { data, error } = await supabaseClient.rpc("nexora_limpiar_demos_vencidos");
            if (!error && typeof data === "number") {
                remotasLimpiadas = data;
            }
        } catch (_) {}
    }

    const ahoraMs = Date.now();
    let localesLimpiadas = 0;

    try {
        const allKeys = Object.keys(localStorage);
        const orgKeys = allKeys.filter((k) => k.startsWith(`${STORAGE_KEYS.ORG}__`));

        orgKeys.forEach((orgKey) => {
            const scope = orgKey.replace(`${STORAGE_KEYS.ORG}__`, "");
            const rawOrg = localStorage.getItem(orgKey);
            if (!rawOrg) return;
            const orgObj = JSON.parse(rawOrg);
            if (orgObj && orgObj.es_demo === true) {
                const finMs = orgObj.demo_fin
                    ? new Date(orgObj.demo_fin).getTime()
                    : (orgObj.demo_inicio ? new Date(orgObj.demo_inicio).getTime() + DEMO_DURATION_MS : 0);
                if (finMs > 0 && ahoraMs > finMs) {
                    limpiarCacheOrganizacionYDatos(scope);
                    localesLimpiadas += 1;
                }
            }
        });
    } catch (_) {}

    return { remotasLimpiadas, localesLimpiadas };
}

function esDemoVencida(org) {
    if (!org || org.es_demo !== true) return false;
    const finMs = org.demo_fin
        ? new Date(org.demo_fin).getTime()
        : (org.demo_inicio ? new Date(org.demo_inicio).getTime() + DEMO_DURATION_MS : 0);
    return finMs > 0 && Date.now() > finMs;
}

/* ============================================================================
   VALIDACIÓN DE LICENCIA (nexora_licencias_organizacion) Y ACTIVACIÓN POR CORREO
   ============================================================================ */
function toggleCampoLicenciaRegistro() {
    const mod = document.getElementById("reg-modalidad")?.value || "LICENCIA";
    const licWrap = document.getElementById("reg-licencia-wrap");
    const licInp = document.getElementById("reg-licencia-codigo");
    const demoAviso = document.getElementById("reg-demo-aviso");

    if (mod === "DEMO_72H") {
        licWrap?.classList.add("hidden");
        if (licInp) licInp.required = false;
        demoAviso?.classList.remove("hidden");
    } else {
        licWrap?.classList.remove("hidden");
        if (licInp) licInp.required = true;
        demoAviso?.classList.add("hidden");
    }
}

async function validarLicenciaOrganizacion(codigoLicencia, rucEmpresa) {
    const code = String(codigoLicencia || "").trim().toUpperCase();
    if (!code) {
        return { valida: false, motivo: "Debe ingresar un código de licencia pagada válido." };
    }

    if (supabaseClient) {
        try {
            const { data, error } = await supabaseClient
                .from("nexora_licencias_organizacion")
                .select("*")
                .eq("codigo_licencia", code)
                .maybeSingle();

            if (!error && data) {
                const activa = data.activa === true || String(data.estado || "").toUpperCase() === "ACTIVA";
                const pagada = data.pagada !== false && String(data.estado || "").toUpperCase() !== "PENDIENTE_PAGO";
                const yaAsignada = Boolean(data.organizacion_id) && String(data.ruc_asignado || "").trim() && String(data.ruc_asignado || "").trim() !== String(rucEmpresa || "").trim();

                if (!activa || !pagada) {
                    return { valida: false, motivo: "La licencia ingresada no está activa o no registra pago confirmado." };
                }
                if (yaAsignada) {
                    return { valida: false, motivo: "La licencia ya se encuentra asignada a otra organización." };
                }
                return { valida: true, licencia: data };
            }
        } catch (_) {}
    }

    const licenciasLocales = (() => {
        try {
            return JSON.parse(localStorage.getItem(STORAGE_KEYS.LICENCIAS) || "[]");
        } catch (_) {
            return [];
        }
    })();

    const match = licenciasLocales.find((l) => String(l.codigo_licencia || "").toUpperCase() === code);
    if (match) {
        if (match.activa === false || match.pagada === false) {
            return { valida: false, motivo: "La licencia indicada está inactiva o pendiente de pago." };
        }
        return { valida: true, licencia: match };
    }

    if (/^NEX-(PRO|BAS|ENT|CORP)-[A-Z0-9-]{4,}$/i.test(code)) {
        return { valida: true, licencia: { codigo_licencia: code, plan: "LICENCIA_PAGADA", activa: true, pagada: true } };
    }

    return {
        valida: false,
        motivo: "Licencia no válida en nexora_licencias_organizacion. No se permite crear empresas sin licencia pagada o demo activa."
    };
}

function generarTokenActivacion() {
    const arr = new Uint8Array(12);
    if (window.crypto && window.crypto.getRandomValues) {
        window.crypto.getRandomValues(arr);
    } else {
        for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return "ACT-" + Array.from(arr).map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function mostrarPanelActivacionPendiente(pendiente) {
    const panel = document.getElementById("activation-panel");
    const infoEl = document.getElementById("activation-info-text");
    const linkEl = document.getElementById("activation-link-preview");
    const tokenInp = document.getElementById("activation-token-input");

    if (!panel || !pendiente) return;
    panel.classList.remove("hidden");
    if (infoEl) {
        infoEl.textContent = `Organización "${pendiente.org?.nombre_comercial || ""}" pendiente de activación por correo (${pendiente.email}).`;
    }
    if (linkEl) {
        linkEl.classList.remove("hidden");
        linkEl.innerHTML = `<strong>Enlace de activación:</strong> ${escapeHtml(pendiente.activationUrl)}<br><strong>Token:</strong> <code>${escapeHtml(pendiente.token_activacion)}</code>`;
    }
    if (tokenInp && !tokenInp.value) {
        tokenInp.value = pendiente.token_activacion || "";
    }
}

function ocultarPanelActivacionPendiente() {
    document.getElementById("activation-panel")?.classList.add("hidden");
    document.getElementById("activation-link-preview")?.classList.add("hidden");
}

function confirmarActivacionCorreo() {
    hideAuthAlert();
    const raw = localStorage.getItem(STORAGE_KEYS.PENDING_ACTIVATION);
    if (!raw) {
        showAuthAlert("No hay ninguna activación pendiente.");
        return;
    }

    let pendiente = null;
    try {
        pendiente = JSON.parse(raw);
    } catch (_) {
        showAuthAlert("Error al leer los datos de activación.");
        return;
    }

    const tokenIngresado = String(document.getElementById("activation-token-input")?.value || "").trim();
    if (!tokenIngresado || tokenIngresado !== String(pendiente.token_activacion || "").trim()) {
        showAuthAlert("El token de activación no coincide con el enviado al correo.");
        return;
    }

    const orgActivada = {
        ...pendiente.org,
        activa_por_correo: true,
        token_activacion: pendiente.token_activacion,
        activada_en: new Date().toISOString()
    };

    const userObj = pendiente.user || { id: uid("usr"), email: pendiente.email };
    const profObj = {
        ...(pendiente.profile || {}),
        email: pendiente.email,
        activa_por_correo: true,
        estado: "ACTIVO"
    };

    const scope = `${String(pendiente.email).toLowerCase()}::${String(orgActivada.id)}`;
    localStorage.setItem(`${STORAGE_KEYS.ORG}__${scope}`, JSON.stringify(orgActivada));
    localStorage.setItem(`${STORAGE_KEYS.PROFILE}__${scope}`, JSON.stringify(profObj));
    localStorage.removeItem(STORAGE_KEYS.PENDING_ACTIVATION);

    if (supabaseClient && orgActivada.id) {
        supabaseClient
            .from("organizations")
            .update({ activa_por_correo: true })
            .eq("id", orgActivada.id)
            .then(() => {})
            .catch(() => {});
    }

    ocultarPanelActivacionPendiente();
    activarAplicacion(userObj, orgActivada, profObj);
    showFeedback("Organización activada correctamente mediante enlace/token de correo.", "info");
}

function reenviarEnlaceActivacion() {
    const raw = localStorage.getItem(STORAGE_KEYS.PENDING_ACTIVATION);
    if (!raw) return;
    try {
        const pendiente = JSON.parse(raw);
        const nuevoToken = generarTokenActivacion();
        const base = window.location.href.split("?")[0];
        pendiente.token_activacion = nuevoToken;
        pendiente.activationUrl = `${base}?activar_token=${encodeURIComponent(nuevoToken)}&correo=${encodeURIComponent(pendiente.email)}`;
        localStorage.setItem(STORAGE_KEYS.PENDING_ACTIVATION, JSON.stringify(pendiente));
        mostrarPanelActivacionPendiente(pendiente);
        showAuthAlert(`Enlace reenviado a ${pendiente.email} con nuevo token ${nuevoToken}.`);
    } catch (_) {}
}

function verificarActivacionUrlAlCargar() {
    try {
        const params = new URLSearchParams(window.location.search);
        const tokenUrl = params.get("activar_token");
        const correoUrl = params.get("correo");
        if (!tokenUrl) return;

        const raw = localStorage.getItem(STORAGE_KEYS.PENDING_ACTIVATION);
        if (!raw) return;
        const pendiente = JSON.parse(raw);
        if (pendiente.token_activacion === tokenUrl && (!correoUrl || pendiente.email.toLowerCase() === correoUrl.toLowerCase())) {
            document.getElementById("activation-token-input").value = tokenUrl;
            mostrarPanelActivacionPendiente(pendiente);
            confirmarActivacionCorreo();
        }
    } catch (_) {}
}

/* ============================================================================
   CARGA DE DATOS DE EJEMPLO (SOLO PARA CUENTA AUTORIZADA nexoraec@yahoo.com)
   ============================================================================ */
function esCuentaAutorizadaEjemplo() {
    const email = String(currentUser?.email || currentProfile?.email || "").trim().toLowerCase();
    return email === RESTRICTED_SEED_EMAIL;
}

function cargarDatosEjemploNexora(forceOverwrite = false) {
    if (!esCuentaAutorizadaEjemplo()) {
        return false;
    }

    const yaSembrado = Boolean(getStorage(STORAGE_KEYS.SEEDED, false));
    const tieneDatos =
        getSalas().length > 0 ||
        getProformas().length > 0 ||
        getServicios().length > 0 ||
        getClientes().length > 0 ||
        getFacturas().length > 0 ||
        getEgresos().length > 0 ||
        getProductos().length > 0;

    if (!forceOverwrite && (yaSembrado || tieneDatos)) {
        return false;
    }

    const orgDemo = {
        ...(currentOrg || {}),
        id: currentOrg?.id || "org-nexora-quito",
        nombre_comercial: currentOrg?.nombre_comercial || "Servicios Exequiales Nexora Quito",
        ruc: currentOrg?.ruc || "1790050912001",
        direccion_matriz: currentOrg?.direccion_matriz || "Av. Maldonado S14-230 y Teniente Hugo Ortiz, Quito, Ecuador",
        activa_por_correo: true
    };
    setStorage(STORAGE_KEYS.ORG, orgDemo);
    currentOrg = orgDemo;

    const salasDemo = [
        {
            id: "sala-1",
            nombre: "Capilla Imperial Sur",
            capacidad: 80,
            direccion: "Sede Sur • Planta Baja",
            estado: "OCUPADA",
            notas: "Climatizada, sala privada de familia y cafetería dedicada.",
            created_at: `${offsetIsoDate(-10)}T08:00:00.000Z`
        },
        {
            id: "sala-2",
            nombre: "Sala Ejecutiva La Carolina",
            capacidad: 55,
            direccion: "Sede Norte • Piso 1",
            estado: "DISPONIBLE",
            notas: "Incluye área de descanso y proyección conmemorativa.",
            created_at: `${offsetIsoDate(-10)}T08:15:00.000Z`
        },
        {
            id: "sala-3",
            nombre: "Sala Los Andes 03",
            capacidad: 40,
            direccion: "Sede Sur • Piso 1",
            estado: "DESINFECCION",
            notas: "Protocolo de sanitización y ozonización en curso.",
            created_at: `${offsetIsoDate(-10)}T08:30:00.000Z`
        },
        {
            id: "sala-4",
            nombre: "Sala Jardín 04",
            capacidad: 35,
            direccion: "Sede Sur • Piso 2",
            estado: "DISPONIBLE",
            notas: "Iluminación natural y acceso directo a parqueadero.",
            created_at: `${offsetIsoDate(-10)}T08:45:00.000Z`
        }
    ];
    setSalas(salasDemo);

    const productosDemo = [
        {
            id: "prod-1",
            codigo: "COF-EJEC-01",
            nombre: "Cofre Ejecutivo Roble Brillante",
            categoria: "ATAUD",
            tipo: "BIEN",
            precio_unitario: 1250.00,
            iva_porcentaje: 15,
            stock_actual: 6,
            stock_minimo: 3,
            created_at: `${offsetIsoDate(-15)}T09:00:00.000Z`
        },
        {
            id: "prod-2",
            codigo: "COF-CLAS-02",
            nombre: "Cofre Clásico Laurel Satinado",
            categoria: "ATAUD",
            tipo: "BIEN",
            precio_unitario: 680.00,
            iva_porcentaje: 15,
            stock_actual: 2,
            stock_minimo: 4,
            created_at: `${offsetIsoDate(-15)}T09:10:00.000Z`
        },
        {
            id: "prod-3",
            codigo: "URN-MARM-01",
            nombre: "Urna Cineraria Mármol Blanco",
            categoria: "URNA",
            tipo: "BIEN",
            precio_unitario: 220.00,
            iva_porcentaje: 15,
            stock_actual: 9,
            stock_minimo: 4,
            created_at: `${offsetIsoDate(-15)}T09:20:00.000Z`
        },
        {
            id: "prod-4",
            codigo: "FLR-COR-01",
            nombre: "Corona Floral Blanca de Ceremonia",
            categoria: "ARREGLO_FLORAL",
            tipo: "BIEN",
            precio_unitario: 145.00,
            iva_porcentaje: 15,
            stock_actual: 12,
            stock_minimo: 5,
            created_at: `${offsetIsoDate(-15)}T09:30:00.000Z`
        },
        {
            id: "prod-5",
            codigo: "SRV-CREM-01",
            nombre: "Servicio Integral de Cremación",
            categoria: "CREMACION",
            tipo: "SERVICIO",
            precio_unitario: 950.00,
            iva_porcentaje: 15,
            stock_actual: 0,
            stock_minimo: 0,
            created_at: `${offsetIsoDate(-15)}T09:40:00.000Z`
        }
    ];
    setProductos(productosDemo);

    const clientesDemo = [
        {
            id: "cli-1",
            tipo_identificacion: "CEDULA",
            identificacion: "1714829301",
            nombre: "Patricia Viteri Endara",
            telefono: "0998412309",
            correo: "patricia.viteri@correo.ec",
            convenio: "Particular",
            sector: "San Bartolo / Sur",
            direccion: "Calle Guayanay Ñan Oe4-112, Quito",
            created_at: `${offsetIsoDate(-8)}T10:00:00.000Z`
        },
        {
            id: "cli-2",
            tipo_identificacion: "RUC",
            identificacion: "1791284756001",
            nombre: "Constructora Pichincha Andina S.A.",
            telefono: "022458910",
            correo: "rrhh@pichinchaandina.ec",
            convenio: "Convenio Corporativo / Seguro",
            sector: "La Carolina / Norte",
            direccion: "Av. República de El Salvador N36-14, Quito",
            created_at: `${offsetIsoDate(-6)}T11:20:00.000Z`
        },
        {
            id: "cli-3",
            tipo_identificacion: "CEDULA",
            identificacion: "1709654128",
            nombre: "Carlos Alberto Cevallos Mora",
            telefono: "0987321654",
            correo: "carlos.cevallos@correo.ec",
            convenio: "Particular",
            sector: "El Recreo",
            direccion: "Av. Maldonado S10-45, Quito",
            created_at: `${offsetIsoDate(-4)}T14:10:00.000Z`
        }
    ];
    setClientes(clientesDemo);

    const proformasDemo = [
        {
            id: "prf-1",
            codigo: "PRF-2026-001",
            fecha: `${offsetIsoDate(-3)}T15:00:00.000Z`,
            validez_dias: 15,
            solicitante: "Patricia Viteri Endara",
            tipo_identificacion: "CEDULA",
            identificacion: "1714829301",
            telefono: "0998412309",
            correo: "patricia.viteri@correo.ec",
            parentesco: "Hija",
            fallecido: "Segundo Manuel Viteri Rojas",
            ubicacion: "Quito • Sur",
            modalidad: "INHUMACION",
            paquete_preset: "EJECUTIVO_INTEGRAL",
            cantidad: 1,
            cat_ataud_val: 1250,
            cat_sala_val: 750,
            cat_cafeteria_val: 260,
            cat_nicho_val: 550,
            cat_arreglo_val: 210,
            cat_ataud_lbl: "Cofre Ejecutivo",
            cat_sala_lbl: "Capilla / Sala VIP",
            cat_cafeteria_lbl: "Cafetería Completa",
            cat_nicho_lbl: "Nicho / Sepultura Estándar",
            cat_arreglo_lbl: "Arreglos Florales Especiales",
            valor_base: 3020.00,
            subtotal: 3020.00,
            descuento_pct: 5,
            descuento_monto: 151.00,
            nombre_seguro: "Particular",
            cobertura_seguro: 0,
            saldo_neto: 2869.00,
            iva_pct: 15,
            iva_estimado: 430.35,
            total_estimado: 3299.35,
            estado: "TRATO_CERRADO",
            forma_pago: "Transferencia Bancaria",
            condiciones: "Anticipo del 50% al confirmar y saldo al cierre exequial.",
            notas: "Incluye acompañamiento de trámites y obituario digital."
        },
        {
            id: "prf-2",
            codigo: "PRF-2026-002",
            fecha: `${offsetIsoDate(-1)}T16:30:00.000Z`,
            validez_dias: 15,
            solicitante: "Carlos Alberto Cevallos Mora",
            tipo_identificacion: "CEDULA",
            identificacion: "1709654128",
            telefono: "0987321654",
            correo: "carlos.cevallos@correo.ec",
            parentesco: "Esposo",
            fallecido: "Lucía Beatriz Narváez Paz",
            ubicacion: "Quito • El Recreo",
            modalidad: "CREMACION",
            paquete_preset: "CREMACION_COMPLETA",
            cantidad: 1,
            cat_ataud_val: 220,
            cat_sala_val: 250,
            cat_cafeteria_val: 120,
            cat_nicho_val: 950,
            cat_arreglo_val: 90,
            cat_ataud_lbl: "Urna Cineraria Estándar",
            cat_sala_lbl: "Sala Estándar",
            cat_cafeteria_lbl: "Cafetería Básica",
            cat_nicho_lbl: "Servicio de Cremación",
            cat_arreglo_lbl: "Arreglo Floral Estándar",
            valor_base: 1630.00,
            subtotal: 1630.00,
            descuento_pct: 0,
            descuento_monto: 0,
            nombre_seguro: "Particular",
            cobertura_seguro: 0,
            saldo_neto: 1630.00,
            iva_pct: 15,
            iva_estimado: 244.50,
            total_estimado: 1874.50,
            estado: "EN_SEGUIMIENTO",
            forma_pago: "Tarjeta de Crédito / Débito",
            condiciones: "Pago conforme a protocolo de cremación y entrega de urna cineraria.",
            notas: "Pendiente confirmación familiar de horario de ceremonia."
        }
    ];
    setProformas(proformasDemo);

    const serviciosDemo = [
        {
            id: "srv-1",
            codigo: "EXP-2026-001",
            cliente_id: "cli-1",
            cliente_nombre: "Patricia Viteri Endara",
            fallecido: "Segundo Manuel Viteri Rojas",
            fecha_fallecimiento: offsetIsoDate(-2),
            tipo: "INHUMACION",
            estado: "EN_VELACION",
            sala_id: "sala-1",
            ataud_id: "prod-1",
            camposanto: "Camposanto Monteolivo",
            nombre_seguro: "Particular",
            casa_salud: "Hospital General del Sur de Quito",
            gestor: "Andrés Villacís",
            tramites_resumen: "Certificado de defunción y orden de inhumación verificados.",
            epitafio: "Tu ejemplo de integridad, trabajo y cariño permanecerá por siempre en nuestra memoria.",
            valor_servicio: 3020.00,
            descuento_pct: 5,
            cobertura_seguro: 0,
            saldo_neto: 2869.00,
            documentos: {
                ced_fall: true,
                cert_def: true,
                aut_inh: true,
                ced_fam: true,
                ord_tras: true
            },
            created_at: `${offsetIsoDate(-2)}T11:00:00.000Z`
        },
        {
            id: "srv-2",
            codigo: "EXP-2026-002",
            cliente_id: "cli-2",
            cliente_nombre: "Constructora Pichincha Andina S.A.",
            fallecido: "Jorge Enrique Paredes Saltos",
            fecha_fallecimiento: offsetIsoDate(-5),
            tipo: "INHUMACION",
            estado: "FINALIZADO",
            sala_id: "sala-2",
            ataud_id: "prod-2",
            camposanto: "Parque del Recuerdo Quito",
            nombre_seguro: "Convenio Corporativo / Seguro",
            casa_salud: "Clínica Metropolitana",
            gestor: "Valeria Guamán",
            tramites_resumen: "Ceremonia concluida y entrega de documentación completa.",
            epitafio: "Gracias por cada enseñanza y por caminar a nuestro lado con nobleza.",
            valor_servicio: 1890.00,
            descuento_pct: 0,
            cobertura_seguro: 800.00,
            saldo_neto: 1090.00,
            documentos: {
                ced_fall: true,
                cert_def: true,
                aut_inh: true,
                ced_fam: true,
                ord_tras: true
            },
            created_at: `${offsetIsoDate(-5)}T09:30:00.000Z`
        }
    ];
    setServicios(serviciosDemo);

    const facturasDemo = [
        {
            id: "fac-1",
            numero_factura: "001-001-000000010",
            fecha: `${offsetIsoDate(-2)}T14:20:00.000Z`,
            clave_acceso: "0712202601179005091200110010010000000101234567810",
            estado: "EMITIDA",
            cliente_id: "cli-1",
            cliente_nombre: "Patricia Viteri Endara",
            cliente_identificacion: "1714829301",
            cliente_tipo_id: "CEDULA",
            cliente_telefono: "0998412309",
            cliente_correo: "patricia.viteri@correo.ec",
            cliente_direccion: "Calle Guayanay Ñan Oe4-112, Quito",
            forma_pago: "Transferencia Bancaria",
            observaciones: "Expediente EXP-2026-001 • Capilla Imperial Sur",
            proforma_codigo: "PRF-2026-001",
            items: [
                {
                    producto_id: "prod-1",
                    codigo: "COF-EJEC-01",
                    descripcion: "Servicio Exequial Integral (Cofre Ejecutivo + Capilla + Trámites)",
                    cantidad: 1,
                    precio_unitario: 2869.00,
                    iva_porcentaje: 15
                }
            ],
            subtotal_15: 2869.00,
            subtotal_0: 0,
            subtotal: 2869.00,
            iva: 430.35,
            total: 3299.35
        },
        {
            id: "fac-2",
            numero_factura: "001-001-000000011",
            fecha: `${offsetIsoDate(-5)}T17:05:00.000Z`,
            clave_acceso: "0412202601179005091200110010010000000111234567810",
            estado: "EMITIDA",
            cliente_id: "cli-2",
            cliente_nombre: "Constructora Pichincha Andina S.A.",
            cliente_identificacion: "1791284756001",
            cliente_tipo_id: "RUC",
            cliente_telefono: "022458910",
            cliente_correo: "rrhh@pichinchaandina.ec",
            cliente_direccion: "Av. República de El Salvador N36-14, Quito",
            forma_pago: "Transferencia Bancaria",
            observaciones: "Saldo neto tras cobertura de convenio institucional",
            proforma_codigo: "",
            items: [
                {
                    producto_id: "prod-2",
                    codigo: "COF-CLAS-02",
                    descripcion: "Servicio Exequial bajo Convenio (Saldo Neto Facturable)",
                    cantidad: 1,
                    precio_unitario: 1090.00,
                    iva_porcentaje: 15
                }
            ],
            subtotal_15: 1090.00,
            subtotal_0: 0,
            subtotal: 1090.00,
            iva: 163.50,
            total: 1253.50
        }
    ];
    setFacturas(facturasDemo);

    const egresosDemo = [
        {
            id: "egr-1",
            categoria: "TRASLADOS",
            monto: 145.00,
            fecha: offsetIsoDate(-2),
            concepto: "Combustible y peajes carroza fúnebre — EXP-2026-001",
            referencia: "VAL-0048",
            servicio_id: "srv-1",
            registrado_por: "Coordinación Operativa",
            created_at: `${offsetIsoDate(-2)}T12:10:00.000Z`
        },
        {
            id: "egr-2",
            categoria: "FLORES_Y_CAFETERIA",
            monto: 185.00,
            fecha: offsetIsoDate(-2),
            concepto: "Insumos de cafetería y arreglos florales de sala",
            referencia: "FAC-PROV-892",
            servicio_id: "srv-1",
            registrado_por: "Coordinación Operativa",
            created_at: `${offsetIsoDate(-2)}T13:00:00.000Z`
        },
        {
            id: "egr-3",
            categoria: "LIMPIEZA_Y_DESINFECCION",
            monto: 95.00,
            fecha: offsetIsoDate(-1),
            concepto: "Desinfectantes hospitalarios y sanitización de salas",
            referencia: "FAC-PROV-910",
            servicio_id: "",
            registrado_por: "Administración",
            created_at: `${offsetIsoDate(-1)}T10:15:00.000Z`
        },
        {
            id: "egr-4",
            categoria: "SERVICIOS_BASICOS",
            monto: 210.00,
            fecha: offsetIsoDate(-5),
            concepto: "Energía eléctrica y agua potable sedes operativas",
            referencia: "PLAN-BAS-12",
            servicio_id: "",
            registrado_por: "Administración",
            created_at: `${offsetIsoDate(-5)}T08:40:00.000Z`
        }
    ];
    setEgresos(egresosDemo);

    setSriConfig({
        ambiente: "1",
        regimen: "GENERAL",
        contabilidad: false,
        ruc_proveedor: "1790050912001",
        establecimiento: "001",
        punto_emision: "001",
        secuencial_actual: 12,
        firma_vigencia: offsetIsoDate(120)
    });

    setStorage(STORAGE_KEYS.SEEDED, true);
    registrarAuditoria("Carga de datos de ejemplo", "Datos iniciales cargados para cuenta autorizada");
    return true;
}

/* ============================================================================
   AUTENTICACIÓN Y SESIÓN
   ============================================================================ */
function showAuthAlert(msg) {
    const el = document.getElementById("auth-alert");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
}

function hideAuthAlert() {
    const el = document.getElementById("auth-alert");
    if (el) el.classList.add("hidden");
}

function evaluarFortalezaClave(pwd) {
    const bar = document.getElementById("pwd-meter-bar");
    const txt = document.getElementById("pwd-meter-text");
    if (!bar || !txt) return;
    let score = 0;
    if (pwd.length >= 8) score += 25;
    if (/[A-Z]/.test(pwd)) score += 20;
    if (/[a-z]/.test(pwd)) score += 20;
    if (/\d/.test(pwd)) score += 15;
    if (/[^A-Za-z0-9]/.test(pwd)) score += 20;

    bar.style.width = `${score}%`;
    if (score < 45) {
        bar.style.backgroundColor = "#dc2626";
        txt.textContent = "Nivel de seguridad: Débil";
    } else if (score < 75) {
        bar.style.backgroundColor = "#d97706";
        txt.textContent = "Nivel de seguridad: Media";
    } else {
        bar.style.backgroundColor = "#16a34a";
        txt.textContent = "Nivel de seguridad: Alta";
    }
}

function actualizarBadgePlanOrganizacion() {
    const badge = document.getElementById("sidebar-plan-badge");
    if (!badge || !currentOrg) return;
    if (currentOrg.es_demo === true) {
        const finStr = currentOrg.demo_fin ? formatDateTimeShort(currentOrg.demo_fin) : "72h";
        badge.className = "badge badge-warning";
        badge.textContent = `Demo 72h • Vence: ${finStr}`;
    } else {
        badge.className = "badge badge-success";
        badge.textContent = currentOrg.codigo_licencia ? `Licencia: ${currentOrg.codigo_licencia}` : "Licencia Activa";
    }
}

async function activarAplicacion(user, orgData, profileData) {
    await nexora_limpiar_demos_vencidos();

    const prevScope = getActiveScopeKey();
    currentUser = user || { id: "local-user", email: "usuario@empresa.com" };

    const nextEmail = String(currentUser.email || "").trim().toLowerCase();
    if (prevScope !== "guest" && !prevScope.startsWith(`${nextEmail}::`)) {
        limpiarCacheOrganizacionYDatos(prevScope);
    }

    const tempScope = `${nextEmail}::${orgData?.id || "default"}`;
    let savedOrg = null;
    try {
        const raw = localStorage.getItem(`${STORAGE_KEYS.ORG}__${tempScope}`);
        if (raw) savedOrg = JSON.parse(raw);
    } catch (_) {}

    currentOrg = orgData || savedOrg || {
        id: `org-${nextEmail.replace(/[^a-z0-9]/g, "-") || "default"}`,
        nombre_comercial: nextEmail === RESTRICTED_SEED_EMAIL
            ? "Servicios Exequiales Nexora Quito"
            : `Organización (${nextEmail})`,
        ruc: "1790050912001",
        direccion_matriz: "Quito, Ecuador",
        activa_por_correo: true
    };

    if (esDemoVencida(currentOrg)) {
        limpiarCacheOrganizacionYDatos(`${nextEmail}::${currentOrg.id}`);
        limpiarTodoEstadoEnMemoria();
        document.getElementById("app-screen")?.classList.add("hidden");
        document.getElementById("auth-screen")?.classList.remove("hidden");
        showAuthAlert("Su período de demo de 72 horas ha vencido y los datos de prueba fueron limpiados.");
        return;
    }

    if (currentOrg.activa_por_correo === false) {
        const pendiente = {
            email: nextEmail,
            user: currentUser,
            org: currentOrg,
            profile: profileData,
            token_activacion: currentOrg.token_activacion || generarTokenActivacion(),
            activationUrl: `${window.location.href.split("?")[0]}?activar_token=${encodeURIComponent(currentOrg.token_activacion || "")}&correo=${encodeURIComponent(nextEmail)}`
        };
        localStorage.setItem(STORAGE_KEYS.PENDING_ACTIVATION, JSON.stringify(pendiente));
        document.getElementById("app-screen")?.classList.add("hidden");
        document.getElementById("auth-screen")?.classList.remove("hidden");
        mostrarPanelActivacionPendiente(pendiente);
        showAuthAlert("Debe activar su organización mediante el enlace o token enviado a su correo antes de continuar.");
        return;
    }

    setStorage(STORAGE_KEYS.ORG, currentOrg);

    currentProfile = profileData || getStorage(STORAGE_KEYS.PROFILE, {
        nombre: currentUser.email.split("@")[0],
        email: currentUser.email,
        rol: "ADMIN",
        estado: "ACTIVO"
    });
    setStorage(STORAGE_KEYS.PROFILE, currentProfile);

    if (nextEmail === RESTRICTED_SEED_EMAIL) {
        cargarDatosEjemploNexora(false);
    }

    ocultarPanelActivacionPendiente();
    document.getElementById("auth-screen").classList.add("hidden");
    document.getElementById("app-screen").classList.remove("hidden");

    document.getElementById("sidebar-org-name").textContent =
        `${currentOrg.nombre_comercial || "Empresa"} • RUC ${currentOrg.ruc || ""}`;
    document.getElementById("sidebar-user-info").textContent =
        `${currentProfile.nombre || currentUser.email} (${currentProfile.rol || "ADMIN"})`;
    document.getElementById("sidebar-rol-tag").textContent = currentProfile.rol || "ADMIN";
    actualizarBadgePlanOrganizacion();

    iniciarControlSesion();
    registrarAuditoria("Inicio de sesión", `Acceso a ${currentOrg.nombre_comercial || "Nexora Suite"}`);
    refreshAllData();
}

async function handleLoginSubmit(e) {
    e.preventDefault();
    hideAuthAlert();
    await nexora_limpiar_demos_vencidos();

    const email = document.getElementById("login-email").value.trim().toLowerCase();
    const password = document.getElementById("login-password").value;

    const fallbackLocal = (aviso) => {
        activarAplicacion({ id: `local-${email}`, email }, null, {
            nombre: email.split("@")[0] || "Administrador",
            email,
            rol: "ADMIN",
            estado: "ACTIVO"
        });
        if (aviso) showFeedback(aviso, "warning");
    };

    if (!supabaseClient) {
        fallbackLocal("Sesión iniciada en modo local.");
        return;
    }

    const btn = document.getElementById("btn-login-submit");
    if (btn) btn.disabled = true;

    try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) {
            const msg = String(error.message || "").toLowerCase();
            if (msg.includes("fetch") || msg.includes("network") || msg.includes("failed") || msg.includes("name_not_resolved")) {
                fallbackLocal("Sin conexión con Supabase; se abrió la sesión en modo local.");
                return;
            }
            showAuthAlert(error.message || "Credenciales inválidas.");
            return;
        }
        const u = data.user;
        let org = null;
        let prof = null;
        try {
            const { data: pRow } = await supabaseClient
                .from("profiles")
                .select("*, organizations(*)")
                .eq("id", u.id)
                .maybeSingle();
            if (pRow) {
                prof = {
                    nombre: pRow.nombre || u.email,
                    email: u.email,
                    rol: pRow.rol || "ADMIN",
                    estado: "ACTIVO"
                };
                if (pRow.organizations) {
                    org = pRow.organizations;
                }
            }
        } catch (_) {}
        await activarAplicacion(u, org, prof);
    } catch (_) {
        fallbackLocal("No se pudo conectar con Supabase; se abrió la sesión en modo local.");
    } finally {
        if (btn) btn.disabled = false;
    }
}

async function handleRegisterSubmit(e) {
    e.preventDefault();
    hideAuthAlert();
    await nexora_limpiar_demos_vencidos();

    const empresa = document.getElementById("reg-empresa").value.trim();
    const ruc = document.getElementById("reg-ruc").value.trim();
    const nombre = document.getElementById("reg-nombre").value.trim();
    const direccion = document.getElementById("reg-direccion").value.trim();
    const email = document.getElementById("reg-email").value.trim().toLowerCase();
    const password = document.getElementById("reg-password").value;
    const modalidad = document.getElementById("reg-modalidad")?.value || "LICENCIA";
    const codigoLicencia = document.getElementById("reg-licencia-codigo")?.value.trim() || "";

    if (!/^\d{13}$/.test(ruc)) {
        showAuthAlert("El RUC debe tener exactamente 13 dígitos numéricos.");
        return;
    }

    let esDemo = false;
    let demoInicio = null;
    let demoFin = null;
    let licenciaValidada = null;

    if (modalidad === "DEMO_72H") {
        esDemo = true;
        const ahora = new Date();
        demoInicio = ahora.toISOString();
        demoFin = new Date(ahora.getTime() + DEMO_DURATION_MS).toISOString();
    } else {
        const resLic = await validarLicenciaOrganizacion(codigoLicencia, ruc);
        if (!resLic.valida) {
            showAuthAlert(resLic.motivo || "No se puede crear la empresa sin una licencia pagada válida.");
            return;
        }
        licenciaValidada = resLic.licencia;
    }

    const tokenActivacion = generarTokenActivacion();
    const orgId = uid("org");

    const newOrg = {
        id: orgId,
        nombre_comercial: empresa,
        ruc,
        direccion_matriz: direccion,
        codigo_licencia: esDemo ? null : String(codigoLicencia).trim().toUpperCase(),
        es_demo: esDemo,
        demo_inicio: demoInicio,
        demo_fin: demoFin,
        activa_por_correo: false,
        token_activacion: tokenActivacion
    };

    const newProf = {
        nombre,
        email,
        rol: "ADMIN",
        estado: "PENDIENTE_ACTIVACION",
        activa_por_correo: false
    };

    let authUser = { id: uid("usr"), email };

    if (supabaseClient) {
        try {
            const { data } = await supabaseClient.auth.signUp({
                email,
                password,
                options: {
                    emailRedirectTo: `${window.location.href.split("?")[0]}?activar_token=${encodeURIComponent(tokenActivacion)}&correo=${encodeURIComponent(email)}`
                }
            });
            if (data?.user) authUser = data.user;

            await supabaseClient.from("organizations").insert([{
                id: orgId,
                nombre_comercial: empresa,
                ruc,
                direccion_matriz: direccion,
                codigo_licencia: newOrg.codigo_licencia,
                es_demo: esDemo,
                demo_inicio: demoInicio,
                demo_fin: demoFin,
                activa_por_correo: false,
                token_activacion: tokenActivacion
            }]);

            if (!esDemo && newOrg.codigo_licencia) {
                await supabaseClient
                    .from("nexora_licencias_organizacion")
                    .update({ organizacion_id: orgId, ruc_asignado: ruc, usada: true })
                    .eq("codigo_licencia", newOrg.codigo_licencia);
            }
        } catch (_) {}
    }

    const scope = `${email}::${orgId}`;
    localStorage.setItem(`${STORAGE_KEYS.ORG}__${scope}`, JSON.stringify(newOrg));
    localStorage.setItem(`${STORAGE_KEYS.PROFILE}__${scope}`, JSON.stringify(newProf));

    const pendiente = {
        email,
        user: authUser,
        org: newOrg,
        profile: newProf,
        token_activacion: tokenActivacion,
        activationUrl: `${window.location.href.split("?")[0]}?activar_token=${encodeURIComponent(tokenActivacion)}&correo=${encodeURIComponent(email)}`
    };
    localStorage.setItem(STORAGE_KEYS.PENDING_ACTIVATION, JSON.stringify(pendiente));

    mostrarPanelActivacionPendiente(pendiente);
    showAuthAlert(`Empresa registrada. Se envió un enlace de activación a ${email}. Confirme el token para ingresar.`);
}

async function handleRecoverySubmit(e) {
    e.preventDefault();
    hideAuthAlert();
    const email = document.getElementById("rec-email").value.trim();
    if (!supabaseClient) {
        showAuthAlert(`Se registró la solicitud de recuperación para ${email}.`);
        return;
    }
    try {
        const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.href
        });
        if (error) {
            showAuthAlert(error.message);
        } else {
            showAuthAlert("Correo de recuperación enviado. Revise su bandeja de entrada.");
        }
    } catch (err) {
        showAuthAlert(err.message);
    }
}

async function cerrarSesionSegura(motivo = "Cierre manual de sesión") {
    if (sessionTickInterval) {
        clearInterval(sessionTickInterval);
        sessionTickInterval = null;
    }
    warningModalShown = false;
    const warnModal = document.getElementById("session-warning-modal");
    if (warnModal) warnModal.classList.add("hidden");

    registrarAuditoria("Cierre de sesión", motivo);

    const scopeToClean = getActiveScopeKey();
    if (currentOrg?.es_demo === true) {
        limpiarCacheOrganizacionYDatos(scopeToClean);
    } else {
        try {
            localStorage.removeItem(scopedKey(STORAGE_KEYS.PROFILE, scopeToClean));
        } catch (_) {}
    }

    limpiarTodoEstadoEnMemoria();

    const appScreen = document.getElementById("app-screen");
    const authScreen = document.getElementById("auth-screen");
    if (appScreen) appScreen.classList.add("hidden");
    if (authScreen) authScreen.classList.remove("hidden");

    if (supabaseClient) {
        try {
            await Promise.race([
                supabaseClient.auth.signOut(),
                new Promise((resolve) => setTimeout(resolve, 1500))
            ]);
        } catch (_) {}
    }

    await nexora_limpiar_demos_vencidos();
}

function registrarActividadUsuario() {
    lastActivityAt = Date.now();
    if (document.visibilityState === "visible") {
        hiddenSinceAt = null;
    }
    if (warningModalShown) {
        warningModalShown = false;
        const warnModal = document.getElementById("session-warning-modal");
        if (warnModal) warnModal.classList.add("hidden");
    }
}

function extenderSesionActiva() {
    registrarActividadUsuario();
    registrarAuditoria("Sesión extendida", "El usuario mantuvo activa la sesión");
}

function iniciarControlSesion() {
    const cfg = getSecurityConfig();
    const parsedTimeout = Number(cfg.timeoutMinutes);
    sessionPolicy.timeoutMinutes = Number.isFinite(parsedTimeout) && parsedTimeout > 0 ? parsedTimeout : 30;
    const parsedBlur = Number(cfg.blurLockMinutes);
    sessionPolicy.blurLockMinutes = Number.isFinite(parsedBlur) && parsedBlur >= 0 ? parsedBlur : 0;

    lastActivityAt = Date.now();
    hiddenSinceAt = null;
    warningModalShown = false;

    const selTimeout = document.getElementById("sec-timeout-min");
    const selBlur = document.getElementById("sec-blur-lock");
    if (selTimeout) selTimeout.value = String(sessionPolicy.timeoutMinutes);
    if (selBlur) selBlur.value = String(sessionPolicy.blurLockMinutes);

    if (sessionTickInterval) {
        clearInterval(sessionTickInterval);
        sessionTickInterval = null;
    }

    sessionTickInterval = setInterval(async () => {
        if (!currentUser) {
            clearInterval(sessionTickInterval);
            sessionTickInterval = null;
            return;
        }

        if (esDemoVencida(currentOrg)) {
            await nexora_limpiar_demos_vencidos();
            cerrarSesionSegura("Demo de 72 horas vencida");
            return;
        }

        const now = Date.now();
        const timeoutMs = sessionPolicy.timeoutMinutes * 60 * 1000;
        const elapsed = now - lastActivityAt;
        const remainingMs = Math.max(0, timeoutMs - elapsed);
        const remainingSec = Math.ceil(remainingMs / 1000);

        const mins = Math.floor(remainingSec / 60);
        const secs = remainingSec % 60;
        const statusBox = document.getElementById("session-countdown-sidebar");
        if (statusBox) {
            statusBox.textContent = `Sesión activa • Cierre en ${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
        }

        if (remainingMs <= 0) {
            cerrarSesionSegura("Cierre automático por inactividad");
            return;
        }

        if (sessionPolicy.blurLockMinutes > 0 && document.visibilityState !== "visible") {
            if (!hiddenSinceAt) hiddenSinceAt = now;
            const hiddenElapsed = now - hiddenSinceAt;
            if (hiddenElapsed >= sessionPolicy.blurLockMinutes * 60 * 1000) {
                cerrarSesionSegura("Bloqueo automático por pestaña oculta");
                return;
            }
        } else {
            hiddenSinceAt = null;
        }

        if (remainingMs <= 120 * 1000) {
            warningModalShown = true;
            const warnModal = document.getElementById("session-warning-modal");
            const countEl = document.getElementById("session-modal-countdown");
            if (warnModal) warnModal.classList.remove("hidden");
            if (countEl) {
                countEl.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
            }
        }
    }, 1000);
}

/* ============================================================================
   NAVEGACIÓN Y CONEXIÓN ENTRE MÓDULOS
   ============================================================================ */
const TAB_META = {
    "tab-servicios-salas": {
        title: "Servicios y Salas",
        subtitle: "Inicio del flujo: apertura de servicios exequiales, asignación de salas y control de disponibilidad/desinfección"
    },
    "tab-proformas": {
        title: "Proformas y Cotizaciones",
        subtitle: "Cotizaciones detalladas, modificación, envío por WhatsApp o correo y cierre de trato para facturación"
    },
    "tab-operacion": {
        title: "Operación Exequial",
        subtitle: "Expedientes, etapas del servicio, sala de velación, destino final, limpieza/desinfección y obituario QR"
    },
    "tab-direccion": {
        title: "Dirección y Análisis",
        subtitle: "Indicadores gerenciales: Ganancia Bruta = Ingresos Facturados - Gastos Operativos"
    },
    "tab-finanzas": {
        title: "Finanzas y Control",
        subtitle: "Clientes, emisión de facturas con valor real, ingresos, gastos, ganancias brutas, inventario y seguridad"
    }
};

function switchTab(tabId) {
    document.querySelectorAll(".tab-content").forEach((sec) => sec.classList.add("hidden"));
    const target = document.getElementById(tabId);
    if (target) target.classList.remove("hidden");

    document.querySelectorAll(".nav-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.tab === tabId);
    });

    const meta = TAB_META[tabId];
    if (meta) {
        document.getElementById("page-title").textContent = meta.title;
        document.getElementById("page-subtitle").textContent = meta.subtitle;
    }

    poblarSelectClientesProforma();
    poblarSelectsOperacion();
    poblarSelectsFacturacion();
    poblarSelectServiciosEgreso();

    if (tabId === "tab-direccion") {
        actualizarVistaGerencial();
    }
}

function switchSubView(parentTabId, subId, clickedBtn) {
    const parent = document.getElementById(parentTabId);
    if (!parent) return;
    parent.querySelectorAll(".subview-panel").forEach((p) => p.classList.add("hidden"));
    const targetSub = document.getElementById(subId);
    if (targetSub) targetSub.classList.remove("hidden");

    parent.querySelectorAll(".subnav-btn").forEach((b) => b.classList.remove("active"));
    if (clickedBtn) {
        clickedBtn.classList.add("active");
    } else {
        const matchBtn = parent.querySelector(`.subnav-btn[data-sub="${subId}"]`);
        if (matchBtn) matchBtn.classList.add("active");
    }
}

function toggleFormPanel(panelId, forceState = null) {
    const panel = document.getElementById(panelId);
    if (!panel) return;
    if (forceState === true) {
        panel.classList.remove("hidden");
    } else if (forceState === false) {
        panel.classList.add("hidden");
    } else {
        panel.classList.toggle("hidden");
    }
}

/* ============================================================================
   PREPARACIÓN Y CANCELACIÓN DE EDICIÓN ("MODIFICAR" EN TODOS LOS MÓDULOS)
   ============================================================================ */
function prepararNuevaSala() {
    switchTab("tab-servicios-salas");
    cancelarEdicionSala();
    toggleFormPanel("panel-form-sala", true);
    document.getElementById("sala-nombre")?.focus();
}

function cancelarEdicionSala() {
    const form = document.getElementById("form-sala");
    if (form) form.reset();
    document.getElementById("sala-edit-id").value = "";
    document.getElementById("sala-form-title").textContent = "Registrar Sala de Velación";
    document.getElementById("btn-guardar-sala").textContent = "Guardar Sala";
    document.getElementById("sala-capacidad").value = "40";
    document.getElementById("sala-estado").value = "DISPONIBLE";
    toggleFormPanel("panel-form-sala", false);
}

function modificarSala(salaId) {
    const s = getSalas().find((x) => x.id === salaId);
    if (!s) return;
    switchTab("tab-servicios-salas");
    document.getElementById("sala-edit-id").value = s.id;
    document.getElementById("sala-nombre").value = s.nombre || "";
    document.getElementById("sala-capacidad").value = s.capacidad || 40;
    document.getElementById("sala-direccion").value = s.direccion || "";
    document.getElementById("sala-estado").value = s.estado || "DISPONIBLE";
    document.getElementById("sala-notas").value = s.notas || "";
    document.getElementById("sala-form-title").textContent = `Modificar Sala: ${s.nombre}`;
    document.getElementById("btn-guardar-sala").textContent = "Actualizar Sala";
    toggleFormPanel("panel-form-sala", true);
}

function prepararNuevaProforma() {
    switchTab("tab-proformas");
    cancelarEdicionProforma();
    poblarSelectClientesProforma();
    const num = getProformas().length + 1;
    document.getElementById("prf-codigo").value = `PRF-${new Date().getFullYear()}-${String(num).padStart(3, "0")}`;
    toggleFormPanel("panel-form-proforma", true);
}

function cancelarEdicionProforma() {
    const form = document.getElementById("form-proforma");
    if (form) form.reset();
    document.getElementById("prf-edit-id").value = "";
    document.getElementById("prf-form-title").textContent = "Nueva Cotización / Proforma";
    document.getElementById("btn-guardar-proforma").textContent = "Guardar Proforma";
    document.getElementById("prf-validez-dias").value = "15";
    document.getElementById("prf-cantidad").value = "1";
    document.getElementById("prf-valor-servicio").value = "0.00";
    document.getElementById("prf-descuento-pct").value = "0";
    document.getElementById("prf-cobertura-seguro").value = "0";
    document.getElementById("prf-nombre-seguro").value = "Particular";
    document.getElementById("prf-iva-pct").value = "15";
    document.getElementById("prf-condiciones").value = "Anticipo al confirmar el servicio; saldo según acuerdo o convenio.";
    calcularResumenFinanciero("prf");
    toggleFormPanel("panel-form-proforma", false);
}

function modificarProforma(prfId) {
    const p = getProformas().find((x) => x.id === prfId);
    if (!p) return;
    switchTab("tab-proformas");
    poblarSelectClientesProforma();

    document.getElementById("prf-edit-id").value = p.id;
    document.getElementById("prf-paquete-preset").value = p.paquete_preset || "";
    document.getElementById("prf-codigo").value = p.codigo || "";
    document.getElementById("prf-nombre").value = p.solicitante || "";
    document.getElementById("prf-tipo-id").value = p.tipo_identificacion || "CEDULA";
    document.getElementById("prf-identificacion").value = p.identificacion || "";
    document.getElementById("prf-telefono").value = p.telefono || "";
    document.getElementById("prf-correo").value = p.correo || "";
    document.getElementById("prf-parentesco").value = p.parentesco || "";
    document.getElementById("prf-fallecido").value = p.fallecido || "";
    document.getElementById("prf-ubicacion").value = p.ubicacion || "";
    document.getElementById("prf-validez-dias").value = p.validez_dias || 15;
    document.getElementById("prf-modalidad-plan").value = p.modalidad || "INHUMACION";
    document.getElementById("prf-cat-ataud").value = String(p.cat_ataud_val ?? 0);
    document.getElementById("prf-cat-sala").value = String(p.cat_sala_val ?? 0);
    document.getElementById("prf-cat-cafeteria").value = String(p.cat_cafeteria_val ?? 0);
    document.getElementById("prf-cat-nicho").value = String(p.cat_nicho_val ?? 0);
    document.getElementById("prf-cat-arreglo").value = String(p.cat_arreglo_val ?? 0);
    document.getElementById("prf-cantidad").value = p.cantidad || 1;
    document.getElementById("prf-valor-servicio").value = round2(p.valor_base ?? p.subtotal ?? 0).toFixed(2);
    document.getElementById("prf-descuento-pct").value = p.descuento_pct ?? 0;
    document.getElementById("prf-nombre-seguro").value = p.nombre_seguro || "Particular";
    document.getElementById("prf-cobertura-seguro").value = p.cobertura_seguro ?? 0;
    document.getElementById("prf-estado").value = p.estado || "COTIZACION_EMITIDA";
    document.getElementById("prf-forma-pago").value = p.forma_pago || "Efectivo";
    document.getElementById("prf-iva-pct").value = String(p.iva_pct ?? 15);
    document.getElementById("prf-condiciones").value = p.condiciones || "Anticipo al confirmar el servicio; saldo según acuerdo o convenio.";
    document.getElementById("prf-notas").value = p.notas || "";

    document.getElementById("prf-form-title").textContent = `Modificar Proforma ${p.codigo}`;
    document.getElementById("btn-guardar-proforma").textContent = "Guardar Cambios de Proforma";
    calcularResumenFinanciero("prf");
    toggleFormPanel("panel-form-proforma", true);
}

function prepararNuevoServicio() {
    switchTab("tab-operacion");
    cancelarEdicionServicio();
    poblarSelectsOperacion();
    const num = getServicios().length + 1;
    document.getElementById("srv-codigo").value = `EXP-${new Date().getFullYear()}-${String(num).padStart(3, "0")}`;
    document.getElementById("srv-fecha-fall").value = toIsoDateInput(new Date());
    toggleFormPanel("panel-form-servicio", true);
    document.getElementById("srv-fallecido")?.focus();
    showFeedback("Formulario de apertura de servicio listo en Operación Exequial.", "info");
}

function cancelarEdicionServicio() {
    const form = document.getElementById("form-servicio");
    if (form) form.reset();
    document.getElementById("srv-edit-id").value = "";
    document.getElementById("srv-form-title").textContent = "Apertura de Expediente Exequial";
    document.getElementById("btn-guardar-servicio").textContent = "Guardar Expediente y Generar Obituario QR";
    document.getElementById("srv-valor-servicio").value = "0.00";
    document.getElementById("srv-descuento-pct").value = "0";
    document.getElementById("srv-cobertura-seguro").value = "0";
    document.getElementById("srv-nombre-seguro").value = "Particular";
    calcularResumenFinanciero("srv");
    toggleFormPanel("panel-form-servicio", false);
}

function modificarServicio(srvId) {
    const s = getServicios().find((x) => x.id === srvId);
    if (!s) return;
    switchTab("tab-operacion");
    poblarSelectsOperacion();

    document.getElementById("srv-edit-id").value = s.id;
    document.getElementById("srv-codigo").value = s.codigo || "";
    document.getElementById("srv-cliente").value = s.cliente_id || "";
    document.getElementById("srv-fallecido").value = s.fallecido || "";
    document.getElementById("srv-fecha-fall").value = toIsoDateInput(s.fecha_fallecimiento || new Date());
    document.getElementById("srv-tipo").value = s.tipo || "INHUMACION";
    document.getElementById("srv-estado").value = s.estado || "CONTRATO_Y_COBRO";
    document.getElementById("srv-sala").value = s.sala_id || "";
    document.getElementById("srv-ataud").value = s.ataud_id || "";
    document.getElementById("srv-camposanto").value = s.camposanto || "";
    document.getElementById("srv-valor-servicio").value = round2(s.valor_servicio || 0).toFixed(2);
    document.getElementById("srv-descuento-pct").value = s.descuento_pct || 0;
    document.getElementById("srv-cobertura-seguro").value = s.cobertura_seguro || 0;
    document.getElementById("srv-nombre-seguro").value = s.nombre_seguro || "Particular";
    document.getElementById("srv-casa-salud").value = s.casa_salud || "";
    document.getElementById("srv-gestor").value = s.gestor || "";
    document.getElementById("srv-tramites-resumen").value = s.tramites_resumen || "";
    document.getElementById("srv-epitafio").value = s.epitafio || "";

    const docs = s.documentos || {};
    document.getElementById("doc-ced-fall").checked = Boolean(docs.ced_fall);
    document.getElementById("doc-cert-def").checked = Boolean(docs.cert_def);
    document.getElementById("doc-aut-inh").checked = Boolean(docs.aut_inh);
    document.getElementById("doc-ced-fam").checked = Boolean(docs.ced_fam);
    document.getElementById("doc-ord-tras").checked = Boolean(docs.ord_tras);

    document.getElementById("srv-form-title").textContent = `Modificar Expediente ${s.codigo}`;
    document.getElementById("btn-guardar-servicio").textContent = "Guardar Cambios de Expediente";
    calcularResumenFinanciero("srv");
    toggleFormPanel("panel-form-servicio", true);
}

function prepararNuevoCliente() {
    switchTab("tab-finanzas");
    switchSubView("tab-finanzas", "fin-clientes");
    cancelarEdicionCliente();
    toggleFormPanel("panel-form-cliente", true);
}

function cancelarEdicionCliente() {
    const form = document.getElementById("form-cliente");
    if (form) form.reset();
    document.getElementById("cli-edit-id").value = "";
    document.getElementById("cli-form-title").textContent = "Registrar Cliente";
    document.getElementById("btn-guardar-cliente").textContent = "Guardar Cliente";
    document.getElementById("cli-sector").value = "Quito";
    document.getElementById("cli-convenio").value = "Particular";
    actualizarReglaIdentificacionCliente();
    toggleFormPanel("panel-form-cliente", false);
}

function modificarCliente(cliId) {
    const c = getClientes().find((x) => x.id === cliId);
    if (!c) return;
    switchTab("tab-finanzas");
    switchSubView("tab-finanzas", "fin-clientes");

    document.getElementById("cli-edit-id").value = c.id;
    document.getElementById("cli-tipo-id").value = c.tipo_identificacion || "CEDULA";
    actualizarReglaIdentificacionCliente();
    document.getElementById("cli-identificacion").value = c.identificacion || "";
    document.getElementById("cli-nombre").value = c.nombre || "";
    document.getElementById("cli-telefono").value = c.telefono || "";
    document.getElementById("cli-correo").value = c.correo || "";
    document.getElementById("cli-convenio").value = c.convenio || "Particular";
    document.getElementById("cli-sector").value = c.sector || "Quito";
    document.getElementById("cli-direccion").value = c.direccion || "";

    document.getElementById("cli-form-title").textContent = `Modificar Cliente: ${c.nombre}`;
    document.getElementById("btn-guardar-cliente").textContent = "Actualizar Cliente";
    toggleFormPanel("panel-form-cliente", true);
}

function prepararNuevaEgreso() {
    switchTab("tab-finanzas");
    switchSubView("tab-finanzas", "fin-gastos");
    cancelarEdicionEgreso();
    poblarSelectServiciosEgreso();
    document.getElementById("egr-fecha").value = toIsoDateInput(new Date());
    toggleFormPanel("panel-form-egreso", true);
}

function cancelarEdicionEgreso() {
    const form = document.getElementById("form-egreso");
    if (form) form.reset();
    document.getElementById("egr-edit-id").value = "";
    document.getElementById("egr-form-title").textContent = "Nuevo Gasto Operativo";
    document.getElementById("btn-guardar-egreso").textContent = "Guardar Gasto";
    toggleFormPanel("panel-form-egreso", false);
}

function modificarEgreso(egrId) {
    const e = getEgresos().find((x) => x.id === egrId);
    if (!e) return;
    switchTab("tab-finanzas");
    switchSubView("tab-finanzas", "fin-gastos");
    poblarSelectServiciosEgreso();

    document.getElementById("egr-edit-id").value = e.id;
    document.getElementById("egr-categoria").value = e.categoria || "OTROS";
    document.getElementById("egr-monto").value = round2(e.monto || 0).toFixed(2);
    document.getElementById("egr-fecha").value = toIsoDateInput(e.fecha || new Date());
    document.getElementById("egr-concepto").value = e.concepto || "";
    document.getElementById("egr-ref").value = e.referencia || "";
    document.getElementById("egr-servicio").value = e.servicio_id || "";

    document.getElementById("egr-form-title").textContent = `Modificar Gasto: ${e.concepto}`;
    document.getElementById("btn-guardar-egreso").textContent = "Actualizar Gasto";
    toggleFormPanel("panel-form-egreso", true);
}

function prepararNuevoProducto() {
    switchTab("tab-finanzas");
    switchSubView("tab-finanzas", "fin-inventario");
    cancelarEdicionProducto();
    toggleFormPanel("panel-form-producto", true);
}

function cancelarEdicionProducto() {
    const form = document.getElementById("form-producto");
    if (form) form.reset();
    document.getElementById("prod-edit-id").value = "";
    document.getElementById("prod-form-title").textContent = "Registrar Ítem de Inventario o Tarifario";
    document.getElementById("btn-guardar-producto").textContent = "Guardar Ítem";
    document.getElementById("prod-precio").value = "0.00";
    document.getElementById("prod-stock").value = "0";
    document.getElementById("prod-stock-min").value = "0";
    toggleFormPanel("panel-form-producto", false);
}

function modificarProducto(prodId) {
    const p = getProductos().find((x) => x.id === prodId);
    if (!p) return;
    switchTab("tab-finanzas");
    switchSubView("tab-finanzas", "fin-inventario");

    document.getElementById("prod-edit-id").value = p.id;
    document.getElementById("prod-codigo").value = p.codigo || "";
    document.getElementById("prod-nombre").value = p.nombre || "";
    document.getElementById("prod-categoria").value = p.categoria || "OTRO";
    document.getElementById("prod-tipo").value = p.tipo || "BIEN";
    document.getElementById("prod-precio").value = round2(p.precio_unitario || 0).toFixed(2);
    document.getElementById("prod-iva").value = String(p.iva_porcentaje ?? 15);
    document.getElementById("prod-stock").value = p.stock_actual ?? 0;
    document.getElementById("prod-stock-min").value = p.stock_minimo ?? 0;

    document.getElementById("prod-form-title").textContent = `Modificar Ítem: ${p.nombre}`;
    document.getElementById("btn-guardar-producto").textContent = "Actualizar Ítem";
    toggleFormPanel("panel-form-producto", true);
}

/* ============================================================================
   SALAS DE VELACIÓN
   ============================================================================ */
async function handleSalaSubmit(e) {
    e.preventDefault();
    const editId = document.getElementById("sala-edit-id").value.trim();
    const nombre = document.getElementById("sala-nombre").value.trim();
    const capacidad = Math.max(1, Number(document.getElementById("sala-capacidad").value || 40));
    const direccion = document.getElementById("sala-direccion").value.trim();
    const estado = document.getElementById("sala-estado").value || "DISPONIBLE";
    const notas = document.getElementById("sala-notas").value.trim();

    if (!nombre) return;

    const salas = getSalas();
    if (editId) {
        const idx = salas.findIndex((s) => s.id === editId);
        if (idx >= 0) {
            salas[idx] = { ...salas[idx], nombre, capacidad, direccion, estado, notas };
            setSalas(salas);
            registrarAuditoria("Modificación de sala", `${nombre} (${estado})`);
            showFeedback(`Sala "${nombre}" modificada correctamente.`, "info");
        }
    } else {
        salas.push({
            id: uid("sala"),
            nombre,
            capacidad,
            direccion,
            estado,
            notas,
            created_at: new Date().toISOString()
        });
        setSalas(salas);
        registrarAuditoria("Creación de sala", `${nombre} (${estado})`);
        showFeedback(`Sala "${nombre}" registrada.`, "info");
    }

    cancelarEdicionSala();
    refreshAllData();
}

function cambiarEstadoSala(salaId, nuevoEstado) {
    const salas = getSalas();
    const idx = salas.findIndex((s) => s.id === salaId);
    if (idx < 0) return;
    salas[idx].estado = nuevoEstado;
    setSalas(salas);
    registrarAuditoria("Cambio de estado de sala", `${salas[idx].nombre} -> ${nuevoEstado}`);
    refreshAllData();
}

function renderSalas() {
    const salas = getSalas();
    const tbody = document.getElementById("tbody-salas");
    if (!tbody) return;

    if (!salas.length) {
        tbody.innerHTML = `<tr><td colspan="4" class="muted-text">No hay salas registradas.</td></tr>`;
        return;
    }

    tbody.innerHTML = salas.map((s) => {
        const estado = s.estado || "DISPONIBLE";
        let badgeClass = "badge-success";
        let label = "Disponible";
        if (estado === "OCUPADA") {
            badgeClass = "badge-danger";
            label = "Ocupada";
        } else if (estado === "DESINFECCION") {
            badgeClass = "badge-warning";
            label = "En desinfección";
        }

        const nextBtn = estado === "OCUPADA"
            ? `<button type="button" class="btn btn-sm btn-outline" onclick="cambiarEstadoSala('${s.id}', 'DESINFECCION')">Desinfectar</button>`
            : estado === "DESINFECCION"
                ? `<button type="button" class="btn btn-sm btn-primary" onclick="cambiarEstadoSala('${s.id}', 'DISPONIBLE')">Habilitar</button>`
                : `<button type="button" class="btn btn-sm btn-outline" onclick="cambiarEstadoSala('${s.id}', 'OCUPADA')">Ocupar</button>`;

        return `
            <tr>
                <td>
                    <strong>${escapeHtml(s.nombre)}</strong>
                    ${s.direccion ? `<br><small class="muted-text">${escapeHtml(s.direccion)}</small>` : ""}
                </td>
                <td>${Number(s.capacidad || 0)} pers.</td>
                <td><span class="badge ${badgeClass}">${label}</span></td>
                <td>
                    <div class="btn-group">
                        ${nextBtn}
                        <button type="button" class="btn btn-sm btn-outline" onclick="modificarSala('${s.id}')">Modificar</button>
                    </div>
                </td>
            </tr>
        `;
    }).join("");
}

/* ============================================================================
   PROFORMAS, CÁLCULOS Y ENVÍO
   ============================================================================ */
function aplicarPaqueteMercado(presetKey) {
    const cfg = PAQUETES_MERCADO[presetKey];
    if (!cfg) {
        recalcularProformaMercado();
        return;
    }

    document.getElementById("prf-modalidad-plan").value = cfg.modalidad;
    document.getElementById("prf-cat-ataud").value = String(cfg.ataudVal);
    document.getElementById("prf-cat-sala").value = String(cfg.salaVal);
    document.getElementById("prf-cat-cafeteria").value = String(cfg.cafeteriaVal);
    document.getElementById("prf-cat-nicho").value = String(cfg.nichoVal);
    document.getElementById("prf-cat-arreglo").value = String(cfg.arregloVal);
    document.getElementById("prf-descuento-pct").value = cfg.descuentoPct;
    document.getElementById("prf-cobertura-seguro").value = cfg.coberturaSeguro;
    document.getElementById("prf-nombre-seguro").value = cfg.nombreSeguro;
    document.getElementById("prf-condiciones").value = cfg.condiciones;
    document.getElementById("prf-notas").value = cfg.notas;

    recalcularProformaMercado();
}

function recalcularProformaMercado() {
    const cant = Math.max(1, Number(document.getElementById("prf-cantidad").value || 1));
    const ataud = Number(document.getElementById("prf-cat-ataud").value || 0);
    const sala = Number(document.getElementById("prf-cat-sala").value || 0);
    const cafe = Number(document.getElementById("prf-cat-cafeteria").value || 0);
    const nicho = Number(document.getElementById("prf-cat-nicho").value || 0);
    const arr = Number(document.getElementById("prf-cat-arreglo").value || 0);

    const sumaCategorias = round2((ataud + sala + cafe + nicho + arr) * cant);
    document.getElementById("prf-valor-servicio").value = sumaCategorias.toFixed(2);
    calcularResumenFinanciero("prf");
}

function calcularResumenFinanciero(prefix) {
    const base = Math.max(0, Number(document.getElementById(`${prefix}-valor-servicio`).value || 0));
    const pct = Math.min(100, Math.max(0, Number(document.getElementById(`${prefix}-descuento-pct`).value || 0)));
    const cob = Math.max(0, Number(document.getElementById(`${prefix}-cobertura-seguro`).value || 0));

    const descMonto = round2(base * (pct / 100));
    const netoSinIva = round2(Math.max(0, base - descMonto - cob));

    const lblBase = document.getElementById(`${prefix}-calc-servicio`);
    const lblPct = document.getElementById(`${prefix}-calc-pct-lbl`);
    const lblDesc = document.getElementById(`${prefix}-calc-desc-monto`);
    const lblCob = document.getElementById(`${prefix}-calc-seguro`);
    const lblNeto = document.getElementById(`${prefix}-calc-neto`);

    if (lblBase) lblBase.textContent = money(base);
    if (lblPct) lblPct.textContent = `${pct.toFixed(1)}%`;
    if (lblDesc) lblDesc.textContent = `-${money(descMonto)}`;
    if (lblCob) lblCob.textContent = `-${money(cob)}`;

    if (prefix === "prf") {
        const ivaPct = Number(document.getElementById("prf-iva-pct")?.value ?? 15);
        const ivaEst = round2(netoSinIva * (ivaPct / 100));
        const totalEst = round2(netoSinIva + ivaEst);
        const lblIva = document.getElementById("prf-calc-iva");
        if (lblIva) lblIva.textContent = money(ivaEst);
        if (lblNeto) lblNeto.textContent = money(totalEst);
    } else if (lblNeto) {
        lblNeto.textContent = money(netoSinIva);
    }

    return { base, pct, descMonto, cob, netoSinIva };
}

function poblarSelectClientesProforma() {
    const sel = document.getElementById("prf-cliente-existente");
    if (!sel) return;
    const prev = sel.value;
    const clientes = getClientes();
    sel.innerHTML = `<option value="">-- Autocompletar desde cliente existente --</option>` +
        clientes.map((c) => `<option value="${c.id}">${escapeHtml(c.nombre)} (${escapeHtml(c.identificacion || "")})</option>`).join("");
    if (prev) sel.value = prev;
}

function autocompletarSolicitanteDesdeCliente(cliId) {
    if (!cliId) return;
    const c = getClientes().find((x) => x.id === cliId);
    if (!c) return;
    document.getElementById("prf-nombre").value = c.nombre || "";
    document.getElementById("prf-tipo-id").value = c.tipo_identificacion || "CEDULA";
    document.getElementById("prf-identificacion").value = c.identificacion || "";
    document.getElementById("prf-telefono").value = c.telefono || "";
    document.getElementById("prf-correo").value = c.correo || "";
    document.getElementById("prf-ubicacion").value = c.sector || c.direccion || "";
    document.getElementById("prf-nombre-seguro").value = c.convenio || "Particular";
}

function getLabelSelect(selectId) {
    const sel = document.getElementById(selectId);
    if (!sel) return "";
    const opt = sel.options[sel.selectedIndex];
    return opt?.dataset?.label || opt?.textContent || "";
}

function handleProformaSubmit(e) {
    e.preventDefault();
    const editId = document.getElementById("prf-edit-id").value.trim();
    const codigo = document.getElementById("prf-codigo").value.trim();
    const solicitante = document.getElementById("prf-nombre").value.trim();
    const tipo_identificacion = document.getElementById("prf-tipo-id").value;
    const identificacion = document.getElementById("prf-identificacion").value.trim();
    const telefono = document.getElementById("prf-telefono").value.trim();
    const correo = document.getElementById("prf-correo").value.trim();
    const parentesco = document.getElementById("prf-parentesco").value.trim();
    const fallecido = document.getElementById("prf-fallecido").value.trim();
    const ubicacion = document.getElementById("prf-ubicacion").value.trim();
    const validez_dias = Math.max(1, Number(document.getElementById("prf-validez-dias").value || 15));
    const modalidad = document.getElementById("prf-modalidad-plan").value;
    const cantidad = Math.max(1, Number(document.getElementById("prf-cantidad").value || 1));

    const cat_ataud_val = Number(document.getElementById("prf-cat-ataud").value || 0);
    const cat_sala_val = Number(document.getElementById("prf-cat-sala").value || 0);
    const cat_cafeteria_val = Number(document.getElementById("prf-cat-cafeteria").value || 0);
    const cat_nicho_val = Number(document.getElementById("prf-cat-nicho").value || 0);
    const cat_arreglo_val = Number(document.getElementById("prf-cat-arreglo").value || 0);

    const cat_ataud_lbl = getLabelSelect("prf-cat-ataud");
    const cat_sala_lbl = getLabelSelect("prf-cat-sala");
    const cat_cafeteria_lbl = getLabelSelect("prf-cat-cafeteria");
    const cat_nicho_lbl = getLabelSelect("prf-cat-nicho");
    const cat_arreglo_lbl = getLabelSelect("prf-cat-arreglo");

    const res = calcularResumenFinanciero("prf");
    const iva_pct = Number(document.getElementById("prf-iva-pct").value ?? 15);
    const iva_estimado = round2(res.netoSinIva * (iva_pct / 100));
    const total_estimado = round2(res.netoSinIva + iva_estimado);

    const payload = {
        codigo,
        solicitante,
        tipo_identificacion,
        identificacion,
        telefono,
        correo,
        parentesco,
        fallecido,
        ubicacion,
        validez_dias,
        modalidad,
        paquete_preset: document.getElementById("prf-paquete-preset").value,
        cantidad,
        cat_ataud_val,
        cat_sala_val,
        cat_cafeteria_val,
        cat_nicho_val,
        cat_arreglo_val,
        cat_ataud_lbl,
        cat_sala_lbl,
        cat_cafeteria_lbl,
        cat_nicho_lbl,
        cat_arreglo_lbl,
        valor_base: res.base,
        subtotal: res.base,
        descuento_pct: res.pct,
        descuento_monto: res.descMonto,
        nombre_seguro: document.getElementById("prf-nombre-seguro").value.trim() || "Particular",
        cobertura_seguro: res.cob,
        saldo_neto: res.netoSinIva,
        iva_pct,
        iva_estimado,
        total_estimado,
        estado: document.getElementById("prf-estado").value,
        forma_pago: document.getElementById("prf-forma-pago").value,
        condiciones: document.getElementById("prf-condiciones").value.trim(),
        notas: document.getElementById("prf-notas").value.trim()
    };

    const proformas = getProformas();
    if (editId) {
        const idx = proformas.findIndex((p) => p.id === editId);
        if (idx >= 0) {
            proformas[idx] = { ...proformas[idx], ...payload, updated_at: new Date().toISOString() };
            setProformas(proformas);
            registrarAuditoria("Modificación de proforma", `${codigo} — ${solicitante}`);
            showFeedback(`Proforma ${codigo} modificada.`, "info");
        }
    } else {
        proformas.unshift({
            id: uid("prf"),
            ...payload,
            fecha: new Date().toISOString()
        });
        setProformas(proformas);
        registrarAuditoria("Creación de proforma", `${codigo} — ${solicitante}`);
        showFeedback(`Proforma ${codigo} guardada.`, "info");
    }

    cancelarEdicionProforma();
    refreshAllData();
}

function cambiarEstadoProforma(prfId, nuevoEstado) {
    const proformas = getProformas();
    const idx = proformas.findIndex((p) => p.id === prfId);
    if (idx < 0) return;
    proformas[idx].estado = nuevoEstado;
    setProformas(proformas);
    registrarAuditoria("Estado de proforma", `${proformas[idx].codigo} -> ${nuevoEstado}`);
    refreshAllData();
}

function construirDesgloseProforma(p) {
    const lineas = [];
    if (Number(p.cat_ataud_val || 0) > 0) lineas.push(`${p.cat_ataud_lbl || "Cofre / Urna"} (${money(p.cat_ataud_val)})`);
    if (Number(p.cat_sala_val || 0) > 0) lineas.push(`${p.cat_sala_lbl || "Sala"} (${money(p.cat_sala_val)})`);
    if (Number(p.cat_cafeteria_val || 0) > 0) lineas.push(`${p.cat_cafeteria_lbl || "Cafetería"} (${money(p.cat_cafeteria_val)})`);
    if (Number(p.cat_nicho_val || 0) > 0) lineas.push(`${p.cat_nicho_lbl || "Destino"} (${money(p.cat_nicho_val)})`);
    if (Number(p.cat_arreglo_val || 0) > 0) lineas.push(`${p.cat_arreglo_lbl || "Arreglos"} (${money(p.cat_arreglo_val)})`);
    if (!lineas.length && p.notas) lineas.push(p.notas);
    return lineas.join(" • ") || "Servicio exequial cotizado";
}

function construirTextoProforma(p) {
    const org = currentOrg || {};
    const netoSinIva = round2(p.saldo_neto ?? p.total ?? 0);
    const ivaEst = round2(p.iva_estimado ?? (netoSinIva * ((p.iva_pct ?? 15) / 100)));
    const totalEst = round2(p.total_estimado ?? (netoSinIva + ivaEst));

    return [
        `${org.nombre_comercial || "NEXORA SUITE"} (RUC ${org.ruc || ""})`,
        `PROFORMA N.º: ${p.codigo} | Fecha: ${formatDateShort(p.fecha)} | Validez: ${p.validez_dias || 15} días`,
        `Solicitante: ${p.solicitante} (${p.tipo_identificacion || "ID"}: ${p.identificacion || "N/A"})`,
        `Teléfono: ${p.telefono || "N/A"} | Correo: ${p.correo || "N/A"} | Parentesco: ${p.parentesco || "N/A"}`,
        `Fallecido: ${p.fallecido || "Por asignar"} | Ubicación: ${p.ubicacion || "N/A"}`,
        `Modalidad: ${p.modalidad || "INHUMACION"} | Cant.: ${p.cantidad || 1}`,
        `Detalle: ${construirDesgloseProforma(p)}`,
        `Subtotal Base: ${money(p.valor_base ?? p.subtotal ?? 0)}`,
        `Descuento (${Number(p.descuento_pct || 0).toFixed(1)}%): -${money(p.descuento_monto || 0)}`,
        `Convenio (${p.nombre_seguro || "Particular"}): -${money(p.cobertura_seguro || 0)}`,
        `Subtotal Neto: ${money(netoSinIva)} | IVA (${p.iva_pct ?? 15}%): ${money(ivaEst)}`,
        `TOTAL ESTIMADO: ${money(totalEst)}`,
        `Forma de Pago: ${p.forma_pago || "Efectivo"}`,
        `Condiciones: ${p.condiciones || ""}`,
        p.notas ? `Observaciones: ${p.notas}` : ""
    ].filter(Boolean).join("\n");
}

function abrirModalEnvioProforma(prfId) {
    const p = getProformas().find((x) => x.id === prfId);
    if (!p) return;
    proformaModalContext = p;

    const netoSinIva = round2(p.saldo_neto ?? p.total ?? 0);
    const ivaEst = round2(p.iva_estimado ?? (netoSinIva * ((p.iva_pct ?? 15) / 100)));
    const totalEst = round2(p.total_estimado ?? (netoSinIva + ivaEst));

    document.getElementById("env-prf-titulo").textContent = `Proforma ${escapeHtml(p.codigo)}`;
    document.getElementById("env-prf-subtitulo").textContent =
        `Solicitante: ${p.solicitante} • Tel: ${p.telefono || "N/A"} • Total Estimado: ${money(totalEst)}`;
    document.getElementById("env-prf-correo-input").value = p.correo || "";
    document.getElementById("env-prf-texto").value = construirTextoProforma(p);

    const itemsHtml = [
        p.cat_ataud_val > 0 ? `<li>${escapeHtml(p.cat_ataud_lbl)} — ${money(p.cat_ataud_val)}</li>` : "",
        p.cat_sala_val > 0 ? `<li>${escapeHtml(p.cat_sala_lbl)} — ${money(p.cat_sala_val)}</li>` : "",
        p.cat_cafeteria_val > 0 ? `<li>${escapeHtml(p.cat_cafeteria_lbl)} — ${money(p.cat_cafeteria_val)}</li>` : "",
        p.cat_nicho_val > 0 ? `<li>${escapeHtml(p.cat_nicho_lbl)} — ${money(p.cat_nicho_val)}</li>` : "",
        p.cat_arreglo_val > 0 ? `<li>${escapeHtml(p.cat_arreglo_lbl)} — ${money(p.cat_arreglo_val)}</li>` : "",
        p.notas ? `<li><em>Detalle adicional:</em> ${escapeHtml(p.notas)}</li>` : ""
    ].filter(Boolean).join("") || "<li>Servicio exequial según cotización</li>";

    document.getElementById("env-prf-vista-previa").innerHTML = `
        <div class="prf-doc-header">
            <h4>${escapeHtml(currentOrg?.nombre_comercial || "NEXORA SUITE")} — Proforma ${escapeHtml(p.codigo)}</h4>
            <div class="prf-meta-grid">
                <div><strong>Fecha:</strong> ${formatDateShort(p.fecha)}</div>
                <div><strong>Validez:</strong> ${p.validez_dias || 15} días</div>
                <div><strong>Solicitante:</strong> ${escapeHtml(p.solicitante)}</div>
                <div><strong>Identificación:</strong> ${escapeHtml(p.tipo_identificacion || "ID")}: ${escapeHtml(p.identificacion || "N/A")}</div>
                <div><strong>Teléfono:</strong> ${escapeHtml(p.telefono || "N/A")}</div>
                <div><strong>Correo:</strong> ${escapeHtml(p.correo || "N/A")}</div>
                <div><strong>Parentesco:</strong> ${escapeHtml(p.parentesco || "N/A")}</div>
                <div><strong>Fallecido:</strong> ${escapeHtml(p.fallecido || "Por asignar")}</div>
                <div><strong>Ubicación:</strong> ${escapeHtml(p.ubicacion || "N/A")}</div>
                <div><strong>Modalidad:</strong> ${escapeHtml(p.modalidad || "INHUMACION")}</div>
                <div><strong>Convenio:</strong> ${escapeHtml(p.nombre_seguro || "Particular")}</div>
                <div><strong>Forma de Pago:</strong> ${escapeHtml(p.forma_pago || "Efectivo")}</div>
            </div>
        </div>
        <div class="prf-sec">
            <h5>Componentes Cotizados</h5>
            <ul>${itemsHtml}</ul>
        </div>
        <div class="prf-totales-box">
            <div>Subtotal Base: <strong>${money(p.valor_base ?? p.subtotal ?? 0)}</strong></div>
            <div>Descuento (${Number(p.descuento_pct || 0).toFixed(1)}%): <strong>-${money(p.descuento_monto || 0)}</strong></div>
            <div>Cobertura / Convenio: <strong>-${money(p.cobertura_seguro || 0)}</strong></div>
            <div>Subtotal Neto: <strong>${money(netoSinIva)}</strong></div>
            <div>IVA (${p.iva_pct ?? 15}%): <strong>${money(ivaEst)}</strong></div>
            <div class="prf-total-final">Total Estimado: <strong>${money(totalEst)}</strong></div>
        </div>
        <div class="prf-firma">
            <strong>Condiciones:</strong> ${escapeHtml(p.condiciones || "")}
        </div>
    `;

    document.getElementById("enviar-proforma-modal").classList.remove("hidden");
}

function cerrarModalEnvioProforma() {
    document.getElementById("enviar-proforma-modal").classList.add("hidden");
    proformaModalContext = null;
}

function enviarProformaPorWhatsApp() {
    if (!proformaModalContext) return;
    const texto = document.getElementById("env-prf-texto").value;
    const telRaw = String(proformaModalContext.telefono || "").replace(/\D/g, "");
    let fono = telRaw;
    if (fono.startsWith("0") && fono.length === 10) {
        fono = "593" + fono.slice(1);
    }
    const url = fono
        ? `https://wa.me/${fono}?text=${encodeURIComponent(texto)}`
        : `https://wa.me/?text=${encodeURIComponent(texto)}`;
    window.open(url, "_blank", "noopener,noreferrer");
}

function enviarProformaPorCorreo() {
    if (!proformaModalContext) return;
    const correo = document.getElementById("env-prf-correo-input").value.trim();
    const texto = document.getElementById("env-prf-texto").value;
    const subject = encodeURIComponent(`Proforma ${proformaModalContext.codigo} — ${currentOrg?.nombre_comercial || "Nexora Suite"}`);
    const body = encodeURIComponent(texto);
    window.location.href = `mailto:${encodeURIComponent(correo)}?subject=${subject}&body=${body}`;
}

function copiarTextoProformaModal() {
    const texto = document.getElementById("env-prf-texto").value;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(texto).then(() => showFeedback("Texto de proforma copiado.", "info"));
    }
}

function imprimirProformaModal() {
    const html = document.getElementById("env-prf-vista-previa").innerHTML;
    const w = window.open("", "_blank", "width=820,height=640");
    if (!w) return;
    w.document.write(`<html><head><title>Proforma</title><style>body{font-family:Arial,sans-serif;padding:24px;}h4{margin-bottom:8px;}ul{margin-left:18px;}</style></head><body>${html}</body></html>`);
    w.document.close();
    w.print();
}

function renderProformas() {
    const proformas = getProformas();
    const tbody = document.getElementById("tbody-proformas");
    if (!tbody) return;

    if (!proformas.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="muted-text">No hay proformas registradas.</td></tr>`;
        return;
    }

    tbody.innerHTML = proformas.map((p) => {
        const estado = p.estado || "COTIZACION_EMITIDA";
        let badge = "badge-info";
        let label = "Cotización Emitida";
        if (estado === "EN_SEGUIMIENTO") {
            badge = "badge-warning";
            label = "En Seguimiento";
        } else if (estado === "TRATO_CERRADO") {
            badge = "badge-success";
            label = "Trato Cerrado";
        } else if (estado === "NO_ACEPTA") {
            badge = "badge-danger";
            label = "No Acepta";
        }

        const netoSinIva = round2(p.saldo_neto ?? p.total ?? 0);
        const ivaEst = round2(p.iva_estimado ?? (netoSinIva * ((p.iva_pct ?? 15) / 100)));
        const totalEst = round2(p.total_estimado ?? (netoSinIva + ivaEst));

        return `
            <tr>
                <td>
                    <strong>${escapeHtml(p.codigo)}</strong><br>
                    <small class="muted-text">${formatDateShort(p.fecha)}</small>
                </td>
                <td>
                    <strong>${escapeHtml(p.solicitante)}</strong><br>
                    <small class="muted-text">${escapeHtml(p.telefono || "")} ${p.correo ? `• ${escapeHtml(p.correo)}` : ""}</small><br>
                    <small class="muted-text">${p.fallecido ? `Fallecido: ${escapeHtml(p.fallecido)}` : ""}</small>
                </td>
                <td>
                    <strong>${escapeHtml(p.modalidad || "INHUMACION")}</strong> (${escapeHtml(p.nombre_seguro || "Particular")})<br>
                    <small class="muted-text">${escapeHtml(construirDesgloseProforma(p))}</small>
                </td>
                <td>
                    <strong>${money(totalEst)}</strong><br>
                    <small class="muted-text">Subt: ${money(netoSinIva)} + IVA: ${money(ivaEst)}</small>
                </td>
                <td><span class="badge ${badge}">${label}</span></td>
                <td>
                    <div class="btn-group">
                        <button type="button" class="btn btn-sm btn-outline" onclick="modificarProforma('${p.id}')">Modificar</button>
                        <button type="button" class="btn btn-sm btn-outline" onclick="abrirModalEnvioProforma('${p.id}')">Ver / Enviar</button>
                        <button type="button" class="btn btn-sm btn-primary" onclick="facturarDesdeProforma('${p.id}')">Facturar</button>
                        ${estado !== "TRATO_CERRADO"
                            ? `<button type="button" class="btn btn-sm btn-secondary" onclick="cambiarEstadoProforma('${p.id}', 'TRATO_CERRADO')">Cerrar</button>`
                            : ""}
                    </div>
                </td>
            </tr>
        `;
    }).join("");
}

/* ============================================================================
   OPERACIÓN EXEQUIAL Y OBITUARIO QR
   ============================================================================ */
function poblarSelectsOperacion() {
    const clientes = getClientes();
    const salas = getSalas();
    const productos = getProductos();

    const selCli = document.getElementById("srv-cliente");
    if (selCli) {
        const prev = selCli.value;
        selCli.innerHTML = `<option value="">-- Seleccione cliente --</option>` +
            clientes.map((c) => `<option value="${c.id}">${escapeHtml(c.nombre)} (${escapeHtml(c.identificacion || "")})</option>`).join("");
        if (prev) selCli.value = prev;
    }

    const selSala = document.getElementById("srv-sala");
    if (selSala) {
        const prev = selSala.value;
        selSala.innerHTML = `<option value="">-- Sin sala asignada --</option>` +
            salas.map((s) => `<option value="${s.id}">${escapeHtml(s.nombre)} (${escapeHtml(s.estado || "DISPONIBLE")})</option>`).join("");
        if (prev) selSala.value = prev;
    }

    const selAtaud = document.getElementById("srv-ataud");
    if (selAtaud) {
        const prev = selAtaud.value;
        const cofres = productos.filter((p) => ["ATAUD", "URNA"].includes(String(p.categoria || "").toUpperCase()));
        const lista = cofres.length ? cofres : productos;
        selAtaud.innerHTML = `<option value="">-- Sin cofre / urna asignado --</option>` +
            lista.map((p) => `<option value="${p.id}">${escapeHtml(p.nombre)} (${money(p.precio_unitario)})</option>`).join("");
        if (prev) selAtaud.value = prev;
    }
}

function autocompletarServicioDesdeCliente(cliId) {
    const c = getClientes().find((x) => x.id === cliId);
    if (!c) return;
    if (!document.getElementById("srv-nombre-seguro").value) {
        document.getElementById("srv-nombre-seguro").value = c.convenio || "Particular";
    }
}

function handleServicioSubmit(e) {
    e.preventDefault();
    const editId = document.getElementById("srv-edit-id").value.trim();
    const codigo = document.getElementById("srv-codigo").value.trim();
    const cliente_id = document.getElementById("srv-cliente").value;
    const clienteObj = getClientes().find((c) => c.id === cliente_id);
    const cliente_nombre = clienteObj ? clienteObj.nombre : "Cliente";

    const fallecido = document.getElementById("srv-fallecido").value.trim();
    const fecha_fallecimiento = document.getElementById("srv-fecha-fall").value;
    const tipo = document.getElementById("srv-tipo").value;
    const estado = document.getElementById("srv-estado").value;
    const sala_id = document.getElementById("srv-sala").value;
    const ataud_id = document.getElementById("srv-ataud").value;
    const camposanto = document.getElementById("srv-camposanto").value.trim();
    const nombre_seguro = document.getElementById("srv-nombre-seguro").value.trim() || "Particular";
    const casa_salud = document.getElementById("srv-casa-salud").value.trim();
    const gestor = document.getElementById("srv-gestor").value.trim();
    const tramites_resumen = document.getElementById("srv-tramites-resumen").value.trim();
    const epitafio = document.getElementById("srv-epitafio").value.trim();

    const fin = calcularResumenFinanciero("srv");
    const documentos = {
        ced_fall: document.getElementById("doc-ced-fall").checked,
        cert_def: document.getElementById("doc-cert-def").checked,
        aut_inh: document.getElementById("doc-aut-inh").checked,
        ced_fam: document.getElementById("doc-ced-fam").checked,
        ord_tras: document.getElementById("doc-ord-tras").checked
    };

    const payload = {
        codigo,
        cliente_id,
        cliente_nombre,
        fallecido,
        fecha_fallecimiento,
        tipo,
        estado,
        sala_id,
        ataud_id,
        camposanto,
        nombre_seguro,
        casa_salud,
        gestor,
        tramites_resumen,
        epitafio,
        valor_servicio: fin.base,
        descuento_pct: fin.pct,
        cobertura_seguro: fin.cob,
        saldo_neto: fin.netoSinIva,
        documentos
    };

    const servicios = getServicios();
    if (editId) {
        const idx = servicios.findIndex((s) => s.id === editId);
        if (idx >= 0) {
            servicios[idx] = { ...servicios[idx], ...payload, updated_at: new Date().toISOString() };
            setServicios(servicios);
            registrarAuditoria("Modificación de expediente", `${codigo} — ${fallecido}`);
            showFeedback(`Expediente ${codigo} modificado.`, "info");
        }
    } else {
        servicios.unshift({
            id: uid("srv"),
            ...payload,
            created_at: new Date().toISOString()
        });
        setServicios(servicios);
        registrarAuditoria("Creación de expediente", `${codigo} — ${fallecido}`);
        showFeedback(`Expediente ${codigo} guardado.`, "info");
    }

    if (sala_id) {
        const salas = getSalas();
        const sIdx = salas.findIndex((s) => s.id === sala_id);
        if (sIdx >= 0) {
            if (estado === "EN_VELACION") salas[sIdx].estado = "OCUPADA";
            else if (estado === "FINALIZADO") salas[sIdx].estado = "DESINFECCION";
            setSalas(salas);
        }
    }

    cancelarEdicionServicio();
    refreshAllData();
}

function avanzarEtapaServicio(srvId) {
    const orden = [
        "CONTRATO_Y_COBRO",
        "TRAMITES_Y_ESTETICA",
        "EN_VELACION",
        "SEPULTURA_Y_RECOJO",
        "FINALIZADO"
    ];
    const servicios = getServicios();
    const idx = servicios.findIndex((s) => s.id === srvId);
    if (idx < 0) return;

    const actualIdx = orden.indexOf(servicios[idx].estado);
    const siguiente = orden[Math.min(orden.length - 1, actualIdx + 1)];
    servicios[idx].estado = siguiente;
    setServicios(servicios);

    if (servicios[idx].sala_id) {
        const salas = getSalas();
        const salaIdx = salas.findIndex((s) => s.id === servicios[idx].sala_id);
        if (salaIdx >= 0) {
            if (siguiente === "EN_VELACION") salas[salaIdx].estado = "OCUPADA";
            else if (siguiente === "FINALIZADO") salas[salaIdx].estado = "DESINFECCION";
            setSalas(salas);
        }
    }

    registrarAuditoria("Avance de etapa de servicio", `${servicios[idx].codigo} -> ${siguiente}`);
    refreshAllData();
}

function abrirObituarioQR(srvId) {
    const s = getServicios().find((x) => x.id === srvId);
    if (!s) return;
    const sala = getSalas().find((x) => x.id === s.sala_id);
    const org = currentOrg || {};

    const basePath = window.location.href.replace(/[^/]*$/, "");
    const url = `${basePath}obituario.html?exp=${safeUrlParam(s.codigo)}&fallecido=${safeUrlParam(s.fallecido)}&sala=${safeUrlParam(sala ? sala.nombre : "Por asignar")}&destino=${safeUrlParam(s.camposanto || "")}&fecha=${safeUrlParam(s.fecha_fallecimiento || "")}&epitafio=${safeUrlParam(s.epitafio || "")}&empresa=${safeUrlParam(org.nombre_comercial || "Nexora Suite")}`;

    document.getElementById("qr-title").textContent = `Obituario: ${s.fallecido}`;
    document.getElementById("qr-sala-info").textContent =
        `Expediente ${s.codigo} • Sala: ${sala ? sala.nombre : "Por asignar"}`;
    document.getElementById("qr-url-text").textContent = url;
    document.getElementById("qr-open-link").href = url;

    const box = document.getElementById("qrcode-container");
    box.innerHTML = "";
    if (window.QRCode) {
        new window.QRCode(box, {
            text: url,
            width: 180,
            height: 180
        });
    }

    document.getElementById("qr-modal").classList.remove("hidden");
}

function copiarEnlaceQR() {
    const txt = document.getElementById("qr-url-text")?.textContent || "";
    if (!txt) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => showFeedback("Enlace de obituario copiado.", "info"));
    }
}

function renderServicios() {
    const servicios = getServicios();
    const salas = getSalas();
    const productos = getProductos();
    const tbody = document.getElementById("tbody-servicios");
    if (!tbody) return;

    const etapaLabels = {
        CONTRATO_Y_COBRO: "1. Contrato y Cobro",
        TRAMITES_Y_ESTETICA: "2. Trámites y Estética",
        EN_VELACION: "3. En Velación",
        SEPULTURA_Y_RECOJO: "4. Destino y Entrega",
        FINALIZADO: "5. Finalizado / Desinfección"
    };

    if (!servicios.length) {
        tbody.innerHTML = `<tr><td colspan="5" class="muted-text">No hay expedientes exequiales registrados.</td></tr>`;
    } else {
        tbody.innerHTML = servicios.map((s) => {
            const sala = salas.find((x) => x.id === s.sala_id);
            const ataud = productos.find((x) => x.id === s.ataud_id);
            const docs = s.documentos || {};
            const docsCount = ["ced_fall", "cert_def", "aut_inh", "ced_fam", "ord_tras"].filter((k) => Boolean(docs[k])).length;

            const badgeClass = s.estado === "FINALIZADO"
                ? "badge-neutral"
                : s.estado === "EN_VELACION"
                    ? "badge-success"
                    : "badge-info";

            return `
                <tr>
                    <td>
                        <strong>${escapeHtml(s.codigo)}</strong><br>
                        <span class="badge ${badgeClass}">${escapeHtml(etapaLabels[s.estado] || s.estado)}</span><br>
                        <small class="muted-text">${formatDateShort(s.fecha_fallecimiento)}</small>
                    </td>
                    <td>
                        <strong>${escapeHtml(s.fallecido)}</strong><br>
                        <small class="muted-text">Resp.: ${escapeHtml(s.cliente_nombre || "")}</small><br>
                        <small class="muted-text">Sala: ${escapeHtml(sala ? sala.nombre : "Sin sala")} • Cofre: ${escapeHtml(ataud ? ataud.nombre : "N/A")}</small><br>
                        <small class="muted-text">Destino: ${escapeHtml(s.camposanto || "Por definir")}</small>
                    </td>
                    <td>
                        <strong>${money(s.saldo_neto)}</strong><br>
                        <small class="muted-text">${escapeHtml(s.nombre_seguro || "Particular")} (Cob.: ${money(s.cobertura_seguro || 0)})</small>
                    </td>
                    <td>
                        <strong>${docsCount}/5 documentos</strong><br>
                        <small class="muted-text">${escapeHtml(s.tramites_resumen || s.tipo || "")}</small>
                    </td>
                    <td>
                        <div class="btn-group">
                            <button type="button" class="btn btn-sm btn-outline" onclick="modificarServicio('${s.id}')">Modificar</button>
                            ${s.estado !== "FINALIZADO"
                                ? `<button type="button" class="btn btn-sm btn-outline" onclick="avanzarEtapaServicio('${s.id}')">Siguiente Etapa</button>`
                                : ""}
                            <button type="button" class="btn btn-sm btn-primary" onclick="abrirObituarioQR('${s.id}')">QR Obituario</button>
                        </div>
                    </td>
                </tr>
            `;
        }).join("");
    }

    const tbodyResumen = document.getElementById("tbody-resumen-salas");
    if (tbodyResumen) {
        const enCurso = servicios.filter((s) => s.estado !== "FINALIZADO");
        if (!enCurso.length) {
            tbodyResumen.innerHTML = `<tr><td colspan="3" class="muted-text">No hay servicios en curso.</td></tr>`;
        } else {
            tbodyResumen.innerHTML = enCurso.map((s) => {
                const sala = salas.find((x) => x.id === s.sala_id);
                return `
                    <tr>
                        <td>${escapeHtml(sala ? sala.nombre : "Sin sala")}</td>
                        <td><strong>${escapeHtml(s.fallecido)}</strong></td>
                        <td><span class="badge badge-info">${escapeHtml(etapaLabels[s.estado] || s.estado)}</span></td>
                    </tr>
                `;
            }).join("");
        }
    }
}

/* ============================================================================
   CLIENTES, FACTURACIÓN REAL, INGRESOS, GASTOS, GANANCIAS E INVENTARIO
   ============================================================================ */
function actualizarReglaIdentificacionCliente() {
    const tipo = document.getElementById("cli-tipo-id")?.value || "CEDULA";
    const lbl = document.getElementById("lbl-cli-identificacion");
    const inp = document.getElementById("cli-identificacion");
    if (!lbl || !inp) return;

    if (tipo === "RUC") {
        lbl.textContent = "Número de RUC (13 dígitos) *";
        inp.maxLength = 13;
        inp.placeholder = "Ej. 1790000000001";
    } else if (tipo === "PASAPORTE") {
        lbl.textContent = "Número de Pasaporte *";
        inp.maxLength = 20;
        inp.placeholder = "Ej. AB123456";
    } else {
        lbl.textContent = "Número de Cédula (10 dígitos) *";
        inp.maxLength = 10;
        inp.placeholder = "Ej. 1712345678";
    }
}

function handleClienteSubmit(e) {
    e.preventDefault();
    const editId = document.getElementById("cli-edit-id").value.trim();
    const tipo_identificacion = document.getElementById("cli-tipo-id").value;
    const identificacion = document.getElementById("cli-identificacion").value.trim();
    const nombre = document.getElementById("cli-nombre").value.trim();
    const telefono = document.getElementById("cli-telefono").value.trim();
    const correo = document.getElementById("cli-correo").value.trim();
    const convenio = document.getElementById("cli-convenio").value;
    const sector = document.getElementById("cli-sector").value.trim();
    const direccion = document.getElementById("cli-direccion").value.trim();

    if (tipo_identificacion === "CEDULA" && !/^\d{10}$/.test(identificacion)) {
        showFeedback("La cédula debe tener 10 dígitos numéricos.", "error");
        return;
    }
    if (tipo_identificacion === "RUC" && !/^\d{13}$/.test(identificacion)) {
        showFeedback("El RUC debe tener 13 dígitos numéricos.", "error");
        return;
    }

    const payload = {
        tipo_identificacion,
        identificacion,
        nombre,
        telefono,
        correo,
        convenio,
        sector,
        direccion
    };

    const clientes = getClientes();
    if (editId) {
        const idx = clientes.findIndex((c) => c.id === editId);
        if (idx >= 0) {
            clientes[idx] = { ...clientes[idx], ...payload, updated_at: new Date().toISOString() };
            setClientes(clientes);
            registrarAuditoria("Modificación de cliente", `${nombre} (${identificacion})`);
            showFeedback(`Cliente "${nombre}" modificado.`, "info");
        }
    } else {
        clientes.unshift({
            id: uid("cli"),
            ...payload,
            created_at: new Date().toISOString()
        });
        setClientes(clientes);
        registrarAuditoria("Registro de cliente", `${nombre} (${identificacion})`);
        showFeedback(`Cliente "${nombre}" registrado.`, "info");
    }

    cancelarEdicionCliente();
    refreshAllData();
}

function renderClientes() {
    const clientes = getClientes();
    const tbody = document.getElementById("tbody-clientes");
    if (!tbody) return;

    if (!clientes.length) {
        tbody.innerHTML = `<tr><td colspan="5" class="muted-text">No hay clientes registrados.</td></tr>`;
        return;
    }

    tbody.innerHTML = clientes.map((c) => `
        <tr>
            <td>
                <strong>${escapeHtml(c.identificacion || "")}</strong><br>
                <small class="muted-text">${escapeHtml(c.tipo_identificacion || "CEDULA")}</small>
            </td>
            <td>
                <strong>${escapeHtml(c.nombre)}</strong><br>
                <span class="badge badge-neutral">${escapeHtml(c.convenio || "Particular")}</span>
            </td>
            <td>
                ${escapeHtml(c.telefono || "")}<br>
                <small class="muted-text">${escapeHtml(c.sector || "")} ${c.direccion ? `• ${escapeHtml(c.direccion)}` : ""}</small>
            </td>
            <td>${escapeHtml(c.correo || "")}</td>
            <td>
                <div class="btn-group">
                    <button type="button" class="btn btn-sm btn-outline" onclick="modificarCliente('${c.id}')">Modificar</button>
                    <button type="button" class="btn btn-sm btn-primary" onclick="prepararNuevaFactura('${c.id}')">Facturar</button>
                </div>
            </td>
        </tr>
    `).join("");
}

function irAEmitirFacturaEnClientes() {
    switchTab("tab-finanzas");
    switchSubView("tab-finanzas", "fin-clientes");
    prepararNuevaFactura();
}

function actualizarVistaPreviaClienteFactura() {
    const cliId = document.getElementById("fac-cliente")?.value;
    const banner = document.getElementById("fac-datos-cliente-preview");
    if (!banner) return;
    const c = getClientes().find((x) => x.id === cliId);
    if (!c) {
        banner.classList.add("hidden");
        banner.innerHTML = "";
        return;
    }
    banner.classList.remove("hidden");
    banner.innerHTML = `
        <strong>Datos del Cliente:</strong> ${escapeHtml(c.nombre)} •
        <strong>ID:</strong> ${escapeHtml(c.identificacion || "N/A")} (${escapeHtml(c.tipo_identificacion || "CEDULA")}) •
        <strong>Tel:</strong> ${escapeHtml(c.telefono || "N/A")} •
        <strong>Correo:</strong> ${escapeHtml(c.correo || "N/A")} •
        <strong>Dirección:</strong> ${escapeHtml(c.direccion || c.sector || "N/A")}
    `;
}

function prepararNuevaFactura(clienteIdPreseleccionado = "") {
    switchTab("tab-finanzas");
    switchSubView("tab-finanzas", "fin-clientes");
    poblarSelectsFacturacion();
    invoiceDraftItems = [];
    document.getElementById("fac-proforma-ref").value = "";
    document.getElementById("fac-total-objetivo").value = "";
    document.getElementById("fac-observaciones").value = "";
    if (clienteIdPreseleccionado) {
        document.getElementById("fac-cliente").value = clienteIdPreseleccionado;
    }
    actualizarVistaPreviaClienteFactura();
    renderItemsFactura();
    toggleFormPanel("panel-facturar-cliente", true);
}

function poblarSelectsFacturacion() {
    const clientes = getClientes();
    const proformas = getProformas();
    const productos = getProductos();

    const selCli = document.getElementById("fac-cliente");
    if (selCli) {
        const prev = selCli.value;
        selCli.innerHTML = `<option value="">-- Seleccione cliente --</option>` +
            clientes.map((c) => `<option value="${c.id}">${escapeHtml(c.nombre)} (${escapeHtml(c.identificacion || "")})</option>`).join("");
        if (prev) selCli.value = prev;
    }

    const selPrf = document.getElementById("fac-proforma-ref");
    if (selPrf) {
        const prev = selPrf.value;
        selPrf.innerHTML = `<option value="">-- Sin proforma vinculada --</option>` +
            proformas.map((p) => {
                const tot = round2(p.total_estimado ?? (round2(p.saldo_neto ?? p.total ?? 0) * 1.15));
                return `<option value="${p.id}">${escapeHtml(p.codigo)} — ${escapeHtml(p.solicitante)} (${money(tot)})</option>`;
            }).join("");
        if (prev) selPrf.value = prev;
    }

    const selProd = document.getElementById("fac-select-prod");
    if (selProd) {
        const prev = selProd.value;
        selProd.innerHTML = `<option value="">-- Seleccione ítem del tarifario --</option>` +
            productos.map((p) => `<option value="${p.id}">${escapeHtml(p.codigo)} — ${escapeHtml(p.nombre)} (${money(p.precio_unitario)} / IVA ${p.iva_porcentaje ?? 15}%)</option>`).join("");
        if (prev) selProd.value = prev;
    }
}

function cargarProformaEnFactura(prfId) {
    if (!prfId) return;
    const p = getProformas().find((x) => x.id === prfId);
    if (!p) return;

    const clientes = getClientes();
    let cliMatch = clientes.find((c) =>
        (p.identificacion && c.identificacion === p.identificacion) ||
        (c.nombre && c.nombre.toLowerCase() === String(p.solicitante || "").toLowerCase())
    );

    if (!cliMatch && p.solicitante) {
        cliMatch = {
            id: uid("cli"),
            tipo_identificacion: p.tipo_identificacion || "CEDULA",
            identificacion: p.identificacion || "9999999999",
            nombre: p.solicitante,
            telefono: p.telefono || "",
            correo: p.correo || "",
            convenio: p.nombre_seguro || "Particular",
            sector: p.ubicacion || "Quito",
            direccion: p.ubicacion || "Quito",
            created_at: new Date().toISOString()
        };
        clientes.unshift(cliMatch);
        setClientes(clientes);
        poblarSelectsFacturacion();
    }

    if (cliMatch) {
        document.getElementById("fac-cliente").value = cliMatch.id;
        actualizarVistaPreviaClienteFactura();
    }

    if (p.forma_pago) {
        document.getElementById("fac-forma-pago").value = p.forma_pago;
    }

    const ivaPct = Number(p.iva_pct ?? 15);
    const netoSinIva = round2(p.saldo_neto ?? p.total ?? 0);
    const totalProforma = round2(p.total_estimado ?? round2(netoSinIva * (1 + ivaPct / 100)));

    const detalleDesglosado = construirDesgloseProforma(p);
    const descCompleta = `${p.codigo}: ${detalleDesglosado}` +
        (p.fallecido ? ` | Fallecido: ${p.fallecido}` : "") +
        (p.parentesco ? ` | Parentesco: ${p.parentesco}` : "");

    invoiceDraftItems = [{
        producto_id: null,
        codigo: p.codigo,
        descripcion: descCompleta,
        cantidad: Math.max(1, Number(p.cantidad || 1)),
        precio_unitario: netoSinIva,
        iva_porcentaje: ivaPct
    }];

    document.getElementById("fac-total-objetivo").value = totalProforma.toFixed(2);
    const obsPartes = [
        p.modalidad ? `Modalidad: ${p.modalidad}` : "",
        p.nombre_seguro ? `Convenio: ${p.nombre_seguro}` : "",
        p.condiciones || "",
        p.notas || ""
    ].filter(Boolean);
    document.getElementById("fac-observaciones").value = obsPartes.join(" • ");

    renderItemsFactura();
}

function facturarDesdeProforma(prfId) {
    switchTab("tab-finanzas");
    switchSubView("tab-finanzas", "fin-clientes");
    prepararNuevaFactura();
    document.getElementById("fac-proforma-ref").value = prfId;
    cargarProformaEnFactura(prfId);
}

function agregarItemFactura() {
    const prodId = document.getElementById("fac-select-prod").value;
    const cant = Math.max(1, Number(document.getElementById("fac-item-cant").value || 1));
    if (!prodId) return;

    const prod = getProductos().find((x) => x.id === prodId);
    if (!prod) return;

    invoiceDraftItems.push({
        producto_id: prod.id,
        codigo: prod.codigo,
        descripcion: prod.nombre,
        cantidad: cant,
        precio_unitario: round2(prod.precio_unitario),
        iva_porcentaje: Number(prod.iva_porcentaje ?? 15)
    });
    document.getElementById("fac-total-objetivo").value = "";
    renderItemsFactura();
}

function agregarDetallePersonalizadoFactura() {
    const desc = document.getElementById("fac-custom-desc").value.trim();
    const precio = Number(document.getElementById("fac-custom-precio").value || 0);
    const cant = Math.max(1, Number(document.getElementById("fac-item-cant").value || 1));
    const ivaPct = Number(document.getElementById("fac-custom-iva").value ?? 15);

    if (!desc || precio <= 0) {
        showFeedback("Ingrese una descripción y un valor mayor a $0.00 para agregar el detalle.", "warning");
        return;
    }

    invoiceDraftItems.push({
        producto_id: null,
        codigo: "DET",
        descripcion: desc,
        cantidad: cant,
        precio_unitario: round2(precio),
        iva_porcentaje: ivaPct
    });

    document.getElementById("fac-custom-desc").value = "";
    document.getElementById("fac-custom-precio").value = "";
    document.getElementById("fac-total-objetivo").value = "";
    renderItemsFactura();
}

function eliminarItemFactura(idx) {
    invoiceDraftItems.splice(idx, 1);
    renderItemsFactura();
}

function calcularTotalesFacturaActual() {
    let baseGravada = 0;
    let baseCero = 0;
    let ivaItems = 0;

    invoiceDraftItems.forEach((it) => {
        const sub = round2(Number(it.cantidad || 1) * Number(it.precio_unitario || 0));
        const pct = Number(it.iva_porcentaje ?? 15);
        if (pct > 0) {
            baseGravada = round2(baseGravada + sub);
            ivaItems = round2(ivaItems + round2(sub * (pct / 100)));
        } else {
            baseCero = round2(baseCero + sub);
        }
    });

    let subtotal = round2(baseGravada + baseCero);
    let iva = round2(ivaItems);
    let total = round2(subtotal + iva);

    const objetivoRaw = document.getElementById("fac-total-objetivo")?.value;
    const totalObjetivo = objetivoRaw !== "" && objetivoRaw !== null ? Number(objetivoRaw) : NaN;

    if (Number.isFinite(totalObjetivo) && totalObjetivo > 0) {
        const totalReal = round2(totalObjetivo);
        const ivaPctRef = invoiceDraftItems.length
            ? (Number(invoiceDraftItems[0].iva_porcentaje ?? 15) / 100)
            : 0.15;

        if (ivaPctRef > 0) {
            subtotal = round2(totalReal / (1 + ivaPctRef));
            iva = round2(totalReal - subtotal);
            baseGravada = subtotal;
            baseCero = 0;
        } else {
            subtotal = totalReal;
            iva = 0;
            baseGravada = 0;
            baseCero = totalReal;
        }
        total = totalReal;
    }

    return {
        subtotal_15: baseGravada,
        subtotal_0: baseCero,
        subtotal,
        iva,
        total
    };
}

function recalcularTotalesFactura() {
    const t = calcularTotalesFacturaActual();
    document.getElementById("fac-sub-15").textContent = money(t.subtotal);
    document.getElementById("fac-sub-0").textContent = money(t.subtotal_0);
    document.getElementById("fac-iva-val").textContent = money(t.iva);
    document.getElementById("fac-total").textContent = money(t.total);
}

function renderItemsFactura() {
    const tbody = document.getElementById("tbody-fac-items");
    if (!tbody) return;

    if (!invoiceDraftItems.length) {
        tbody.innerHTML = `<tr><td colspan="7" class="muted-text">Seleccione una proforma, agregue un ítem del tarifario o añada un detalle personalizado.</td></tr>`;
        recalcularTotalesFactura();
        return;
    }

    tbody.innerHTML = invoiceDraftItems.map((it, idx) => {
        const sub = round2(Number(it.cantidad || 1) * Number(it.precio_unitario || 0));
        return `
            <tr>
                <td>${escapeHtml(it.codigo || "ITEM")}</td>
                <td>${escapeHtml(it.descripcion)}</td>
                <td>${Number(it.cantidad || 1)}</td>
                <td>${money(it.precio_unitario)}</td>
                <td>${Number(it.iva_porcentaje ?? 15)}%</td>
                <td><strong>${money(sub)}</strong></td>
                <td><button type="button" class="btn btn-sm btn-outline" onclick="eliminarItemFactura(${idx})">Quitar</button></td>
            </tr>
        `;
    }).join("");

    recalcularTotalesFactura();
}

function generarClaveAccesoLocal(sri, fechaObj, numeroFactura) {
    const dd = String(fechaObj.getDate()).padStart(2, "0");
    const mm = String(fechaObj.getMonth() + 1).padStart(2, "0");
    const yyyy = String(fechaObj.getFullYear());
    const ruc = String(currentOrg?.ruc || "1790050912001").padEnd(13, "0").slice(0, 13);
    const amb = String(sri.ambiente || "1");
    const serie = `${String(sri.establecimiento || "001").padStart(3, "0")}${String(sri.punto_emision || "001").padStart(3, "0")}`;
    const sec = String(numeroFactura.split("-").pop() || "1").padStart(9, "0").slice(-9);
    const base49 = `${dd}${mm}${yyyy}01${ruc}${amb}${serie}${sec}123456781`;
    return base49.replace(/\D/g, "").slice(0, 49).padEnd(49, "0");
}

function handleFacturaSubmit(e) {
    e.preventDefault();
    const cliId = document.getElementById("fac-cliente").value;
    const cliente = getClientes().find((c) => c.id === cliId);
    if (!cliente) {
        showFeedback("Seleccione un cliente para emitir la factura.", "error");
        return;
    }

    const totales = calcularTotalesFacturaActual();
    if (!invoiceDraftItems.length && totales.total <= 0) {
        showFeedback("Agregue al menos un ítem o detalle o ingrese el total real de la factura.", "error");
        return;
    }

    const itemsParaGuardar = invoiceDraftItems.length
        ? invoiceDraftItems.map((it) => ({ ...it }))
        : [{
            producto_id: null,
            codigo: "SRV",
            descripcion: "Servicio exequial facturado",
            cantidad: 1,
            precio_unitario: totales.subtotal,
            iva_porcentaje: totales.iva > 0 ? 15 : 0
        }];

    if (itemsParaGuardar.length === 1) {
        itemsParaGuardar[0].precio_unitario = totales.subtotal;
    }

    const sri = getSriConfig();
    const estab = String(sri.establecimiento || "001").padStart(3, "0");
    const pto = String(sri.punto_emision || "001").padStart(3, "0");
    const secNum = Math.max(1, Number(sri.secuencial_actual || 1));
    const numero_factura = `${estab}-${pto}-${String(secNum).padStart(9, "0")}`;

    sri.secuencial_actual = secNum + 1;
    setSriConfig(sri);

    const ahora = new Date();
    const clave_acceso = generarClaveAccesoLocal(sri, ahora, numero_factura);
    const forma_pago = document.getElementById("fac-forma-pago").value;
    const proformaId = document.getElementById("fac-proforma-ref").value;
    const observaciones = document.getElementById("fac-observaciones").value.trim();

    let proformaRefData = null;
    if (proformaId) {
        const proformas = getProformas();
        const pIdx = proformas.findIndex((p) => p.id === proformaId);
        if (pIdx >= 0) {
            proformas[pIdx].estado = "TRATO_CERRADO";
            setProformas(proformas);
            proformaRefData = proformas[pIdx];
        }
    }

    const productos = getProductos();
    itemsParaGuardar.forEach((it) => {
        if (it.producto_id) {
            const pIdx = productos.findIndex((p) => p.id === it.producto_id);
            if (pIdx >= 0 && productos[pIdx].tipo === "BIEN") {
                productos[pIdx].stock_actual = Math.max(0, Number(productos[pIdx].stock_actual || 0) - Number(it.cantidad || 1));
            }
        }
    });
    setProductos(productos);

    const factura = {
        id: uid("fac"),
        numero_factura,
        fecha: ahora.toISOString(),
        clave_acceso,
        estado: "EMITIDA",
        cliente_id: cliente.id,
        cliente_nombre: cliente.nombre,
        cliente_identificacion: cliente.identificacion || "",
        cliente_tipo_id: cliente.tipo_identificacion || "CEDULA",
        cliente_telefono: cliente.telefono || "",
        cliente_correo: cliente.correo || "",
        cliente_direccion: cliente.direccion || cliente.sector || "",
        forma_pago,
        observaciones,
        proforma_codigo: proformaRefData ? proformaRefData.codigo : "",
        items: itemsParaGuardar,
        subtotal_15: totales.subtotal_15,
        subtotal_0: totales.subtotal_0,
        subtotal: totales.subtotal,
        iva: totales.iva,
        total: totales.total
    };

    const facturas = getFacturas();
    facturas.unshift(factura);
    setFacturas(facturas);

    invoiceDraftItems = [];
    document.getElementById("fac-total-objetivo").value = "";
    document.getElementById("fac-observaciones").value = "";
    renderItemsFactura();
    toggleFormPanel("panel-facturar-cliente", false);

    registrarAuditoria("Emisión de factura", `${numero_factura} — ${cliente.nombre} (${money(factura.total)})`);
    refreshAllData();
    abrirModalFacturaEmitida(factura);
}

function construirXmlFactura(f) {
    const org = currentOrg || {};
    const detallesXml = (f.items || []).map((it, i) => {
        const cant = Number(it.cantidad || 1);
        const unit = round2(it.precio_unitario);
        const sub = round2(cant * unit);
        return `
        <detalle>
            <linea>${i + 1}</linea>
            <codigoPrincipal>${escapeHtml(it.codigo || "ITEM")}</codigoPrincipal>
            <descripcion>${escapeHtml(it.descripcion || "")}</descripcion>
            <cantidad>${cant.toFixed(2)}</cantidad>
            <precioUnitario>${unit.toFixed(2)}</precioUnitario>
            <precioTotalSinImpuesto>${sub.toFixed(2)}</precioTotalSinImpuesto>
        </detalle>`;
    }).join("");

    return `<?xml version="1.0" encoding="UTF-8"?>
<factura id="comprobante" version="1.1.0">
    <infoTributaria>
        <ambiente>${escapeHtml(getSriConfig().ambiente || "1")}</ambiente>
        <razonSocial>${escapeHtml(org.nombre_comercial || "NEXORA SUITE")}</razonSocial>
        <ruc>${escapeHtml(org.ruc || "")}</ruc>
        <claveAcceso>${escapeHtml(f.clave_acceso || "")}</claveAcceso>
        <numeroFactura>${escapeHtml(f.numero_factura)}</numeroFactura>
    </infoTributaria>
    <infoFactura>
        <fechaEmision>${escapeHtml(formatDateShort(f.fecha))}</fechaEmision>
        <razonSocialComprador>${escapeHtml(f.cliente_nombre || "")}</razonSocialComprador>
        <identificacionComprador>${escapeHtml(f.cliente_identificacion || "")}</identificacionComprador>
        <totalSinImpuestos>${round2(f.subtotal).toFixed(2)}</totalSinImpuestos>
        <iva>${round2(f.iva).toFixed(2)}</iva>
        <importeTotal>${round2(f.total).toFixed(2)}</importeTotal>
        <formaPago>${escapeHtml(f.forma_pago || "")}</formaPago>
    </infoFactura>
    <detalles>${detallesXml}
    </detalles>
</factura>`;
}

function abrirModalFacturaEmitida(f) {
    facturaModalContext = f;
    document.getElementById("fac-emitida-titulo").textContent = `Factura Emitida: ${f.numero_factura}`;
    document.getElementById("fac-emitida-subtitulo").textContent =
        `Cliente: ${f.cliente_nombre} • Forma de pago: ${f.forma_pago}`;

    const filasHtml = (f.items || []).map((it, idx) => {
        const cant = Number(it.cantidad || 1);
        const unit = round2(it.precio_unitario);
        const sub = (f.items.length === 1) ? round2(f.subtotal) : round2(cant * unit);
        return `
            <tr>
                <td>${idx + 1}</td>
                <td>${escapeHtml(it.descripcion)}</td>
                <td>${cant}</td>
                <td>${money(unit)}</td>
                <td>${money(sub)}</td>
            </tr>
        `;
    }).join("");

    document.getElementById("fac-emitida-cuerpo").innerHTML = `
        <div class="prf-doc-header">
            <h4>COMPROBANTE DE VENTA EMITIDO</h4>
            <div class="prf-meta-grid">
                <div><strong>N.º Factura:</strong> ${escapeHtml(f.numero_factura)}</div>
                <div><strong>Fecha:</strong> ${escapeHtml(formatDateTimeShort(f.fecha))}</div>
                <div><strong>Estado:</strong> ${escapeHtml(f.estado || "EMITIDA")}</div>
            </div>
            <p class="muted-text" style="margin-top:0.35rem;"><strong>Clave de acceso:</strong> ${escapeHtml(f.clave_acceso || "")}</p>
        </div>

        <div class="prf-sec">
            <h5>Datos del Cliente</h5>
            <ul>
                <li><strong>Razón social / Nombre:</strong> ${escapeHtml(f.cliente_nombre)}</li>
                <li><strong>Identificación:</strong> ${escapeHtml(f.cliente_identificacion || "N/A")} (${escapeHtml(f.cliente_tipo_id || "CEDULA")})</li>
                <li><strong>Teléfono / Correo:</strong> ${escapeHtml(f.cliente_telefono || "N/A")} • ${escapeHtml(f.cliente_correo || "N/A")}</li>
                <li><strong>Dirección:</strong> ${escapeHtml(f.cliente_direccion || "N/A")}</li>
                <li><strong>Forma de pago:</strong> ${escapeHtml(f.forma_pago)}</li>
                ${f.observaciones ? `<li><strong>Observaciones / Detalle:</strong> ${escapeHtml(f.observaciones)}</li>` : ""}
            </ul>
        </div>

        <div class="prf-sec">
            <h5>Detalle Facturado</h5>
            <table class="prf-mini-table">
                <thead>
                    <tr>
                        <th>#</th>
                        <th>Descripción</th>
                        <th>Cant.</th>
                        <th>V. Unit.</th>
                        <th>Subtotal</th>
                    </tr>
                </thead>
                <tbody>${filasHtml}</tbody>
            </table>
        </div>

        <div class="prf-totales-box">
            <div>Subtotal sin impuestos: <strong>${money(f.subtotal)}</strong></div>
            <div>IVA: <strong>${money(f.iva)}</strong></div>
            <div class="prf-total-final">TOTAL FACTURADO: <strong>${money(f.total)}</strong></div>
        </div>
    `;

    const btnXml = document.getElementById("btn-fac-emitida-xml");
    if (btnXml) {
        btnXml.onclick = () => descargarXmlFactura(f);
    }

    document.getElementById("factura-emitida-modal").classList.remove("hidden");
}

function descargarXmlFactura(f) {
    if (!f) return;
    const xml = construirXmlFactura(f);
    const blob = new Blob([xml], { type: "application/xml;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Factura_${f.numero_factura}.xml`;
    a.click();
    URL.revokeObjectURL(url);
}

function imprimirFacturaEmitidaModal() {
    if (!facturaModalContext) return;
    const html = document.getElementById("fac-emitida-cuerpo").innerHTML;
    const w = window.open("", "_blank", "width=820,height=640");
    if (!w) return;
    w.document.write(`<html><head><title>Factura ${facturaModalContext.numero_factura}</title><style>body{font-family:Arial,sans-serif;padding:24px;}table{width:100%;border-collapse:collapse;margin-top:8px;}th,td{border:1px solid #ddd;padding:6px;text-align:left;}ul{margin-left:18px;}</style></head><body>${html}</body></html>`);
    w.document.close();
    w.print();
}

function cerrarModalFacturaEmitida() {
    document.getElementById("factura-emitida-modal").classList.add("hidden");
    facturaModalContext = null;
}

function irAVerIngresosEmitidos() {
    cerrarModalFacturaEmitida();
    switchTab("tab-finanzas");
    switchSubView("tab-finanzas", "fin-ingresos");
}

function verFacturaPorId(facId) {
    const f = getFacturas().find((x) => x.id === facId);
    if (f) abrirModalFacturaEmitida(f);
}

function renderFacturasEIngresos() {
    const facturas = getFacturas();
    const tbody = document.getElementById("tbody-facturas");

    let totalIngresos = 0;
    let totalSubtotal = 0;
    let totalIva = 0;

    facturas.forEach((f) => {
        const tot = round2(f.total ?? (round2(f.subtotal || 0) + round2(f.iva || 0)));
        const sub = round2(f.subtotal ?? (tot - round2(f.iva || 0)));
        const iva = round2(f.iva ?? round2(tot - sub));
        totalIngresos = round2(totalIngresos + tot);
        totalSubtotal = round2(totalSubtotal + sub);
        totalIva = round2(totalIva + iva);
    });

    const elTot = document.getElementById("mod-ing-total");
    const elCnt = document.getElementById("mod-ing-count");
    const elSub = document.getElementById("mod-ing-subtotal");
    const elIva = document.getElementById("mod-ing-iva");

    if (elTot) elTot.textContent = money(totalIngresos);
    if (elCnt) elCnt.textContent = `${facturas.length} facturas emitidas`;
    if (elSub) elSub.textContent = money(totalSubtotal);
    if (elIva) elIva.textContent = money(totalIva);

    if (!tbody) return;
    if (!facturas.length) {
        tbody.innerHTML = `<tr><td colspan="8" class="muted-text">No hay facturas emitidas todavía.</td></tr>`;
        return;
    }

    tbody.innerHTML = facturas.map((f) => {
        const tot = round2(f.total ?? (round2(f.subtotal || 0) + round2(f.iva || 0)));
        const sub = round2(f.subtotal ?? (tot - round2(f.iva || 0)));
        const iva = round2(f.iva ?? round2(tot - sub));
        const descLine = (f.items && f.items[0] && f.items[0].descripcion) ? f.items[0].descripcion : "";

        return `
            <tr>
                <td><strong>${escapeHtml(f.numero_factura)}</strong></td>
                <td>${formatDateShort(f.fecha)}</td>
                <td>
                    <strong>${escapeHtml(f.cliente_nombre)}</strong>
                    ${descLine ? `<br><small class="muted-text">${escapeHtml(descLine)}</small>` : ""}
                </td>
                <td>${escapeHtml(f.forma_pago || "")}</td>
                <td>${money(sub)}</td>
                <td>${money(iva)}</td>
                <td><strong>${money(tot)}</strong></td>
                <td><button type="button" class="btn btn-sm btn-outline" onclick="verFacturaPorId('${f.id}')">Comprobante</button></td>
            </tr>
        `;
    }).join("");
}

/* ============================================================================
   GASTOS OPERATIVOS Y GANANCIAS BRUTAS
   ============================================================================ */
function poblarSelectServiciosEgreso() {
    const sel = document.getElementById("egr-servicio");
    if (!sel) return;
    const prev = sel.value;
    const servicios = getServicios();
    sel.innerHTML = `<option value="">-- Gasto general / Sin expediente --</option>` +
        servicios.map((s) => `<option value="${s.id}">${escapeHtml(s.codigo)} — ${escapeHtml(s.fallecido)}</option>`).join("");
    if (prev) sel.value = prev;
}

function handleEgresoSubmit(e) {
    e.preventDefault();
    const editId = document.getElementById("egr-edit-id").value.trim();
    const categoria = document.getElementById("egr-categoria").value;
    const monto = round2(Number(document.getElementById("egr-monto").value || 0));
    const fecha = document.getElementById("egr-fecha").value;
    const concepto = document.getElementById("egr-concepto").value.trim();
    const referencia = document.getElementById("egr-ref").value.trim();
    const servicio_id = document.getElementById("egr-servicio").value;

    if (monto <= 0 || !concepto) return;

    const actor = (currentProfile && (currentProfile.nombre || currentProfile.email))
        || (currentUser && currentUser.email)
        || "Usuario";

    const payload = {
        categoria,
        monto,
        fecha,
        concepto,
        referencia,
        servicio_id,
        registrado_por: actor
    };

    const egresos = getEgresos();
    if (editId) {
        const idx = egresos.findIndex((x) => x.id === editId);
        if (idx >= 0) {
            egresos[idx] = { ...egresos[idx], ...payload, updated_at: new Date().toISOString() };
            setEgresos(egresos);
            registrarAuditoria("Modificación de gasto", `${concepto} (${money(monto)})`);
            showFeedback(`Gasto "${concepto}" modificado.`, "info");
        }
    } else {
        egresos.unshift({
            id: uid("egr"),
            ...payload,
            created_at: new Date().toISOString()
        });
        setEgresos(egresos);
        registrarAuditoria("Registro de gasto", `${concepto} (${money(monto)})`);
        showFeedback(`Gasto "${concepto}" registrado.`, "info");
    }

    cancelarEdicionEgreso();
    refreshAllData();
}

function renderEgresosYGanancias() {
    const egresos = getEgresos();
    const facturas = getFacturas();
    const tbody = document.getElementById("tbody-egresos");

    let totalGastos = 0;
    const porCat = {};

    egresos.forEach((e) => {
        const m = round2(e.monto || 0);
        totalGastos = round2(totalGastos + m);
        const cat = e.categoria || "OTROS";
        porCat[cat] = round2((porCat[cat] || 0) + m);
    });

    const promGasto = egresos.length ? round2(totalGastos / egresos.length) : 0;
    let topCat = "-";
    let topVal = 0;
    Object.entries(porCat).forEach(([cat, val]) => {
        if (val > topVal) {
            topVal = val;
            topCat = cat;
        }
    });

    const gTot = document.getElementById("mod-gas-total");
    const gCnt = document.getElementById("mod-gas-count");
    const gProm = document.getElementById("mod-gas-promedio");
    const gTop = document.getElementById("mod-gas-top");
    const gTopVal = document.getElementById("mod-gas-top-val");

    if (gTot) gTot.textContent = money(totalGastos);
    if (gCnt) gCnt.textContent = `${egresos.length} gastos registrados`;
    if (gProm) gProm.textContent = money(promGasto);
    if (gTop) gTop.textContent = topCat;
    if (gTopVal) gTopVal.textContent = money(topVal);

    if (tbody) {
        if (!egresos.length) {
            tbody.innerHTML = `<tr><td colspan="7" class="muted-text">No hay gastos operativos registrados.</td></tr>`;
        } else {
            tbody.innerHTML = egresos.map((e) => `
                <tr>
                    <td>${formatDateShort(e.fecha || e.created_at)}</td>
                    <td><span class="badge badge-neutral">${escapeHtml(e.categoria || "OTROS")}</span></td>
                    <td><strong>${escapeHtml(e.concepto)}</strong></td>
                    <td>${escapeHtml(e.referencia || "-")}</td>
                    <td>${escapeHtml(e.registrado_por || "Usuario")}</td>
                    <td><strong>${money(e.monto)}</strong></td>
                    <td><button type="button" class="btn btn-sm btn-outline" onclick="modificarEgreso('${e.id}')">Modificar</button></td>
                </tr>
            `).join("");
        }
    }

    const totalIngresos = facturas.reduce((acc, f) => {
        const tot = round2(f.total ?? (round2(f.subtotal || 0) + round2(f.iva || 0)));
        return round2(acc + tot);
    }, 0);

    const gananciaBruta = round2(totalIngresos - totalGastos);
    const margen = totalIngresos > 0 ? ((gananciaBruta / totalIngresos) * 100).toFixed(1) : "0.0";

    const rIng = document.getElementById("rep-ingresos");
    const rEgr = document.getElementById("rep-egresos");
    const rGan = document.getElementById("rep-ganancia");
    const rMar = document.getElementById("rep-margen");

    if (rIng) rIng.textContent = money(totalIngresos);
    if (rEgr) rEgr.textContent = money(totalGastos);
    if (rGan) rGan.textContent = money(gananciaBruta);
    if (rMar) rMar.textContent = `Margen bruto: ${margen}%`;

    const tbodyGan = document.getElementById("tbody-ganancias-mensuales");
    if (tbodyGan) {
        const mesesNombres = [
            "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
            "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
        ];
        const mapaMes = {};

        facturas.forEach((f) => {
            const d = parseDateSafe(f.fecha);
            const key = `${d.getFullYear()}-${String(d.getMonth()).padStart(2, "0")}`;
            if (!mapaMes[key]) mapaMes[key] = { year: d.getFullYear(), month: d.getMonth(), ing: 0, gas: 0 };
            const tot = round2(f.total ?? (round2(f.subtotal || 0) + round2(f.iva || 0)));
            mapaMes[key].ing = round2(mapaMes[key].ing + tot);
        });

        egresos.forEach((e) => {
            const d = parseDateSafe(e.fecha || e.created_at);
            const key = `${d.getFullYear()}-${String(d.getMonth()).padStart(2, "0")}`;
            if (!mapaMes[key]) mapaMes[key] = { year: d.getFullYear(), month: d.getMonth(), ing: 0, gas: 0 };
            mapaMes[key].gas = round2(mapaMes[key].gas + round2(e.monto || 0));
        });

        const filas = Object.values(mapaMes).sort((a, b) => (b.year - a.year) || (b.month - a.month));
        if (!filas.length) {
            tbodyGan.innerHTML = `<tr><td colspan="5" class="muted-text">Sin movimientos registrados aún.</td></tr>`;
        } else {
            tbodyGan.innerHTML = filas.map((m) => {
                const gan = round2(m.ing - m.gas);
                const mrg = m.ing > 0 ? `${((gan / m.ing) * 100).toFixed(1)}%` : "0.0%";
                return `
                    <tr>
                        <td><strong>${mesesNombres[m.month]} ${m.year}</strong></td>
                        <td>${money(m.ing)}</td>
                        <td>${money(m.gas)}</td>
                        <td><strong>${money(gan)}</strong></td>
                        <td>${mrg}</td>
                    </tr>
                `;
            }).join("");
        }
    }
}

/* ============================================================================
   INVENTARIO Y TARIFARIO
   ============================================================================ */
function handleProductoSubmit(e) {
    e.preventDefault();
    const editId = document.getElementById("prod-edit-id").value.trim();
    const codigo = document.getElementById("prod-codigo").value.trim();
    const nombre = document.getElementById("prod-nombre").value.trim();
    const categoria = document.getElementById("prod-categoria").value;
    const tipo = document.getElementById("prod-tipo").value;
    const precio_unitario = round2(Number(document.getElementById("prod-precio").value || 0));
    const iva_porcentaje = Number(document.getElementById("prod-iva").value ?? 15);
    const stock_actual = Math.max(0, Number(document.getElementById("prod-stock").value || 0));
    const stock_minimo = Math.max(0, Number(document.getElementById("prod-stock-min").value || 0));

    const payload = {
        codigo,
        nombre,
        categoria,
        tipo,
        precio_unitario,
        iva_porcentaje,
        stock_actual,
        stock_minimo
    };

    const productos = getProductos();
    if (editId) {
        const idx = productos.findIndex((p) => p.id === editId);
        if (idx >= 0) {
            productos[idx] = { ...productos[idx], ...payload, updated_at: new Date().toISOString() };
            setProductos(productos);
            registrarAuditoria("Modificación de ítem", `${codigo} — ${nombre}`);
            showFeedback(`Ítem "${nombre}" modificado.`, "info");
        }
    } else {
        productos.unshift({
            id: uid("prod"),
            ...payload,
            created_at: new Date().toISOString()
        });
        setProductos(productos);
        registrarAuditoria("Creación de ítem", `${codigo} — ${nombre}`);
        showFeedback(`Ítem "${nombre}" guardado.`, "info");
    }

    cancelarEdicionProducto();
    refreshAllData();
}

function ajustarStockProducto(prodId, delta) {
    const productos = getProductos();
    const idx = productos.findIndex((p) => p.id === prodId);
    if (idx < 0) return;
    productos[idx].stock_actual = Math.max(0, Number(productos[idx].stock_actual || 0) + Number(delta));
    setProductos(productos);
    registrarAuditoria("Ajuste de stock", `${productos[idx].codigo} (${delta > 0 ? `+${delta}` : delta})`);
    refreshAllData();
}

function renderProductos() {
    const productos = getProductos();
    const tbody = document.getElementById("tbody-productos");
    if (!tbody) return;

    if (!productos.length) {
        tbody.innerHTML = `<tr><td colspan="7" class="muted-text">No hay ítems registrados en inventario o tarifario.</td></tr>`;
        return;
    }

    tbody.innerHTML = productos.map((p) => {
        const stock = Number(p.stock_actual || 0);
        const min = Number(p.stock_minimo || 0);
        const bajo = p.tipo === "BIEN" && stock <= min;
        return `
            <tr>
                <td><strong>${escapeHtml(p.codigo)}</strong></td>
                <td>${escapeHtml(p.nombre)}</td>
                <td>${escapeHtml(p.categoria || "OTRO")}</td>
                <td><strong>${money(p.precio_unitario)}</strong></td>
                <td>${Number(p.iva_porcentaje ?? 15)}%</td>
                <td>
                    <span class="badge ${bajo ? "badge-warning" : "badge-success"}">${stock} und.</span>
                    ${min > 0 ? `<small class="muted-text"> (Mín: ${min})</small>` : ""}
                </td>
                <td>
                    <div class="btn-group">
                        <button type="button" class="btn btn-sm btn-outline" onclick="ajustarStockProducto('${p.id}', 1)">+1</button>
                        <button type="button" class="btn btn-sm btn-outline" onclick="ajustarStockProducto('${p.id}', -1)">-1</button>
                        <button type="button" class="btn btn-sm btn-outline" onclick="modificarProducto('${p.id}')">Modificar</button>
                    </div>
                </td>
            </tr>
        `;
    }).join("");
}

/* ============================================================================
   RESUMEN GENERAL Y ALERTAS
   ============================================================================ */
function renderResumenYAlertas() {
    const servicios = getServicios();
    const salas = getSalas();
    const facturas = getFacturas();
    const egresos = getEgresos();
    const productos = getProductos();
    const sri = getSriConfig();

    const activos = servicios.filter((s) => s.estado !== "FINALIZADO");
    const enSala = activos.filter((s) => s.estado === "EN_VELACION").length;
    const enPrep = activos.length - enSala;

    const disp = salas.filter((s) => (s.estado || "DISPONIBLE") === "DISPONIBLE").length;
    const ocup = salas.filter((s) => s.estado === "OCUPADA").length;
    const desinf = salas.filter((s) => s.estado === "DESINFECCION").length;

    const totalIngresos = facturas.reduce((acc, f) => {
        const tot = round2(f.total ?? (round2(f.subtotal || 0) + round2(f.iva || 0)));
        return round2(acc + tot);
    }, 0);

    const totalGastos = egresos.reduce((acc, e) => round2(acc + round2(e.monto || 0)), 0);
    const gananciaBruta = round2(totalIngresos - totalGastos);
    const margen = totalIngresos > 0 ? ((gananciaBruta / totalIngresos) * 100).toFixed(1) : "0.0";

    document.getElementById("stat-servicios").textContent = String(activos.length);
    document.getElementById("stat-velando-detalle").textContent = `${enSala} en sala • ${enPrep} en preparación/trámites`;
    document.getElementById("stat-salas").textContent = String(disp);
    document.getElementById("stat-salas-detalle").textContent = `${ocup} ocupadas • ${desinf} en desinfección`;
    document.getElementById("stat-ingresos").textContent = money(totalIngresos);
    document.getElementById("stat-egresos-small").textContent = `Gastos: ${money(totalGastos)}`;
    document.getElementById("stat-ganancia").textContent = money(gananciaBruta);
    document.getElementById("stat-margen-resumen").textContent = `Margen bruto: ${margen}%`;

    const badgeAmb = document.getElementById("user-badge");
    if (badgeAmb) {
        badgeAmb.textContent = `Ambiente: ${String(sri.ambiente) === "2" ? "Producción" : "Pruebas"}`;
    }

    const alertasBox = document.getElementById("resumen-alertas-lista");
    if (alertasBox) {
        const alertas = [];
        productos.forEach((p) => {
            if (p.tipo === "BIEN" && Number(p.stock_actual || 0) <= Number(p.stock_minimo || 0) && Number(p.stock_minimo || 0) > 0) {
                alertas.push(`Stock bajo en <strong>${escapeHtml(p.nombre)}</strong>: ${p.stock_actual} und. (mínimo ${p.stock_minimo}).`);
            }
        });
        if (!alertas.length) {
            alertas.push("Inventario de cofres, urnas y suministros dentro de niveles operativos normales.");
        }
        alertas.push(`Ambiente Operativo: ${String(sri.ambiente) === "2" ? "Producción" : "Pruebas"} • Secuencial actual: ${Number(sri.secuencial_actual || 1)}`);

        alertasBox.innerHTML = alertas.map((a) => `<div class="status-item">${a}</div>`).join("");
    }
}

/* ============================================================================
   DIRECCIÓN Y ANÁLISIS GERENCIAL
   ============================================================================ */
function inicializarFiltrosGerenciales() {
    const selAnio = document.getElementById("ger-anio");
    const selMes = document.getElementById("ger-mes");
    if (!selAnio || !selMes) return;

    const now = new Date();
    const years = new Set([now.getFullYear(), now.getFullYear() - 1]);
    getFacturas().forEach((f) => years.add(parseDateSafe(f.fecha).getFullYear()));
    getEgresos().forEach((e) => years.add(parseDateSafe(e.fecha || e.created_at).getFullYear()));

    const sortedYears = Array.from(years).sort((a, b) => b - a);
    const prevYear = selAnio.value;
    selAnio.innerHTML = sortedYears.map((y) => `<option value="${y}">${y}</option>`).join("");
    if (prevYear && sortedYears.includes(Number(prevYear))) {
        selAnio.value = prevYear;
    } else {
        selAnio.value = String(now.getFullYear());
    }

    if (!selMes.dataset.initialized) {
        selMes.value = String(now.getMonth());
        selMes.dataset.initialized = "1";
    }
}

function cambiarModoGerencial() {
    const modo = document.getElementById("ger-modo-periodo").value;
    const wrapAnio = document.getElementById("ger-wrap-anio");
    const wrapMes = document.getElementById("ger-wrap-mes");

    if (modo === "MES") {
        wrapAnio.classList.remove("hidden");
        wrapMes.classList.remove("hidden");
    } else if (modo === "ANIO") {
        wrapAnio.classList.remove("hidden");
        wrapMes.classList.add("hidden");
    } else {
        wrapAnio.classList.add("hidden");
        wrapMes.classList.add("hidden");
    }
    actualizarVistaGerencial();
}

function actualizarVistaGerencial() {
    inicializarFiltrosGerenciales();
    const modo = document.getElementById("ger-modo-periodo")?.value || "MES";
    const anio = Number(document.getElementById("ger-anio")?.value || new Date().getFullYear());
    const mes = Number(document.getElementById("ger-mes")?.value ?? new Date().getMonth());

    const facturas = getFacturas();
    const egresos = getEgresos();
    const servicios = getServicios();

    const matchPeriodo = (dateVal) => {
        const d = parseDateSafe(dateVal);
        if (modo === "TODO") return true;
        if (modo === "ANIO") return d.getFullYear() === anio;
        return d.getFullYear() === anio && d.getMonth() === mes;
    };

    const facFiltradas = facturas.filter((f) => matchPeriodo(f.fecha));
    const egrFiltrados = egresos.filter((e) => matchPeriodo(e.fecha || e.created_at));
    const srvFiltrados = servicios.filter((s) => matchPeriodo(s.created_at || s.fecha_fallecimiento));

    const ingresos = facFiltradas.reduce((acc, f) => {
        const tot = round2(f.total ?? (round2(f.subtotal || 0) + round2(f.iva || 0)));
        return round2(acc + tot);
    }, 0);
    const gastos = egrFiltrados.reduce((acc, e) => round2(acc + round2(e.monto || 0)), 0);
    const ganancia = round2(ingresos - gastos);
    const margen = ingresos > 0 ? ((ganancia / ingresos) * 100).toFixed(1) : "0.0";
    const ticketProm = facFiltradas.length ? round2(ingresos / facFiltradas.length) : 0;

    document.getElementById("ger-kpi-ingresos").textContent = money(ingresos);
    document.getElementById("ger-kpi-ingresos-sub").textContent = `${facFiltradas.length} facturas en el período`;
    document.getElementById("ger-kpi-gastos").textContent = money(gastos);
    document.getElementById("ger-kpi-gastos-sub").textContent = `${egrFiltrados.length} gastos registrados`;
    document.getElementById("ger-kpi-ganancia").textContent = money(ganancia);
    document.getElementById("ger-kpi-margen").textContent = `Margen bruto: ${margen}%`;
    document.getElementById("ger-kpi-servicios").textContent = String(srvFiltrados.length);
    document.getElementById("ger-kpi-ticket").textContent = `Promedio factura: ${money(ticketProm)}`;

    const catMap = {};
    egrFiltrados.forEach((e) => {
        const c = e.categoria || "OTROS";
        catMap[c] = round2((catMap[c] || 0) + round2(e.monto || 0));
    });

    const mesesCortos = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
    let labels = [];
    let serieIng = [];
    let serieGas = [];
    let serieGan = [];
    const filasConsolidado = [];

    if (modo === "MES") {
        const diasEnMes = new Date(anio, mes + 1, 0).getDate();
        document.getElementById("chart-evolucion-titulo").textContent = `Evolución Diaria (${mesesCortos[mes]} ${anio})`;
        for (let dia = 1; dia <= diasEnMes; dia++) {
            const ingDia = facFiltradas
                .filter((f) => parseDateSafe(f.fecha).getDate() === dia)
                .reduce((a, f) => round2(a + round2(f.total ?? (round2(f.subtotal || 0) + round2(f.iva || 0)))), 0);
            const gasDia = egrFiltrados
                .filter((e) => parseDateSafe(e.fecha || e.created_at).getDate() === dia)
                .reduce((a, e) => round2(a + round2(e.monto || 0)), 0);
            const ganDia = round2(ingDia - gasDia);

            labels.push(`Día ${dia}`);
            serieIng.push(ingDia);
            serieGas.push(gasDia);
            serieGan.push(ganDia);

            if (ingDia > 0 || gasDia > 0) {
                filasConsolidado.push({
                    corte: `${String(dia).padStart(2, "0")}/${String(mes + 1).padStart(2, "0")}/${anio}`,
                    ing: ingDia,
                    gas: gasDia,
                    gan: ganDia
                });
            }
        }
    } else if (modo === "ANIO") {
        document.getElementById("chart-evolucion-titulo").textContent = `Evolución Mensual (${anio})`;
        for (let m = 0; m < 12; m++) {
            const ingM = facFiltradas
                .filter((f) => parseDateSafe(f.fecha).getMonth() === m)
                .reduce((a, f) => round2(a + round2(f.total ?? (round2(f.subtotal || 0) + round2(f.iva || 0)))), 0);
            const gasM = egrFiltrados
                .filter((e) => parseDateSafe(e.fecha || e.created_at).getMonth() === m)
                .reduce((a, e) => round2(a + round2(e.monto || 0)), 0);
            const ganM = round2(ingM - gasM);

            labels.push(mesesCortos[m]);
            serieIng.push(ingM);
            serieGas.push(gasM);
            serieGan.push(ganM);

            if (ingM > 0 || gasM > 0) {
                filasConsolidado.push({
                    corte: `${mesesCortos[m]} ${anio}`,
                    ing: ingM,
                    gas: gasM,
                    gan: ganM
                });
            }
        }
    } else {
        document.getElementById("chart-evolucion-titulo").textContent = "Evolución Histórica por Mes";
        const mapaHist = {};
        facFiltradas.forEach((f) => {
            const d = parseDateSafe(f.fecha);
            const k = `${d.getFullYear()}-${String(d.getMonth()).padStart(2, "0")}`;
            if (!mapaHist[k]) mapaHist[k] = { year: d.getFullYear(), month: d.getMonth(), ing: 0, gas: 0 };
            mapaHist[k].ing = round2(mapaHist[k].ing + round2(f.total ?? (round2(f.subtotal || 0) + round2(f.iva || 0))));
        });
        egrFiltrados.forEach((e) => {
            const d = parseDateSafe(e.fecha || e.created_at);
            const k = `${d.getFullYear()}-${String(d.getMonth()).padStart(2, "0")}`;
            if (!mapaHist[k]) mapaHist[k] = { year: d.getFullYear(), month: d.getMonth(), ing: 0, gas: 0 };
            mapaHist[k].gas = round2(mapaHist[k].gas + round2(e.monto || 0));
        });
        const ord = Object.values(mapaHist).sort((a, b) => (a.year - b.year) || (a.month - b.month));
        ord.forEach((item) => {
            const gan = round2(item.ing - item.gas);
            labels.push(`${mesesCortos[item.month]} ${item.year}`);
            serieIng.push(item.ing);
            serieGas.push(item.gas);
            serieGan.push(gan);
            filasConsolidado.push({
                corte: `${mesesCortos[item.month]} ${item.year}`,
                ing: item.ing,
                gas: item.gas,
                gan
            });
        });
    }

    const tbodyCons = document.getElementById("tbody-gerencial-consolidado");
    if (tbodyCons) {
        if (!filasConsolidado.length) {
            tbodyCons.innerHTML = `<tr><td colspan="5" class="muted-text">No hay movimientos financieros en el período seleccionado.</td></tr>`;
        } else {
            tbodyCons.innerHTML = filasConsolidado.map((r) => {
                const mrg = r.ing > 0 ? `${((r.gan / r.ing) * 100).toFixed(1)}%` : "0.0%";
                return `
                    <tr>
                        <td><strong>${escapeHtml(r.corte)}</strong></td>
                        <td>${money(r.ing)}</td>
                        <td>${money(r.gas)}</td>
                        <td><strong>${money(r.gan)}</strong></td>
                        <td>${mrg}</td>
                    </tr>
                `;
            }).join("");
        }
    }

    const ctxEvo = document.getElementById("chart-gerencial-evolucion");
    if (ctxEvo && window.Chart) {
        if (chartEvolucionInstance) chartEvolucionInstance.destroy();
        chartEvolucionInstance = new window.Chart(ctxEvo, {
            type: "bar",
            data: {
                labels,
                datasets: [
                    { label: "Ingresos", data: serieIng, backgroundColor: "#1d4ed8" },
                    { label: "Gastos", data: serieGas, backgroundColor: "#dc2626" },
                    { label: "Ganancia Bruta", data: serieGan, backgroundColor: "#16a34a" }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false
            }
        });
    }

    const ctxGas = document.getElementById("chart-gerencial-gastos");
    if (ctxGas && window.Chart) {
        if (chartGastosInstance) chartGastosInstance.destroy();
        const catLabels = Object.keys(catMap);
        const catVals = Object.values(catMap);
        chartGastosInstance = new window.Chart(ctxGas, {
            type: "doughnut",
            data: {
                labels: catLabels.length ? catLabels : ["Sin gastos"],
                datasets: [{
                    data: catVals.length ? catVals : [0],
                    backgroundColor: ["#1d4ed8", "#d97706", "#16a34a", "#9333ea", "#dc2626", "#0891b2", "#64748b"]
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false
            }
        });
    }
}

/* ============================================================================
   CONFIGURACIÓN Y SEGURIDAD
   ============================================================================ */
function cargarConfiguracionEnFormulario() {
    const sri = getSriConfig();
    document.getElementById("sri-ambiente").value = String(sri.ambiente ?? "1");
    document.getElementById("sri-regimen").value = sri.regimen || "GENERAL";
    document.getElementById("sri-contabilidad").value = String(Boolean(sri.contabilidad));
    document.getElementById("sri-ruc-prov").value = sri.ruc_proveedor || "";
    document.getElementById("sri-estab").value = sri.establecimiento || "001";
    document.getElementById("sri-pto").value = sri.punto_emision || "001";
    document.getElementById("sri-secuencial").value = String(sri.secuencial_actual || 1);
    if (sri.firma_vigencia) {
        document.getElementById("sri-firma-vigencia").value = toIsoDateInput(sri.firma_vigencia);
    }

    const alertFirma = document.getElementById("firma-vigencia-alert");
    if (alertFirma && sri.firma_vigencia) {
        const diffDays = Math.ceil((parseDateSafe(sri.firma_vigencia).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        if (diffDays <= 30) {
            alertFirma.classList.remove("hidden");
            alertFirma.textContent = diffDays < 0
                ? `El certificado de firma electrónica venció hace ${Math.abs(diffDays)} días.`
                : `El certificado de firma electrónica vence en ${diffDays} días.`;
        } else {
            alertFirma.classList.add("hidden");
        }
    }

    const tbodyEquipo = document.getElementById("tbody-equipo");
    if (tbodyEquipo && currentProfile) {
        tbodyEquipo.innerHTML = `
            <tr>
                <td><strong>${escapeHtml(currentProfile.nombre || currentUser?.email || "Usuario")}</strong></td>
                <td>${escapeHtml(currentProfile.email || currentUser?.email || "")}</td>
                <td><span class="badge badge-info">${escapeHtml(currentProfile.rol || "ADMIN")}</span></td>
                <td><span class="badge badge-success">${escapeHtml(currentProfile.estado || "ACTIVO")}</span></td>
            </tr>
        `;
    }

    renderAuditoriaSeguridad();
}

function handleSriConfigSubmit(e) {
    e.preventDefault();
    const sri = {
        ambiente: document.getElementById("sri-ambiente").value,
        regimen: document.getElementById("sri-regimen").value,
        contabilidad: document.getElementById("sri-contabilidad").value === "true",
        ruc_proveedor: document.getElementById("sri-ruc-prov").value.trim(),
        establecimiento: (document.getElementById("sri-estab").value.trim() || "001").padStart(3, "0"),
        punto_emision: (document.getElementById("sri-pto").value.trim() || "001").padStart(3, "0"),
        secuencial_actual: Math.max(1, Number(document.getElementById("sri-secuencial").value || 1)),
        firma_vigencia: document.getElementById("sri-firma-vigencia").value
    };
    setSriConfig(sri);
    registrarAuditoria("Actualización de configuración", `Ambiente ${sri.ambiente} • Secuencial ${sri.secuencial_actual}`);
    showFeedback("Configuración de facturación y comprobantes guardada.", "info");
    cargarConfiguracionEnFormulario();
    renderResumenYAlertas();
}

function handleSecurityConfigSubmit(e) {
    e.preventDefault();
    const cfg = {
        timeoutMinutes: Math.max(5, Number(document.getElementById("sec-timeout-min").value || 30)),
        blurLockMinutes: Math.max(0, Number(document.getElementById("sec-blur-lock").value || 0))
    };
    setSecurityConfig(cfg);
    iniciarControlSesion();
    registrarAuditoria("Política de sesión actualizada", `Inactividad: ${cfg.timeoutMinutes} min • Pestaña oculta: ${cfg.blurLockMinutes} min`);
    showFeedback("Política de seguridad de sesión actualizada.", "info");
}

function renderAuditoriaSeguridad() {
    const tbody = document.getElementById("tbody-auditoria-seg");
    if (!tbody) return;
    const logs = getAuditLog();
    if (!logs.length) {
        tbody.innerHTML = `<tr><td colspan="4" class="muted-text">Sin eventos de auditoría registrados.</td></tr>`;
        return;
    }
    tbody.innerHTML = logs.map((l) => `
        <tr>
            <td>${escapeHtml(formatDateTimeShort(l.fecha))}</td>
            <td>${escapeHtml(l.usuario)}</td>
            <td><strong>${escapeHtml(l.evento)}</strong></td>
            <td>${escapeHtml(l.detalle || "")}</td>
        </tr>
    `).join("");
}

/* ============================================================================
   REFRESCO GLOBAL
   ============================================================================ */
async function refreshAllData() {
    if (!currentUser) return;

    await nexora_limpiar_demos_vencidos();
    if (esDemoVencida(currentOrg)) {
        cerrarSesionSegura("Demo de 72 horas vencida");
        return;
    }

    poblarSelectClientesProforma();
    poblarSelectsOperacion();
    poblarSelectsFacturacion();
    poblarSelectServiciosEgreso();

    renderSalas();
    renderProformas();
    renderServicios();
    renderClientes();
    renderItemsFactura();
    renderFacturasEIngresos();
    renderEgresosYGanancias();
    renderProductos();
    renderResumenYAlertas();
    cargarConfiguracionEnFormulario();
    actualizarBadgePlanOrganizacion();

    const activeTabSec = document.querySelector(".tab-content:not(.hidden)");
    if (activeTabSec && activeTabSec.id === "tab-direccion") {
        actualizarVistaGerencial();
    }
}

/* ============================================================================
   INICIALIZACIÓN DE EVENTOS
   ============================================================================ */
document.addEventListener("DOMContentLoaded", async () => {
    await nexora_limpiar_demos_vencidos();
    toggleCampoLicenciaRegistro();
    verificarActivacionUrlAlCargar();

    const pendingRaw = localStorage.getItem(STORAGE_KEYS.PENDING_ACTIVATION);
    if (pendingRaw) {
        try {
            mostrarPanelActivacionPendiente(JSON.parse(pendingRaw));
        } catch (_) {}
    }

    document.getElementById("toggle-recovery")?.addEventListener("click", (e) => {
        e.preventDefault();
        hideAuthAlert();
        document.getElementById("login-form").classList.add("hidden");
        document.getElementById("register-form").classList.add("hidden");
        document.getElementById("recovery-form").classList.remove("hidden");
    });

    document.getElementById("toggle-login-from-recovery")?.addEventListener("click", (e) => {
        e.preventDefault();
        hideAuthAlert();
        document.getElementById("recovery-form").classList.add("hidden");
        document.getElementById("login-form").classList.remove("hidden");
    });

    document.getElementById("toggle-register")?.addEventListener("click", (e) => {
        e.preventDefault();
        hideAuthAlert();
        document.getElementById("login-form").classList.add("hidden");
        document.getElementById("recovery-form").classList.add("hidden");
        document.getElementById("register-form").classList.remove("hidden");
        toggleCampoLicenciaRegistro();
    });

    document.getElementById("toggle-login")?.addEventListener("click", (e) => {
        e.preventDefault();
        hideAuthAlert();
        document.getElementById("register-form").classList.add("hidden");
        document.getElementById("recovery-form").classList.add("hidden");
        document.getElementById("login-form").classList.remove("hidden");
    });

    document.getElementById("login-form")?.addEventListener("submit", handleLoginSubmit);
    document.getElementById("register-form")?.addEventListener("submit", handleRegisterSubmit);
    document.getElementById("recovery-form")?.addEventListener("submit", handleRecoverySubmit);
    document.getElementById("btn-logout")?.addEventListener("click", () => cerrarSesionSegura("Cierre manual de sesión"));

    document.querySelectorAll(".nav-btn[data-tab]").forEach((btn) => {
        btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    document.getElementById("form-sala")?.addEventListener("submit", handleSalaSubmit);
    document.getElementById("form-proforma")?.addEventListener("submit", handleProformaSubmit);
    document.getElementById("form-servicio")?.addEventListener("submit", handleServicioSubmit);
    document.getElementById("form-cliente")?.addEventListener("submit", handleClienteSubmit);
    document.getElementById("form-factura-cliente")?.addEventListener("submit", handleFacturaSubmit);
    document.getElementById("form-egreso")?.addEventListener("submit", handleEgresoSubmit);
    document.getElementById("form-producto")?.addEventListener("submit", handleProductoSubmit);
    document.getElementById("form-sri-config")?.addEventListener("submit", handleSriConfigSubmit);
    document.getElementById("form-seguridad-sesion")?.addEventListener("submit", handleSecurityConfigSubmit);

    ["mousemove", "keydown", "click", "scroll", "touchstart"].forEach((evt) => {
        window.addEventListener(evt, registrarActividadUsuario, { passive: true });
    });
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
            registrarActividadUsuario();
        } else if (!hiddenSinceAt) {
            hiddenSinceAt = Date.now();
        }
    });

    if (supabaseClient) {
        supabaseClient.auth.onAuthStateChange((event, session) => {
            if (event === "SIGNED_OUT" || !session) {
                if (currentUser) {
                    cerrarSesionSegura("Sesión cerrada en proveedor de autenticación");
                }
            }
        });
    }
});