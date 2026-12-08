// ============================================================================
// NEXORA SUITE - SERVICIOS Y SALAS, PROFORMAS, OPERACIÓN, DIRECCIÓN Y FINANZAS
// ============================================================================
const SUPABASE_URL = 'https://fmsjkibcczmjsxoodzae.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_JY2cBrl5RAp1dqbjgTC3SA_-DAKJknF';
const sb = (window.supabase && typeof window.supabase.createClient === 'function')
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

let currentUser = null;
let currentOrg = null;
let currentRole = 'admin';
let currentUserName = '';
let catalogoCache = [];
let clientesCache = [];
let serviciosCache = [];
let facturasCache = [];
let egresosCache = [];
let proformasCache = [];
let auditoriaCache = [];
let facturaItems = [];
let proformaActivaEnvio = null;
let ultimaFacturaEmitidaId = null;
let isRefreshingData = false;

let chartEvolucionInstance = null;
let chartGastosInstance = null;

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 3 * 60 * 1000;
let sessionTimeoutMinutes = 30;
let blurLockMinutes = 0;
let sessionExpiresAt = null;
let hiddenAtTimestamp = null;
let sessionTickerInterval = null;

const NOMBRES_MESES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const TAB_DESCRIPTIONS = {
    'tab-servicios-salas': 'Inicio del flujo: apertura de servicios exequiales, asignación de salas y control de disponibilidad/desinfección',
    'tab-proformas': 'Gestión comercial: paquetes preconfigurados, cotizaciones, envío por WhatsApp o correo y cierre de trato',
    'tab-operacion': 'Ejecución del servicio: contrato, traslado/laboratorio/estética, velación, destino final, desinfección y obituario QR',
    'tab-direccion': 'Dirección y análisis: ingresos, gastos, ganancias brutas e indicadores estadísticos por mes o por año',
    'tab-finanzas': 'Finanzas y control: clientes y facturación, ingresos, gastos, ganancias brutas, inventario y configuración'
};

const ORDEN_ETAPAS_SERVICIO = [
    'CONTRATO_Y_COBRO',
    'TRAMITES_Y_ESTETICA',
    'EN_VELACION',
    'SEPULTURA_Y_RECOJO',
    'FINALIZADO'
];

const ETIQUETA_ETAPA_SERVICIO = {
    'CONTRATO_Y_COBRO': '1. Contrato y Cobro',
    'TRAMITES_Y_ESTETICA': '2. Trámites y Laboratorio/Estética',
    'EN_VELACION': '3. Sala y Velación',
    'SEPULTURA_Y_RECOJO': '4. Inhumación / Cremación y Entrega',
    'FINALIZADO': '5. Limpieza y Desinfección (Finalizado)'
};

const PAQUETES_MERCADO = {
    ESENCIAL_INHUMACION: {
        nombre: 'Paquete Esencial Inhumación',
        modalidad: 'INHUMACION',
        sala: '250',
        ataud: '350',
        cafeteria: '120',
        nicho: '550',
        arreglo: '90',
        cantidad: 1,
        descuentoPct: 0,
        seguro: 'Particular',
        cobertura: 0,
        notas: 'Paquete Esencial: cofre madera básica, sala estándar, cafetería básica, nicho/sepultura estándar y trámites.'
    },
    EJECUTIVO_INTEGRAL: {
        nombre: 'Paquete Ejecutivo Integral',
        modalidad: 'INHUMACION',
        sala: '450',
        ataud: '680',
        cafeteria: '260',
        nicho: '550',
        arreglo: '210',
        cantidad: 1,
        descuentoPct: 5,
        seguro: 'Particular',
        cobertura: 0,
        notas: 'Paquete Ejecutivo: cofre intermedio, sala ejecutiva, cafetería y bocaditos, coronas y trámites completos.'
    },
    CREMACION_COMPLETA: {
        nombre: 'Paquete Cremación Completa',
        modalidad: 'CREMACION',
        sala: '250',
        ataud: '220',
        cafeteria: '120',
        nicho: '950',
        arreglo: '90',
        cantidad: 1,
        descuentoPct: 0,
        seguro: 'Particular',
        cobertura: 0,
        notas: 'Paquete Cremación: sala estándar, urna cineraria, cafetería básica y cremación completa.'
    },
    TRASLADO_NACIONAL: {
        nombre: 'Paquete Traslado / Repatriación',
        modalidad: 'TRASLADO',
        sala: '0',
        ataud: '680',
        cafeteria: '0',
        nicho: '0',
        arreglo: '210',
        cantidad: 1,
        descuentoPct: 0,
        seguro: 'Particular',
        cobertura: 0,
        notas: 'Paquete Traslado: cofre intermedio, gestión documental y coordinación de traslado.'
    },
    CONVENIO_COBERTURA: {
        nombre: 'Paquete Convenio / Seguro',
        modalidad: 'PREVISION',
        sala: '250',
        ataud: '350',
        cafeteria: '120',
        nicho: '550',
        arreglo: '90',
        cantidad: 1,
        descuentoPct: 10,
        seguro: 'Convenio / Seguro',
        cobertura: 500,
        notas: 'Paquete Convenio: incluye descuento por convenio y cobertura referencial para calcular saldo neto.'
    }
};

function round2(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return 0;
    return Math.round((num + Number.EPSILON) * 100) / 100;
}

function dedupeById(list, fallbackPrefix = 'row') {
    const seen = new Set();
    const out = [];
    (list || []).forEach((item, idx) => {
        if (!item) return;
        const key = item.id !== undefined && item.id !== null && String(item.id).trim() !== ''
            ? `id:${String(item.id)}`
            : `${fallbackPrefix}:${idx}:${item.clave_acceso || item.codigo_proforma || item.codigo_expediente || ''}`;
        if (!seen.has(key)) {
            seen.add(key);
            out.push(item);
        }
    });
    return out;
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function showAlert(msg) {
    const el = document.getElementById('auth-alert');
    if (!el) return;
    el.innerText = msg;
    el.classList.remove('hidden');
}

function clearAlert() {
    const el = document.getElementById('auth-alert');
    if (!el) return;
    el.innerText = '';
    el.classList.add('hidden');
}

function mostrarFeedbackComercial(mensaje) {
    const box = document.getElementById('comercial-feedback');
    if (!box) return;
    box.innerText = mensaje;
    box.classList.remove('hidden');
    setTimeout(() => box.classList.add('hidden'), 7000);
}

// ============================================================================
// 1. AUTENTICACIÓN, RECUPERACIÓN Y SEGURIDAD
// ============================================================================
window.evaluarFortalezaClave = (pwd) => {
    const bar = document.getElementById('pwd-meter-bar');
    const txt = document.getElementById('pwd-meter-text');
    if (!bar || !txt) return;

    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[a-z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;

    bar.style.width = `${Math.min(100, score * 20)}%`;
    if (score <= 2) {
        bar.style.backgroundColor = '#991b1b';
        txt.innerText = 'Nivel de seguridad: Débil';
    } else if (score <= 4) {
        bar.style.backgroundColor = '#92400e';
        txt.innerText = 'Nivel de seguridad: Intermedio';
    } else {
        bar.style.backgroundColor = '#166534';
        txt.innerText = 'Nivel de seguridad: Óptimo';
    }
};

function validarPoliticaClave(pwd) {
    return pwd.length >= 8 &&
        /[A-Z]/.test(pwd) &&
        /[a-z]/.test(pwd) &&
        /[0-9]/.test(pwd) &&
        /[^A-Za-z0-9]/.test(pwd);
}

function obtenerEstadoBloqueoLogin() {
    try {
        const raw = localStorage.getItem('nexora_login_guard');
        if (!raw) return { locked: false, remainingSec: 0, attempts: 0 };
        const st = JSON.parse(raw);
        if (st.lockedUntil && Date.now() < st.lockedUntil) {
            return {
                locked: true,
                remainingSec: Math.ceil((st.lockedUntil - Date.now()) / 1000),
                attempts: st.attempts || MAX_LOGIN_ATTEMPTS
            };
        }
        if (st.lockedUntil && Date.now() >= st.lockedUntil) {
            localStorage.removeItem('nexora_login_guard');
        }
        return { locked: false, remainingSec: 0, attempts: st.attempts || 0 };
    } catch {
        return { locked: false, remainingSec: 0, attempts: 0 };
    }
}

function registrarFalloLogin() {
    const cur = obtenerEstadoBloqueoLogin();
    const nextAttempts = (cur.attempts || 0) + 1;
    localStorage.setItem('nexora_login_guard', JSON.stringify({
        attempts: nextAttempts,
        lockedUntil: nextAttempts >= MAX_LOGIN_ATTEMPTS ? Date.now() + LOCKOUT_DURATION_MS : null
    }));
}

function limpiarFalloLogin() {
    localStorage.removeItem('nexora_login_guard');
}

function mostrarFormularioAuth(formId) {
    clearAlert();
    ['login-form', 'register-form', 'recovery-form'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('hidden', id !== formId);
    });
}

document.getElementById('toggle-register').addEventListener('click', (e) => {
    e.preventDefault();
    mostrarFormularioAuth('register-form');
});

document.getElementById('toggle-login').addEventListener('click', (e) => {
    e.preventDefault();
    mostrarFormularioAuth('login-form');
});

document.getElementById('toggle-recovery').addEventListener('click', (e) => {
    e.preventDefault();
    const currentEmail = document.getElementById('login-email')?.value.trim();
    if (currentEmail) {
        document.getElementById('rec-email').value = currentEmail;
    }
    mostrarFormularioAuth('recovery-form');
});

document.getElementById('toggle-login-from-recovery').addEventListener('click', (e) => {
    e.preventDefault();
    mostrarFormularioAuth('login-form');
});

document.getElementById('recovery-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAlert();

    if (!sb) {
        return showAlert('No se cargó el cliente de Supabase. Verifique su conexión a internet.');
    }

    const email = document.getElementById('rec-email').value.trim();
    const btn = document.getElementById('btn-recovery-submit');
    if (!email) {
        return showAlert('Ingrese el correo electrónico corporativo registrado.');
    }

    try {
        if (btn) {
            btn.disabled = true;
            btn.innerText = 'Enviando enlace...';
        }

        const redirectUrl = `${window.location.origin}${window.location.pathname}`;
        const { error } = await sb.auth.resetPasswordForEmail(email, {
            redirectTo: redirectUrl
        });

        if (error) {
            return showAlert('No se pudo enviar el correo de recuperación: ' + error.message);
        }

        showAlert(`Se envió un enlace de recuperación a ${email}. Revise su bandeja de entrada y correo no deseado.`);
    } catch (err) {
        showAlert('Error al solicitar recuperación de contraseña: ' + (err.message || err));
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerText = 'Enviar enlace de recuperación';
        }
    }
});

document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAlert();

    if (!sb) {
        return showAlert('No se cargó el cliente de Supabase. Verifique su conexión a internet.');
    }

    const lock = obtenerEstadoBloqueoLogin();
    if (lock.locked) {
        return showAlert(`Acceso bloqueado temporalmente por seguridad. Intente nuevamente en ${lock.remainingSec} segundos.`);
    }

    const btn = document.getElementById('btn-login-submit');
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    try {
        if (btn) {
            btn.disabled = true;
            btn.innerText = 'Verificando...';
        }

        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) {
            registrarFalloLogin();
            const after = obtenerEstadoBloqueoLogin();
            const msgLower = (error.message || '').toLowerCase();
            if (msgLower.includes('email not confirmed')) {
                return showAlert('El correo aún no está confirmado. Confírmelo en Supabase o desactive la confirmación obligatoria.');
            }
            if (after.locked) {
                return showAlert(`Se superó el límite de intentos. Acceso bloqueado por ${Math.ceil(LOCKOUT_DURATION_MS / 60000)} minutos.`);
            }
            return showAlert(`Usuario o contraseña incorrectos: ${error.message} (Intento ${after.attempts} de ${MAX_LOGIN_ATTEMPTS}).`);
        }

        limpiarFalloLogin();
        if (data?.user) {
            currentUser = data.user;
            await initDashboard();
        }
    } catch (err) {
        showAlert('Error al intentar iniciar sesión: ' + (err.message || err));
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerText = 'Iniciar Sesión';
        }
    }
});

document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAlert();

    if (!sb) {
        return showAlert('No se cargó el cliente de Supabase. Verifique su conexión a internet.');
    }

    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    const empresa = document.getElementById('reg-empresa').value.trim();
    const ruc = document.getElementById('reg-ruc').value.trim();
    const direccion = document.getElementById('reg-direccion').value.trim();
    const nombre = document.getElementById('reg-nombre').value.trim();

    if (!validarPoliticaClave(password)) {
        return showAlert('La contraseña debe cumplir con mínimo 8 caracteres, mayúscula, minúscula, número y símbolo especial.');
    }

    try {
        const { data: authData, error: authErr } = await sb.auth.signUp({ email, password });
        if (authErr) {
            return showAlert('Error al crear cuenta: ' + authErr.message);
        }
        if (!authData?.user?.id) {
            return showAlert('No se obtuvo el identificador del usuario registrado.');
        }

        const { error: rpcErr } = await sb.rpc('registrar_nueva_empresa', {
            p_user_id: authData.user.id,
            p_ruc: ruc,
            p_razon_social: empresa,
            p_direccion: direccion,
            p_nombre_admin: nombre
        });
        if (rpcErr) {
            return showAlert('Cuenta creada, pero falló el registro de la empresa: ' + rpcErr.message);
        }

        await sb.from('usuarios_roles').update({ correo_contacto: email }).eq('user_id', authData.user.id);

        const { data: loginData, error: loginErr } = await sb.auth.signInWithPassword({ email, password });
        if (loginErr) {
            return showAlert('Empresa registrada. Revise o confirme su correo electrónico para iniciar sesión.');
        }
        if (loginData?.user) {
            currentUser = loginData.user;
            await initDashboard();
        }
    } catch (err) {
        showAlert('Error inesperado durante el registro: ' + (err.message || err));
    }
});

document.getElementById('btn-logout').addEventListener('click', () => {
    cerrarSesionSegura('Cierre de sesión manual');
});

function mostrarPantallaLogin() {
    detenerMonitorSesion();
    currentUser = null;
    currentOrg = null;
    facturasCache = [];
    egresosCache = [];
    proformasCache = [];
    serviciosCache = [];
    clientesCache = [];
    catalogoCache = [];
    document.getElementById('app-screen').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
    mostrarFormularioAuth('login-form');
}

if (sb) {
    sb.auth.onAuthStateChange(async (event, session) => {
        if (event === 'PASSWORD_RECOVERY' && session?.user) {
            const nuevaClave = prompt('Ingrese su nueva contraseña (mín. 8 caracteres, mayúscula, minúscula, número y símbolo especial):');
            if (!nuevaClave) return;
            if (!validarPoliticaClave(nuevaClave)) {
                return showAlert('La nueva contraseña no cumple con la política mínima de seguridad.');
            }
            const { error: updErr } = await sb.auth.updateUser({ password: nuevaClave });
            if (updErr) {
                return showAlert('No se pudo actualizar la contraseña: ' + updErr.message);
            }
            showAlert('Contraseña actualizada correctamente. Ya puede iniciar sesión.');
            mostrarFormularioAuth('login-form');
            return;
        }

        if (session?.user) {
            if (!currentUser || currentUser.id !== session.user.id || !currentOrg) {
                currentUser = session.user;
                await initDashboard();
            }
        } else {
            mostrarPantallaLogin();
        }
    });
} else {
    showAlert('Error cargando la librería de Supabase. Verifique su conexión a internet.');
}

