/**
    convertir texto a slug
 */
function slugify(text) {
    return text
        .toString()
        .toLowerCase()
        .normalize('NFD')                       // separar tildes
        .replace(/[\u0300-\u036f]/g, '')        // quitar tildes
        .replace(/[^a-z0-9\s-]/g, '')          // quitar caracteres no alfanuméricos
        .trim()
        .replace(/\s+/g, '-')                   // espacios a guiones
        .replace(/-+/g, '-');                   // quitar múltiples guiones
}

module.exports = { slugify };

