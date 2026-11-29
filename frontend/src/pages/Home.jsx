import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { FaWhatsapp } from 'react-icons/fa';
import Carousel from '../components/Carousel';
import { TrustBar } from '../components/TrustBar';
import { useCart } from '../context/CartContext';
import './Home.css';

const FAQ_ITEMS = [
    {
        question: '¿Mi cuenta corre peligro si recargo acá?',
        answer: 'NO. Todos nuestros pines digitales y recargas directas se adquieren y procesan a través de distribuidores oficiales autorizados, incluyendo plataformas líderes como Level Up y Hype Games. Esto garantiza que cada producto sea 100 % original, seguro y acreditado por vías legítimas.'
    },
    {
        question: '¿Cómo realizo una recarga?',
        answer: 'Elegís el juego y el paquete que querés recargar, ingresás tu ID de jugador y seleccionás tu método de pago preferido. ¡Así de simple!'
    },
    {
        question: '¿Cuánto tarda en llegar mi pedido?',
        answer: 'Las recargas son instantáneas una vez confirmado el pago: se acreditan en tu cuenta en cuestión de segundos o pocos minutos.'
    },
    {
        question: '¿Qué métodos de pago puedo utilizar?',
        answer: 'Aceptamos múltiples medios de pago locales e internacionales según tu país. Próximamente verás aquí el detalle para cada región.'
    },
    {
        question: '¿Necesito compartir mi contraseña?',
        answer: 'No, nunca te vamos a pedir tu contraseña ni acceso a tu cuenta. Para recargas directas solo solicitamos tu ID de jugador, y para la entrega de pines únicamente un correo electrónico.'
    }
];