// ============================================================================
// 2. CONTROL DE SESIÓN EJECUTIVO Y AUDITORÍA
// ============================================================================
function storageKey(prefix) {
    return `nexora_${prefix}_${currentOrg?.id || 'default'}`;
}

function registrarEventoAuditoria(evento, detalle) {
    try {
        auditoriaCache = JSON.parse(localStorage.getItem(storageKey('auditoria')) || '[]');
    } catch {
        auditoriaCache = [];
    }
    auditoriaCache.unshift({
        fecha: new Date().toLocaleString(),
        usuario: currentUserName || currentUser?.email || 'Sistema',
        evento,
        detalle
    });
    auditoriaCache = auditoriaCache.slice(0, 50);
    localStorage.setItem(storageKey('auditoria'), JSON.stringify(auditoriaCache));
    renderAuditoriaSeguridad();
}

function renderAuditoriaSeguridad() {
    const tbody = document.getElementById('tbody-auditoria-seg');
    if (!tbody) return;
    tbody.innerHTML = auditoriaCache.map(a => `
        <tr>
            <td>${escapeHtml(a.fecha)}</td>
            <td><strong>${escapeHtml(a.usuario)}</strong></td>
            <td><span class="badge badge-neutral">${escapeHtml(a.evento)}</span></td>
            <td>${escapeHtml(a.detalle)}</td>
        </tr>
    `).join('') || '<tr><td colspan="4" class="muted-text">Sin eventos registrados.</td></tr>';
}

function cargarConfiguracionSesion() {
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey('sesion_cfg')) || '{}');
        sessionTimeoutMinutes = Number(saved.timeoutMin) || 30;
        blurLockMinutes = Number(saved.blurLockMin) || 0;
    } catch {
        sessionTimeoutMinutes = 30;
        blurLockMinutes = 0;
    }
    const selTimeout = document.getElementById('sec-timeout-min');
    const selBlur = document.getElementById('sec-blur-lock');
    if (selTimeout) selTimeout.value = String(sessionTimeoutMinutes);
    if (selBlur) selBlur.value = String(blurLockMinutes);
}

function reiniciarInactividadSesion() {
    if (!currentUser) return;
    sessionExpiresAt = Date.now() + sessionTimeoutMinutes * 60 * 1000;
    hiddenAtTimestamp = null;
    const warnModal = document.getElementById('session-warning-modal');
    if (warnModal) warnModal.classList.add('hidden');
    actualizarEstadoSesionEjecutivo();
}

window.extenderSesionActiva = () => {
    reiniciarInactividadSesion();
};

window.cerrarSesionSegura = async (motivo = 'Sesión finalizada') => {
    registrarEventoAuditoria('CIERRE_SESION', motivo);
    detenerMonitorSesion();
    const warnModal = document.getElementById('session-warning-modal');
    if (warnModal) warnModal.classList.add('hidden');
    if (sb) {
        try {
            await sb.auth.signOut();
        } catch {}
    }
    mostrarPantallaLogin();
};

function actualizarEstadoSesionEjecutivo() {
    const label = document.getElementById('session-countdown-sidebar');
    const modalLabel = document.getElementById('session-modal-countdown');
    const warnModal = document.getElementById('session-warning-modal');
    if (!sessionExpiresAt) return;

    const restMs = sessionExpiresAt - Date.now();
    if (restMs <= 0) {
        cerrarSesionSegura(`Cierre por inactividad (${sessionTimeoutMinutes} min)`);
        return;
    }

    const totalSec = Math.floor(restMs / 1000);
    const min = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const sec = String(totalSec % 60).padStart(2, '0');

    if (label) {
        label.innerText = restMs <= 2 * 60 * 1000
            ? `Inactividad próxima a vencer: ${min}:${sec}`
            : `Sesión protegida • Inactividad: ${sessionTimeoutMinutes} min`;
    }
    if (modalLabel) modalLabel.innerText = `${min}:${sec}`;

    if (restMs <= 2 * 60 * 1000 && warnModal) {
        warnModal.classList.remove('hidden');
    } else if (warnModal) {
        warnModal.classList.add('hidden');
    }
}

function iniciarMonitorSesion() {
    cargarConfiguracionSesion();
    reiniciarInactividadSesion();
    detenerMonitorSesion();
    sessionTickerInterval = setInterval(actualizarEstadoSesionEjecutivo, 1000);
}

function detenerMonitorSesion() {
    if (sessionTickerInterval) {
        clearInterval(sessionTickerInterval);
        sessionTickerInterval = null;
    }
}

['click', 'keydown', 'input', 'change', 'scroll'].forEach(evt => {
    window.addEventListener(evt, () => {
        if (!currentUser || !sessionExpiresAt) return;
        const warnModal = document.getElementById('session-warning-modal');
        if (warnModal && !warnModal.classList.contains('hidden')) return;
        sessionExpiresAt = Date.now() + sessionTimeoutMinutes * 60 * 1000;
        actualizarEstadoSesionEjecutivo();
    }, { passive: true });
});

document.addEventListener('visibilitychange', () => {
    if (!currentUser) return;
    if (document.hidden) {
        hiddenAtTimestamp = Date.now();
    } else {
        if (hiddenAtTimestamp && blurLockMinutes > 0) {
            const elapsedMin = (Date.now() - hiddenAtTimestamp) / 60000;
            if (elapsedMin >= blurLockMinutes) {
                cerrarSesionSegura(`Sesión cerrada tras ${blurLockMinutes} min en pestaña oculta`);
                return;
            }
        }
        hiddenAtTimestamp = null;
        reiniciarInactividadSesion();
    }
});

document.getElementById('form-seguridad-sesion').addEventListener('submit', (e) => {
    e.preventDefault();
    sessionTimeoutMinutes = Number(document.getElementById('sec-timeout-min').value) || 30;
    blurLockMinutes = Number(document.getElementById('sec-blur-lock').value) || 0;
    localStorage.setItem(storageKey('sesion_cfg'), JSON.stringify({
        timeoutMin: sessionTimeoutMinutes,
        blurLockMin: blurLockMinutes
    }));
    reiniciarInactividadSesion();
    registrarEventoAuditoria('POLITICA_SESION', `Inactividad: ${sessionTimeoutMinutes} min, pestaña oculta: ${blurLockMinutes} min`);
    mostrarFeedbackComercial('Política de seguridad de sesión guardada correctamente.');
});

// ============================================================================
// 3. INICIALIZACIÓN, NAVEGACIÓN Y AUTOMATIZACIÓN DE FORMULARIOS
// ============================================================================
function inicializarSelectoresGerenciales() {
    const selAnio = document.getElementById('ger-anio');
    const selMes = document.getElementById('ger-mes');
    const ahora = new Date();
    const anioActual = ahora.getFullYear();

    if (selAnio && selAnio.options.length === 0) {
        for (let y = anioActual; y >= anioActual - 5; y--) {
            const opt = document.createElement('option');
            opt.value = String(y);
            opt.textContent = String(y);
            selAnio.appendChild(opt);
        }
    }
    if (selAnio) selAnio.value = String(anioActual);
    if (selMes) selMes.value = String(ahora.getMonth());
}

function generarCodigoCorrelativo(prefijo, listaExistente, campoCodigo) {
    const anio = new Date().getFullYear();
    const base = `${prefijo}-${anio}-`;
    let maxNum = listaExistente.length;
    listaExistente.forEach(item => {
        const val = String(item?.[campoCodigo] || '');
        const match = val.match(/(\d+)$/);
        if (match) {
            const n = parseInt(match[1], 10);
            if (!Number.isNaN(n) && n >= maxNum) maxNum = n;
        }
    });
    return `${base}${String(maxNum + 1).padStart(3, '0')}`;
}

function prepararAutomatizacionPanel(panelId) {
    if (panelId === 'panel-form-proforma') {
        const codEl = document.getElementById('prf-codigo');
        if (codEl && !codEl.value.trim()) {
            codEl.value = generarCodigoCorrelativo('PRF', proformasCache, 'codigo');
        }
        const selPaquete = document.getElementById('prf-paquete-preset');
        if (selPaquete && selPaquete.value && !document.getElementById('prf-valor-servicio').value) {
            aplicarPaqueteMercado(selPaquete.value);
        } else {
            recalcularProformaMercado();
        }
    } else if (panelId === 'panel-form-servicio') {
        const codSrv = document.getElementById('srv-codigo');
        if (codSrv && !codSrv.value.trim()) {
            codSrv.value = generarCodigoCorrelativo('EXP', serviciosCache, 'codigo_expediente');
        }
        const fechaFall = document.getElementById('srv-fecha-fall');
        if (fechaFall && !fechaFall.value) {
            fechaFall.valueAsDate = new Date();
        }
        const gestorEl = document.getElementById('srv-gestor');
        if (gestorEl && !gestorEl.value.trim()) {
            gestorEl.value = currentUserName || '';
        }
        calcularResumenFinanciero('srv');
    }
}

async function initDashboard() {
    if (!currentUser || !sb) return;

    const { data: roleData, error: roleErr } = await sb
        .from('usuarios_roles')
        .select('*, organizaciones(*)')
        .eq('user_id', currentUser.id)
        .single();

    if (roleErr || !roleData || !roleData.organizaciones) {
        showAlert('Usuario autenticado, pero no tiene empresa o rol asignado en usuarios_roles.');
        return;
    }

    currentOrg = roleData.organizaciones;
    currentRole = roleData.rol || 'admin';
    currentUserName = roleData.nombre_completo || currentUser.email;

    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('app-screen').classList.remove('hidden');
    document.getElementById('sidebar-org-name').innerText = `${currentOrg.nombre_comercial} • RUC ${currentOrg.ruc}`;
    document.getElementById('sidebar-user-info').innerText = `${currentUserName} (${currentRole.toUpperCase()})`;
    document.getElementById('sidebar-rol-tag').innerText = currentRole.toUpperCase();
    document.getElementById('user-badge').innerText = currentOrg.ambiente_sri === 1 ? 'Ambiente: Pruebas' : 'Ambiente: Producción';

    document.getElementById('sri-ambiente').value = currentOrg.ambiente_sri || 1;
    document.getElementById('sri-regimen').value = currentOrg.regimen_rimpe || 'GENERAL';
    document.getElementById('sri-contabilidad').value = String(currentOrg.obligado_contabilidad || false);
    document.getElementById('sri-ruc-prov').value = currentOrg.ruc_proveedor_software || '1790000000001';
    document.getElementById('sri-estab').value = currentOrg.establecimiento || '001';
    document.getElementById('sri-pto').value = currentOrg.punto_emision || '001';
    document.getElementById('sri-secuencial').value = currentOrg.secuencial_factura || 1;
    if (currentOrg.firma_vigencia_hasta) {
        document.getElementById('sri-firma-vigencia').value = currentOrg.firma_vigencia_hasta;
        verificarVigenciaFirma(currentOrg.firma_vigencia_hasta);
    }

    inicializarSelectoresGerenciales();
    actualizarReglaIdentificacionCliente();
    iniciarMonitorSesion();
    registrarEventoAuditoria('INICIO_SESION', `Acceso autorizado (${currentRole})`);

    document.getElementById('egr-fecha').valueAsDate = new Date();
    recalcularProformaMercado();
    calcularResumenFinanciero('srv');

    await refreshAllData();
}

function verificarVigenciaFirma(fechaStr) {
    const alertBox = document.getElementById('firma-vigencia-alert');
    if (!alertBox || !fechaStr) return;
    const dias = Math.ceil((new Date(fechaStr) - new Date()) / 86400000);
    if (dias < 0) {
        alertBox.innerText = 'Aviso: el certificado de firma electrónica (.p12) se encuentra vencido.';
        alertBox.classList.remove('hidden');
    } else if (dias <= 15) {
        alertBox.innerText = `Aviso: el certificado de firma electrónica (.p12) vence en ${dias} día(s).`;
        alertBox.classList.remove('hidden');
    } else {
        alertBox.classList.add('hidden');
    }
}

document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

window.switchTab = (tabId) => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.toggle('hidden', c.id !== tabId));

    const activeBtn = document.querySelector(`.nav-btn[data-tab="${tabId}"]`);
    if (activeBtn) {
        document.getElementById('page-title').innerText = activeBtn.innerText.trim();
        document.getElementById('page-subtitle').innerText = TAB_DESCRIPTIONS[tabId] || '';
    }
    if (tabId === 'tab-direccion') {
        actualizarVistaGerencial();
    }
    if (tabId === 'tab-finanzas' || tabId === 'tab-servicios-salas') {
        recalcularFinanzas();
    }
};

window.switchSubView = (sectionId, subviewId, btnEl) => {
    const section = document.getElementById(sectionId);
    if (!section) return;
    section.querySelectorAll('.subnav-btn').forEach(b => b.classList.remove('active'));
    if (btnEl) btnEl.classList.add('active');
    section.querySelectorAll('.subview-panel').forEach(p => p.classList.toggle('hidden', p.id !== subviewId));
};

window.irAEmitirFacturaEnClientes = () => {
    switchTab('tab-finanzas');
    const btnCli = document.querySelector('#tab-finanzas .subnav-btn[data-sub="fin-clientes"]');
    switchSubView('tab-finanzas', 'fin-clientes', btnCli);
    document.getElementById('panel-facturar-cliente').classList.remove('hidden');
};

window.toggleFormPanel = (panelId) => {
    const el = document.getElementById(panelId);
    if (!el) return;
    const seraVisible = el.classList.contains('hidden');
    el.classList.toggle('hidden');
    if (seraVisible) {
        prepararAutomatizacionPanel(panelId);
    }
};

window.refreshAllData = async () => {
    if (!currentOrg?.id || isRefreshingData) return;
    isRefreshingData = true;
    try {
        await Promise.all([
            loadSalas(),
            loadProductos(),
            loadClientes(),
            loadServicios(),
            loadFacturas(),
            loadEgresos(),
            loadEquipo()
        ]);
        await loadProformas();
        renderAuditoriaSeguridad();
        recalcularFinanzas();
        actualizarVistaGerencial();
    } finally {
        isRefreshingData = false;
    }
};

// ============================================================================
// 4. DIRECCIÓN Y ANÁLISIS (POR MES / POR AÑO)
// ============================================================================
function parseFechaLocal(fechaStr) {
    if (!fechaStr) return new Date();
    if (/^\d{4}-\d{2}-\d{2}$/.test(fechaStr)) {
        const [y, m, d] = fechaStr.split('-').map(Number);
        return new Date(y, m - 1, d);
    }
    return new Date(fechaStr);
}

window.cambiarModoGerencial = () => {
    const modo = document.getElementById('ger-modo-periodo').value;
    document.getElementById('ger-wrap-anio').classList.toggle('hidden', modo === 'TODO');
    document.getElementById('ger-wrap-mes').classList.toggle('hidden', modo !== 'MES');
    actualizarVistaGerencial();
};

