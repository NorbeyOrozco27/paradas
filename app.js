// - INICIALIZACIÓN DE SUPABASE -
const supabaseUrl = 'https://pdggnzcswtklsuzinekt.supabase.co'; // Reemplaza con tu URL
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBkZ2duemNzd3RrbHN1emluZWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTE2ODYwMTksImV4cCI6MjA2NzI2MjAxOX0.rd9PC9sG1n8L-1EnGutZoL74SyF_2Q_bIs7KmU7u780'; // Reemplaza con tu Anon Key
const { createClient } = supabase;
const supabaseClient = createClient(supabaseUrl, supabaseAnonKey);
let evidenciasGlobales = {}; // Para guardar las evidencias y usarlas en la carta

// - CONSTANTES -
const CAUSAS_EXTERNAS_PAR = ["Emergencia médica", "Situación de seguridad", "Mantenimiento del vehículo", "Otros"]; // Motivos de justificación para paradas

// - FUNCIONES AUXILIARES -
function mostrarAlerta(mensaje, tipo = 'success') {
    const alerta = document.createElement('div');
    alerta.className = `alert alert-${tipo} alert-temporal`;
    alerta.textContent = mensaje;
    alerta.style.position = 'fixed';
    alerta.style.top = '20px';
    alerta.style.right = '20px';
    alerta.style.padding = '15px';
    alerta.style.borderRadius = '8px';
    alerta.style.fontSize = '16px';
    alerta.style.fontWeight = 'bold';
    alerta.style.zIndex = '1000';
    alerta.style.opacity = '0';
    alerta.style.transition = 'opacity 0.3s ease-out';

    if (tipo === 'success') {
        alerta.style.backgroundColor = '#d4edda';
        alerta.style.color = '#155724';
        alerta.style.borderColor = '#c3e6cb';
    } else if (tipo === 'info') {
        alerta.style.backgroundColor = '#cce5ff';
        alerta.style.color = '#004085';
        alerta.style.borderColor = '#b8daff';
    } else if (tipo === 'danger') {
         alerta.style.backgroundColor = '#f8d7da';
         alerta.style.color = '#721c24';
         alerta.style.borderColor = '#f5c6cb';
    }

    document.body.appendChild(alerta);

    setTimeout(() => {
        alerta.style.opacity = '1';
    }, 10);

    setTimeout(() => {
        alerta.style.opacity = '0';
        setTimeout(() => {
            if (document.body.contains(alerta)) {
                document.body.removeChild(alerta);
            }
        }, 300);
    }, 3000);
}

