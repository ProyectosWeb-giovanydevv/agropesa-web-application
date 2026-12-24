import { LEGAL_INFO } from '../../core/legal/legal-info';
import { LegalDocument } from './legal-document';
import { OWNER, OWNER_CONTACT } from './owner.content';

const { serviceName, email } = LEGAL_INFO;

/**
 * Privacy Policy under the Peruvian Law 29733 and its regulation (D.S. 016-2024-JUS).
 * Template: a lawyer should review it before it is used.
 */
export const PRIVACY: LegalDocument = {
  title: 'Política de Privacidad',
  intro: `Esta política explica cómo ${serviceName} trata los datos personales, de acuerdo con la Ley N.º 29733, Ley de Protección de Datos Personales, y su Reglamento, aprobado por el Decreto Supremo N.º 016-2024-JUS.`,
  sections: [
    {
      title: 'Responsable del tratamiento',
      blocks: [
        `El responsable de los datos de las cuentas y de sus usuarios es ${OWNER}. Puedes escribirnos a ${email}.`,
        `Cada empresa cliente es responsable de los datos personales de sus proveedores, compradores y demás personas que registra en ${serviceName}. Respecto de esos datos actuamos como encargados: los tratamos por cuenta de la empresa y solo para prestarle el servicio.`,
      ],
    },
    {
      title: 'Datos que recopilamos',
      blocks: [
        [
          {
            term: 'Datos de la cuenta',
            text: 'nombre, correo electrónico y contraseña, que se guarda cifrada de forma irreversible.',
          },
          {
            term: 'Datos de la empresa',
            text: 'nombre o razón social, RUC, teléfono, dirección y logo.',
          },
          {
            term: 'Ingreso con Google',
            text: 'si eliges esta opción, recibimos de Google tu nombre, tu correo y un identificador de tu cuenta. No recibimos tu contraseña de Google.',
          },
          {
            term: 'Datos de proveedores y compradores que registra el cliente',
            text: 'nombre, DNI, RUC o carné de extranjería, teléfono, dirección y notas, además de sus compras, pesajes, ventas, precios y montos.',
          },
          {
            term: 'Datos de uso',
            text: 'fecha del último ingreso, fecha y versión de los términos aceptados, y registros técnicos necesarios para la seguridad del servicio.',
          },
        ],
        'No pedimos datos sensibles. Te recomendamos no escribirlos en los campos de notas.',
      ],
    },
    {
      title: 'Finalidades',
      blocks: [
        'Usamos los datos para:',
        [
          { text: 'Crear, revisar y aprobar las cuentas, y permitir el ingreso.' },
          {
            text: 'Prestar el servicio: registrar operaciones y generar liquidaciones y reportes.',
          },
          { text: 'Dar soporte y enviar avisos relacionados con el servicio.' },
          { text: 'Gestionar los pagos y la relación contractual.' },
          { text: 'Proteger la seguridad del servicio y cumplir obligaciones legales.' },
        ],
        'No vendemos datos personales ni los usamos para publicidad de terceros.',
      ],
    },
    {
      title: 'Base legal',
      blocks: [
        'Tratamos los datos de la cuenta porque son necesarios para ejecutar el contrato del servicio, con el consentimiento que otorgas al registrarte, y para cumplir obligaciones legales.',
        'La empresa cliente debe contar con el consentimiento o con otra base legal para registrar los datos de sus proveedores y compradores, y debe informarles sobre ese tratamiento.',
      ],
    },
    {
      title: 'Encargados y proveedores',
      blocks: [
        'Para operar el servicio usamos proveedores que pueden tratar datos por encargo nuestro o recibir datos técnicos de tu conexión:',
        [
          {
            term: 'Google Cloud',
            text: 'servidores donde funciona el sistema y se almacena la información.',
          },
          { term: 'Cloudflare', text: 'publicación y protección de la aplicación web.' },
          {
            term: 'Google',
            text: 'ingreso con cuenta de Google, si lo eliges, y tipografías de la página.',
          },
        ],
        'También podemos entregar información a una autoridad competente cuando la ley lo exija.',
      ],
    },
    {
      title: 'Transferencia internacional',
      blocks: [
        'Los servidores de estos proveedores pueden estar fuera del Perú, principalmente en Estados Unidos. Por eso, usar el servicio implica un flujo transfronterizo de datos personales, que se realiza solo para las finalidades de esta política y con proveedores que ofrecen medidas de seguridad y confidencialidad.',
      ],
    },
    {
      title: 'Plazo de conservación',
      blocks: [
        'Conservamos los datos mientras la cuenta esté activa. Cuando se solicita el cierre, los eliminamos o anonimizamos, salvo los que debamos conservar por una obligación legal o para atender reclamos, durante los plazos que establece la ley.',
      ],
    },
    {
      title: 'Seguridad',
      blocks: [
        'Aplicamos medidas técnicas y organizativas para proteger los datos: conexión cifrada (HTTPS), contraseñas cifradas de forma irreversible, separación de la información de cada empresa y acceso restringido a la administración.',
        'Ningún sistema es totalmente seguro. Si ocurre un incidente que afecte tus datos personales, lo comunicaremos a los afectados y a la autoridad según lo que exige la normativa.',
      ],
    },
    {
      title: 'Tus derechos',
      blocks: [
        'Puedes ejercer tus derechos de acceso, rectificación, cancelación y oposición (derechos ARCO), así como los demás que reconoce la ley, entre ellos revocar tu consentimiento:',
        [
          { term: 'Acceso', text: 'saber qué datos tuyos tratamos y para qué.' },
          {
            term: 'Rectificación',
            text: 'corregir datos inexactos, incompletos o desactualizados.',
          },
          { term: 'Cancelación', text: 'pedir que se eliminen cuando ya no sean necesarios.' },
          { term: 'Oposición', text: 'oponerte a un tratamiento por un motivo legítimo.' },
        ],
        `Para ejercerlos, escribe a ${email} indicando tu nombre completo, tu documento de identidad, el derecho que deseas ejercer y un medio para responderte. El trámite es gratuito y responderemos dentro de los plazos del Reglamento.`,
        'Si eres proveedor o comprador de una empresa que usa el servicio, dirige tu solicitud a esa empresa. Si nos escribes a nosotros, se la trasladaremos.',
        'Si consideras que no atendimos tu solicitud, puedes reclamar ante la Autoridad Nacional de Protección de Datos Personales, del Ministerio de Justicia y Derechos Humanos.',
      ],
    },
    {
      title: 'Cookies y almacenamiento local',
      blocks: [
        `${serviceName} no usa cookies de publicidad ni de seguimiento. Guarda en el almacenamiento local de tu navegador los datos de tu sesión, para que no tengas que ingresar cada vez. Esos datos se borran al cerrar sesión.`,
        'Google y Cloudflare pueden usar cookies propias, necesarias para el ingreso con Google y para la seguridad de la página.',
      ],
    },
    {
      title: 'Menores de edad',
      blocks: [
        'El servicio está dirigido a empresas y personas mayores de edad. No creamos cuentas a sabiendas para menores; si detectamos una, la eliminaremos.',
      ],
    },
    {
      title: 'Cambios en esta política',
      blocks: [
        'Podemos actualizar esta política. Publicaremos aquí la versión vigente con su fecha de actualización y comunicaremos los cambios importantes por el servicio o por los datos de contacto registrados.',
      ],
    },
    {
      title: 'Contacto',
      blocks: [OWNER_CONTACT],
    },
  ],
};