window.actualizarVistaGerencial = () => {
    const modo = document.getElementById('ger-modo-periodo')?.value || 'MES';
    const anioSel = Number(document.getElementById('ger-anio')?.value || new Date().getFullYear());
    const mesSel = Number(document.getElementById('ger-mes')?.value || new Date().getMonth());

    const cumpleFiltro = (fechaObj) => {
        if (modo === 'TODO') return true;
        if (fechaObj.getFullYear() !== anioSel) return false;
        if (modo === 'MES') return fechaObj.getMonth() === mesSel;
        return true;
    };

    const facsFiltradas = dedupeById(facturasCache, 'fac').filter(f => cumpleFiltro(parseFechaLocal(f.fecha_emision)));
    const egrsFiltrados = dedupeById(egresosCache, 'egr').filter(g => cumpleFiltro(parseFechaLocal(g.fecha_egreso || g.created_at)));
    const srvsFiltrados = dedupeById(serviciosCache, 'srv').filter(s => cumpleFiltro(parseFechaLocal(s.fecha_fallecimiento || s.created_at)));

    const totalIngresos = round2(facsFiltradas.reduce((acc, f) => acc + round2(f.importe_total || 0), 0));
    const totalGastos = round2(egrsFiltrados.reduce((acc, g) => acc + round2(g.monto || 0), 0));
    const gananciaBruta = round2(totalIngresos - totalGastos);
    const margenBruto = totalIngresos > 0 ? ((gananciaBruta / totalIngresos) * 100).toFixed(1) : '0.0';
    const ticketPromedio = facsFiltradas.length > 0 ? round2(totalIngresos / facsFiltradas.length) : 0;

    document.getElementById('ger-kpi-ingresos').innerText = `$${totalIngresos.toFixed(2)}`;
    document.getElementById('ger-kpi-ingresos-sub').innerText = `${facsFiltradas.length} facturas en el período`;
    document.getElementById('ger-kpi-gastos').innerText = `$${totalGastos.toFixed(2)}`;
    document.getElementById('ger-kpi-gastos-sub').innerText = `${egrsFiltrados.length} gastos registrados`;
    document.getElementById('ger-kpi-ganancia').innerText = `$${gananciaBruta.toFixed(2)}`;
    document.getElementById('ger-kpi-margen').innerText = `Margen bruto: ${margenBruto}%`;
    document.getElementById('ger-kpi-servicios').innerText = srvsFiltrados.length;
    document.getElementById('ger-kpi-ticket').innerText = `Promedio factura: $${ticketPromedio.toFixed(2)}`;

    let labels = [];
    let serieIngresos = [];
    let serieGastos = [];
    let serieGanancias = [];

    if (modo === 'MES') {
        const diasEnMes = new Date(anioSel, mesSel + 1, 0).getDate();
        document.getElementById('chart-evolucion-titulo').innerText = `Evolución Diaria — ${NOMBRES_MESES[mesSel]} ${anioSel}`;
        document.getElementById('chart-evolucion-sub').innerText = 'Comparativo diario de ingresos, gastos y ganancia bruta';

        for (let d = 1; d <= diasEnMes; d++) {
            labels.push(`Día ${d}`);
            const ingDia = round2(facsFiltradas
                .filter(f => parseFechaLocal(f.fecha_emision).getDate() === d)
                .reduce((a, b) => a + round2(b.importe_total || 0), 0));
            const gasDia = round2(egrsFiltrados
                .filter(g => parseFechaLocal(g.fecha_egreso || g.created_at).getDate() === d)
                .reduce((a, b) => a + round2(b.monto || 0), 0));
            serieIngresos.push(ingDia);
            serieGastos.push(gasDia);
            serieGanancias.push(round2(ingDia - gasDia));
        }
    } else if (modo === 'ANIO') {
        document.getElementById('chart-evolucion-titulo').innerText = `Evolución Mensual — Año ${anioSel}`;
        document.getElementById('chart-evolucion-sub').innerText = 'Comparativo mensual (Enero a Diciembre) de ingresos, gastos y ganancia bruta';

        for (let m = 0; m < 12; m++) {
            labels.push(NOMBRES_MESES[m].slice(0, 3));
            const ingMes = round2(facsFiltradas
                .filter(f => parseFechaLocal(f.fecha_emision).getMonth() === m)
                .reduce((a, b) => a + round2(b.importe_total || 0), 0));
            const gasMes = round2(egrsFiltrados
                .filter(g => parseFechaLocal(g.fecha_egreso || g.created_at).getMonth() === m)
                .reduce((a, b) => a + round2(b.monto || 0), 0));
            serieIngresos.push(ingMes);
            serieGastos.push(gasMes);
            serieGanancias.push(round2(ingMes - gasMes));
        }
    } else {
        document.getElementById('chart-evolucion-titulo').innerText = 'Evolución Anual Histórica';
        document.getElementById('chart-evolucion-sub').innerText = 'Comparativo consolidado por año';
        const aniosSet = new Set([new Date().getFullYear()]);
        facturasCache.forEach(f => aniosSet.add(parseFechaLocal(f.fecha_emision).getFullYear()));
        egresosCache.forEach(g => aniosSet.add(parseFechaLocal(g.fecha_egreso || g.created_at).getFullYear()));
        const aniosOrdenados = Array.from(aniosSet).sort((a, b) => a - b);

        aniosOrdenados.forEach(y => {
            labels.push(String(y));
            const ingY = round2(facturasCache
                .filter(f => parseFechaLocal(f.fecha_emision).getFullYear() === y)
                .reduce((a, b) => a + round2(b.importe_total || 0), 0));
            const gasY = round2(egresosCache
                .filter(g => parseFechaLocal(g.fecha_egreso || g.created_at).getFullYear() === y)
                .reduce((a, b) => a + round2(b.monto || 0), 0));
            serieIngresos.push(ingY);
            serieGastos.push(gasY);
            serieGanancias.push(round2(ingY - gasY));
        });
    }

    const filasTabla = labels.map((lbl, i) => {
        const ing = serieIngresos[i];
        const gas = serieGastos[i];
        const gan = serieGanancias[i];
        if (modo === 'MES' && ing === 0 && gas === 0) return '';
        const mrg = ing > 0 ? ((gan / ing) * 100).toFixed(1) : '0.0';
        return `
        <tr>
            <td><strong>${escapeHtml(lbl)}</strong></td>
            <td>$${ing.toFixed(2)}</td>
            <td>$${gas.toFixed(2)}</td>
            <td><strong>$${gan.toFixed(2)}</strong></td>
            <td><span class="badge ${gan >= 0 ? 'badge-success' : 'badge-danger'}">${mrg}%</span></td>
        </tr>`;
    }).filter(Boolean);

    document.getElementById('tbody-gerencial-consolidado').innerHTML = filasTabla.join('') ||
        '<tr><td colspan="5" class="muted-text">No existen movimientos financieros registrados en el período seleccionado.</td></tr>';

    renderizarGraficosGerenciales(labels, serieIngresos, serieGastos, serieGanancias, egrsFiltrados);
};

function renderizarGraficosGerenciales(labels, serieIngresos, serieGastos, serieGanancias, egrsFiltrados) {
    if (typeof Chart === 'undefined') return;

    const ctxEv = document.getElementById('chart-gerencial-evolucion');
    if (ctxEv) {
        if (chartEvolucionInstance) chartEvolucionInstance.destroy();
        chartEvolucionInstance = new Chart(ctxEv, {
            type: 'bar',
            data: {
                labels,
                datasets: [
                    { label: 'Ingresos ($)', data: serieIngresos, backgroundColor: '#0f172a', borderRadius: 4 },
                    { label: 'Gastos ($)', data: serieGastos, backgroundColor: '#94a3b8', borderRadius: 4 },
                    {
                        type: 'line',
                        label: 'Ganancia Bruta ($)',
                        data: serieGanancias,
                        borderColor: '#b45309',
                        backgroundColor: '#b45309',
                        borderWidth: 2,
                        tension: 0.25,
                        pointRadius: 3
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'top' } },
                scales: { y: { beginAtZero: true } }
            }
        });
    }

    const ctxGas = document.getElementById('chart-gerencial-gastos');
    if (ctxGas) {
        if (chartGastosInstance) chartGastosInstance.destroy();
        const porCat = {};
        egrsFiltrados.forEach(g => {
            const cat = g.categoria_egreso || 'OTROS';
            porCat[cat] = round2((porCat[cat] || 0) + round2(g.monto || 0));
        });
        const catLabels = Object.keys(porCat);
        const catVals = Object.values(porCat);

        chartGastosInstance = new Chart(ctxGas, {
            type: 'doughnut',
            data: {
                labels: catLabels.length > 0 ? catLabels : ['Sin gastos en período'],
                datasets: [{
                    data: catVals.length > 0 ? catVals : [1],
                    backgroundColor: catVals.length > 0
                        ? ['#0f172a', '#b45309', '#334155', '#64748b', '#d97706', '#94a3b8']
                        : ['#e2e8f0']
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } }
            }
        });
    }
}

// ============================================================================
// PAQUETES DE MERCADO Y CÁLCULOS FINANCIEROS DE PROFORMAS / SERVICIOS
// ============================================================================
window.aplicarPaqueteMercado = (clavePaquete) => {
    const pq = PAQUETES_MERCADO[clavePaquete];
    if (!pq) {
        recalcularProformaMercado();
        return;
    }

    const setVal = (id, v) => {
        const el = document.getElementById(id);
        if (el) el.value = String(v);
    };

    setVal('prf-modalidad-plan', pq.modalidad);
    setVal('prf-cat-sala', pq.sala);
    setVal('prf-cat-ataud', pq.ataud);
    setVal('prf-cat-cafeteria', pq.cafeteria);
    setVal('prf-cat-nicho', pq.nicho);
    setVal('prf-cat-arreglo', pq.arreglo);
    setVal('prf-cantidad', pq.cantidad);
    setVal('prf-descuento-pct', pq.descuentoPct);
    setVal('prf-nombre-seguro', pq.seguro);
    setVal('prf-cobertura-seguro', pq.cobertura);
    setVal('prf-notas', pq.notas);

    recalcularProformaMercado();
};

window.autocompletarSolicitanteDesdeCliente = (clienteId) => {
    if (!clienteId) return;
    const cli = clientesCache.find(c => String(c.id) === String(clienteId));
    if (!cli) return;

    const metaMap = obtenerMetadatosClientes();
    const meta = metaMap[cli.id] || { convenio: 'Particular', sector: 'Quito' };

    const tipoLimpio = formatearTipoIdLimpio(cli.tipo_identificacion);
    const tipoSelectVal = tipoLimpio === 'RUC' ? 'RUC' : (tipoLimpio === 'Pasaporte' ? 'PASAPORTE' : 'CEDULA');

    const elNombre = document.getElementById('prf-nombre');
    const elTipoId = document.getElementById('prf-tipo-id');
    const elId = document.getElementById('prf-identificacion');
    const elTel = document.getElementById('prf-telefono');
    const elCorreo = document.getElementById('prf-correo');
    const elUbi = document.getElementById('prf-ubicacion');
    const elSeg = document.getElementById('prf-nombre-seguro');

    if (elNombre) elNombre.value = cli.razon_social || '';
    if (elTipoId) elTipoId.value = tipoSelectVal;
    if (elId) elId.value = cli.identificacion || '';
    if (elTel) elTel.value = cli.telefono_whatsapp || '';
    if (elCorreo && cli.correo) elCorreo.value = cli.correo;
    if (elUbi && !elUbi.value.trim()) elUbi.value = cli.direccion || meta.sector || '';
    if (elSeg) elSeg.value = meta.convenio || 'Particular';
};

window.autocompletarServicioDesdeCliente = (clienteId) => {
    if (!clienteId) return;
    const cli = clientesCache.find(c => String(c.id) === String(clienteId));
    if (!cli) return;

    const metaMap = obtenerMetadatosClientes();
    const meta = metaMap[cli.id] || { convenio: 'Particular', sector: 'Quito' };
    const elSeg = document.getElementById('srv-nombre-seguro');
    if (elSeg && (!elSeg.value.trim() || elSeg.value.trim() === 'Particular')) {
        elSeg.value = meta.convenio || 'Particular';
    }
};

function obtenerLineasDetalleProformaDesdeForm() {
    const cant = Math.max(1, parseInt(document.getElementById('prf-cantidad')?.value, 10) || 1);
    const mapeo = [
        { id: 'prf-cat-ataud', defecto: 'Cofre / Ataúd o Urna' },
        { id: 'prf-cat-sala', defecto: 'Sala de Velación / Capilla' },
        { id: 'prf-cat-cafeteria', defecto: 'Cafetería y Atenciones' },
        { id: 'prf-cat-nicho', defecto: 'Camposanto / Nicho / Cremación' },
        { id: 'prf-cat-arreglo', defecto: 'Arreglos, Trámites y Traslado' }
    ];

    return mapeo.map((item, idx) => {
        const sel = document.getElementById(item.id);
        const opt = sel?.options[sel.selectedIndex];
        const label = opt?.dataset?.label || item.defecto;
        const unitario = round2(sel?.value || 0);
        const subtotal = round2(unitario * cant);
        return {
            item: idx + 1,
            descripcion: label,
            cantidad: cant,
            unitario,
            subtotal
        };
    });
}

window.recalcularProformaMercado = () => {
    const lineas = obtenerLineasDetalleProformaDesdeForm();
    const totalCalculado = round2(lineas.reduce((acc, l) => acc + round2(l.subtotal), 0));

    const srvInput = document.getElementById('prf-valor-servicio');
    if (srvInput) srvInput.value = totalCalculado.toFixed(2);
    calcularResumenFinanciero('prf');
};

function calcularMontosServicio(valorServicioRaw, descuentoPctRaw, coberturaSeguroRaw) {
    const valorServicio = round2(Math.max(0, Number(valorServicioRaw) || 0));
    const descuentoPct = round2(Math.min(100, Math.max(0, Number(descuentoPctRaw) || 0)));
    const coberturaSeguro = round2(Math.max(0, Number(coberturaSeguroRaw) || 0));

    const valorDescuento = round2(valorServicio * (descuentoPct / 100));
    const subtotalConDescuento = round2(Math.max(0, valorServicio - valorDescuento));
    const totalNeto = round2(Math.max(0, subtotalConDescuento - coberturaSeguro));

    return { valorServicio, descuentoPct, coberturaSeguro, valorDescuento, totalNeto };
}

window.calcularResumenFinanciero = (prefijo) => {
    const srvEl = document.getElementById(`${prefijo}-valor-servicio`);
    const descEl = document.getElementById(`${prefijo}-descuento-pct`);
    const segEl = document.getElementById(`${prefijo}-cobertura-seguro`);
    if (!srvEl || !descEl || !segEl) return;

    const calc = calcularMontosServicio(srvEl.value, descEl.value, segEl.value);
    document.getElementById(`${prefijo}-calc-servicio`).innerText = `$${calc.valorServicio.toFixed(2)}`;
    document.getElementById(`${prefijo}-calc-pct-lbl`).innerText = `${calc.descuentoPct.toFixed(1)}%`;
    document.getElementById(`${prefijo}-calc-desc-monto`).innerText = `-$${calc.valorDescuento.toFixed(2)}`;
    document.getElementById(`${prefijo}-calc-seguro`).innerText = `-$${calc.coberturaSeguro.toFixed(2)}`;
    document.getElementById(`${prefijo}-calc-neto`).innerText = `$${calc.totalNeto.toFixed(2)}`;
};

function normalizarTelefonoWA(rawPhone) {
    let digits = String(rawPhone || '').replace(/\D/g, '');
    if (digits.startsWith('0') && digits.length === 10) digits = '593' + digits.slice(1);
    return digits;
}

// ============================================================================
// PROFORMAS COMPLETAS, ENVÍO (WHATSAPP / CORREO) Y CIERRE DE TRATO
// ============================================================================
function resumenCategoriasProforma() {
    const paqueteSel = document.getElementById('prf-paquete-preset');
    const paqueteNombre = paqueteSel?.value && PAQUETES_MERCADO[paqueteSel.value]
        ? `${PAQUETES_MERCADO[paqueteSel.value].nombre} • `
        : '';
    const modalidad = document.getElementById('prf-modalidad-plan')?.value || 'INHUMACION';
    const lineas = obtenerLineasDetalleProformaDesdeForm();
    const rubros = lineas.map(l => l.descripcion).filter(Boolean).join(' • ');
    return `${paqueteNombre}[${modalidad}] ${rubros}`;
}

