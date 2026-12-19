import {
  EMAIL,
  HOME_FRAMES,
  HOME_PRICE_PEN,
  HOME_SIZE,
  LANDING_PATHS,
  OG_IMAGE_URL,
  SITE_NAME,
  canonicalUrl,
  pageForPath,
  type LandingPath,
  type SeoPage,
} from "./seo";

export type LandingFaq = { question: string; answer: string };

export type LandingCta = { href: string; label: string; tone?: "primary" | "ghost" };

export type LandingSection = {
  heading: string;
  paragraphs: string[];
};

export type LandingPage = {
  path: LandingPath;
  h1: string;
  kicker: string;
  lead: string[];
  sections: LandingSection[];
  faqs: LandingFaq[];
  ctas: LandingCta[];
  productName: string;
  productDescription: string;
};

const PRICE = "S/ 59";
const FRAMES = HOME_FRAMES.join(", ");

export const landingPagesContent: LandingPage[] = [
  {
    path: "/fotos-enmarcadas-lima-peru",
    h1: "Fotos enmarcadas en Lima y todo el Perú",
    kicker: "Pedido en línea · envío a domicilio",
    lead: [
      "Si buscas fotos enmarcadas en Lima, o quieres mandarlas a otra ciudad del Perú, en Mi Fotito eliges la foto en el celular, ves cómo queda en el marco y la recibes en casa. No hace falta ir a un laboratorio ni recoger el pedido.",
      `El marco de 15×20 cm cuesta ${PRICE}, con el envío incluido. Es Producto 100% Peruano: imprimimos y armamos el pedido para entregarlo en Lima y en provincias.`,
    ],
    sections: [
      {
        heading: "Qué recibes cuando pides una foto enmarcada",
        paragraphs: [
          "Subes una foto, la recortas en vertical u horizontal y eliges uno de los tres marcos activos: Blanco delgado, Negro delgado o Madera natural. Todos miden 15×20 cm y llevan patita de mesa, para la repisa, el escritorio o el velador.",
          "La foto llega ya impresa y puesta en el marco. El precio de S/ 59 incluye ese marco y el envío en el Perú. Si quieres varias fotos en un solo cuadro, puedes armar un collage: el precio sigue siendo el del marco.",
        ],
      },
      {
        heading: "Envíos en Lima y a provincias",
        paragraphs: [
          "En Lima el pedido suele llegar en 2 a 3 días hábiles. A provincias, en 3 a 5 días hábiles. Esos plazos cuentan días de trabajo, no el mismo día del pedido.",
          "Puedes pedir para tu casa o para otra persona, en Lima o en el resto del país. En el checkout indicas la dirección de entrega. El contacto con Mi Fotito es solo por correo, a pedidos@mifotito.com.",
        ],
      },
      {
        heading: "Cómo pedir fotos enmarcadas en línea",
        paragraphs: [
          "Entras a Crear, eliges la foto desde el teléfono y revisas el recorte. Después eliges el marco y ves la vista previa antes de pagar. El pedido se hace en la web, en español, y los precios están en soles.",
          "Si todavía no sabes qué foto usar, en Crear hay una foto de ejemplo para ver el marco. Cuando estés listo, cambias esa foto por la tuya.",
        ],
      },
    ],
    faqs: [
      {
        question: "¿Cuánto cuestan las fotos enmarcadas?",
        answer: `El marco 15×20 cm cuesta ${PRICE}, con el envío incluido en Lima y todo el Perú.`,
      },
      {
        question: "¿Hacen envíos fuera de Lima?",
        answer: "Sí. Mi Fotito envía fotos enmarcadas a Lima y a provincias, en todo el Perú.",
      },
      {
        question: "¿Qué marcos puedo elegir?",
        answer: `Hay tres marcos: ${FRAMES}. Todos son de ${HOME_SIZE} y llevan patita de mesa.`,
      },
      {
        question: "¿Cómo contacto a Mi Fotito?",
        answer: `Escríbenos a ${EMAIL}. El contacto con clientes es solo por correo.`,
      },
    ],
    ctas: [
      { href: "/crear", label: "Crear mi foto enmarcada", tone: "primary" },
      { href: "/collage", label: "Armar un collage", tone: "ghost" },
    ],
    productName: `Foto enmarcada ${HOME_SIZE}`,
    productDescription: `Fotos enmarcadas ${HOME_SIZE} desde ${PRICE} PEN con envío incluido en el Perú. Marcos disponibles: ${FRAMES}.`,
  },
  {
    path: "/revelado-de-fotos-con-marco",
    h1: "Revelado de fotos con marco online en Perú",
    kicker: "Imprimes la foto y te llega enmarcada",
    lead: [
      "El revelado de fotos con marco es pedir la impresión y el marco en el mismo pedido. Subes la foto desde el celular, la ves recortada dentro del marco y te llega lista para poner en la mesa. No tienes que revelar por un lado y comprar el marco por otro.",
      `En Mi Fotito ese pedido se hace en línea, en todo el Perú. El marco 15×20 cm cuesta ${PRICE}, con el envío incluido. Producto 100% Peruano.`,
    ],
    sections: [
      {
        heading: "Qué incluye el revelado con marco",
        paragraphs: [
          "Incluye la impresión de tu foto y el marco que elegiste: Blanco delgado, Negro delgado o Madera natural. Los tres son de 15×20 cm y traen patita de mesa. La foto no llega suelta: llega ya puesta en el marco.",
          "Antes de pagar ves cómo queda el recorte. Puedes dejar la foto vertical u horizontal. Si la imagen es muy chica, el sitio te avisa para que elijas otra con más resolución.",
        ],
      },
      {
        heading: "Por qué pedirlo en línea",
        paragraphs: [
          "Pides desde la casa, a cualquier hora, y el pedido sale hacia Lima o provincias. No hace falta dejar un USB ni esperar en un mostrador. El seguimiento del envío se hace después con el celular, en la página de rastreo.",
          "Si quieres juntar varias fotos, el collage imprime hasta 12 imágenes en un solo marco. El precio es el del marco, con el envío incluido.",
        ],
      },
      {
        heading: "Qué foto conviene subir",
        paragraphs: [
          "Sirve una foto del teléfono, de iCloud o una imagen que ya tengas guardada. Lo ideal es que se vea nítida al tamaño 15×20 cm. El sitio acepta fotos desde unos 150 dpi y avisa cuando conviene una más grande.",
          "Las fotos del pedido se usan para imprimir y entregar. Si tienes una duda sobre el revelado o el marco, escribe a pedidos@mifotito.com.",
        ],
      },
    ],
    faqs: [
      {
        question: "¿Qué es el revelado de fotos con marco?",
        answer:
          "Subes tu foto, la imprimimos y te llega ya puesta en el marco que elegiste. Es un marco para fotos personalizado, con la foto ya revelada e impresa.",
      },
      {
        question: "¿Tengo que llevar la foto a un laboratorio?",
        answer: "No. El pedido se hace en línea: subes la foto, eliges el marco y te la enviamos a la casa.",
      },
      {
        question: "¿Cuánto cuesta el revelado con marco?",
        answer: `El marco 15×20 cm, con la foto impresa y el envío incluido, cuesta ${PRICE}.`,
      },
      {
        question: "¿La foto llega ya puesta en el marco?",
        answer: "Sí. Recibes la foto impresa y enmarcada, lista para la mesa, con patita incluida.",
      },
    ],
    ctas: [
      { href: "/crear", label: "Revelar y enmarcar mi foto", tone: "primary" },
      { href: "/collage", label: "Revelar un collage", tone: "ghost" },
    ],
    productName: `Revelado de foto con marco ${HOME_SIZE}`,
    productDescription: `Revelado de fotos con marco ${HOME_SIZE} desde ${PRICE} PEN con envío incluido en el Perú. Marcos disponibles: ${FRAMES}.`,
  },
  {
    path: "/marcos-para-fotos-personalizados",
    h1: "Marcos para fotos personalizados en Perú",
    kicker: "Tu foto, el marco que elijas",
    lead: [
      "Un marco para fotos personalizado es el marco con tu foto ya impresa adentro, no un marco vacío. En Mi Fotito eliges Blanco delgado, Negro delgado o Madera natural, ves la vista previa y recibes el cuadro en casa, en Lima o en provincias.",
      `Los tres marcos miden 15×20 cm y cuestan ${PRICE}, con el envío incluido. Producto 100% Peruano.`,
    ],
    sections: [
      {
        heading: "Los tres marcos que puedes pedir ahora",
        paragraphs: [
          "Blanco delgado es liviano y claro, con soporte de mesa. Negro delgado tiene un filo oscuro y patita, para la repisa. Madera natural es el clásico de la casa: madera clara y patita. Los tres usan la misma foto 15×20 cm y el mismo precio.",
          "Ahora solo están a la venta esos tres marcos. En el editor deslizas para cambiar de uno a otro y ves cómo queda tu foto antes de pagar.",
        ],
      },
      {
        heading: "Para la mesa, no un marco vacío",
        paragraphs: [
          "Cada marco lleva patita de mesa. Está pensado para el escritorio, la repisa o el mueble de la sala, con la foto ya puesta. No vendemos el marco solo, sin impresión.",
          "Puedes pedir un marco con una foto o un collage de varias fotos. En los dos casos eliges el mismo tipo de marco 15×20 cm.",
        ],
      },
      {
        heading: "Cómo personalizar el marco",
        paragraphs: [
          "Entras a Crear, subes la foto y recortas lo que quieres que se vea. Luego eliges el marco. Si prefieres varias fotos juntas, armas el collage y después eliges el mismo tipo de marco.",
          "El pedido se hace en la web. Si necesitas ayuda con el marco o con una foto, escribe a pedidos@mifotito.com.",
        ],
      },
    ],
    faqs: [
      {
        question: "¿Qué marcos para fotos personalizados hay?",
        answer: `Hay tres marcos: ${FRAMES}. Todos son de ${HOME_SIZE} y llevan patita de mesa.`,
      },
      {
        question: "¿El marco viene con la foto impresa?",
        answer: "Sí. El marco personalizado llega con tu foto ya impresa y puesta. No es un marco vacío.",
      },
      {
        question: "¿Cuánto cuesta un marco personalizado?",
        answer: `El marco 15×20 cm cuesta ${PRICE}, con el envío incluido en Lima y todo el Perú.`,
      },
      {
        question: "¿Puedo ver el marco antes de pagar?",
        answer: "Sí. En Crear ves tu foto dentro del marco y puedes cambiar entre blanco, negro y madera natural.",
      },
    ],
    ctas: [
      { href: "/crear", label: "Elegir mi marco", tone: "primary" },
      { href: "/collage", label: "Poner un collage en el marco", tone: "ghost" },
    ],
    productName: `Marco para fotos personalizado ${HOME_SIZE}`,
    productDescription: `Marcos para fotos personalizados ${HOME_SIZE} desde ${PRICE} PEN con envío incluido en el Perú. Marcos disponibles: ${FRAMES}.`,
  },
  {
    path: "/regalos-personalizados-con-fotos-peru",
    h1: "Regalos personalizados con fotos en Perú",
    kicker: "Para mamá, papá, los abuelos o tu pareja",
    lead: [
      "Un regalo personalizado con fotos puede ser un marco 15×20 cm con una foto, un collage de varios recuerdos o una tarjeta con foto. En Mi Fotito lo armas en línea y lo enviamos en Lima y a todo el Perú.",
      `El marco cuesta ${PRICE}, con el envío incluido. Es Producto 100% Peruano y sirve para un cumpleaños, un aniversario o una fecha en familia.`,
    ],
    sections: [
      {
        heading: "Ideas de regalo con tus fotos",
        paragraphs: [
          "El regalo más directo es una foto enmarcada: eliges Blanco delgado, Negro delgado o Madera natural y la foto de esa persona o de un momento juntos. Llega lista para la mesa, con patita.",
          "Si quieres juntar varias fotos, el collage imprime hasta 12 imágenes en un solo marco. También puedes armar una tarjeta con foto y un mensaje, o regalar una tarjeta de regalo para que la otra persona elija su marco.",
        ],
      },
      {
        heading: "Para enviar a otra persona",
        paragraphs: [
          "En el pedido puedes poner otra dirección de entrega, en Lima o en provincias. Así el regalo llega a quien lo recibe, no solo a tu casa. El envoltorio, si lo agregas, va sin precios en la caja.",
          "Los plazos habituales son 2 a 3 días hábiles en Lima y 3 a 5 días hábiles a provincias. Si la fecha está cerca, pide con tiempo.",
        ],
      },
      {
        heading: "Cómo armar el regalo en línea",
        paragraphs: [
          "Para un marco o un collage entras a Crear o a Collage, subes las fotos y ves la vista previa. Para una tarjeta con foto usas Tarjeta. Para regalar soles para un marco, usas la tarjeta de regalo.",
          "Cualquier consulta del pedido se responde por correo, a pedidos@mifotito.com.",
        ],
      },
    ],
    faqs: [
      {
        question: "¿Qué regalo personalizado con fotos puedo pedir?",
        answer:
          "Puedes pedir una foto enmarcada 15×20 cm, un collage en el mismo marco, una tarjeta con foto o una tarjeta de regalo para un marco.",
      },
      {
        question: "¿Puedo mandar el regalo a otra ciudad del Perú?",
        answer: "Sí. En el pedido pones la dirección de quien recibe, en Lima o en provincias.",
      },
      {
        question: "¿Cuánto cuesta el marco de regalo?",
        answer: `El marco 15×20 cm cuesta ${PRICE}, con el envío incluido. La tarjeta con foto y la tarjeta de regalo tienen su propio precio en el sitio.`,
      },
      {
        question: "¿Cómo contacto a Mi Fotito por un regalo?",
        answer: `Escríbenos a ${EMAIL}. El contacto con clientes es solo por correo.`,
      },
    ],
    ctas: [
      { href: "/crear", label: "Armar un marco de regalo", tone: "primary" },
      { href: "/collage", label: "Armar un collage", tone: "ghost" },
      { href: "/tarjeta", label: "Crear una tarjeta con foto", tone: "ghost" },
      { href: "/regalo", label: "Regalar una tarjeta de regalo", tone: "ghost" },
    ],
    productName: `Regalo con foto enmarcada ${HOME_SIZE}`,
    productDescription: `Regalos personalizados con fotos: marco ${HOME_SIZE} desde ${PRICE} PEN con envío incluido en el Perú. Marcos disponibles: ${FRAMES}.`,
  },
];

