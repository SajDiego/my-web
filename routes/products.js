const express = require('express');
const router = express.Router();
const Product = require('../models/product');
const auth = require('../middleware/authMiddleware');
const admin = require('../middleware/adminMiddleware');
const { slugify } = require('../utils/slugify');

// listar productos
router.get('/', async (req, res) => {
    try {
        const productos = await Product.find();
        res.json(productos);
    } catch (error) {
        res.status(500).json({ error: "Error al obtener el catálogo", detalle: error.message });
    }
});

// obtener producto por slug (ej: /products/slug/free-fire)
router.get('/slug/:slug', async (req, res) => {
    try {
        const producto = await Product.findOne({ slug: req.params.slug });
        if (!producto) return res.status(404).json({ error: "Juego no encontrado." });
        res.json(producto);
    } catch (error) {
        res.status(500).json({ error: "Error al obtener el juego." });
    }
});

// obtener producto por ID (backward-compat)
router.get('/:id', async (req, res) => {
    try {
        const producto = await Product.findById(req.params.id);
        if (!producto) return res.status(404).json({ error: "Juego no encontrado." });
        res.json(producto);
    } catch (error) {
        res.status(500).json({ error: "Error al obtener el juego." });
    }
});

// crear nuevo producto — genera slug automático desde el nombre
router.post('/', auth, admin, async (req, res) => {
    try {
        const body = { ...req.body };

        if (!body.slug && body.juego) {
            let slug = slugify(body.juego);
            // Garantizar unicidad
            let existe = await Product.findOne({ slug });
            let sufijo = 2;
            while (existe) {
                slug = `${slugify(body.juego)}-${sufijo++}`;
                existe = await Product.findOne({ slug });
            }
            body.slug = slug;
        }

        const nuevoProducto = new Product(body);
        await nuevoProducto.save();
        res.status(201).json({ mensaje: "¡Juego y variables subidos con éxito!", producto: nuevoProducto });
    } catch (error) {
        res.status(400).json({ error: "Error al subir tu producto, revisa los campos", detalle: error.message });
    }
});

// EDITAR un Producto por ID
router.put('/:id', auth, admin, async (req, res) => {
    try {
        const body = { ...req.body };

        // Si cambia el nombre y no hay slug manual, regenerar slug
        if (body.juego && !body.slug) {
            let slug = slugify(body.juego);
            let existe = await Product.findOne({ slug, _id: { $ne: req.params.id } });
            let sufijo = 2;
            while (existe) {
                slug = `${slugify(body.juego)}-${sufijo++}`;
                existe = await Product.findOne({ slug, _id: { $ne: req.params.id } });
            }
            body.slug = slug;
        }

        const productoActualizado = await Product.findByIdAndUpdate(
            req.params.id,
            body,
            { returnDocument: 'after' }
        );
        if (!productoActualizado) {
            return res.status(404).json({ error: "Juego no encontrado." });
        }
        res.json({ mensaje: "¡Precios y paquetes actualizados exitosamente!", producto: productoActualizado });
    } catch (error) {
        res.status(500).json({ error: "Hubo un error al intentar actualizar." });
    }
});

// ELIMINAR un Juego del catálogo completo
router.delete('/:id', auth, admin, async (req, res) => {
    try {
        const productoEliminado = await Product.findByIdAndDelete(req.params.id);
        if (!productoEliminado) {
            return res.status(404).json({ error: "Ups, este juego ya no existe o ya fue borrado." });
        }
        res.json({ mensaje: "¡Juego eliminado de forma permanente de tu catálogo!" });
    } catch (error) {
        res.status(500).json({ error: "Hubo un error al intentar eliminar el juego." });
    }
});
module.exports = router;