function construirLineasParaProforma(p) {
    if (Array.isArray(p.lineasDetalle) && p.lineasDetalle.length > 0) {
        return p.lineasDetalle;
    }
    const cant = Math.max(1, parseInt(p.cantidad || 1, 10) || 1);
    const totalBase = round2(p.valorServicio || p.totalNeto || 0);
    const partes = String(p.rubrosResumen || '')
        .replace(/^\[[^\]]+\]\s*/, '')
        .split('•')
        .map(s => s.trim())
        .filter(Boolean);

    if (partes.length > 0) {
        const unit = round2(totalBase / (partes.length * cant));
        return partes.map((desc, idx) => ({
            item: idx + 1,
            descripcion: desc,
            cantidad: cant,
            unitario: unit,
            subtotal: round2(unit * cant)
        }));
    }

    return [{
        item: 1,
        descripcion: p.notas || 'Servicio exequial integral',
        cantidad: cant,
        unitario: round2(totalBase / cant),
        subtotal: totalBase
    }];
}

function construirEstructuraCompletaProforma(p) {
    const orgNombre = currentOrg?.nombre_comercial || currentOrg?.razon_social || 'Nexora Suite';
    const orgRuc = currentOrg?.ruc || '-';
    const orgDir = currentOrg?.direccion_matriz || '-';
    const orgTel = currentOrg?.telefono || currentOrg?.telefono_whatsapp || '-';
    const orgMail = currentOrg?.correo || currentUser?.email || '-';

    const validez = parseInt(p.validezDias || 15, 10) || 15;
    const lineas = construirLineasParaProforma(p);
    const subtotal = round2(p.valorServicio || lineas.reduce((a, b) => a + round2(b.subtotal || 0), 0));
    const descMonto = round2(subtotal * (round2(p.descuentoPct || 0) / 100));
    const cobertura = round2(p.coberturaSeguro || 0);
    const totalPagar = round2(Math.max(0, subtotal - descMonto - cobertura));

    const textoPlano = [
        `PROFORMA DE SERVICIOS FUNERARIOS`,
        `N.º de Proforma: ${p.codigo}`,
        `Fecha de emisión: ${p.fecha}`,
        `Validez de la oferta: ${validez} días calendario`,
        ``,
        `1. Datos de la funeraria`,
        `- Razón social / Nombre comercial: ${orgNombre}`,
        `- RUC / Identificación fiscal: ${orgRuc}`,
        `- Dirección: ${orgDir}`,
        `- Teléfono / WhatsApp: ${orgTel}`,
        `- Correo electrónico: ${orgMail}`,
        ``,
        `2. Datos del solicitante / Contratante`,
        `- Nombres y apellidos: ${p.nombre}`,
        `- Cédula / ID (${p.tipoId || 'ID'}): ${p.identificacion || '-'}`,
        `- Teléfono: ${p.telefono || '-'}`,
        `- Parentesco / Relación: ${p.parentesco || 'Familiar'}`,
        `- Nombre del fallecido (si aplica): ${p.fallecido || 'Por asignar'}`,
        ``,
        `3. Detalle del servicio y costos`,
        ...lineas.map(l => `- [${l.item}] ${l.descripcion} | Cant: ${l.cantidad} | V. Unit: $${round2(l.unitario).toFixed(2)} | Subtotal: $${round2(l.subtotal).toFixed(2)}`),
        ``,
        `- Subtotal: $${subtotal.toFixed(2)}`,
        `- Descuento (${round2(p.descuentoPct || 0).toFixed(1)}%): -$${descMonto.toFixed(2)}`,
        `- Cobertura / Convenio (${p.nombreSeguro || 'Particular'}): -$${cobertura.toFixed(2)}`,
        `- TOTAL A PAGAR: $${totalPagar.toFixed(2)}`,
        ``,
        `4. Condiciones comerciales`,
        `- Forma de pago: ${p.formaPago || 'Efectivo'}`,
        `- Condiciones: ${p.condiciones || 'Anticipo al confirmar el servicio; saldo según acuerdo o convenio.'}`,
        `- Observaciones: ${p.notas || 'Sin observaciones adicionales.'}`,
        `Firma / Sello autorizado: ___________________________`
    ].join('\n');

    const filasHtml = lineas.map(l => `
        <tr>
            <td>${escapeHtml(l.item)}</td>
            <td>${escapeHtml(l.descripcion)}</td>
            <td style="text-align:center;">${escapeHtml(l.cantidad)}</td>
            <td style="text-align:right;">$${round2(l.unitario).toFixed(2)}</td>
            <td style="text-align:right;"><strong>$${round2(l.subtotal).toFixed(2)}</strong></td>
        </tr>
    `).join('');

    const htmlHoja = `
        <div class="prf-doc-header">
            <h4>PROFORMA DE SERVICIOS FUNERARIOS</h4>
            <div class="prf-meta-grid">
                <div><strong>N.º de Proforma:</strong> ${escapeHtml(p.codigo)}</div>
                <div><strong>Fecha de emisión:</strong> ${escapeHtml(p.fecha)}</div>
                <div><strong>Validez de la oferta:</strong> ${escapeHtml(validez)} días calendario</div>
            </div>
        </div>

        <div class="prf-sec">
            <h5>1. Datos de la funeraria</h5>
            <ul>
                <li><strong>Razón social / Nombre comercial:</strong> ${escapeHtml(orgNombre)}</li>
                <li><strong>RUC / Identificación fiscal:</strong> ${escapeHtml(orgRuc)}</li>
                <li><strong>Dirección:</strong> ${escapeHtml(orgDir)}</li>
                <li><strong>Teléfono / WhatsApp:</strong> ${escapeHtml(orgTel)}</li>
                <li><strong>Correo electrónico:</strong> ${escapeHtml(orgMail)}</li>
            </ul>
        </div>

        <div class="prf-sec">
            <h5>2. Datos del solicitante / Contratante</h5>
            <ul>
                <li><strong>Nombres y apellidos:</strong> ${escapeHtml(p.nombre)}</li>
                <li><strong>Cédula / ID (${escapeHtml(p.tipoId || 'ID')}):</strong> ${escapeHtml(p.identificacion || '-')}</li>
                <li><strong>Teléfono:</strong> ${escapeHtml(p.telefono || '-')}</li>
                <li><strong>Parentesco / Relación:</strong> ${escapeHtml(p.parentesco || 'Familiar')}</li>
                <li><strong>Nombre del fallecido (si aplica):</strong> ${escapeHtml(p.fallecido || 'Por asignar')}</li>
            </ul>
        </div>

        <div class="prf-sec">
            <h5>3. Detalle del servicio y costos</h5>
            <table class="prf-mini-table">
                <thead>
                    <tr>
                        <th>Ítem</th>
                        <th>Descripción del servicio / insumo</th>
                        <th style="text-align:center;">Cant.</th>
                        <th style="text-align:right;">V. Unitario</th>
                        <th style="text-align:right;">Subtotal</th>
                    </tr>
                </thead>
                <tbody>${filasHtml}</tbody>
            </table>
            <div class="prf-totales-box">
                <div><span>Subtotal:</span><strong>$${subtotal.toFixed(2)}</strong></div>
                <div><span>Descuento (${escapeHtml(round2(p.descuentoPct || 0).toFixed(1))}%):</span><strong>-$${descMonto.toFixed(2)}</strong></div>
                <div><span>Convenio (${escapeHtml(p.nombreSeguro || 'Particular')}):</span><strong>-$${cobertura.toFixed(2)}</strong></div>
                <div class="prf-total-final"><span>TOTAL A PAGAR:</span><strong>$${totalPagar.toFixed(2)}</strong></div>
            </div>
        </div>

        <div class="prf-sec">
            <h5>4. Condiciones comerciales</h5>
            <ul>
                <li><strong>Forma de pago:</strong> ${escapeHtml(p.formaPago || 'Efectivo')}</li>
                <li><strong>Condiciones:</strong> ${escapeHtml(p.condiciones || 'Anticipo al confirmar el servicio; saldo según acuerdo o convenio.')}</li>
                <li><strong>Observaciones:</strong> ${escapeHtml(p.notas || 'Sin observaciones adicionales.')}</li>
            </ul>
            <p class="prf-firma">Firma / Sello autorizado: ___________________________</p>
        </div>
    `;

    return { textoPlano, htmlHoja };
}

async function loadProformas() {
    let loaded = [];
    try {
        const { data, error } = await sb.from('proformas_cotizaciones').select('*').eq('organizacion_id', currentOrg.id).order('created_at', { ascending: false });
        if (!error && Array.isArray(data)) {
            loaded = data.map(r => ({
                id: r.id,
                fecha: new Date(r.created_at).toLocaleDateString(),
                codigo: r.codigo_proforma,
                nombre: r.prospecto_nombre,
                tipoId: r.tipo_identificacion || 'CEDULA',
                identificacion: r.identificacion || '',
                telefono: r.prospecto_telefono || '',
                correo: r.prospecto_correo || '',
                parentesco: r.parentesco || 'Familiar',
                fallecido: r.fallecido_nombre || 'Por asignar',
                validezDias: parseInt(r.validez_dias || 15, 10) || 15,
                ubicacion: r.ubicacion_sector || '',
                rubrosResumen: r.rubros_resumen || '',
                cantidad: Math.max(1, parseInt(r.cantidad || 1, 10) || 1),
                nombreSeguro: r.nombre_seguro || 'Particular',
                coberturaSeguro: round2(r.valor_cobertura_seguro || 0),
                valorServicio: round2(r.valor_servicio_funerario || 0),
                descuentoPct: round2(r.descuento_porcentaje || 0),
                totalNeto: round2(r.valor_total_neto || 0),
                formaPago: r.forma_pago || 'Efectivo',
                condiciones: r.condiciones_comerciales || 'Anticipo al confirmar el servicio; saldo según acuerdo o convenio.',
                estado: r.estado_seguimiento || 'COTIZACION_EMITIDA',
                notas: r.notas || ''
            }));
        }
    } catch {
        loaded = [];
    }

    if (loaded.length === 0) {
        try {
            loaded = JSON.parse(localStorage.getItem(storageKey('proformas')) || '[]');
        } catch {
            loaded = [];
        }
    }
    proformasCache = dedupeById(loaded, 'prf');
    renderProformas();
    poblarSelectProformasFactura();
}

function poblarSelectProformasFactura() {
    const sel = document.getElementById('fac-proforma-ref');
    if (!sel) return;
    sel.innerHTML = '<option value="">-- Sin proforma vinculada --</option>' +
        proformasCache.map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.codigo)} - ${escapeHtml(p.nombre)} ($${round2(p.totalNeto).toFixed(2)})</option>`).join('');
}

document.getElementById('form-proforma').addEventListener('submit', async (e) => {
    e.preventDefault();
    const calc = calcularMontosServicio(
        document.getElementById('prf-valor-servicio').value,
        document.getElementById('prf-descuento-pct').value,
        document.getElementById('prf-cobertura-seguro').value
    );

    const item = {
        id: Date.now().toString(),
        fecha: new Date().toLocaleDateString(),
        codigo: document.getElementById('prf-codigo').value.trim(),
        nombre: document.getElementById('prf-nombre').value.trim(),
        parentesco: document.getElementById('prf-parentesco')?.value.trim() || 'Familiar',
        fallecido: document.getElementById('prf-fallecido')?.value.trim() || 'Por asignar',
        tipoId: document.getElementById('prf-tipo-id').value,
        identificacion: document.getElementById('prf-identificacion').value.trim(),
        telefono: document.getElementById('prf-telefono').value.trim(),
        correo: document.getElementById('prf-correo')?.value.trim() || '',
        ubicacion: document.getElementById('prf-ubicacion').value.trim(),
        validezDias: parseInt(document.getElementById('prf-validez-dias')?.value, 10) || 15,
        rubrosResumen: resumenCategoriasProforma(),
        lineasDetalle: obtenerLineasDetalleProformaDesdeForm(),
        cantidad: Math.max(1, parseInt(document.getElementById('prf-cantidad').value, 10) || 1),
        nombreSeguro: document.getElementById('prf-nombre-seguro').value.trim(),
        coberturaSeguro: calc.coberturaSeguro,
        valorServicio: calc.valorServicio,
        descuentoPct: calc.descuentoPct,
        totalNeto: calc.totalNeto,
        formaPago: document.getElementById('prf-forma-pago').value,
        condiciones: document.getElementById('prf-condiciones')?.value.trim() || 'Anticipo al confirmar el servicio; saldo según acuerdo o convenio.',
        estado: document.getElementById('prf-estado').value,
        notas: document.getElementById('prf-notas').value.trim()
    };

    try {
        const { data: dbRow } = await sb.from('proformas_cotizaciones').insert({
            organizacion_id: currentOrg.id,
            codigo_proforma: item.codigo,
            prospecto_nombre: item.nombre,
            prospecto_telefono: item.telefono,
            ubicacion_sector: item.ubicacion,
            nombre_seguro: item.nombreSeguro,
            valor_cobertura_seguro: item.coberturaSeguro,
            valor_servicio_funerario: item.valorServicio,
            descuento_porcentaje: item.descuentoPct,
            valor_total_neto: item.totalNeto,
            estado_seguimiento: item.estado,
            notas: item.notas
        }).select().single();
        if (dbRow?.id) item.id = dbRow.id;
    } catch {}

    proformasCache = dedupeById([item, ...proformasCache], 'prf');
    localStorage.setItem(storageKey('proformas'), JSON.stringify(proformasCache));
    e.target.reset();
    recalcularProformaMercado();
    document.getElementById('panel-form-proforma').classList.add('hidden');
    renderProformas();
    poblarSelectProformasFactura();
    recalcularFinanzas();
    mostrarFeedbackComercial(`Proforma ${item.codigo} guardada (no suma ingresos hasta facturarse). Saldo neto cotizado: $${item.totalNeto.toFixed(2)}.`);
});

window.abrirOpcionesEnvioProforma = (proformaId) => {
    const p = proformasCache.find(x => String(x.id) === String(proformaId));
    if (!p) {
        mostrarFeedbackComercial('No se encontró la proforma seleccionada.');
        return;
    }
    proformaActivaEnvio = p;
    const cliMatch = clientesCache.find(c =>
        (p.identificacion && c.identificacion === p.identificacion) ||
        (p.nombre && c.razon_social && c.razon_social.toLowerCase() === p.nombre.toLowerCase())
    );
    const correoSugerido = p.correo || cliMatch?.correo || '';
    const { textoPlano, htmlHoja } = construirEstructuraCompletaProforma(p);

    document.getElementById('env-prf-titulo').innerText = `Proforma ${p.codigo}`;
    document.getElementById('env-prf-subtitulo').innerText = `Solicitante: ${p.nombre} • Tel: ${p.telefono || 'Sin teléfono'}`;
    document.getElementById('env-prf-correo-input').value = correoSugerido;
    document.getElementById('env-prf-vista-previa').innerHTML = htmlHoja;
    document.getElementById('env-prf-texto').value = textoPlano;
    document.getElementById('enviar-proforma-modal').classList.remove('hidden');
};

window.cerrarModalEnvioProforma = () => {
    proformaActivaEnvio = null;
    document.getElementById('enviar-proforma-modal').classList.add('hidden');
};

window.enviarProformaPorWhatsApp = () => {
    const texto = document.getElementById('env-prf-texto')?.value || '';
    const tel = normalizarTelefonoWA(proformaActivaEnvio?.telefono || '');
    const url = tel
        ? `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`
        : `https://wa.me/?text=${encodeURIComponent(texto)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
};

