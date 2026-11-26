/**
 * Script de migración: agrega el campo `slug` a todos los productos existentes.
 * Ejecutar una sola vez: node scripts/migrate-slugs.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('../models/Product');
const { slugify } = require('../utils/slugify');

async function migrar() {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Conectado a MongoDB');

    const productos = await Product.find({});
    let actualizados = 0;
    let errores = 0;

    for (const producto of productos) {
        if (producto.slug) {
            console.log(`  SKIP ${producto.juego} → ya tiene slug: ${producto.slug}`);
            continue;
        }

        let slug = slugify(producto.juego);

        // Verificar unicidad: si ya existe ese slug, agregar sufijo numérico
        let existe = await Product.findOne({ slug });
        let sufijo = 2;
        while (existe && existe._id.toString() !== producto._id.toString()) {
            slug = `${slugify(producto.juego)}-${sufijo}`;
            existe = await Product.findOne({ slug });
            sufijo++;
        }

        try {
            await Product.updateOne({ _id: producto._id }, { $set: { slug } });
            console.log(`  OK  ${producto.juego} → ${slug}`);
            actualizados++;
        } catch (err) {
            console.error(`  ERR ${producto.juego}:`, err.message);
            errores++;
        }
    }

    console.log(`\nMigración completa: ${actualizados} actualizados, ${errores} errores`);
    await mongoose.disconnect();
}

migrar().catch(err => { console.error(err); process.exit(1); });

