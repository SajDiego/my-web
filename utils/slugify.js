/**
 * Convierte un nombre de juego en un slug URL-friendly.
 * Ej: "Free Fire" → "free-fire"
 *     "Call of Duty: Mobile" → "call-of-duty-mobile"
 *     "EA Sports 27 FC Points (Xbox)" → "ea-sports-27-fc-points-xbox"
 */
function slugify(text) {
    return text
        .toString()
        .toLowerCase()
        .normalize('NFD')                       // separar tildes
        .replace(/[\u0300-\u036f]/g, '')        // quitar tildes
        .replace(/[^a-z0-9\s-]/g, '')          // quitar caracteres no alfanuméricos (excepto guión)
        .trim()
        .replace(/\s+/g, '-')                   // espacios → guiones
        .replace(/-+/g, '-');                   // colapsar múltiples guiones
}

module.exports = { slugify };