window.enviarProformaPorCorreo = () => {
    const correo = (document.getElementById('env-prf-correo-input')?.value || '').trim();
    const texto = document.getElementById('env-prf-texto')?.value || '';
    const asunto = encodeURIComponent(`Proforma de Servicios Funerarios ${proformaActivaEnvio?.codigo || ''} - ${currentOrg?.nombre_comercial || 'Nexora Suite'}`);
    const cuerpo = encodeURIComponent(texto);
    window.location.href = `mailto:${encodeURIComponent(correo)}?subject=${asunto}&body=${cuerpo}`;
};

window.copiarTextoProformaModal = async () => {
    const texto = document.getElementById('env-prf-texto')?.value || '';
    try {
        await navigator.clipboard.writeText(texto);
        mostrarFeedbackComercial('Proforma completa copiada al portapapeles.');
    } catch {
        const area = document.getElementById('env-prf-texto');
        area.classList.remove('hidden');
        area.select();
        document.execCommand('copy');
        area.classList.add('hidden');
        mostrarFeedbackComercial('Proforma completa copiada.');
    }
};

window.imprimirProformaModal = () => {
    const htmlHoja = document.getElementById('env-prf-vista-previa')?.innerHTML || '';
    const win = window.open('', '_blank', 'width=760,height=720');
    if (!win) {
        return mostrarFeedbackComercial('Permita ventanas emergentes para imprimir o guardar en PDF.');
    }
    win.document.write(`
        <html>
        <head>
            <title>Proforma ${escapeHtml(proformaActivaEnvio?.codigo || '')}</title>
            <style>
                body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; line-height: 1.45; }
                h4 { margin-bottom: 8px; font-size: 16px; }
                h5 { margin: 14px 0 6px; font-size: 13px; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
                ul { margin: 4px 0 8px 18px; }
                table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 12px; }
                th, td { border: 1px solid #cbd5e1; padding: 6px 8px; }
                th { background: #f1f5f9; text-align: left; }
                .prf-totales-box { text-align: right; margin-top: 8px; font-size: 13px; }
                .prf-total-final { font-size: 15px; margin-top: 4px; }
                .prf-firma { margin-top: 20px; }
            </style>
        </head>
        <body>
            ${htmlHoja}
            <script>window.print();<\/script>
        </body>
        </html>
    `);
    win.document.close();
};

window.renderProformas = () => {
    const tbody = document.getElementById('tbody-proformas');
    if (!tbody) return;
    tbody.innerHTML = proformasCache.map(p => {
        const badgeClass = p.estado === 'TRATO_CERRADO'
            ? 'badge-success'
            : (p.estado === 'NO_ACEPTA' ? 'badge-danger' : 'badge-warning');
        return `
        <tr>
            <td><strong>${escapeHtml(p.codigo)}</strong><br><small class="muted-text">${escapeHtml(p.fecha)}</small></td>
            <td><strong>${escapeHtml(p.nombre)}</strong><br><small class="muted-text">${escapeHtml(p.tipoId)}: ${escapeHtml(p.identificacion || '-')} • Tel: ${escapeHtml(p.telefono)}</small></td>
            <td><small>${escapeHtml(p.rubrosResumen || p.notas)}</small><br><small class="muted-text">Cant.: ${escapeHtml(p.cantidad)} • Convenio: ${escapeHtml(p.nombreSeguro)} (-$${round2(p.coberturaSeguro).toFixed(2)}) • ${escapeHtml(p.notas || '')}</small></td>
            <td><strong>$${round2(p.totalNeto).toFixed(2)}</strong></td>
            <td><span class="badge ${badgeClass}">${escapeHtml(p.estado.replace(/_/g, ' '))}</span></td>
            <td class="btn-group">
                <button type="button" class="btn btn-sm btn-outline" onclick="abrirOpcionesEnvioProforma('${escapeHtml(p.id)}')">Enviar</button>
                <button type="button" class="btn btn-sm btn-primary" onclick="cerrarTratoYFacturarProforma('${escapeHtml(p.id)}')">Cerrar Trato y Facturar</button>
            </td>
        </tr>`;
    }).join('') || '<tr><td colspan="6" class="muted-text">No existen proformas registradas.</td></tr>';
};

function aplicarProformaAFactura(prf) {
    if (!prf) return;
    const cant = Math.max(1, parseInt(prf.cantidad || 1, 10) || 1);
    const neto = round2(Math.max(0, Number(prf.totalNeto ?? prf.valorServicio ?? 0)));
    const subtotal = round2(neto / 1.15);
    const iva = round2(neto - subtotal);
    const unitario = round2(subtotal / cant);

    facturaItems = [{
        producto_id: null,
        codigo_principal: prf.codigo || 'PRF-001',
        descripcion: `Proforma ${prf.codigo}: ${prf.rubrosResumen || prf.nombreSeguro || 'Servicio Exequial'}`,
        cantidad: cant,
        precio_unitario: unitario,
        codigo_iva: '4',
        porcentaje_iva: 15,
        precio_total_sin_impuesto: subtotal,
        valor_iva: iva
    }];
    renderFacturaItems();
}

window.cargarProformaEnFactura = (proformaId) => {
    if (!proformaId) return;
    const prf = proformasCache.find(p => String(p.id) === String(proformaId));
    if (prf) {
        aplicarProformaAFactura(prf);
        const cliMatch = clientesCache.find(c =>
            (prf.identificacion && c.identificacion === prf.identificacion) ||
            (prf.nombre && c.razon_social && c.razon_social.toLowerCase() === prf.nombre.toLowerCase())
        );
        if (cliMatch) {
            document.getElementById('fac-cliente').value = cliMatch.id;
        }
        if (prf.formaPago) {
            document.getElementById('fac-forma-pago').value = prf.formaPago;
        }
    }
};

window.cerrarTratoYFacturarProforma = async (proformaId) => {
    const prf = proformasCache.find(x => String(x.id) === String(proformaId));
    if (!prf) return;

    prf.estado = 'TRATO_CERRADO';
    localStorage.setItem(storageKey('proformas'), JSON.stringify(proformasCache));
    renderProformas();

    let clienteObj = clientesCache.find(c =>
        (prf.identificacion && c.identificacion === prf.identificacion) ||
        (prf.nombre && c.razon_social && c.razon_social.toLowerCase() === prf.nombre.toLowerCase())
    );

    if (!clienteObj && prf.nombre) {
        const codigoId = prf.tipoId === 'RUC' ? '04' : (prf.tipoId === 'PASAPORTE' ? '06' : '05');
        const idNormalizada = prf.identificacion || (codigoId === '04' ? '9999999999001' : '9999999999');
        const { data: cliCreado } = await sb.from('clientes').insert({
            organizacion_id: currentOrg.id,
            tipo_identificacion: codigoId,
            identificacion: idNormalizada,
            razon_social: prf.nombre,
            telefono_whatsapp: prf.telefono || '0999999999',
            correo: prf.correo || 'cliente@registro.local',
            direccion: prf.ubicacion || currentOrg.direccion_matriz || 'Quito'
        }).select().single();

        if (cliCreado) {
            guardarMetadatosCliente(cliCreado.id, prf.nombreSeguro || 'Particular', prf.ubicacion || 'Quito');
            await loadClientes();
            clienteObj = cliCreado;
        } else {
            const localCli = {
                id: `local-cli-${Date.now()}`,
                tipo_identificacion: codigoId,
                identificacion: idNormalizada,
                razon_social: prf.nombre,
                telefono_whatsapp: prf.telefono || '0999999999',
                correo: prf.correo || 'cliente@registro.local',
                direccion: prf.ubicacion || currentOrg.direccion_matriz || 'Quito'
            };
            clientesCache = dedupeById([localCli, ...clientesCache], 'cli');
            guardarMetadatosCliente(localCli.id, prf.nombreSeguro || 'Particular', prf.ubicacion || 'Quito');
            const selFacCli = document.getElementById('fac-cliente');
            if (selFacCli) {
                const opt = document.createElement('option');
                opt.value = localCli.id;
                opt.textContent = `${localCli.razon_social} (${localCli.identificacion})`;
                selFacCli.appendChild(opt);
            }
            clienteObj = localCli;
        }
    }

    switchTab('tab-finanzas');
    const btnCli = document.querySelector('#tab-finanzas .subnav-btn[data-sub="fin-clientes"]');
    switchSubView('tab-finanzas', 'fin-clientes', btnCli);
    document.getElementById('panel-facturar-cliente').classList.remove('hidden');

    if (clienteObj) {
        document.getElementById('fac-cliente').value = clienteObj.id;
    }
    document.getElementById('fac-forma-pago').value = prf.formaPago || 'Efectivo';
    poblarSelectProformasFactura();
    document.getElementById('fac-proforma-ref').value = prf.id;

    aplicarProformaAFactura(prf);
    mostrarFeedbackComercial(`Trato cerrado para ${prf.nombre}. Todos los datos de la proforma fueron cargados; verifique y pulse "Emitir Factura y Registrar Ingreso".`);
};

// ============================================================================
// SALAS DE VELACIÓN (SEMÁFORO: DISPONIBLE / OCUPADA / DESINFECCION)
// ============================================================================
function siguienteEstadoSala(estadoActual) {
    if (estadoActual === 'DISPONIBLE') return 'OCUPADA';
    if (estadoActual === 'OCUPADA') return 'DESINFECCION';
    return 'DISPONIBLE';
}

function etiquetaEstadoSala(estado) {
    if (estado === 'DESINFECCION') return 'LIMPIEZA / DESINFECCIÓN';
    return estado || 'DISPONIBLE';
}

function badgeClaseSala(estado) {
    if (estado === 'DISPONIBLE') return 'badge-success';
    if (estado === 'DESINFECCION') return 'badge-info';
    return 'badge-warning';
}

async function loadSalas() {
    const { data } = await sb.from('salas_velacion').select('*').eq('organizacion_id', currentOrg.id).order('nombre');
    const salas = dedupeById(data || [], 'sala');

    const disp = salas.filter(s => s.estado === 'DISPONIBLE').length;
    const ocup = salas.filter(s => s.estado === 'OCUPADA').length;
    const desinf = salas.filter(s => s.estado === 'DESINFECCION').length;

    document.getElementById('stat-salas').innerText = disp;
    const detSalas = document.getElementById('stat-salas-detalle');
    if (detSalas) detSalas.innerText = `${ocup} ocupadas • ${desinf} en desinfección`;

    document.getElementById('tbody-salas').innerHTML = salas.map(s => {
        const accionLabel = s.estado === 'DISPONIBLE'
            ? 'Marcar Ocupada'
            : (s.estado === 'OCUPADA' ? 'Pasar a Desinfección' : 'Habilitar Sala');
        return `
        <tr>
            <td><strong>${escapeHtml(s.nombre)}</strong><br><small class="muted-text">${escapeHtml(s.direccion_sucursal || 'Sede Principal')}</small></td>
            <td>${escapeHtml(s.capacidad_personas)} pers.</td>
            <td><span class="badge ${badgeClaseSala(s.estado)}">${escapeHtml(etiquetaEstadoSala(s.estado))}</span></td>
            <td><button class="btn btn-sm btn-outline" onclick="toggleSala('${escapeHtml(s.id)}', '${escapeHtml(s.estado)}')">${accionLabel}</button></td>
        </tr>`;
    }).join('') || '<tr><td colspan="4" class="muted-text">No hay salas registradas.</td></tr>';

    document.getElementById('srv-sala').innerHTML = '<option value="">-- Sin sala asignada --</option>' +
        salas.map(s => {
            const extra = s.estado === 'DISPONIBLE' ? '' : ` [${etiquetaEstadoSala(s.estado)}]`;
            return `<option value="${escapeHtml(s.id)}">${escapeHtml(s.nombre)}${escapeHtml(extra)}</option>`;
        }).join('');
}

document.getElementById('form-sala').addEventListener('submit', async (e) => {
    e.preventDefault();
    await sb.from('salas_velacion').insert({
        organizacion_id: currentOrg.id,
        nombre: document.getElementById('sala-nombre').value,
        capacidad_personas: parseInt(document.getElementById('sala-capacidad').value, 10) || 40,
        direccion_sucursal: document.getElementById('sala-direccion').value
    });
    e.target.reset();
    document.getElementById('panel-form-sala').classList.add('hidden');
    loadSalas();
});

window.toggleSala = async (id, estadoActual) => {
    const nuevo = siguienteEstadoSala(estadoActual);
    await sb.from('salas_velacion').update({ estado: nuevo }).eq('id', id);
    await Promise.all([loadSalas(), loadServicios()]);
};

// ============================================================================
// INVENTARIO Y TARIFARIO
// ============================================================================
async function loadProductos() {
    const { data } = await sb.from('productos_servicios').select('*').eq('organizacion_id', currentOrg.id).order('nombre');
    const prods = dedupeById(data || [], 'prod');
    catalogoCache = prods;

    const criticos = prods.filter(p => p.tipo === 'BIEN' && Number(p.stock_actual) <= Number(p.stock_minimo));
    const alertasEl = document.getElementById('resumen-alertas-lista');
    if (alertasEl) {
        const itemsHtml = [];
        if (criticos.length > 0) {
            itemsHtml.push(`<div class="status-item"><strong>Stock mínimo alcanzado:</strong> ${escapeHtml(criticos.map(c => `${c.nombre} (${c.stock_actual} unid.)`).join(', '))}</div>`);
        } else {
            itemsHtml.push('<div class="status-item">Inventario de cofres, urnas y suministros dentro de niveles operativos normales.</div>');
        }
        itemsHtml.push(`<div class="status-item"><strong>Ambiente Operativo:</strong> ${currentOrg.ambiente_sri === 1 ? 'Pruebas' : 'Producción'} • Secuencial actual: ${escapeHtml(currentOrg.secuencial_factura || 1)}</div>`);
        alertasEl.innerHTML = itemsHtml.join('');
    }

    document.getElementById('tbody-productos').innerHTML = prods.map(p => `
        <tr>
            <td>${escapeHtml(p.codigo_principal)}</td>
            <td><strong>${escapeHtml(p.nombre)}</strong></td>
            <td>${escapeHtml(p.categoria)}</td>
            <td>$${round2(p.precio_unitario).toFixed(2)}</td>
            <td>${escapeHtml(p.porcentaje_iva)}%</td>
            <td><span class="badge ${p.tipo === 'BIEN' && p.stock_actual <= p.stock_minimo ? 'badge-danger' : 'badge-success'}">${escapeHtml(p.stock_actual)}</span></td>
            <td><button class="btn btn-sm btn-outline" onclick="sumarStock('${escapeHtml(p.id)}', ${Number(p.stock_actual)})">+1 Ingreso</button></td>
        </tr>
    `).join('') || '<tr><td colspan="7" class="muted-text">No hay ítems registrados.</td></tr>';

    document.getElementById('srv-ataud').innerHTML = '<option value="">-- Seleccionar Cofre / Urna --</option>' +
        prods.filter(p => p.categoria === 'ATAUD' || p.categoria === 'URNA')
             .map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.nombre)} (Disponible: ${escapeHtml(p.stock_actual)})</option>`).join('');

    document.getElementById('fac-select-prod').innerHTML = '<option value="">-- Seleccionar ítem del tarifario --</option>' +
        prods.map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.codigo_principal)} - ${escapeHtml(p.nombre)} ($${round2(p.precio_unitario).toFixed(2)} + IVA ${escapeHtml(p.porcentaje_iva)}%)</option>`).join('');
}