function Home() {
    const { getPrecioCalculado, getPrecioNormal, formatPrice } = useCart();
    const [productos, setProductos] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [searchOpen, setSearchOpen] = useState(false);
    const searchRef = useRef(null);
    const navigate = useNavigate();

    // Cerrar dropdown al hacer click fuera
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (searchRef.current && !searchRef.current.contains(e.target)) {
                setSearchOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const searchResults = useMemo(() => {
        if (!searchTerm.trim() || searchTerm.length < 2) return [];
        return productos
            .filter(p => p.juego.toLowerCase().includes(searchTerm.toLowerCase()))
            .slice(0, 6);
    }, [searchTerm, productos]);

    const handleSearchSelect = useCallback((juego) => {
        if (!juego) return;
        setSearchTerm('');
        setSearchOpen(false);
        navigate(`/game/${juego.slug || juego._id}`);
    }, [navigate]);

    useEffect(() => {
        const CACHE_KEY = 'gp_products_cache';
        const CACHE_TTL = 5 * 60 * 1000; // 5 minutos

        const obtenerCatalogo = async () => {
            try {
                // Intentar usar cache si está vigente
                const cached = localStorage.getItem(CACHE_KEY);
                if (cached) {
                    const { data, ts } = JSON.parse(cached);
                    if (Date.now() - ts < CACHE_TTL) {
                        setProductos(data);
                        setCargando(false);
                        return;
                    }
                }
                // Sin cache válido: hacer fetch al backend
                const respuesta = await fetch(`${import.meta.env.VITE_API_URL}/products`);
                const datos = await respuesta.json();
                const lista = Array.isArray(datos) ? datos : [];
                setProductos(lista);
                localStorage.setItem(CACHE_KEY, JSON.stringify({ data: lista, ts: Date.now() }));
            } catch (error) {
                console.error("Error en la comunicación:", error);
            } finally {
                setCargando(false);
            }
        };
        obtenerCatalogo();
    }, []);

    const productosDestacados = useMemo(() => {
        if (!productos || productos.length === 0) return [];

        const conf = [
            { juegoKey: ['free fire'], paqueteKeys: ['1060', '1166'], titulo: '1166 Diamantes' },
            { juegoKey: ['mobile legends', 'mlbb'], paqueteKeys: ['500+75', '500+70', '575', '500'], titulo: '575 Diamantes' },
            { juegoKey: ['call of duty', 'cod', 'codm'], paqueteKeys: ['420'], titulo: '420 CP' },
            { juegoKey: ['stumble guys', 'stumble'], paqueteKeys: ['1600', 'gems'], titulo: '1600 Gemas' }
        ];

        const destacados = [];

        conf.forEach(c => {
            const juego = productos.find(p => c.juegoKey.some(key => p.juego.toLowerCase().includes(key)));
            if (juego) {
                let paquete = null;
                const keys = c.paqueteKeys || (c.paqueteKey ? [c.paqueteKey] : []);
                for (const k of keys) {
                    paquete = juego.paquetes?.find(p => p.nombre.toLowerCase().includes(k.toLowerCase()));
                    if (paquete) break;
                }

                const fallbackUsado = !paquete;
                if (!paquete && juego.paquetes?.length > 0) {
                    paquete = juego.paquetes[0];
                }
                if (paquete) {
                    destacados.push({
                        juego: juego,
                        paquete: paquete,
                        titulo: fallbackUsado ? paquete.nombre : (c.titulo || paquete.nombre)
                    });
                }
            }
        });

        return destacados;
    }, [productos]);

    const marqueeItems = useMemo(() => {
        if (!productosDestacados || productosDestacados.length === 0) return [];
        let items = [...productosDestacados];
        while (items.length < 8) {
            items = [...items, ...productosDestacados];
        }
        return [...items, ...items];
    }, [productosDestacados]);

    if (cargando) {
        return (
            <div className="main-content">
                <p className="loading-text">Cargando catálogo...</p>
            </div>
        );
    }

    const obtenerRegion = (juego) => {
        if (juego.region) return juego.region;
        if (juego.paquetes && juego.paquetes.length > 0) {
            const unique = [...new Set(juego.paquetes.map(p => p.region).filter(Boolean))];
            if (unique.length > 0) return unique.join(' / ');
        }
        return 'Global';
    };

    const nuevosLanzamientos = productos.filter(p => p.isNewRelease).slice(0, 8);

    return (
        <div className="home-container">
            <Helmet>
                <title>GamePin Store - Recargas de Juegos y Gift Cards</title>
                <meta name="description" content="La tienda más rápida para recargar diamantes, robux y pavos con entrega automática. ¡Explora nuestro catálogo!" />
                <meta name="keywords" content="recargas free fire, diamantes free fire baratos, robux argentina, recargas de juegos, free fire topup latam, gamepin store, mobile legends diamantes" />
                <link rel="canonical" href="https://gamepin.top/" />
                <meta property="og:type" content="website" />
                <meta property="og:url" content="https://gamepin.top/" />
                <meta property="og:title" content="GamePin Store - Recargas de Juegos y Gift Cards" />
                <meta property="og:description" content="La tienda más rápida para recargar diamantes, robux y pavos con entrega automática." />
                <meta property="og:image" content="https://gamepin.top/logo.png" />
                <meta name="twitter:card" content="summary_large_image" />
                <meta name="twitter:title" content="GamePin Store - Recargas de Juegos" />
                <meta name="twitter:description" content="La tienda más rápida para recargar diamantes, robux y pavos con entrega automática." />
                <meta name="twitter:image" content="https://gamepin.top/logo.png" />
            </Helmet>
            <Carousel />

            {/* Buscador */}
            <div className="home-search-wrapper" ref={searchRef}>
                <div className="home-search-bar">
                    <span className="home-search-icon">🔍</span>
                    <input
                        id="home-search-input"
                        type="text"
                        className="home-search-input"
                        placeholder="Buscar juego o recarga..."
                        value={searchTerm}
                        onChange={e => { setSearchTerm(e.target.value); setSearchOpen(true); }}
                        onFocus={() => setSearchOpen(true)}
                        autoComplete="off"
                    />
                    {searchTerm && (
                        <button className="home-search-clear" onClick={() => { setSearchTerm(''); setSearchOpen(false); }}>✕</button>
                    )}
                </div>
                {searchOpen && searchResults.length > 0 && (
                    <div className="home-search-dropdown">
                        {searchResults.map(juego => (
                            <div
                                key={juego._id}
                                className="home-search-result"
                                onClick={() => handleSearchSelect(juego)}
                            >
                                {juego.imagenUrl && (
                                    <img src={juego.imagenUrl} alt={juego.juego} className="home-search-result-img" />
                                )}
                                <span className="home-search-result-name">{juego.juego}</span>
                                <span className="home-search-result-arrow">→</span>
                            </div>
                        ))}
                        <div className="home-search-see-all" onClick={() => { navigate('/catalogo'); setSearchOpen(false); }}>
                            Ver todos los resultados en el catálogo →
                        </div>
                    </div>
                )}
                {searchOpen && searchTerm.length >= 2 && searchResults.length === 0 && (
                    <div className="home-search-dropdown">
                        <div className="home-search-empty">No se encontraron juegos para "{searchTerm}"</div>
                    </div>
                )}
            </div>

            <div className="home-sections" style={{ marginTop: '40px' }}>
                {productosDestacados.length > 0 && (
                    <section className="category-section featured-marquee-section" style={{ marginBottom: '60px' }}>
                        <div className="section-header" style={{ marginBottom: '20px' }}>
                            <h2 className="section-title" style={{ margin: 0, color: '#f1f5f9' }}>Promociones</h2>
                        </div>
                        <div className="featured-marquee-wrapper">
                            <div className="featured-marquee-track">
                                {marqueeItems.map((item, index) => {
                                    const precioNormalValue = getPrecioNormal(item.paquete);
                                    const precioCalculadoValue = getPrecioCalculado(item.paquete);
                                    const tieneDescuento = precioNormalValue > precioCalculadoValue;
                                    const pctDescuento = tieneDescuento
                                        ? Math.round((1 - (precioCalculadoValue / precioNormalValue)) * 100)
                                        : 0;
                                    const precioFinal = formatPrice(precioCalculadoValue);

                                    return (
                                        <div
                                            key={`${item.juego._id}-${item.paquete._id}-${index}`}
                                            className="featured-product-card"
                                            onClick={() => navigate(`/game/${item.juego.slug || item.juego._id}`, {
                                                state: { paqueteId: item.paquete._id, region: item.paquete.region }
                                            })}
                                        >
                                            <div className="fp-image-container">
                                                {item.juego.imagenUrl ? (
                                                    <img src={item.juego.imagenUrl} alt={item.juego.juego} loading="lazy" />
                                                ) : (
                                                    <div className="fp-placeholder">{item.juego.juego[0]}</div>
                                                )}
                                            </div>
                                            <div className="fp-info">
                                                <h3 className="fp-title">{item.titulo}</h3>
                                                <p className="fp-game">{item.juego.juego}</p>
                                                <div className="fp-price-row">
                                                    <span className="fp-price">{precioFinal}</span>
                                                    {pctDescuento > 0 && (
                                                        <span className="fp-discount">-{pctDescuento}%</span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </section>
                )}

                {nuevosLanzamientos.length > 0 && (
                    <section className="category-section section-new-releases" style={{ marginBottom: '60px' }}>
                        <div className="section-header" style={{ marginBottom: '25px' }}>
                            <h2 className="section-title" style={{ margin: 0, color: '#f1f5f9' }}>Nuevos Lanzamientos</h2>
                        </div>
                        <div className="products-horizontal-grid">
                            {nuevosLanzamientos.map((juego) => {
                                const region = obtenerRegion(juego);
                                return (
                                    <div
                                        key={juego._id}
                                        className="product-horizontal-card"
                                        onClick={() => juego._id && navigate(`/game/${juego.slug || juego._id}`)}
                                    >
                                        <div className="ph-image-container">
                                            {juego.imagenUrl ? (
                                                <img src={juego.imagenUrl} alt={juego.juego} loading="lazy" />
                                            ) : (
                                                <div className="ph-placeholder">{juego.juego[0]}</div>
                                            )}
                                        </div>
                                        <div className="ph-info">
                                            <h3 className="ph-name" title={juego.juego}>{juego.juego}</h3>
                                            <p className="ph-region" title={region}>{region}</p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        <div className="section-view-all-container">
                            <button
                                className="btn-view-all-catalog"
                                onClick={() => navigate('/catalogo')}
                            >
                                <span>Ver Catálogo Completo</span>
                                <span className="view-all-arrow">→</span>
                            </button>
                        </div>
                    </section>
                )}

                <section id="faq" className="category-section faq-section">
                    <div className="section-header" style={{ marginBottom: '24px' }}>
                        <h2 className="section-title" style={{ margin: 0, color: '#f1f5f9' }}>Preguntas Frecuentes</h2>
                    </div>

                    <div className="faq-list">
                        {FAQ_ITEMS.map((item, idx) => (
                            <details key={idx} className="faq-item card-glass" open={idx === 0}>
                                <summary className="faq-question">{item.question}</summary>
                                <p className="faq-answer">{item.answer}</p>
                            </details>
                        ))}
                    </div>

                    <div className="support-cta-card card-glass">
                        <div>
                            <h3 className="support-cta-title">¿Necesitás ayuda?</h3>
                            <p className="support-cta-desc">Nuestro equipo está para ayudarte.</p>
                        </div>
                        <a
                            href={`https://wa.me/5491133148649?text=${encodeURIComponent('Hola GamePin Store! Necesito ayuda.')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="support-cta-btn"
                        >
                            <FaWhatsapp size={18} />
                            <span>Contactar soporte</span>
                        </a>
                    </div>
                </section>

            </div>

            <TrustBar />
        </div>
    );
}

export default Home;
