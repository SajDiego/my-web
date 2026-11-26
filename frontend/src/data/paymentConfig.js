// Configuración de Métodos de Pago e Instrucciones
export const metodosPorMoneda = {
    ARS: ['Mercado Pago', 'Transferencia Bancaria', 'PagoFacil / Rapipago', 'QR', 'Binance Pay'],
    USD: ['AstroPay QR', 'Binance Pay'],
    COP: ['AstroPay QR', 'Binance Pay'],
    MXN: ['AstroPay QR', 'Binance Pay'],
    CLP: ['AstroPay QR', 'Binance Pay'],
    BRL: ['AstroPay QR', 'Binance Pay'],
    PEN: ['AstroPay QR', 'Binance Pay']
};

export const bankAccounts = [
    {
        banco: 'AstroPay',
        numero: '0000177500092064038112',
        tipo: 'CVU',
        alias: 'gamepin.ar',
        titular: 'Diego Fernando Saj'
    },
    {
        banco: 'NaranjaX',
        numero: '4530000800015867566941',
        tipo: 'CBU',
        alias: 'DSAJ.NX.ARS',
        titular: 'Diego Fernando Saj'
    },
    {
        banco: 'Brubank',
        numero: '1430001713024552310013',
        tipo: 'CBU',
        alias: 'Diegosaj.bru',
        titular: 'Diego Fernando Saj'
    }
];

export const cashInstructions = {
    pagoFacil: {
        nombre: 'Pago Fácil',
        instruccion: 'Dirigite a una sucursal, indicá que querés realizar una carga en ClaroPay y dictá este número:',
        dato: '1133148649',
        color: '#d97706'
    },
    rapipago: {
        nombre: 'Rapipago',
        instruccion: 'Dirigite a una sucursal e indicá que querés realizar una carga en PREX a esta cuenta:',
        dato: '14234836',
        color: '#d97706'
    }
};

export const qr = {
    nombre: 'QR Mercado Pago/MODO',
    instruccion: 'Escaneá el código QR con Mercado Pago, modo, uala, Nx o tu billetera favorita para realizar el pago:',
    imagen: '/qr-pago.png.png',
    color: '#009ee3'
};

export const binancePay = {
    nombre: 'Binance Pay',
    instruccion: 'Escaneá el código QR desde tu app de Binance o realizá el envío a nuestro Binance Pay ID.',
    payId: '199828457',
    imagen: '/binance-pay.png',
    color: '#F0B90B'
};

export const astroPayQR = {
    nombre: 'AstroPay QR',
    instruccion: 'Escaneá el código QR con tu app de AstroPay. IMPORTANTE: Enviar únicamente USD.',
    imagen: '/Astropay.png',
    color: '#E42825'
};