document.getElementById('form-producto').addEventListener('submit', async (e) => {
    e.preventDefault();
    const iva = document.getElementById('prod-iva').value;
    await sb.from('productos_servicios').insert({
        organizacion_id: currentOrg.id,
        codigo_principal: document.getElementById('prod-codigo').value,
        nombre: document.getElementById('prod-nombre').value,
        categoria: document.getElementById('prod-categoria').value,
        tipo: document.getElementById('prod-tipo').value,
        precio_unitario: round2(document.getElementById('prod-precio').value),
        codigo_iva: iva === '15' ? '4' : '0',
        porcentaje_iva: Number(iva),
        stock_actual: parseInt(document.getElementById('prod-stock').value, 10) || 0,
        stock_minimo: parseInt(document.getElementById('prod-stock-min').value, 10) || 0
    });
    e.target.reset();
    document.getElementById('panel-form-producto').classList.add('hidden');
    loadProductos();
});

window.sumarStock = async (id, actual) => {
    await sb.from('productos_servicios').update({ stock_actual: (parseInt(actual, 10) || 0) + 1 }).eq('id', id);
    loadProductos();
};

// ============================================================================
// CLIENTES Y FACTURACIÓN
// ============================================================================
function formatearTipoIdLimpio(tipoRaw) {
    const t = String(tipoRaw || '').toUpperCase();
    if (t === '04' || t.includes('RUC')) return 'RUC';
    if (t === '06' || t.includes('PASAPORTE')) return 'Pasaporte';
    return 'Cédula';
}

window.actualizarReglaIdentificacionCliente = () => {
    const tipo = document.getElementById('cli-tipo-id')?.value || 'CEDULA';
    const lbl = document.getElementById('lbl-cli-identificacion');
    const inp = document.getElementById('cli-identificacion');
    if (!lbl || !inp) return;

    if (tipo === 'CEDULA') {
        lbl.innerText = 'Número de Cédula (10 dígitos) *';
        inp.maxLength = 10;
        inp.placeholder = 'Ej. 1712345678';
    } else if (tipo === 'RUC') {
        lbl.innerText = 'Número de RUC (13 dígitos) *';
        inp.maxLength = 13;
        inp.placeholder = 'Ej. 1790000000001';
    } else {
        lbl.innerText = 'Número de Pasaporte (6 a 15 caracteres) *';
        inp.maxLength = 15;
        inp.placeholder = 'Ej. AB123456';
    }
};

function validarIdentificacionPorTipo(tipo, numero) {
    const limpio = String(numero || '').trim();
    if (tipo === 'CEDULA') return /^\d{10}$/.test(limpio);
    if (tipo === 'RUC') return /^\d{13}$/.test(limpio);
    return /^[A-Za-z0-9]{6,15}$/.test(limpio);
}

function obtenerMetadatosClientes() {
    try {
        return JSON.parse(localStorage.getItem(storageKey('clientes_meta')) || '{}');
    } catch {
        return {};
    }
}

function guardarMetadatosCliente(clienteId, convenio, sector) {
    const meta = obtenerMetadatosClientes();
    meta[clienteId] = { convenio: convenio || 'Particular', sector: sector || 'Quito' };
    localStorage.setItem(storageKey('clientes_meta'), JSON.stringify(meta));
}

async function loadClientes() {
    const { data } = await sb.from('clientes').select('*').eq('organizacion_id', currentOrg.id).order('razon_social');
    const clis = dedupeById(data || [], 'cli');
    clientesCache = clis;
    const metaMap = obtenerMetadatosClientes();

    document.getElementById('tbody-clientes').innerHTML = clis.map(c => {
        const m = metaMap[c.id] || { convenio: 'Particular', sector: 'Quito' };
        return `
        <tr>
            <td><span class="badge badge-neutral">${escapeHtml(formatearTipoIdLimpio(c.tipo_identificacion))}</span> ${escapeHtml(c.identificacion)}</td>
            <td><strong>${escapeHtml(c.razon_social)}</strong><br><small class="muted-text">Convenio: ${escapeHtml(m.convenio)}</small></td>
            <td>${escapeHtml(c.telefono_whatsapp || '-')}<br><small class="muted-text">${escapeHtml(m.sector)}</small></td>
            <td>${escapeHtml(c.correo || '-')}</td>
            <td class="btn-group">
                <button class="btn btn-sm btn-primary" onclick="abrirFacturaDesdeCliente('${escapeHtml(c.id)}')">Emitir Factura</button>
            </td>
        </tr>`;
    }).join('') || '<tr><td colspan="5" class="muted-text">No hay clientes registrados.</td></tr>';

    const opts = '<option value="">-- Seleccionar Cliente --</option>' + clis.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.razon_social)} (${escapeHtml(c.identificacion)})</option>`).join('');
    const selSrvCli = document.getElementById('srv-cliente');
    const selFacCli = document.getElementById('fac-cliente');
    const selPrfCli = document.getElementById('prf-cliente-existente');

    if (selSrvCli) selSrvCli.innerHTML = opts;
    if (selFacCli) selFacCli.innerHTML = opts;
    if (selPrfCli) {
        selPrfCli.innerHTML = '<option value="">-- Autocompletar desde cliente existente --</option>' +
            clis.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.razon_social)} (${escapeHtml(c.identificacion)})</option>`).join('');
    }
}

document.getElementById('form-cliente').addEventListener('submit', async (e) => {
    e.preventDefault();
    const tipoLimpio = document.getElementById('cli-tipo-id').value;
    const numId = document.getElementById('cli-identificacion').value.trim();
    const telefono = document.getElementById('cli-telefono').value.trim();

    if (!validarIdentificacionPorTipo(tipoLimpio, numId)) {
        return mostrarFeedbackComercial(
            tipoLimpio === 'CEDULA'
                ? 'La cédula debe tener exactamente 10 dígitos numéricos.'
                : (tipoLimpio === 'RUC' ? 'El RUC debe tener exactamente 13 dígitos numéricos.' : 'El pasaporte debe tener entre 6 y 15 caracteres alfanuméricos.')
        );
    }
    if (!/^[0-9+\-\s]{7,15}$/.test(telefono)) {
        return mostrarFeedbackComercial('Ingrese un número de teléfono válido.');
    }

    const codigoId = tipoLimpio === 'RUC' ? '04' : (tipoLimpio === 'PASAPORTE' ? '06' : '05');
    const convenio = document.getElementById('cli-convenio').value;
    const sector = document.getElementById('cli-sector').value;

    const { data: creado } = await sb.from('clientes').insert({
        organizacion_id: currentOrg.id,
        tipo_identificacion: codigoId,
        identificacion: numId,
        razon_social: document.getElementById('cli-nombre').value.trim(),
        telefono_whatsapp: telefono,
        correo: document.getElementById('cli-correo').value.trim(),
        direccion: document.getElementById('cli-direccion').value.trim()
    }).select().single();

    if (creado?.id) {
        guardarMetadatosCliente(creado.id, convenio, sector);
    }

    e.target.reset();
    actualizarReglaIdentificacionCliente();
    document.getElementById('panel-form-cliente').classList.add('hidden');
    await loadClientes();
    mostrarFeedbackComercial('Cliente registrado con datos validados y convenio asignado.');
});

window.abrirFacturaDesdeCliente = (clienteId) => {
    switchTab('tab-finanzas');
    const btnCli = document.querySelector('#tab-finanzas .subnav-btn[data-sub="fin-clientes"]');
    switchSubView('tab-finanzas', 'fin-clientes', btnCli);
    document.getElementById('panel-facturar-cliente').classList.remove('hidden');
    if (clienteId) document.getElementById('fac-cliente').value = clienteId;
};