// - CARGA DE DATOS -
// - CARGA DE DATOS -
async function cargarConductoresVehiculos() {
    try {
        // LEER DE TABLA ESPECÍFICA PARA EXCESOS/PARADAS
        const { data: conductores, error: errorCond } = await supabaseClient.from('conductores_exce_para').select('id, nombre') .order('nombre', { ascending: true });

        if (errorCond) throw errorCond;

        // LEER DE TABLA ESPECÍFICA PARA EXCESOS/PARADAS
        const { data: vehiculos, error: errorVeh } = await supabaseClient.from('vehiculos_exce_para').select('id, numero_interno');
        if (errorVeh) throw errorVeh;

        // El resto del código para poblar los selects permanece IGUAL
        const selectCond = document.getElementById('conductor_id_par'); // O 'conductor_id_vel' en el script de excesos
        const selectVeh = document.getElementById('vehiculo_id_par'); // O 'vehiculo_id_vel' en el script de excesos

        if (selectCond) {
            selectCond.innerHTML = '<option value="">-- Seleccionar Conductor --</option>';
            conductores.forEach(c => {
                const option = document.createElement('option');
                option.value = c.id;
                option.textContent = c.nombre;
                selectCond.appendChild(option);
            });
        }
        if (selectVeh) {
            selectVeh.innerHTML = '<option value="">-- Seleccionar Vehículo --</option>';
            vehiculos.forEach(v => {
                const option = document.createElement('option');
                option.value = v.id;
                option.textContent = v.numero_interno;
                selectVeh.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Error al cargar conductores o vehículos (Exce/Para):', error);
        mostrarAlerta(`Error al cargar datos: ${error.message}`, 'danger');
    }
}


// - LÓGICA DE FORMULARIO -
document.addEventListener('DOMContentLoaded', function() {
    cargarConductoresVehiculos();

    // Manejar cambio en justificación para habilitar/deshabilitar motivo
    const justificadoSiRadio = document.querySelector('input[name="justificado_par"][value="si"]');
    const justificadoNoRadio = document.querySelector('input[name="justificado_par"][value="no"]');
    const motivoSelect = document.getElementById('motivo_justificacion_par');

    if (justificadoSiRadio && justificadoNoRadio && motivoSelect) {
        function toggleMotivoSelect() {
            motivoSelect.disabled = !justificadoSiRadio.checked;
            if (!justificadoSiRadio.checked) {
                motivoSelect.value = '';
            }
        }
        justificadoSiRadio.addEventListener('change', toggleMotivoSelect);
        justificadoNoRadio.addEventListener('change', toggleMotivoSelect);
    }

    // Manejar cálculo y guardado
    const btnCalcular = document.getElementById('btn-calcular-par');
    if (btnCalcular) {
        btnCalcular.addEventListener('click', async function() {
            btnCalcular.disabled = true; // Prevenir doble clic
            try {
                const formData = new FormData(document.getElementById('formParadaNoAutorizada'));
                const datosParaGuardar = {
                    fecha_registro: formData.get('fecha_registro_par'),
                    conductor_id: parseInt(formData.get('conductor_id_par')),
                    vehiculo_id: parseInt(formData.get('vehiculo_id_par')),
                    ruta: formData.get('ruta_par'),
                    lugar: formData.get('lugar'),
                    hora_parada: formData.get('hora_parada') || null, // Puede ser nulo
                    justificado: formData.get('justificado_par') === 'si', // Booleano
                    motivo_justificacion: formData.get('justificado_par') === 'si' ? formData.get('motivo_justificacion_par') : null
                };

                // --- CÁLCULO DE CLASIFICACIÓN ---
                let tipoClasificacion = '';
                let detalleClasificacion = '';

                if (datosParaGuardar.justificado) {
                    tipoClasificacion = 'A Tiempo'; // O un tipo específico para justificado
                    detalleClasificacion = `Parada no autorizada en "${datosParaGuardar.lugar}" justificada (${datosParaGuardar.motivo_justificacion}).`;
                } else {
                    tipoClasificacion = 'Novedad Injustificada'; // O 'Novedad Leve' según regla de negocio
                    detalleClasificacion = `Parada no autorizada en "${datosParaGuardar.lugar}" no justificada.`;
                }

                datosParaGuardar.clasificacion_final = tipoClasificacion;
                datosParaGuardar.detalle_clasificacion = detalleClasificacion;
                // --- FIN CÁLCULO ---

                const { data, error } = await supabaseClient.from('paradas_no_autorizadas').insert([datosParaGuardar]).select();
                if (error) throw error;

                mostrarAlerta("¡Parada no autorizada guardada con éxito!", "success");
                document.getElementById('formParadaNoAutorizada').reset(); // Limpiar formulario
                // Asegurar que el motivo esté deshabilitado y vacío si se reinicia
                if (motivoSelect) {
                     motivoSelect.disabled = true;
                     motivoSelect.value = '';
                }

            } catch (error) {
                console.error('Error al guardar parada no autorizada:', error);
                mostrarAlerta(`Error al guardar la parada: ${error.message}`, "danger");
            } finally {
                btnCalcular.disabled = false; // Rehabilitar botón
            }
        });
    }

// ================================================================
// 1. CARGAR LISTA DE REGISTROS (TABLA GENERAL)
// ================================================================
const btnCargarRegistros = document.getElementById('btn-cargar-registros-par');
const tablaRegistrosContainer = document.getElementById('tabla-registros-par-container');

if (btnCargarRegistros && tablaRegistrosContainer) {
    btnCargarRegistros.addEventListener('click', async function() {
        try {
            // Fíjate en el "data: paradas", eso es vital
            const { data: paradas, error } = await supabaseClient
                .from('paradas_no_autorizadas')
                .select(`
                    *,
                    conductores_exce_para!inner (nombre),
                    vehiculos_exce_para!inner (numero_interno)
                `)
                .order('created_at', { ascending: false });

            if (error) throw error;

            if (!paradas || paradas.length === 0) {
                tablaRegistrosContainer.innerHTML = '<div class="empty-state"><h3>No hay datos registrados aún</h3></div>';
                return;
            }

            let tablaHTML = `<table id="tabla-registros-par"><thead><tr><th>Fecha</th><th>Conductor</th><th>Vehículo</th><th>Ruta</th><th>Lugar</th><th>Hora</th><th>Justificado</th><th>Clasificación</th></tr></thead><tbody>`;
            
            paradas.forEach(par => {
                // Usamos el nombre exacto de la tabla conductores_exce_para
                const conductorNombre = par.conductores_exce_para?.nombre || 'Desconocido';
                const vehiculoInterno = par.vehiculos_exce_para?.numero_interno || 'Desconocido';
                
                tablaHTML += `<tr>
                    <td>${par.fecha_registro}</td>
                    <td>${conductorNombre}</td>
                    <td>${vehiculoInterno}</td>
                    <td>${par.ruta}</td>
                    <td>${par.lugar}</td>
                    <td>${par.hora_parada || 'N/A'}</td>
                    <td>${par.justificado ? 'Sí' : 'No'}</td>
                    <td><span class="${par.clasificacion_final === 'Novedad Injustificada' ? 'estado-novedad' : 'estado-a-tiempo'}">${par.clasificacion_final}</span></td>
                </tr>`;
            });
            tablaHTML += `</tbody></table>`;
            tablaRegistrosContainer.innerHTML = tablaHTML;
            // 1. Ponemos el total de paradas encontradas
            const totalElt = document.getElementById('total-paradas');
            if (totalElt) totalElt.textContent = paradas.length;

            // 2. Contamos cuántos conductores distintos tienen paradas injustificadas
            const conductoresMalos = paradas.filter(p => !p.justificado); // Filtramos los que NO justificaron
            const totalCriticos = new Set(conductoresMalos.map(p => p.conductor_id)).size; // Contamos IDs únicos
            
            const criticosElt = document.getElementById('total-criticos');
            if (criticosElt) criticosElt.textContent = totalCriticos;

        } catch (error) {
            console.error('Error:', error);
            tablaRegistrosContainer.innerHTML = '<div class="empty-state"><h3>Error al cargar los datos</h3></div>';
        }
    });
}

// ================================================================
// 2. CARGAR INFORME DE ADVERTENCIAS
// ================================================================
const btnCargarInformeAdv = document.getElementById('btn-cargar-informe-adv-par');
const tablaInformeAdv = document.getElementById('tabla-informe-adv-par');

if (btnCargarInformeAdv && tablaInformeAdv) {
    btnCargarInformeAdv.addEventListener('click', async function() {
        try {
            const { data: paradas, error } = await supabaseClient
                .from('paradas_no_autorizadas')
                .select(`
                    *,
                    conductores_exce_para!inner (nombre),
                    vehiculos_exce_para!inner (numero_interno) 
                `)
                .order('created_at', { ascending: false });

            if (error) throw error;

            if (!paradas || paradas.length === 0) {
                tablaInformeAdv.innerHTML = '<div class="empty-state"><h3>No hay datos</h3></div>';
                return;
            }

            const advertenciasPorConductor = {};
            const evidenciasPorConductor = {};

            paradas.forEach(par => {
                const conductor = par.conductores_exce_para?.nombre || 'Desconocido';
                
                if (!advertenciasPorConductor[conductor]) {
                    advertenciasPorConductor[conductor] = 0;
                    evidenciasPorConductor[conductor] = [];
                }

                // Solo contamos como advertencia si NO fue justificado
                if (!par.justificado) {
                    advertenciasPorConductor[conductor]++;
                    evidenciasPorConductor[conductor].push(par);
                }
            });

            let tablaHTML = `<table><thead><tr><th>Conductor</th><th>Total Advertencias</th><th>Acción</th></tr></thead><tbody>`;
            evidenciasGlobales = evidenciasPorConductor; // Guardamos las evidencias aquí antes de crear la tabla

for (const [cond, count] of Object.entries(advertenciasPorConductor)) {
    if(count > 0) { 
        tablaHTML += `<tr>
            <td>${cond}</td>
            <td>${count}</td>
            <td style="display: flex; gap: 10px;">
                <button class="btn-ver-detalles" data-conductor="${cond}">Ver Evidencias</button>
                <button class="btn-generar-carta" data-conductor="${cond}" style="background: #10b981; color: white; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 0.8rem;">
                    <i class="fas fa-file-alt"></i> Generar Notificación
                </button>
            </td>
        </tr>`;
    }
}
            tablaHTML += `</tbody></table>`;
            tablaInformeAdv.innerHTML = tablaHTML;

            // Lógica del Modal para ver detalles
            document.querySelectorAll('#tabla-informe-adv-par .btn-ver-detalles').forEach(btn => {
                btn.addEventListener('click', function() {
                    const cond = this.getAttribute('data-conductor');
                    const evidencias = evidenciasPorConductor[cond] || [];
                    let detalleHTML = `<h3>Evidencias para ${cond}</h3><ul>`;
                    evidencias.forEach(par => {
                        detalleHTML += `<li><strong>Fecha:</strong> ${par.fecha_registro} | <strong>Lugar:</strong> ${par.lugar}</li>`;
                    });
                    detalleHTML += `</ul>`;
                    
                    const modal = document.createElement('div');
                    modal.className = 'modal-detalles';
                    modal.innerHTML = `<div class="modal-content"><div class="modal-header"><h3>Detalles</h3><button class="btn-cerrar-modal">&times;</button></div><div class="modal-body">${detalleHTML}</div></div>`;
                    document.body.appendChild(modal);
                    modal.querySelector('.btn-cerrar-modal').onclick = () => document.body.removeChild(modal);
                });
            });

        } catch (error) {
            console.error('Error:', error);
        }
    });
}

// ================================================================
// 3. CARGAR INFORME DE DESCARGOS (UMBRAL DE 5)
// ================================================================
const btnCargarInformeDesc = document.getElementById('btn-cargar-informe-desc-par');
const tablaInformeDesc = document.getElementById('tabla-informe-desc-par');

if (btnCargarInformeDesc && tablaInformeDesc) {
    btnCargarInformeDesc.addEventListener('click', async function() {
        try {
            const { data: paradas, error } = await supabaseClient
                .from('paradas_no_autorizadas')
                .select(`
                    *,
                    conductores_exce_para!inner (nombre)
                `);

            if (error) throw error;

            const reporte = {};
            paradas.forEach(par => {
                const cond = par.conductores_exce_para?.nombre || 'Desconocido';
                if (!par.justificado) {
                    if (!reporte[cond]) reporte[cond] = 0;
                    reporte[cond]++;
                }
            });

            // Filtrar solo conductores que tengan 5 o más paradas injustificadas
            const conductoresCriticos = Object.keys(reporte).filter(c => reporte[c] >= 5);

            if (conductoresCriticos.length === 0) {
                tablaInformeDesc.innerHTML = '<div class="empty-state"><h3>No hay conductores con 5 o más advertencias</h3></div>';
                return;
            }

            let tablaHTML = `<table><thead><tr><th>Conductor</th><th>Infracciones</th><th>Estado</th></tr></thead><tbody>`;
            conductoresCriticos.forEach(c => {
                tablaHTML += `<tr><td>${c}</td><td>${reporte[c]}</td><td><span class="estado-novedad">A Descargos</span></td></tr>`;
            });
            tablaHTML += `</tbody></table>`;
            tablaInformeDesc.innerHTML = tablaHTML;

        } catch (error) {
            console.error('Error:', error);
        }
    });
}
    // - NAVEGACIÓN ENTRE SECCIONES -
    // Similar a los viajes y excesos
    document.querySelectorAll('.sidebar-menu button').forEach(button => {
        button.addEventListener('click', function() {
            document.querySelectorAll('.sidebar-menu button').forEach(b => b.classList.remove('active'));
            this.classList.add('active');

            const sectionId = this.id.replace('nav-', 'section-');
            document.querySelectorAll('main section').forEach(section => {
                section.classList.remove('section-active');
                section.classList.add('section-hidden');
            });
            const targetSection = document.getElementById(sectionId);
            if (targetSection) {
                targetSection.classList.remove('section-hidden');
                targetSection.classList.add('section-active');
            }
        });
    });

});
// --- LÓGICA PARA GENERAR LA NOTIFICACIÓN FORMAL ---
document.addEventListener('click', function(e) {
    // Si el usuario hace clic en el botón de la carta (el verde)
    if (e.target.closest('.btn-generar-carta')) {
        const btn = e.target.closest('.btn-generar-carta');
        const nombreConductor = btn.getAttribute('data-conductor');
        
        // Buscamos las paradas de ese conductor
        const listaEvidencias = evidenciasGlobales[nombreConductor];
        if (!listaEvidencias || listaEvidencias.length === 0) return;
        
        // Tomamos la última parada registrada
        const ultima = listaEvidencias[0]; 
        const fechaHoy = new Date().toLocaleDateString();
        const numInterno = ultima.vehiculos_exce_para?.numero_interno || "---";

        // Redactamos el texto según tu formato
        const mensaje = `Fecha: ${fechaHoy}\nConductor: ${nombreConductor}\n\nPor medio de la presente se le notifican los siguientes hechos:\n\n• Se evidencia que el vehículo #${numInterno} el día ${ultima.fecha_registro}, a las ${ultima.hora_parada || '---'}, se encontraba en la dirección o lugar: ${ultima.lugar}, ruta ${ultima.ruta}, sin autorización previa.\n\nLe recordamos que mientras el vehículo no se encuentre en operación, o en taller con previa autorización por parte del Director de Gestión de Activos, deberá permanecer en el parqueadero del CIS. \n\nEsperamos que esta situación no se repita ya que en caso de reincidencia nos veremos en la obligación de notificarlo al área de gestión humana para iniciar un proceso disciplinario.\n\nMuchas gracias y feliz día.`;

        // Llamamos a la función para mostrar el modal con el texto
        abrirModalTexto(nombreConductor, mensaje);
    }
});

function abrirModalTexto(conductor, texto) {
    const modal = document.createElement('div');
    modal.className = 'modal-detalles';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 600px;">
            <div class="modal-header">
                <h3>Notificación Formal - ${conductor}</h3>
                <button class="btn-cerrar-modal">&times;</button>
            </div>
            <div class="modal-body">
                <textarea id="texto-notificacion" style="width: 100%; height: 320px; background: #0f172a; color: #f8fafc; border: 1px solid rgba(255,255,255,0.1); padding: 20px; border-radius: 12px; font-family: 'Inter', sans-serif; font-size: 0.95rem; line-height: 1.5; resize: none;">${texto}</textarea>
                <button id="btn-copiar-notif" class="btn-primary" style="margin-top: 15px;">
                    <i class="fas fa-copy"></i> Copiar para WhatsApp / Correo
                </button>
            </div>
        </div>`;
    document.body.appendChild(modal);
    
    // Botón cerrar
    modal.querySelector('.btn-cerrar-modal').onclick = () => document.body.removeChild(modal);
    
    // Botón copiar
    modal.querySelector('#btn-copiar-notif').onclick = function() {
        const textarea = document.getElementById('texto-notificacion');
        textarea.select();
        document.execCommand('copy');
        
        // Efecto visual de "Copiado"
        this.innerHTML = '<i class="fas fa-check"></i> ¡Copiado con éxito!';
        this.style.background = '#10b981';
        setTimeout(() => {
            this.innerHTML = '<i class="fas fa-copy"></i> Copiar para WhatsApp / Correo';
            this.style.background = '';
        }, 2000);
    };
}