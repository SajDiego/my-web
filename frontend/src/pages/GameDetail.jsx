import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useCart } from '../context/CartContext';
import { TrustBar } from '../components/TrustBar';
import './GameDetail.css';

// Renderiza texto permitiendo links con formato [palabra](url) de forma segura (sin riesgo XSS)
function renderTextoConLinks(texto) {
    if (!texto || typeof texto !== 'string') return texto;

    const linkRegex = /\[([^\]]+)\]\(([^)\s]+)\)/g;
    const elements = [];
    let lastIndex = 0;
    let match;

    while ((match = linkRegex.exec(texto)) !== null) {
        if (match.index > lastIndex) {
            elements.push(texto.slice(lastIndex, match.index));
        }

        const label = match[1];
        let url = match[2].trim();

        // Validar seguridad de la URL
        const isSafe = /^https?:\/\//i.test(url) || url.startsWith('/');
        if (!isSafe && /^[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+/.test(url)) {
            url = `https://${url}`;
        }

        if (/^https?:\/\//i.test(url) || url.startsWith('/')) {
            const isExternal = /^https?:\/\//i.test(url);
            elements.push(
                <a
                    key={match.index}
                    href={url}
                    target={isExternal ? '_blank' : '_self'}
                    rel={isExternal ? 'noopener noreferrer' : undefined}
                    className="disclaimer-link"
                >
                    {label}
                </a>
            );
        } else {
            elements.push(match[0]);
        }

        lastIndex = linkRegex.lastIndex;
    }

    if (lastIndex < texto.length) {
        elements.push(texto.slice(lastIndex));
    }

    return elements;
}

function GameDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const { agregarAlCarrito, moneda, getPrecioNormal, getPrecioCalculado, formatPrice } = useCart();

    const [juego, setJuego] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [paqueteSeleccionado, setPaqueteSeleccionado] = useState(null);
    const [regionSeleccionada, setRegionSeleccionada] = useState('');
    const [datosEntrega, setDatosEntrega] = useState({});
    const [mensaje, setMensaje] = useState('');
    const [validando, setValidando] = useState(false);
    const [nicknameValidado, setNicknameValidado] = useState('');

    useEffect(() => {
        const cargarJuego = async () => {
            try {
                const resp = await fetch(`${import.meta.env.VITE_API_URL}/products/${id}`);
                const data = await resp.json();
                setJuego(data);

                if (data.paquetes && data.paquetes.length > 0) {
                    const uniqueRegions = [...new Set(data.paquetes.map(p => p.region || 'Global'))];
                    const targetRegion = location.state?.region;
                    const targetPaqueteId = location.state?.paqueteId;

                    const initialRegion = targetRegion && uniqueRegions.includes(targetRegion) ? targetRegion : uniqueRegions[0];
                    setRegionSeleccionada(initialRegion);

                    if (targetPaqueteId) {
                        const pack = data.paquetes.find(p => p._id === targetPaqueteId);
                        if (pack) {
                            setPaqueteSeleccionado(pack);
                        }
                    }
                }
            } catch (error) {
                console.error("Error cargando el juego:", error);
            } finally {
                setCargando(false);
            }
        };
        cargarJuego();
    }, [id, location.state]);

    const nombreJuego = juego?.juego?.toLowerCase() || '';
    const isMobileLegends = nombreJuego.includes('mobile legends');
    const isFreeFire = nombreJuego.includes('free fire') || nombreJuego.includes('freefire');
    const mostrarVerificar = (isMobileLegends || isFreeFire) && regionSeleccionada !== 'Indonesia';

    const handleValidarJugador = async () => {
        // Free Fire solo necesita ID, Mobile Legends necesita ID y Server
        if (!datosEntrega['ID']) {
            setMensaje('Por favor ingresa tu ID para validar.');
            return;
        }
        if (isMobileLegends && !datosEntrega['Server']) {
            setMensaje('Por favor ingresa ID y Server para validar.');
            return;
        }

        setValidando(true);
        setMensaje('');
        setNicknameValidado('');

        try {
            const body = {
                code: isFreeFire ? 'freefire' : 'mlbb',
                playerId: datosEntrega['ID'],
            };
            if (!isFreeFire) {
                body.serverId = datosEntrega['Server'];
            }

            const resp = await fetch(`${import.meta.env.VITE_API_URL}/games/validate-player`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            const data = await resp.json();

            if (resp.ok && data.nickname) {
                setNicknameValidado(data.nickname);
                setMensaje(''); // ✓ Nickname arriba, sin texto extra
            } else {
                setMensaje(data.error || 'ID incorrecto o jugador no encontrado.');
            }
        } catch (error) {
            console.error('Error al validar:', error);
            setMensaje('Hubo un error al validar el jugador.');
        } finally {
            setValidando(false);
        }
    };

    const handleAgregarAlCarrito = (e) => {
        e.preventDefault();
        if (!paqueteSeleccionado) {
            setMensaje('Selecciona un paquete primero.');
            return;
        }

        const camposRequeridos = (juego.camposEntrega || []).filter(c => c.requerido);
        for (const campo of camposRequeridos) {
            if (!datosEntrega[campo.label] || datosEntrega[campo.label].trim() === '') {
                setMensaje(`El campo "${campo.label}" es requerido.`);
                return;
            }
        }

        const primerCampo = juego.camposEntrega && juego.camposEntrega.length > 0 ? juego.camposEntrega[0].label : 'UID';
        agregarAlCarrito({
            juegoNombre: juego.juego,
            paqueteElegido: paqueteSeleccionado.nombre,
            precioARS: paqueteSeleccionado.precioARS,
            precioUSD: paqueteSeleccionado.precioUSD,
            precioARSDescuento: paqueteSeleccionado.precioARSDescuento ?? null,
            precioUSDDescuento: paqueteSeleccionado.precioUSDDescuento ?? null,
            uidJugador: datosEntrega[primerCampo] || '',
            regionJugador: regionSeleccionada,
            datosEntrega: { ...datosEntrega },
            tipoDatoEntrega: primerCampo
        });
        setMensaje('¡Agregado al carrito!');
        setDatosEntrega({});
    };

    if (cargando) return <div className="main-content"><p className="loading-text">Cargando...</p></div>;
    if (!juego) return <div className="main-content"><p className="loading-text">Juego no encontrado.</p></div>;

    // Datos estructurados Schema.org para ficha de producto
    const paquetesDisponibles = juego.paquetes?.filter(p => (p.region || 'Global') === regionSeleccionada) || [];
    const precioMinimo = paquetesDisponibles.length > 0
        ? Math.min(...paquetesDisponibles.map(p => p.precioARS || 0))
        : null;

    const schemaProduct = {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": `Recarga ${juego.juego}`,
        "description": juego.descripcion || `Recarga de ${juego.juego} con entrega inmediata y segura.`,
        "image": juego.imagenUrl || "https://gamepin.top/logo.png",
        "brand": { "@type": "Brand", "name": "GamePin" },
        "offers": {
            "@type": "Offer",
            "url": `https://gamepin.top/game/${id}`,
            "priceCurrency": "ARS",
            "price": precioMinimo || 0,
            "availability": "https://schema.org/InStock",
            "seller": { "@type": "Organization", "name": "GamePin Store" }
        }
    };

    return (
        <div className="game-detail-container">
            <Helmet>
                <title>{`Recargar ${juego.juego} - Entrega Inmediata | GamePin Store`}</title>
                <meta name="description" content={`Compra recargas de ${juego.juego} al mejor precio en GamePin. ${paquetesDisponibles.length > 0 ? `Desde $${precioMinimo} ARS.` : ''} ${juego.descripcion || 'Entrega automática en minutos, 100% seguro.'}`} />
                <meta name="keywords" content={`recargar ${juego.juego}, ${juego.juego} barato, topup ${juego.juego}, comprar ${juego.juego} online, gamepin`} />
                <link rel="canonical" href={`https://gamepin.top/game/${id}`} />
                <meta property="og:type" content="product" />
                <meta property="og:url" content={`https://gamepin.top/game/${id}`} />
                <meta property="og:title" content={`Recargas para ${juego.juego} - GamePin Store`} />
                <meta property="og:description" content={`¡No te quedes sin jugar! Recarga ${juego.juego} de forma rápida y segura aquí.`} />
                <meta property="og:image" content={juego.imagenUrl || 'https://gamepin.top/logo.png'} />
                <meta name="twitter:card" content="summary_large_image" />
                <meta name="twitter:title" content={`Recargar ${juego.juego} - GamePin Store`} />
                <meta name="twitter:description" content={`¡No te quedes sin jugar! Recarga ${juego.juego} de forma rápida y segura aquí.`} />
                <meta name="twitter:image" content={juego.imagenUrl || 'https://gamepin.top/logo.png'} />
                <script type="application/ld+json">{JSON.stringify(schemaProduct)}</script>
            </Helmet>

            <button className="btn-back" onClick={() => navigate('/')}>← Volver</button>

            <div className="game-detail-body single-panel card-glass">
                <div className="game-detail-header">
                    {juego.imagenUrl ? (
                        <img src={juego.imagenUrl} alt={juego.juego} className="game-detail-img" />
                    ) : (
                        <div className="game-detail-icon">{juego.juego[0]}</div>
                    )}
                    <div className="game-detail-header-info">
                        <h1 className="hero-title-detail">{juego.juego}</h1>
                        <p className="home-subtitle game-detail-desc">{juego.descripcion || 'Recarga directa a tu cuenta.'}</p>
                    </div>
                </div>

                <div className="step-section">
                    <h3 className="minimal-step-title">1. Elige tu recarga</h3>

                    {juego.paquetes && [...new Set(juego.paquetes.map(p => p.region || 'Global'))].length > 1 && (
                        <div className="region-selector-container" style={{ marginBottom: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                            {[...new Set(juego.paquetes.map(p => p.region || 'Global'))].map(reg => (
                                <button
                                    key={reg}
                                    type="button"
                                    className={`region-chip ${regionSeleccionada === reg ? 'active' : ''}`}
                                    onClick={() => {
                                        setRegionSeleccionada(reg);
                                        setPaqueteSeleccionado(null);
                                    }}
                                >
                                    {reg}
                                </button>
                            ))}
                        </div>
                    )}

                    <div className="package-grid">
                        {juego.paquetes
                            .filter(p => (p.region || 'Global') === regionSeleccionada)
                            .map((paquete, index) => {
                                const sinStock = paquete.stock !== null && paquete.stock !== undefined && paquete.stock <= 0;

                                // Determinar precios normales y con descuento
                                const precioNormalValue = getPrecioNormal(paquete);
                                const precioNormal = formatPrice(precioNormalValue);

                                const precioCalculadoValue = getPrecioCalculado(paquete);
                                const tieneDescuento = precioNormalValue > precioCalculadoValue;

                                const precioDescuento = formatPrice(precioCalculadoValue);

                                // Calcular porcentaje de descuento
                                const pctDescuento = tieneDescuento
                                    ? Math.round((1 - (precioCalculadoValue / precioNormalValue)) * 100)
                                    : 0;

                                return (
                                    <div
                                        key={`${paquete._id}-${index}`}
                                        className={`package-minimal-item ${paqueteSeleccionado === paquete ? 'active' : ''} ${sinStock ? 'out-of-stock' : ''}`}
                                        onClick={() => { if (!sinStock) { setPaqueteSeleccionado(paquete); setMensaje(''); } }}
                                        style={sinStock ? { opacity: 0.4, cursor: 'not-allowed' } : {}}
                                    >
                                        {tieneDescuento && (
                                            <span className="discount-badge">-{pctDescuento}% OFF</span>
                                        )}
                                        <div className="pack-info">
                                            <span className="pack-name">{paquete.nombre}</span>
                                            {sinStock && <span style={{ color: '#ef4444', fontSize: '0.75rem', fontWeight: 600 }}>Sin stock</span>}
                                        </div>
                                        <div className="pack-price">
                                            {tieneDescuento ? (
                                                <>
                                                    <span style={{ textDecoration: 'line-through', opacity: 0.5, fontSize: '0.8rem', display: 'block', lineHeight: 1 }}>{precioNormal}</span>
                                                    <span>{precioDescuento}</span>
                                                </>
                                            ) : (
                                                precioNormal
                                            )}
                                        </div>
                                    </div>
                                );
                            })}

                    </div>
                    <p style={{ fontSize: '0.75rem', opacity: 0.6, marginTop: '10px', textAlign: 'center' }}>
                        * Los precios en pesos argentinos son finales, no tenés que sumarle nada.
                    </p>
                </div>

                {paqueteSeleccionado && (
                    <div className="step-section fade-in">
                        <form className="minimal-uid-form" onSubmit={handleAgregarAlCarrito}>
                            {(juego.camposEntrega && juego.camposEntrega.length > 0) ? (
                                <div className="dynamic-fields-grid">
                                    {juego.camposEntrega.map((campo, idx) => (
                                        <div key={idx} className="input-group-col" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                            <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '6px', textAlign: 'center' }}>
                                                {campo.label} {campo.requerido && <span style={{ color: 'var(--accent)' }}>*</span>}
                                            </label>
                                            {campo.tipo === 'select' ? (
                                                <select
                                                    className="minimal-input"
                                                    value={datosEntrega[campo.label] || ''}
                                                    onChange={(e) => setDatosEntrega({ ...datosEntrega, [campo.label]: e.target.value })}
                                                    required={campo.requerido !== false}
                                                    style={{ appearance: 'auto', background: 'rgba(255,255,255,0.05)' }}
                                                >
                                                    <option value="">Select {campo.label}</option>
                                                    {campo.opciones && campo.opciones.map((opt, i) => (
                                                        <option key={i} value={opt} style={{ background: '#1a1a1a' }}>{opt}</option>
                                                    ))}
                                                </select>
                                            ) : (
                                                <input
                                                    type={campo.tipo || 'text'}
                                                    className="minimal-input"
                                                    placeholder={campo.placeholder || `Ej: Ingresa tu ${campo.label}`}
                                                    value={datosEntrega[campo.label] || ''}
                                                    onChange={(e) => setDatosEntrega({ ...datosEntrega, [campo.label]: e.target.value })}
                                                    required={campo.requerido !== false}
                                                />
                                            )}
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="input-group-row">
                                    <input type="text" className="minimal-input" placeholder="UID del Jugador" value={datosEntrega['UID'] || ''} onChange={(e) => setDatosEntrega({ ...datosEntrega, UID: e.target.value })} required />
                                </div>
                            )}

                            {mostrarVerificar && paqueteSeleccionado && (
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '15px', marginTop: '10px' }}>
                                    <button
                                        type="button"
                                        className="btn-select"
                                        onClick={handleValidarJugador}
                                        disabled={validando}
                                        style={{ background: '#3b82f6', color: '#fff', width: 'auto', padding: '8px 20px', fontSize: '0.9rem', marginBottom: '5px' }}
                                    >
                                        {validando ? 'Verificando...' : 'Verificar ID'} <span style={{ fontSize: '0.75rem', opacity: 0.6, fontWeight: 'normal' }}>(opcional)</span>
                                    </button>
                                    {nicknameValidado && <span style={{ color: '#22c55e', fontSize: '0.9rem', fontWeight: 'bold' }}>✓ Nickname: {nicknameValidado}</span>}
                                </div>
                            )}

                            {mensaje && (
                                <div className={mensaje === '¡Agregado al carrito!' ? 'order-success fade-in' : (mensaje.includes('Jugador') ? 'success-msg fade-in' : 'error-msg fade-in')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '15px' }}>
                                    <span style={{ color: mensaje.includes('Jugador') ? '#22c55e' : 'inherit' }}>{mensaje}</span>
                                    {mensaje === '¡Agregado al carrito!' && (
                                        <button type="button" className="btn-select" style={{ background: '#22c55e', color: '#fff', width: 'auto', padding: '10px 25px', fontSize: '1rem', fontWeight: 'bold' }} onClick={() => navigate('/cart')}>
                                            Ir al Carrito 🛒
                                        </button>
                                    )}
                                </div>
                            )}

                            {mensaje !== '¡Agregado al carrito!' && (
                                <button type="submit" className="btn-select btn-minimal-submit">
                                    {(() => {
                                        const finalPriceValue = getPrecioCalculado(paqueteSeleccionado);
                                        return `Agregar • ${formatPrice(finalPriceValue)}`;
                                    })()}
                                </button>
                            )}

                            {paqueteSeleccionado.bonoDetalle && (
                                <div className="pack-badge fade-in" style={{ width: 'fit-content', margin: '15px auto 10px', fontSize: '0.85rem' }}>
                                    {paqueteSeleccionado.bonoDetalle}
                                </div>
                            )}

                            {juego.descripcionesRegionales?.[regionSeleccionada] && (
                                <div className="package-description-note fade-in">
                                    {renderTextoConLinks(juego.descripcionesRegionales[regionSeleccionada])}
                                </div>
                            )}
                        </form>
                    </div>
                )}
            </div>

            {juego.infoExtra && (
                <div className="region-disclaimer fade-in">
                    {renderTextoConLinks(juego.infoExtra)}
                </div>
            )}

            {/* Bloque de especificaciones SEO: diferencia cada ficha ante Google */}
            <section className="game-specs-seo" aria-label={`Especificaciones de ${juego.juego}`} style={{ maxWidth: '700px', margin: '24px auto', padding: '18px 22px', background: 'rgba(255,255,255,0.03)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '12px', color: 'var(--text-main, #fff)' }}>
                    Información sobre recargas de {juego.juego}
                </h2>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {juego.categoria && (
                        <li>🏷️ <strong>Categoría:</strong> {juego.categoria}</li>
                    )}
                    {paquetesDisponibles.length > 0 && (
                        <li>📦 <strong>Paquetes disponibles:</strong> {paquetesDisponibles.length} opciones de recarga</li>
                    )}
                    {precioMinimo && (
                        <li>💰 <strong>Precio desde:</strong> ${precioMinimo.toLocaleString('es-AR')} ARS</li>
                    )}
                    {regionSeleccionada && (
                        <li>🌍 <strong>Región:</strong> {regionSeleccionada}</li>
                    )}
                    <li>⚡ <strong>Entrega:</strong> Inmediata y automática</li>
                    <li>🔒 <strong>Seguridad:</strong> Pago seguro con múltiples métodos</li>
                </ul>
            </section>

            <TrustBar />
        </div>
    );
}

export default GameDetail;