// ============================================================================
// SERVICIOS Y OPERACIÓN EXEQUIAL
// ============================================================================
async function loadServicios() {
    const { data } = await sb
        .from('servicios_funerarios')
        .select('*, salas_velacion(id, nombre, estado), obituarios_digitales(slug_publico)')
        .eq('organizacion_id', currentOrg.id)
        .order('created_at', { ascending: false });

    const srvs = dedupeById(data || [], 'srv');
    serviciosCache = srvs;

    const activos = srvs.filter(s => s.estado_expediente !== 'FINALIZADO');
    const enVelacion = activos.filter(s => s.estado_expediente === 'EN_VELACION');
    const enProceso = activos.filter(s => s.estado_expediente !== 'EN_VELACION');

    document.getElementById('stat-servicios').innerText = activos.length;
    document.getElementById('stat-velando-detalle').innerText = `${enVelacion.length} en sala • ${enProceso.length} en preparación/trámites`;

    const resumenSalasEl = document.getElementById('tbody-resumen-salas');
    if (resumenSalasEl) {
        resumenSalasEl.innerHTML = activos.slice(0, 6).map(s => `
            <tr>
                <td><strong>${escapeHtml(s.salas_velacion?.nombre || 'Por asignar')}</strong></td>
                <td>${escapeHtml(s.fallecido_nombres)}<br><small class="muted-text">${escapeHtml(s.nombre_seguro || 'Particular')}</small></td>
                <td><span class="badge ${s.estado_expediente === 'EN_VELACION' ? 'badge-warning' : 'badge-info'}">${escapeHtml(ETIQUETA_ETAPA_SERVICIO[s.estado_expediente] || s.estado_expediente)}</span></td>
            </tr>
        `).join('') || '<tr><td colspan="3" class="muted-text">No hay servicios en curso.</td></tr>';
    }

    document.getElementById('tbody-servicios').innerHTML = srvs.map(s => {
        const slug = s.obituarios_digitales?.[0]?.slug_publico || s.obituarios_digitales?.slug_publico || '';
        const docsCount = [s.doc_cedula_fallecido, s.doc_certificado_defuncion, s.doc_autorizacion_inhumacion, s.doc_cedula_familiar, s.doc_orden_traslado].filter(Boolean).length;
        const esFinalizado = s.estado_expediente === 'FINALIZADO';
        const salaNombre = s.salas_velacion?.nombre || 'Sin sala';
        const vSrv = round2(s.valor_servicio_funerario || 0);
        const pct = round2(s.descuento_porcentaje || 0);
        const cob = round2(s.valor_cobertura_seguro || 0);
        const neto = round2(s.valor_total_neto || 0);
        const etapaTexto = ETIQUETA_ETAPA_SERVICIO[s.estado_expediente] || s.estado_expediente;
        const gastosSrv = round2(egresosCache.filter(g => g.servicio_id === s.id).reduce((a, b) => a + round2(b.monto || 0), 0));

        return `
        <tr>
            <td><strong>${escapeHtml(s.codigo_expediente)}</strong><br><span class="badge ${esFinalizado ? 'badge-neutral' : 'badge-warning'}">${escapeHtml(etapaTexto)}</span></td>
            <td><strong>${escapeHtml(s.fallecido_nombres)}</strong><br><small class="muted-text">Sala: ${escapeHtml(salaNombre)} • ${escapeHtml(s.tipo_servicio || '')}: ${escapeHtml(s.camposanto_destino || 'Por definir')}</small></td>
            <td>
                ${escapeHtml(s.nombre_seguro || 'Particular')} (-$${cob.toFixed(2)})<br>
                <small class="muted-text">Base: $${vSrv.toFixed(2)} | Desc.: ${pct.toFixed(1)}% | <strong>Saldo Neto: $${neto.toFixed(2)}</strong></small>
                ${gastosSrv > 0 ? `<br><small class="muted-text">Gastos ligados: $${gastosSrv.toFixed(2)}</small>` : ''}
            </td>
            <td>
                <span class="badge ${docsCount === 5 ? 'badge-success' : 'badge-info'}">${docsCount}/5 Controles</span>
                <br><small class="muted-text">Origen: ${escapeHtml(s.casa_salud_origen || '-')} • ${escapeHtml(s.tramites_ofrecidos_resumen || '')}</small>
            </td>
            <td class="btn-group">
                ${!esFinalizado ? `<button class="btn btn-sm btn-primary" onclick="avanzarEtapaServicio('${escapeHtml(s.id)}', '${escapeHtml(s.estado_expediente)}', '${escapeHtml(s.sala_id || '')}')">Siguiente Etapa</button>` : ''}
                <button class="btn btn-sm btn-outline" onclick="openQRModal(${JSON.stringify(slug)}, ${JSON.stringify(s.fallecido_nombres)}, ${JSON.stringify(salaNombre)})">Obituario QR</button>
                <button class="btn btn-sm btn-secondary" onclick="abrirFacturaDesdeCliente('${escapeHtml(s.cliente_responsable_id)}')">Facturar</button>
            </td>
        </tr>`;
    }).join('') || '<tr><td colspan="5" class="muted-text">No hay expedientes exequiales registrados.</td></tr>';

    const srvOpts = '<option value="">-- Ninguno --</option>' +
        activos.map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.codigo_expediente)} - ${escapeHtml(s.fallecido_nombres)}</option>`).join('');
    document.getElementById('egr-servicio').innerHTML = srvOpts;
}

document.getElementById('form-servicio').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fallecido = document.getElementById('srv-fallecido').value.trim();
    const salaId = document.getElementById('srv-sala').value || null;
    const estadoSel = document.getElementById('srv-estado').value;

    const calc = calcularMontosServicio(
        document.getElementById('srv-valor-servicio').value,
        document.getElementById('srv-descuento-pct').value,
        document.getElementById('srv-cobertura-seguro').value
    );

    const { data: srvData, error } = await sb.from('servicios_funerarios').insert({
        organizacion_id: currentOrg.id,
        creado_por_user_id: currentUser.id,
        creado_por_nombre: currentUserName,
        codigo_expediente: document.getElementById('srv-codigo').value.trim(),
        cliente_responsable_id: document.getElementById('srv-cliente').value,
        fallecido_nombres: fallecido,
        fecha_fallecimiento: document.getElementById('srv-fecha-fall').value,
        nombre_seguro: document.getElementById('srv-nombre-seguro').value.trim(),
        valor_cobertura_seguro: calc.coberturaSeguro,
        valor_servicio_funerario: calc.valorServicio,
        descuento_porcentaje: calc.descuentoPct,
        valor_descuento: calc.valorDescuento,
        valor_total_neto: calc.totalNeto,
        casa_salud_origen: document.getElementById('srv-casa-salud').value.trim(),
        gestor_tramites_nombre: document.getElementById('srv-gestor').value.trim(),
        estado_tramites: 'EN_GESTION',
        tramites_ofrecidos_resumen: document.getElementById('srv-tramites-resumen').value.trim(),
        tipo_servicio: document.getElementById('srv-tipo').value,
        estado_expediente: salaId && estadoSel !== 'FINALIZADO' ? 'EN_VELACION' : estadoSel,
        sala_id: salaId,
        ataud_urna_id: document.getElementById('srv-ataud').value || null,
        camposanto_destino: document.getElementById('srv-camposanto').value.trim(),
        doc_cedula_fallecido: document.getElementById('doc-ced-fall').checked,
        doc_certificado_defuncion: document.getElementById('doc-cert-def').checked,
        doc_autorizacion_inhumacion: document.getElementById('doc-aut-inh').checked,
        doc_cedula_familiar: document.getElementById('doc-ced-fam').checked,
        doc_orden_traslado: document.getElementById('doc-ord-tras').checked
    }).select().single();

    if (error) return mostrarFeedbackComercial('Error al guardar servicio: ' + error.message);

    const slug = fallecido.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-') + '-' + Date.now().toString().slice(-4);
    await sb.from('obituarios_digitales').insert({
        organizacion_id: currentOrg.id,
        servicio_id: srvData.id,
        slug_publico: slug,
        epitafio: document.getElementById('srv-epitafio').value || ''
    });

    if (salaId) {
        await sb.from('salas_velacion').update({ estado: 'OCUPADA' }).eq('id', salaId);
    }

    e.target.reset();
    calcularResumenFinanciero('srv');
    document.getElementById('panel-form-servicio').classList.add('hidden');
    await refreshAllData();
    openQRModal(slug, fallecido, salaId ? 'Sala Asignada' : (ETIQUETA_ETAPA_SERVICIO[estadoSel] || estadoSel));
});

window.avanzarEtapaServicio = async (servicioId, etapaActual, salaId) => {
    const idx = ORDEN_ETAPAS_SERVICIO.indexOf(etapaActual);
    const siguiente = idx >= 0 && idx < ORDEN_ETAPAS_SERVICIO.length - 1
        ? ORDEN_ETAPAS_SERVICIO[idx + 1]
        : 'FINALIZADO';

    await sb.from('servicios_funerarios').update({ estado_expediente: siguiente }).eq('id', servicioId);

    if (siguiente === 'FINALIZADO' && salaId) {
        await sb.from('salas_velacion').update({ estado: 'DESINFECCION' }).eq('id', salaId);
    }

    await refreshAllData();
    mostrarFeedbackComercial(`Expediente actualizado a: ${ETIQUETA_ETAPA_SERVICIO[siguiente] || siguiente}.`);
};

window.openQRModal = (slug, nombre, salaInfo = '') => {
    const baseUrl = window.location.href.substring(0, window.location.href.lastIndexOf('/'));
    const fullUrl = `${baseUrl}/obituario.html?slug=${encodeURIComponent(slug)}`;
    document.getElementById('qr-title').innerText = `Obituario: ${nombre}`;
    document.getElementById('qr-sala-info').innerText = `Estado / Sala: ${salaInfo || 'Por confirmar'}`;
    document.getElementById('qr-url-text').innerText = fullUrl;
    document.getElementById('qr-open-link').href = fullUrl;

    const container = document.getElementById('qrcode-container');
    container.innerHTML = '';
    if (typeof QRCode !== 'undefined') {
        new QRCode(container, { text: fullUrl, width: 170, height: 170 });
    }
    document.getElementById('qr-modal').classList.remove('hidden');
};

window.copiarEnlaceQR = () => {
    navigator.clipboard.writeText(document.getElementById('qr-url-text').innerText);
    mostrarFeedbackComercial('Enlace del obituario copiado al portapapeles.');
};

// ============================================================================
// FACTURACIÓN E INGRESOS
// ============================================================================
window.agregarItemFactura = () => {
    const prodId = document.getElementById('fac-select-prod').value;
    const cant = Math.max(1, parseInt(document.getElementById('fac-item-cant').value, 10) || 1);
    const prod = catalogoCache.find(p => p.id === prodId);
    if (!prod) {
        return mostrarFeedbackComercial('Seleccione un ítem del tarifario o elija una Proforma Asociada.');
    }

    const precio = round2(prod.precio_unitario);
    const pctIva = round2(prod.porcentaje_iva);
    const subtotal = round2(precio * cant);
    const valorIva = round2(subtotal * (pctIva / 100));

    facturaItems.push({
        producto_id: prod.id,
        codigo_principal: prod.codigo_principal,
        descripcion: prod.nombre,
        cantidad: cant,
        precio_unitario: precio,
        codigo_iva: prod.codigo_iva || (pctIva === 15 ? '4' : '0'),
        porcentaje_iva: pctIva,
        precio_total_sin_impuesto: subtotal,
        valor_iva: valorIva
    });

    renderFacturaItems();
};

window.quitarItemFactura = (idx) => {
    facturaItems.splice(idx, 1);
    renderFacturaItems();
};

function calcularTotalesFacturaItems(items) {
    let sub15 = 0;
    let sub0 = 0;
    let ivaTotal = 0;

    (items || []).forEach(it => {
        const sub = round2(it.precio_total_sin_impuesto);
        const iva = round2(it.valor_iva);
        if (round2(it.porcentaje_iva) > 0) sub15 = round2(sub15 + sub);
        else sub0 = round2(sub0 + sub);
        ivaTotal = round2(ivaTotal + iva);
    });

    const subtotalSinImpuestos = round2(sub15 + sub0);
    const total = round2(subtotalSinImpuestos + ivaTotal);
    return { sub15, sub0, subtotalSinImpuestos, ivaTotal, total };
}

function renderFacturaItems() {
    const tot = calcularTotalesFacturaItems(facturaItems);
    document.getElementById('tbody-fac-items').innerHTML = facturaItems.map((it, idx) => `
        <tr>
            <td>${escapeHtml(it.codigo_principal)}</td>
            <td>${escapeHtml(it.descripcion)}</td>
            <td>${escapeHtml(it.cantidad)}</td>
            <td>$${round2(it.precio_unitario).toFixed(2)}</td>
            <td>${escapeHtml(it.porcentaje_iva)}%</td>
            <td>$${round2(it.precio_total_sin_impuesto).toFixed(2)}</td>
            <td><button type="button" class="btn btn-sm btn-outline" onclick="quitarItemFactura(${idx})">Quitar</button></td>
        </tr>
    `).join('');

    document.getElementById('fac-sub-15').innerText = `$${tot.sub15.toFixed(2)}`;
    document.getElementById('fac-sub-0').innerText = `$${tot.sub0.toFixed(2)}`;
    document.getElementById('fac-iva-val').innerText = `$${tot.ivaTotal.toFixed(2)}`;
    document.getElementById('fac-total').innerText = `$${tot.total.toFixed(2)}`;
}

function mapearCodigoFormaPago(textoPago) {
    if (textoPago === 'Tarjeta de crédito/débito') return '19';
    if (textoPago === 'Transferencia bancaria') return '20';
    return '01';
}

function mostrarFormaPagoLegible(codigoOrTexto) {
    if (codigoOrTexto === '19') return 'Tarjeta de crédito/débito';
    if (codigoOrTexto === '20') return 'Transferencia bancaria';
    if (codigoOrTexto === '01') return 'Efectivo';
    return codigoOrTexto || 'Efectivo';
}

function generarClaveAcceso(fechaObj, tipoComprobante, ruc, ambiente, serie, secuencial, codigoNumerico, tipoEmision) {
    const dd = String(fechaObj.getDate()).padStart(2, '0');
    const mm = String(fechaObj.getMonth() + 1).padStart(2, '0');
    const yyyy = String(fechaObj.getFullYear());
    const base48 = `${dd}${mm}${yyyy}${tipoComprobante}${ruc}${ambiente}${serie}${secuencial}${codigoNumerico}${tipoEmision}`;
    const pesos = [2, 3, 4, 5, 6, 7];
    let suma = 0, pesoIdx = 0;
    for (let i = base48.length - 1; i >= 0; i--) {
        suma += parseInt(base48[i], 10) * pesos[pesoIdx];
        pesoIdx = (pesoIdx + 1) % pesos.length;
    }
    let digito = 11 - (suma % 11);
    if (digito === 11) digito = 0;
    if (digito === 10) digito = 1;
    return `${base48}${digito}`;
}

function construirXMLFactura(factura, cliente, items) {
    const fecha = new Date(factura.fecha_emision);
    const fechaStr = `${String(fecha.getDate()).padStart(2, '0')}/${String(fecha.getMonth() + 1).padStart(2, '0')}/${fecha.getFullYear()}`;
    const detallesXml = items.map(it => `
    <detalle>
      <codigoPrincipal>${escapeHtml(it.codigo_principal)}</codigoPrincipal>
      <descripcion>${escapeHtml(it.descripcion)}</descripcion>
      <cantidad>${round2(it.cantidad).toFixed(2)}</cantidad>
      <precioUnitario>${round2(it.precio_unitario).toFixed(4)}</precioUnitario>
      <descuento>0.00</descuento>
      <precioTotalSinImpuesto>${round2(it.precio_total_sin_impuesto).toFixed(2)}</precioTotalSinImpuesto>
      <impuestos>
        <impuesto>
          <codigo>2</codigo>
          <codigoPorcentaje>${escapeHtml(it.codigo_iva)}</codigoPorcentaje>
          <tarifa>${round2(it.porcentaje_iva).toFixed(2)}</tarifa>
          <baseImponible>${round2(it.precio_total_sin_impuesto).toFixed(2)}</baseImponible>
          <valor>${round2(it.valor_iva).toFixed(2)}</valor>
        </impuesto>
      </impuestos>
    </detalle>`).join('');

    return `<?xml version="1.0" encoding="UTF-8"?>
<factura id="comprobante" version="2.1.0">
  <infoTributaria>
    <ambiente>${escapeHtml(currentOrg.ambiente_sri)}</ambiente>
    <tipoEmision>1</tipoEmision>
    <razonSocial>${escapeHtml(currentOrg.razon_social)}</razonSocial>
    <nombreComercial>${escapeHtml(currentOrg.nombre_comercial || currentOrg.razon_social)}</nombreComercial>
    <ruc>${escapeHtml(currentOrg.ruc)}</ruc>
    <claveAcceso>${escapeHtml(factura.clave_acceso)}</claveAcceso>
    <codDoc>01</codDoc>
    <estab>${escapeHtml(factura.establecimiento)}</estab>
    <ptoEmi>${escapeHtml(factura.punto_emision)}</ptoEmi>
    <secuencial>${escapeHtml(factura.secuencial)}</secuencial>
    <dirMatriz>${escapeHtml(currentOrg.direccion_matriz)}</dirMatriz>
  </infoTributaria>
  <infoFactura>
    <fechaEmision>${fechaStr}</fechaEmision>
    <dirEstablecimiento>${escapeHtml(currentOrg.direccion_matriz)}</dirEstablecimiento>
    <obligadoContabilidad>${currentOrg.obligado_contabilidad ? 'SI' : 'NO'}</obligadoContabilidad>
    <tipoIdentificacionComprador>${escapeHtml(cliente.tipo_identificacion)}</tipoIdentificacionComprador>
    <razonSocialComprador>${escapeHtml(cliente.razon_social)}</razonSocialComprador>
    <identificacionComprador>${escapeHtml(cliente.identificacion)}</identificacionComprador>
    <totalSinImpuestos>${round2(factura.subtotal_sin_impuestos).toFixed(2)}</totalSinImpuestos>
    <totalDescuento>0.00</totalDescuento>
    <totalConImpuestos>
      <totalImpuesto>
        <codigo>2</codigo>
        <codigoPorcentaje>4</codigoPorcentaje>
        <baseImponible>${round2(factura.subtotal_15).toFixed(2)}</baseImponible>
        <valor>${round2(factura.valor_iva).toFixed(2)}</valor>
      </totalImpuesto>
    </totalConImpuestos>
    <propina>0.00</propina>
    <importeTotal>${round2(factura.importe_total).toFixed(2)}</importeTotal>
    <moneda>DOLAR</moneda>
    <pagos>
      <pago>
        <formaPago>${escapeHtml(factura.forma_pago_sri)}</formaPago>
        <total>${round2(factura.importe_total).toFixed(2)}</total>
      </pago>
    </pagos>
  </infoFactura>
  <detalles>${detallesXml}
  </detalles>
</factura>`;
}

function mostrarModalFacturaEmitida(facObj, clienteObj, itemsArr, formaPagoTexto) {
    ultimaFacturaEmitidaId = facObj.id || null;
    const nroComprobante = `${facObj.establecimiento}-${facObj.punto_emision}-${facObj.secuencial}`;
    document.getElementById('fac-emitida-titulo').innerText = `Factura Emitida: ${nroComprobante}`;
    document.getElementById('fac-emitida-subtitulo').innerText = `Cliente: ${clienteObj.razon_social} • Forma de pago: ${formaPagoTexto}`;

    const filas = (itemsArr || []).map((it, idx) => `
        <tr>
            <td>${idx + 1}</td>
            <td>${escapeHtml(it.descripcion)}</td>
            <td style="text-align:center;">${escapeHtml(it.cantidad)}</td>
            <td style="text-align:right;">$${round2(it.precio_unitario).toFixed(2)}</td>
            <td style="text-align:right;"><strong>$${round2(it.precio_total_sin_impuesto).toFixed(2)}</strong></td>
        </tr>
    `).join('');

    document.getElementById('fac-emitida-cuerpo').innerHTML = `
        <div class="prf-doc-header">
            <h4>COMPROBANTE DE VENTA EMITIDO</h4>
            <div class="prf-meta-grid">
                <div><strong>N.º Factura:</strong> ${escapeHtml(nroComprobante)}</div>
                <div><strong>Fecha:</strong> ${escapeHtml(new Date(facObj.fecha_emision).toLocaleString())}</div>
                <div><strong>Estado:</strong> ${escapeHtml(facObj.estado_sri || 'EMITIDA')}</div>
            </div>
            <p class="muted-text" style="margin-top:0.35rem; word-break:break-all;"><strong>Clave de acceso:</strong> ${escapeHtml(facObj.clave_acceso)}</p>
        </div>

        <div class="prf-sec">
            <h5>Datos del Cliente</h5>
            <ul>
                <li><strong>Razón social / Nombre:</strong> ${escapeHtml(clienteObj.razon_social)}</li>
                <li><strong>Identificación:</strong> ${escapeHtml(clienteObj.identificacion)}</li>
                <li><strong>Forma de pago:</strong> ${escapeHtml(formaPagoTexto)}</li>
            </ul>
        </div>

        <div class="prf-sec">
            <h5>Detalle Facturado</h5>
            <table class="prf-mini-table">
                <thead>
                    <tr>
                        <th>#</th>
                        <th>Descripción</th>
                        <th style="text-align:center;">Cant.</th>
                        <th style="text-align:right;">V. Unit.</th>
                        <th style="text-align:right;">Subtotal</th>
                    </tr>
                </thead>
                <tbody>${filas}</tbody>
            </table>
            <div class="prf-totales-box">
                <div><span>Subtotal sin impuestos:</span><strong>$${round2(facObj.subtotal_sin_impuestos).toFixed(2)}</strong></div>
                <div><span>IVA:</span><strong>$${round2(facObj.valor_iva).toFixed(2)}</strong></div>
                <div class="prf-total-final"><span>TOTAL FACTURADO:</span><strong>$${round2(facObj.importe_total).toFixed(2)}</strong></div>
            </div>
        </div>
    `;

    const btnXml = document.getElementById('btn-fac-emitida-xml');
    if (btnXml) {
        btnXml.onclick = () => {
            if (facObj.id) {
                descargarXML(facObj.id);
            } else if (facObj.xml_generado) {
                const blob = new Blob([facObj.xml_generado], { type: 'application/xml' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${facObj.clave_acceso}.xml`;
                a.click();
                URL.revokeObjectURL(url);
            }
        };
    }

    document.getElementById('factura-emitida-modal').classList.remove('hidden');
}

window.cerrarModalFacturaEmitida = () => {
    document.getElementById('factura-emitida-modal').classList.add('hidden');
};

window.imprimirFacturaEmitidaModal = () => {
    const htmlHoja = document.getElementById('fac-emitida-cuerpo')?.innerHTML || '';
    const win = window.open('', '_blank', 'width=760,height=720');
    if (!win) return;
    win.document.write(`
        <html>
        <head>
            <title>Factura Emitida</title>
            <style>
                body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; line-height: 1.45; }
                h4 { margin-bottom: 8px; font-size: 16px; }
                h5 { margin: 14px 0 6px; font-size: 13px; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
                ul { margin: 4px 0 8px 18px; }
                table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 12px; }
                th, td { border: 1px solid #cbd5e1; padding: 6px 8px; }
                th { background: #f1f5f9; text-align: left; }
                .prf-totales-box { text-align: right; margin-top: 8px; font-size: 13px; }
                .prf-total-final { font-size: 15px; margin-top: 4px; }
            </style>
        </head>
        <body>
            ${htmlHoja}
            <script>window.print();<\/script>
        </body>
        </html>
    `);
    win.document.close();
};

