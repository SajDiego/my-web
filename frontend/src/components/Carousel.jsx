import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './Carousel.css';

// Detecta si es mobile (≤768px)
const isMobile = () => window.innerWidth <= 768;

function Carousel() {
  const navigate = useNavigate();
  const [slides, setSlides] = useState([]);
  const [current, setCurrent] = useState(0);
  const [loading, setLoading] = useState(true);
  const [mobile, setMobile] = useState(isMobile());

  // Actualiza el estado mobile al girar el dispositivo o redimensionar
  useEffect(() => {
    const handleResize = () => setMobile(isMobile());
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const CACHE_KEY = 'gp_banners_cache';
    const CACHE_TTL = 10 * 60 * 1000;

    const fetchBanners = async () => {
      try {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) {
          try {
            const { data } = JSON.parse(cached);
            if (Array.isArray(data) && data.length > 0) {
              setSlides(data);
              setLoading(false);
            }
          } catch { }
        }
        const res = await fetch(`${import.meta.env.VITE_API_URL}/banners`);
        const data = await res.json();
        if (Array.isArray(data)) {
          setSlides(data);
          localStorage.setItem(CACHE_KEY, JSON.stringify({ data, ts: Date.now() }));
        }
      } catch (error) {
        console.error("Error cargando banners:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchBanners();
  }, []);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % slides.length);
    }, 10000);
    return () => clearInterval(timer);
  }, [slides]);

  if (loading) return null;

  const displaySlides = slides.length > 0 ? slides : [{
    _id: 'fallback',
    title: 'BIENVENIDOS A GAMEPIN',
    subtitle: 'Tu tienda líder en recargas y gift cards',
    color: '#6d28d9',
    isFallback: true
  }];

  // Imagen correcta según dispositivo
  const getImage = (slide) => {
    if (slide.isFallback) return null;
    if (mobile && slide.imageMobile) return slide.imageMobile;
    return slide.image;
  };

  return (
    <div className="carousel" style={{ '--current-index': current }}>
      <div className="carousel-track">
        {displaySlides.map((slide, index) => (
          <div
            key={slide._id || slide.id}
            className={`carousel-slide ${index === current ? 'active' : ''}`}
            onClick={() => setCurrent(index)}
            style={{
              backgroundImage: slide.isFallback
                ? `linear-gradient(135deg, #18181b 0%, #6d28d9 100%)`
                : `url("${getImage(slide)}")`,
              borderColor: slide.color || '#6d28d9'
            }}
          >
            <div className="carousel-content">
              {slide.title && <h2 className="carousel-title">{slide.title}</h2>}
              {slide.subtitle && <p className="carousel-subtitle">{slide.subtitle}</p>}
            </div>
          </div>
        ))}
      </div>

      {/* Panel fijo */}
      <div className="carousel-cta-panel">
        <p className="cta-instant">⚡ Instant Delivery Top Up</p>
        <p className="cta-levelup">LevelUp</p>
        <p className="cta-pormentos">Por Menos</p>
        <p className="cta-desc">
          Recarga tus juegos favoritos pagando con tu moneda local. Entrega en minutos.
        </p>
        <a
          href={displaySlides[current]?.link || '/catalogo'}
          className="cta-btn"
          onClick={(e) => {
            const link = displaySlides[current]?.link || '/catalogo';
            if (link) {
              try {
                const url = new URL(link, window.location.origin);
                if (url.origin === window.location.origin) {
                  e.preventDefault();
                  navigate(url.pathname + url.search + url.hash);
                }
              } catch { }
            }
          }}
        >
          Comprar Ahora
        </a>
      </div>

      {slides.length > 1 && (
        <div className="carousel-dots">
          {slides.map((_, index) => (
            <div
              key={index}
              className={`dot ${index === current ? 'dot-active' : ''}`}
              onClick={() => setCurrent(index)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default Carousel;
