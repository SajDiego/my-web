import { Link } from 'react-router-dom';
import './Footer.css';

function Footer() {
  const whatsappUrl = `https://wa.me/5491133148649?text=${encodeURIComponent('Hola GamePin Store! Necesito ayuda.')}`;

  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <Link to="/" className="footer-logo">Gamepin<span className="footer-logo-top">.top</span></Link>
        </div>

        <div className="footer-col">
          <h4>Explorar</h4>
          <Link to="/">Inicio</Link>
          <Link to="/catalogo">Catálogo</Link>
        </div>

        <div className="footer-col">
          <h4>Ayuda</h4>
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">Contacto</a>
          <Link to="/#faq">Preguntas frecuentes</Link>
        </div>

        <div className="footer-col">
          <h4>Legal</h4>
          <Link to="/terms">Términos</Link>
          <Link to="/privacy">Privacidad</Link>
        </div>
      </div>

      <div className="footer-bottom">
        <p>&copy; {new Date().getFullYear()} Gamepin.top</p>
      </div>
    </footer>
  );
}

export default Footer;