window.irAVerIngresosEmitidos = () => {
    cerrarModalFacturaEmitida();
    switchTab('tab-finanzas');
    const btnIng = document.querySelector('#tab-finanzas .subnav-btn[data-sub="fin-ingresos"]');
    switchSubView('tab-finanzas', 'fin-ingresos', btnIng);
};

document.getElementById('form-factura-cliente').addEventListener('submit', async (e) => {
    e.preventDefault();
    const clienteId = document.getElementById('fac-cliente').value;
    const prfRefId = document.getElementById('fac-proforma-ref').value;

    if (!clienteId) {
        return mostrarFeedbackComercial('Seleccione un cliente antes de emitir la factura.');
    }

    if (facturaItems.length === 0 && prfRefId) {
        const prfSel = proformasCache.find(p => String(p.id) === String(prfRefId));
        if (prfSel) aplicarProformaAFactura(prfSel);
    }

    if (facturaItems.length === 0) {
        return mostrarFeedbackComercial('Agregue al menos un ítem del tarifario o seleccione una Proforma Asociada.');
    }

    let cli = clientesCache.find(c => String(c.id) === String(clienteId));
    if (!cli && !String(clienteId).startsWith('local-cli-')) {
        const { data: cliDb } = await sb.from('clientes').select('*').eq('id', clienteId).single();
        cli = cliDb;
    }
    if (!cli) {
        return mostrarFeedbackComercial('No se encontró la información del cliente seleccionado.');
    }

    const secNum = parseInt(currentOrg.secuencial_factura || 1, 10) || 1;
    const secStr = String(secNum).padStart(9, '0');
    const estab = currentOrg.establecimiento || '001';
    const pto = currentOrg.punto_emision || '001';
    const ahora = new Date();
    const codNum = String(Math.floor(10000000 + Math.random() * 90000000));
    const claveAcceso = generarClaveAcceso(ahora, '01', currentOrg.ruc, String(currentOrg.ambiente_sri || 1), `${estab}${pto}`, secStr, codNum, '1');

    const tot = calcularTotalesFacturaItems(facturaItems);
    const formaPagoTexto = document.getElementById('fac-forma-pago').value;
    const itemsParaComprobante = facturaItems.map(it => ({ ...it }));

    const facPayload = {
        organizacion_id: currentOrg.id,
        cliente_id: String(clienteId).startsWith('local-cli-') ? null : clienteId,
        establecimiento: estab,
        punto_emision: pto,
        secuencial: secStr,
        clave_acceso: claveAcceso,
        fecha_emision: ahora.toISOString(),
        subtotal_sin_impuestos: tot.subtotalSinImpuestos,
        subtotal_15: tot.sub15,
        subtotal_0: tot.sub0,
        valor_iva: tot.ivaTotal,
        importe_total: tot.total,
        forma_pago_sri: mapearCodigoFormaPago(formaPagoTexto),
        estado_sri: 'EMITIDA'
    };
    facPayload.xml_generado = construirXMLFactura(facPayload, cli, itemsParaComprobante);

    const { data: facSaved, error } = await sb.from('facturas_sri').insert(facPayload).select().single();
    if (error) return mostrarFeedbackComercial('Error al emitir factura: ' + error.message);

    const detallesConId = itemsParaComprobante.filter(it => it.producto_id).map(it => ({
        factura_id: facSaved.id,
        producto_id: it.producto_id,
        codigo_principal: it.codigo_principal,
        descripcion: it.descripcion,
        cantidad: it.cantidad,
        precio_unitario: it.precio_unitario,
        precio_total_sin_impuesto: it.precio_total_sin_impuesto,
        codigo_iva: it.codigo_iva,
        porcentaje_iva: it.porcentaje_iva,
        valor_iva: it.valor_iva
    }));
    if (detallesConId.length > 0) {
        await sb.from('factura_detalles').insert(detallesConId);
    }

    if (prfRefId) {
        const idxPrf = proformasCache.findIndex(p => String(p.id) === String(prfRefId));
        if (idxPrf !== -1) {
            proformasCache[idxPrf].estado = 'TRATO_CERRADO';
            localStorage.setItem(storageKey('proformas'), JSON.stringify(proformasCache));
            renderProformas();
        }
    }

    currentOrg.secuencial_factura = secNum + 1;
    await sb.from('organizaciones').update({ secuencial_factura: currentOrg.secuencial_factura }).eq('id', currentOrg.id);
    document.getElementById('sri-secuencial').value = currentOrg.secuencial_factura;

    facturaItems = [];
    renderFacturaItems();
    document.getElementById('panel-facturar-cliente').classList.add('hidden');
    await loadFacturas();
    recalcularFinanzas();
    actualizarVistaGerencial();

    mostrarFeedbackComercial(`Factura ${estab}-${pto}-${secStr} emitida por $${tot.total.toFixed(2)} (${formaPagoTexto}). Ganancia bruta recalculada como Ingresos menos Gastos.`);
    mostrarModalFacturaEmitida(facSaved, cli, itemsParaComprobante, formaPagoTexto);
});

async function loadFacturas() {
    const { data } = await sb
        .from('facturas_sri')
        .select('*, clientes(razon_social)')
        .eq('organizacion_id', currentOrg.id)
        .order('created_at', { ascending: false });

    facturasCache = dedupeById(data || [], 'fac');
    document.getElementById('tbody-facturas').innerHTML = facturasCache.map(f => `
        <tr>
            <td><strong>${escapeHtml(f.establecimiento)}-${escapeHtml(f.punto_emision)}-${escapeHtml(f.secuencial)}</strong></td>
            <td>${new Date(f.fecha_emision).toLocaleDateString()}</td>
            <td>${escapeHtml(f.clientes?.razon_social || '-')}</td>
            <td>${escapeHtml(mostrarFormaPagoLegible(f.forma_pago_sri))}</td>
            <td>$${round2(f.subtotal_sin_impuestos || 0).toFixed(2)}</td>
            <td>$${round2(f.valor_iva || 0).toFixed(2)}</td>
            <td><strong>$${round2(f.importe_total).toFixed(2)}</strong></td>
            <td><button class="btn btn-sm btn-outline" onclick="descargarXML('${escapeHtml(f.id)}')">Descargar XML</button></td>
        </tr>
    `).join('') || '<tr><td colspan="8" class="muted-text">No existen ingresos facturados registrados.</td></tr>';
}

window.descargarXML = async (facturaId) => {
    const { data: fac } = await sb.from('facturas_sri').select('clave_acceso, xml_generado').eq('id', facturaId).single();
    if (!fac?.xml_generado) return;
    const blob = new Blob([fac.xml_generado], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fac.clave_acceso}.xml`;
    a.click();
    URL.revokeObjectURL(url);
};

// ============================================================================
// GASTOS Y GANANCIAS BRUTAS (GANANCIA = INGRESOS - GASTOS)
// ============================================================================
async function loadEgresos() {
    const { data } = await sb.from('egresos_operativos').select('*').eq('organizacion_id', currentOrg.id).order('created_at', { ascending: false });
    egresosCache = dedupeById(data || [], 'egr');
    document.getElementById('tbody-egresos').innerHTML = egresosCache.map(g => `
        <tr>
            <td>${escapeHtml(g.fecha_egreso || new Date(g.created_at).toLocaleDateString())}</td>
            <td><span class="badge badge-neutral">${escapeHtml(g.categoria_egreso)}</span></td>
            <td><strong>${escapeHtml(g.concepto)}</strong></td>
            <td>${escapeHtml(g.comprobante_ref || '-')}</td>
            <td>${escapeHtml(g.registrado_por_nombre || currentUserName)}</td>
            <td><strong>$${round2(g.monto).toFixed(2)}</strong></td>
        </tr>
    `).join('') || '<tr><td colspan="6" class="muted-text">No hay gastos registrados.</td></tr>';
}

document.getElementById('form-egreso').addEventListener('submit', async (e) => {
    e.preventDefault();
    await sb.from('egresos_operativos').insert({
        organizacion_id: currentOrg.id,
        servicio_id: document.getElementById('egr-servicio').value || null,
        registrado_por_nombre: currentUserName,
        categoria_egreso: document.getElementById('egr-categoria').value,
        concepto: document.getElementById('egr-concepto').value.trim(),
        monto: round2(document.getElementById('egr-monto').value),
        fecha_egreso: document.getElementById('egr-fecha').value,
        comprobante_ref: document.getElementById('egr-ref').value.trim()
    });
    e.target.reset();
    document.getElementById('egr-fecha').valueAsDate = new Date();
    document.getElementById('panel-form-egreso').classList.add('hidden');
    await loadEgresos();
    await loadServicios();
    recalcularFinanzas();
    actualizarVistaGerencial();
});

function recalcularFinanzas() {
    const facs = dedupeById(facturasCache, 'fac');
    const egrs = dedupeById(egresosCache, 'egr');

    // Regla única:
    // Ingresos = suma estricta de importe_total en facturas_sri (proformas NO suman)
    // Gastos   = suma estricta de monto en egresos_operativos
    // Ganancia = Ingresos - Gastos
    const ingresos = round2(facs.reduce((acc, f) => acc + round2(f.importe_total || 0), 0));
    const subtotales = round2(facs.reduce((acc, f) => acc + round2(f.subtotal_sin_impuestos || 0), 0));
    const ivas = round2(facs.reduce((acc, f) => acc + round2(f.valor_iva || 0), 0));
    const egresos = round2(egrs.reduce((acc, g) => acc + round2(g.monto || 0), 0));
    const ganancia = round2(ingresos - egresos);
    const margen = ingresos > 0 ? ((ganancia / ingresos) * 100).toFixed(1) : '0.0';

    document.getElementById('stat-ingresos').innerText = `$${ingresos.toFixed(2)}`;
    document.getElementById('stat-egresos-small').innerText = `Gastos: $${egresos.toFixed(2)}`;
    document.getElementById('stat-ganancia').innerText = `$${ganancia.toFixed(2)}`;
    const margenRes = document.getElementById('stat-margen-resumen');
    if (margenRes) margenRes.innerText = `Margen bruto: ${margen}%`;

    document.getElementById('mod-ing-total').innerText = `$${ingresos.toFixed(2)}`;
    document.getElementById('mod-ing-count').innerText = `${facs.length} facturas emitidas`;
    document.getElementById('mod-ing-subtotal').innerText = `$${subtotales.toFixed(2)}`;
    document.getElementById('mod-ing-iva').innerText = `$${ivas.toFixed(2)}`;

    document.getElementById('mod-gas-total').innerText = `$${egresos.toFixed(2)}`;
    document.getElementById('mod-gas-count').innerText = `${egrs.length} gastos registrados`;
    const promGasto = egrs.length > 0 ? round2(egresos / egrs.length) : 0;
    document.getElementById('mod-gas-promedio').innerText = `$${promGasto.toFixed(2)}`;

    const catTotals = {};
    egrs.forEach(g => {
        const c = g.categoria_egreso || 'OTROS';
        catTotals[c] = round2((catTotals[c] || 0) + round2(g.monto || 0));
    });
    const topCat = Object.entries(catTotals).sort((a, b) => b[1] - a[1])[0];
    document.getElementById('mod-gas-top').innerText = topCat ? topCat[0] : '-';
    document.getElementById('mod-gas-top-val').innerText = topCat ? `$${round2(topCat[1]).toFixed(2)}` : '$0.00';

    document.getElementById('rep-ingresos').innerText = `$${ingresos.toFixed(2)}`;
    document.getElementById('rep-egresos').innerText = `$${egresos.toFixed(2)}`;
    document.getElementById('rep-ganancia').innerText = `$${ganancia.toFixed(2)}`;
    document.getElementById('rep-margen').innerText = `Margen bruto: ${margen}%`;

    const mapaMeses = {};
    facs.forEach(f => {
        const d = parseFechaLocal(f.fecha_emision);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        if (!mapaMeses[key]) mapaMeses[key] = { ing: 0, gas: 0 };
        mapaMeses[key].ing = round2(mapaMeses[key].ing + round2(f.importe_total || 0));
    });
    egrs.forEach(g => {
        const d = parseFechaLocal(g.fecha_egreso || g.created_at);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        if (!mapaMeses[key]) mapaMeses[key] = { ing: 0, gas: 0 };
        mapaMeses[key].gas = round2(mapaMeses[key].gas + round2(g.monto || 0));
    });

    const clavesOrdenadas = Object.keys(mapaMeses).sort().reverse();
    document.getElementById('tbody-ganancias-mensuales').innerHTML = clavesOrdenadas.map(k => {
        const [yStr, mStr] = k.split('-');
        const nombreMes = NOMBRES_MESES[Number(mStr) - 1] || mStr;
        const ing = round2(mapaMeses[k].ing);
        const gas = round2(mapaMeses[k].gas);
        const gan = round2(ing - gas);
        const mrg = ing > 0 ? ((gan / ing) * 100).toFixed(1) : '0.0';
        return `
        <tr>
            <td><strong>${escapeHtml(nombreMes)} ${escapeHtml(yStr)}</strong></td>
            <td>$${ing.toFixed(2)}</td>
            <td>$${gas.toFixed(2)}</td>
            <td><strong>$${gan.toFixed(2)}</strong></td>
            <td><span class="badge ${gan >= 0 ? 'badge-success' : 'badge-danger'}">${mrg}%</span></td>
        </tr>`;
    }).join('') || '<tr><td colspan="5" class="muted-text">Sin movimientos mensuales registrados.</td></tr>';
}

// ============================================================================
// CONFIGURACIÓN Y EQUIPO
// ============================================================================
document.getElementById('form-sri-config').addEventListener('submit', async (e) => {
    e.preventDefault();
    const updates = {
        ambiente_sri: parseInt(document.getElementById('sri-ambiente').value, 10) || 1,
        regimen_rimpe: document.getElementById('sri-regimen').value,
        obligado_contabilidad: document.getElementById('sri-contabilidad').value === 'true',
        ruc_proveedor_software: document.getElementById('sri-ruc-prov').value,
        establecimiento: document.getElementById('sri-estab').value,
        punto_emision: document.getElementById('sri-pto').value,
        secuencial_factura: parseInt(document.getElementById('sri-secuencial').value, 10) || 1,
        firma_vigencia_hasta: document.getElementById('sri-firma-vigencia').value || null
    };
    await sb.from('organizaciones').update(updates).eq('id', currentOrg.id);
    Object.assign(currentOrg, updates);
    document.getElementById('user-badge').innerText = currentOrg.ambiente_sri === 1 ? 'Ambiente: Pruebas' : 'Ambiente: Producción';
    if (updates.firma_vigencia_hasta) verificarVigenciaFirma(updates.firma_vigencia_hasta);
    mostrarFeedbackComercial('Parámetros de facturación y comprobantes guardados.');
});

async function loadEquipo() {
    const { data } = await sb.from('usuarios_roles').select('*').eq('organizacion_id', currentOrg.id);
    const eq = dedupeById(data || [], 'eq');
    document.getElementById('tbody-equipo').innerHTML = eq.map(m => `
        <tr>
            <td><strong>${escapeHtml(m.nombre_completo)}</strong></td>
            <td>${escapeHtml(m.correo_contacto || (m.user_id === currentUser.id ? currentUser.email : 'Usuario registrado'))}</td>
            <td><span class="badge badge-neutral">${escapeHtml(m.rol.toUpperCase())}</span></td>
            <td><span class="badge badge-success">${m.activo ? 'ACTIVO' : 'INACTIVO'}</span></td>
        </tr>
    `).join('');
}