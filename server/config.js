// Constantes y catálogos del producto. Todo lo ajustable vive aquí.
export const PRECIO = { justo: 1.2, alto: 1.5, minComparables: 3 };
export const DIAS_CIEGA = 7;
export const HORAS_VISITA_QR = 24;
export const ZONA_HORARIA = 'America/Bogota';

export const TIPOS_ACTOR = {
  restaurante: { nombre: 'Restaurante o cocina local', categoria: 'comida' },
  guia: { nombre: 'Guía turístico', categoria: 'guias', exige: 'rnt' },
  transportista: { nombre: 'Transportista', categoria: 'transporte' },
  embarcacion: { nombre: 'Propietario de embarcación', categoria: 'lanchas', exige: 'dimar' },
  artesano: { nombre: 'Artesano', categoria: 'artesania' },
  recuerdos: { nombre: 'Vendedor de recuerdos', categoria: 'recuerdos' },
  informal: { nombre: 'Emprendedor informal', categoria: 'otros' },
  empresa: { nombre: 'Empresa consolidada', categoria: 'hospedaje', exige: 'rnt' },
};

export const CATEGORIAS = {
  comida: 'Comida', guias: 'Guías', transporte: 'Transporte', lanchas: 'Lanchas',
  artesania: 'Artesanía', recuerdos: 'Recuerdos', hospedaje: 'Hospedaje y agencias', otros: 'Otros',
};

// El precio se compara entre productos del mismo tipo: una limonada no se compara con una mojarra.
export const TIPOS_PRODUCTO = {
  plato: { nombre: 'Plato fuerte', de: ['comida', 'otros'] },
  frito: { nombre: 'Fritos y antojos', de: ['comida', 'otros'] },
  bebida: { nombre: 'Bebida', de: ['comida', 'otros'] },
  dulce: { nombre: 'Dulces y frutas', de: ['comida', 'recuerdos', 'otros'] },
  tour: { nombre: 'Recorrido guiado', de: ['guias', 'hospedaje'] },
  paseo_lancha: { nombre: 'Paseo en lancha', de: ['lanchas', 'hospedaje'] },
  traslado: { nombre: 'Traslado o paseo en vehículo', de: ['transporte'] },
  tejido: { nombre: 'Mochila, sombrero o tejido', de: ['artesania', 'recuerdos', 'otros'] },
  pieza: { nombre: 'Recuerdo o pieza pequeña', de: ['artesania', 'recuerdos', 'otros'] },
  servicio_playa: { nombre: 'Servicio en playa (trenzas, fotos)', de: ['otros'] },
  noche: { nombre: 'Noche de alojamiento', de: ['hospedaje'] },
};

export const UNIDADES = { persona: 'por persona', grupo: 'por grupo', unidad: 'por unidad', noche: 'por noche' };

export const BARRIOS = {
  'Playa Azul': { zona: 'Malecón', lat: 10.4660, lng: -75.5010, nota: 'La Boquilla' },
  'La Boquilla': { zona: 'Malecón', lat: 10.4760, lng: -75.4947, nota: 'Pueblo de pescadores' },
  'Crespo': { zona: 'Malecón', lat: 10.4478, lng: -75.5178, nota: 'Parque Lineal' },
  'Marbella': { zona: 'Malecón', lat: 10.4392, lng: -75.5290, nota: 'Av. Santander' },
  'Centro': { zona: 'Centro', lat: 10.4236, lng: -75.5500, nota: 'Ciudad amurallada' },
  'San Diego': { zona: 'Centro', lat: 10.4275, lng: -75.5468, nota: 'Las Bóvedas' },
  'Getsemaní': { zona: 'Centro', lat: 10.4219, lng: -75.5455, nota: 'Plaza de la Trinidad' },
  'Bocagrande': { zona: 'Bocagrande', lat: 10.4045, lng: -75.5530, nota: 'Av. San Martín' },
};

// Tiempos y costos quedan "por confirmar": no hay dato verificado con cada entidad.
export const PASOS = [
  { id: 'app', nombre: 'Registro en la app', corto: 'Tu vitrina ya está publicada' },
  { id: 'rut', nombre: 'RUT', corto: 'Te identifica ante la DIAN',
    que: 'El Registro Único Tributario. Te identifica ante la DIAN como alguien que tiene un negocio.',
    donde: 'DIAN: en línea en dian.gov.co o en una oficina de la DIAN en Cartagena.',
    documentos: 'Cédula · dirección y celular · correo · tu actividad económica (te ayudamos a elegirla).' },
  { id: 'matricula', nombre: 'Matrícula y certificado', corto: 'Cámara de Comercio de Cartagena',
    que: 'La matrícula mercantil te registra como comerciante. Con ella pides el certificado de la Cámara de Comercio.',
    donde: 'Cámara de Comercio de Cartagena: en una sede o en línea.',
    documentos: 'Cédula · RUT · formulario de registro de la Cámara · dirección del negocio (lista por confirmar).' },
  { id: 'rnt', nombre: 'Registro de turismo (RNT)', corto: 'Solo si tu actividad lo exige', solo: ['guia', 'empresa'], campo: 'rnt_numero', pide: 'Número de RNT',
    que: 'El Registro Nacional de Turismo. Lo exigen guías, operadores, alojamientos y otros prestadores turísticos.',
    donde: 'En la Cámara de Comercio, que administra el RNT.',
    documentos: 'RUT · matrícula mercantil · otros según tu actividad (por confirmar).' },
  { id: 'dimar', nombre: 'Permisos DIMAR', corto: 'Capitanía de Puerto', solo: ['embarcacion'], campo: 'dimar_numero', pide: 'Número del permiso DIMAR',
    que: 'Los permisos de la Dirección General Marítima para la embarcación y para quien la maneja.',
    donde: 'Capitanía de Puerto de Cartagena (DIMAR).',
    documentos: 'Papeles de la embarcación y licencia de quien la opera (lista por confirmar con la Capitanía).' },
  { id: 'tarjeta', nombre: 'Tarjeta profesional de guía', corto: 'La expide el MinCIT', solo: ['guia'], campo: 'tarjeta_prof_numero', pide: 'Número de tarjeta profesional',
    que: 'La tarjeta que acredita a los guías de turismo profesionales en Colombia.',
    donde: 'Ministerio de Comercio, Industria y Turismo (MinCIT).',
    documentos: 'Por confirmar con el MinCIT.' },
].map((p) => ({ tiempo: 'Por confirmar', costo: 'Por confirmar', ...p }));

export const pasosDe = (tipo) => PASOS.filter((p) => !p.solo || p.solo.includes(tipo));
