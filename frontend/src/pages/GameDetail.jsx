import { useState, useEffect, useRef } from 'react';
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
    const [regionValidada, setRegionValidada] = useState('');
    const [sugeridos, setSugeridos] = useState([]);

    // Ref para evitar doble fetch cuando se redirige de ObjectId → slug
    const fetchedDataRef = useRef(null);

    useEffect(() => {
        const cargarJuego = async () => {
            try {
                // Si ya tenemos los datos de un redirect previo (ObjectId → slug), usarlos directamente
                if (fetchedDataRef.current) {
                    const data = fetchedDataRef.current;
                    fetchedDataRef.current = null;
                    applyData(data);
                    return;
                }

                // Si el param parece un ObjectId de Mongo (24 hex), buscar por ID; si no, por slug
                const isObjectId = /^[a-f\d]{24}$/i.test(id);
                const url = isObjectId
                    ? `${import.meta.env.VITE_API_URL}/products/${id}`
                    : `${import.meta.env.VITE_API_URL}/products/slug/${id}`;
                const resp = await fetch(url);
                const data = await resp.json();

                // Si se accedió por ObjectId y el producto tiene slug, redirigir a la URL bonita (301 equivalente en SPA)
                if (isObjectId && data.slug) {
                    fetchedDataRef.current = data; // guardar datos para evitar segundo fetch
                    navigate(`/game/${data.slug}`, { replace: true, state: location.state });
                    return;
                }

                applyData(data);
            } catch (error) {
                console.error("Error cargando el juego:", error);
            } finally {
                setCargando(false);
            }
        };

        const applyData = (data) => {
            setJuego(data);
            setPaqueteSeleccionado(null);
            setDatosEntrega({});
            setMensaje('');
            setNicknameValidado('');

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
            setCargando(false);
        };

        cargarJuego();
    }, [id, location.state, navigate]);

    // Cargar 3 productos aleatorios (excluyendo el actual) al montar o cambiar de producto
    useEffect(() => {
        if (!juego?._id) return;
        const CACHE_KEY = 'gp_products_cache';
        const CACHE_TTL = 5 * 60 * 1000;

        const cargarSugeridos = async () => {
            let todos = [];
            try {
                const cached = localStorage.getItem(CACHE_KEY);
                if (cached) {
                    const { data, ts } = JSON.parse(cached);
                    if (Array.isArray(data) && (Date.now() - ts) < CACHE_TTL) {
                        todos = data;
                    }
                }
                if (!todos.length) {
                    const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
                    const resp = await fetch(`${API_URL}/products`);
                    if (resp.ok) {
                        const datos = await resp.json();
                        todos = Array.isArray(datos) ? datos : [];
                        localStorage.setItem(CACHE_KEY, JSON.stringify({ data: todos, ts: Date.now() }));
                    }
                }
            } catch {}

            // Excluir el producto actual y mezclar aleatoriamente (Fisher-Yates)
            const otros = todos.filter(p => p._id !== juego._id && p.slug !== juego.slug);
            for (let i = otros.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [otros[i], otros[j]] = [otros[j], otros[i]];
            }
            setSugeridos(otros.slice(0, 3));
        };

        cargarSugeridos();
    }, [juego?._id, juego?.slug]);

    const nombreJuego = juego?.juego?.toLowerCase() || '';
    const detectarJuegoValidacion = () => {
        if (nombreJuego.includes('mobile legends') || nombreJuego.includes('mlbb')) {
            return { code: 'mlbb', needsServer: true };
        }
        if (nombreJuego.includes('free fire') || nombreJuego.includes('freefire')) {
            const esIndonesia = (regionSeleccionada || '').toLowerCase() === 'indonesia' || nombreJuego.includes('indonesia');
            return { code: esIndonesia ? 'freefire-id' : 'freefire', needsServer: false };
        }
        if (nombreJuego.includes('honor of kings') || nombreJuego.includes('hok')) {
            return { code: 'honor-of-kings', needsServer: false };
        }
        if (nombreJuego.includes('pubg')) {
            return { code: 'pubg', needsServer: false };
        }
        if (nombreJuego.includes('genshin')) {
            return { code: 'genshin', needsServer: true };
        }
        if (nombreJuego.includes('blood strike') || nombreJuego.includes('bloodstrike')) {
            return { code: 'blood-strike', needsServer: false };
        }
        return null;
    };

    const juegoValidacion = detectarJuegoValidacion();
    const mostrarVerificar = Boolean(juegoValidacion);

    const handleValidarJugador = async () => {
        if (!juegoValidacion) return;

        const playerId = datosEntrega['ID'] || datosEntrega['UID'] || datosEntrega['Id'] || (juego?.camposEntrega?.[0]?.label ? datosEntrega[juego.camposEntrega[0].label] : '');
        const serverId = datosEntrega['Server'] || datosEntrega['Servidor'] || datosEntrega['Zone ID'] || (juego?.camposEntrega?.[1]?.label ? datosEntrega[juego.camposEntrega[1].label] : '');

        if (!playerId) {
            setMensaje('Por favor ingresa tu ID para validar.');
            return;
        }
        if (juegoValidacion.needsServer && !serverId) {
            setMensaje('Por favor ingresa ID y Server para validar.');
            return;
        }

        setValidando(true);
        setMensaje('');
        setNicknameValidado('');
        setRegionValidada('');

        try {
            const body = {
                code: juegoValidacion.code,
                playerId,
                ...(juegoValidacion.needsServer ? { serverId } : {}),
            };

            const resp = await fetch(`${import.meta.env.VITE_API_URL}/games/validate-player`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            const data = await resp.json();

            if (resp.ok && data.nickname) {
                setNicknameValidado(data.nickname);
                setRegionValidada(data.region || '');
                setMensaje(''); // ✓ Nickname arriba, sin texto extra
            } else {
                setMensaje(data.message || data.error || 'No pudimos verificar tu ID. Podés agregarlo al carrito sin verificar.');
            }
        } catch (error) {
            console.error('Error al validar:', error);
            setMensaje('No pudimos verificar tu ID. Podés agregarlo al carrito sin verificar.');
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
            nicknameJugador: nicknameValidado || '',
            regionJugador: regionSeleccionada,
            datosEntrega: { ...datosEntrega },
            tipoDatoEntrega: primerCampo
        });
        setMensaje('¡Agregado al carrito!');
        setDatosEntrega({});
        setNicknameValidado('');
        setRegionValidada('');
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
            "url": `https://gamepin.top/game/${juego.slug || id}`,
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
                <link rel="canonical" href={`https://gamepin.top/game/${juego.slug || id}`} />
                <meta property="og:type" content="product" />
                <meta property="og:url" content={`https://gamepin.top/game/${juego.slug || id}`} />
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

                    {juego.paquetes && [...new Set(juego.paquetes.map(p => p.region || 'Global'))].length >= 1 && (
                        <div className="region-selector-container" style={{ marginBottom: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                            {[...new Set(juego.paquetes.map(p => p.region || 'Global'))].map(reg => (
                                <button
                                    key={reg}
                                    type="button"
                                    className={`region-chip ${regionSeleccionada === reg ? 'active' : ''}`}
                                    onClick={() => {
                                        setRegionSeleccionada(reg);
                                        setPaqueteSeleccionado(null);
                                        setNicknameValidado('');
                                        setRegionValidada('');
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
                                    {nicknameValidado && (
                                        <span style={{ color: '#22c55e', fontSize: '0.9rem', fontWeight: 'bold' }}>
                                            ✓ Nickname: {nicknameValidado}{regionValidada ? ` · Región: ${regionValidada}` : ''}
                                        </span>
                                    )}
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

            {sugeridos.length > 0 && (
                <section className="sugeridos-section">
                    <h3 className="sugeridos-title">También podría interesarte</h3>
                    <div className="sugeridos-grid">
                        {sugeridos.map((p) => (
                            <div
                                key={p._id}
                                className="game-card"
                                onClick={() => navigate(`/game/${p.slug || p._id}`)}
                            >
                                <div className="game-card-img">
                                    {p.imagenUrl ? (
                                        <img src={p.imagenUrl} alt={p.juego} loading="lazy" />
                                    ) : (
                                        <span className="game-card-placeholder">{p.juego?.[0]}</span>
                                    )}
                                </div>
                                <p className="game-card-name">{p.juego}</p>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            <TrustBar />
        </div>
    );
}

export default GameDetail;