export function landingPageByPath(path: string): LandingPage | null {
  return landingPagesContent.find((page) => page.path === path) ?? null;
}

export function landingSeoPage(path: LandingPath): SeoPage {
  const page = pageForPath(path);
  if (!page) throw new Error(`Falta SEO para ${path}`);
  return page;
}

export function landingJsonLd(page: LandingPage): string {
  const seo = landingSeoPage(page.path);
  const productId = `${seo.canonical}#producto`;
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        "@id": `${seo.canonical}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Inicio", item: canonicalUrl("/") },
          { "@type": "ListItem", position: 2, name: page.h1, item: seo.canonical },
        ],
      },
      {
        "@type": "Product",
        "@id": productId,
        name: page.productName,
        description: page.productDescription,
        image: OG_IMAGE_URL,
        brand: { "@type": "Brand", name: SITE_NAME },
        size: HOME_SIZE,
        additionalProperty: HOME_FRAMES.map((name) => ({
          "@type": "PropertyValue",
          name: "Marco disponible",
          value: name,
        })),
        offers: {
          "@type": "Offer",
          url: canonicalUrl("/crear"),
          priceCurrency: "PEN",
          price: HOME_PRICE_PEN,
          availability: "https://schema.org/InStock",
          itemCondition: "https://schema.org/NewCondition",
          areaServed: { "@type": "Country", name: "Perú" },
          description: "S/ 59 con envío incluido en el Perú",
        },
      },
      {
        "@type": "FAQPage",
        "@id": `${seo.canonical}#faq`,
        mainEntity: page.faqs.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: { "@type": "Answer", text: item.answer },
        })),
      },
    ],
  };
  return JSON.stringify(graph).replace(/</g, "\\u003c");
}

export function landingHtmlFile(path: LandingPath): string {
  return `${path.slice(1)}.html`;
}

export function assertLandingCatalog(): void {
  if (landingPagesContent.length !== LANDING_PATHS.length) {
    throw new Error("Faltan páginas de aterrizaje.");
  }
  for (const path of LANDING_PATHS) {
    if (!landingPageByPath(path)) throw new Error(`Falta contenido para ${path}`);
  }
}
