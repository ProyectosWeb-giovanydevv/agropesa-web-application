import { LEGAL_INFO } from '../../core/legal/legal-info';
import { LegalDocument } from './legal-document';
import { OWNER, OWNER_CONTACT } from './owner.content';

const { serviceName, email } = LEGAL_INFO;

/** Terms and Conditions of the service. Template: a lawyer should review it before it is used. */
export const TERMS: LegalDocument = {
  title: 'Términos y Condiciones',
  intro: `Estos Términos y Condiciones regulan el uso de ${serviceName}, servicio de software en línea ofrecido por ${OWNER} (en adelante, "el Proveedor"). Al crear una cuenta o usar el servicio, aceptas estas condiciones en nombre propio y de la empresa que registras (en adelante, "el Cliente").`,
  sections: [
    {
      title: 'Objeto del servicio',
      blocks: [
        `${serviceName} permite registrar compras de fruta con sus pesajes, ventas, entregas a fábrica, mermas y precios, y generar liquidaciones y reportes en PDF, Excel e imagen.`,
        `${serviceName} es una herramienta de gestión. Las liquidaciones y los reportes que genera son documentos internos: no son comprobantes de pago electrónicos ni reemplazan las obligaciones tributarias, contables o laborales del Cliente.`,
      ],
    },
    {
      title: 'Registro y aprobación de cuentas',
      blocks: [
        'Para usar el servicio debes ser mayor de edad, tener facultades para representar a la empresa que registras y entregar datos verdaderos y actualizados.',
        'Toda cuenta nueva queda en revisión hasta que el Proveedor la apruebe. El Proveedor puede pedir información adicional o rechazar una solicitud, e indicará el motivo del rechazo.',
        'Los usuarios adicionales de una empresa los crea el Proveedor a pedido del Cliente. La contraseña temporal que reciben debe cambiarse en el primer ingreso.',
      ],
    },
    {
      title: 'Obligaciones del Cliente',
      blocks: [
        [
          { text: 'Mantener en reserva sus contraseñas y no compartir su cuenta con terceros.' },
          { text: 'Avisar de inmediato si detecta un acceso no autorizado.' },
          {
            text: 'Verificar que los pesos, precios y montos registrados sean correctos antes de pagar o cobrar.',
          },
          {
            text: 'Informar a sus proveedores, compradores y trabajadores que registra sus datos personales en el servicio, y contar con una base legal para hacerlo.',
          },
          {
            text: 'Conservar una copia de los reportes que necesite para sus obligaciones legales.',
          },
        ],
      ],
    },
    {
      title: 'Uso aceptable',
      blocks: [
        'No está permitido:',
        [
          { text: 'Usar el servicio para actividades ilícitas o registrar información falsa.' },
          { text: 'Intentar acceder a la información de otras empresas.' },
          {
            text: 'Vulnerar la seguridad del servicio, sobrecargarlo o introducir código malicioso.',
          },
          {
            text: 'Revender o ceder el acceso al servicio sin autorización escrita del Proveedor.',
          },
        ],
      ],
    },
    {
      title: 'Disponibilidad del servicio',
      blocks: [
        'El Proveedor realiza esfuerzos razonables para mantener el servicio disponible, pero no garantiza un funcionamiento ininterrumpido ni libre de errores. Puede haber interrupciones por mantenimiento, por fallas de internet o de los proveedores de infraestructura, o por causas de fuerza mayor.',
        'Cuando sea posible, los mantenimientos programados se avisarán con anticipación.',
      ],
    },
    {
      title: 'Pagos y suspensión',
      blocks: [
        'El precio, la forma de pago y la periodicidad del servicio son los que el Proveedor y el Cliente acuerden por escrito, incluidos los medios electrónicos.',
        'El Proveedor puede suspender el acceso de una empresa por falta de pago, por incumplir estos términos o por un riesgo de seguridad. Salvo casos urgentes, avisará antes de hacerlo.',
        'La suspensión no elimina la información registrada. El acceso se restablece cuando se regulariza la situación que la originó.',
      ],
    },
    {
      title: 'Propiedad intelectual',
      blocks: [
        `El software, la marca, el diseño y los contenidos de ${serviceName} pertenecen al Proveedor o a sus licenciantes. El Cliente recibe un derecho de uso limitado, no exclusivo e intransferible mientras su cuenta esté activa. Los componentes de código abierto se rigen por sus propias licencias.`,
        'La información que el Cliente registra, incluido su logo, le pertenece. El Cliente autoriza al Proveedor a tratarla únicamente para prestar el servicio.',
      ],
    },
    {
      title: 'Limitación de responsabilidad',
      blocks: [
        'En la medida que la ley lo permita, el Proveedor no responde por las decisiones comerciales tomadas a partir de la información registrada, por errores en los datos ingresados por el Cliente, ni por lucro cesante o daños indirectos.',
        'Nada en estos términos excluye la responsabilidad por dolo o culpa inexcusable, ni los derechos que la ley reconoce a los consumidores y que no se pueden renunciar.',
      ],
    },
    {
      title: 'Terminación',
      blocks: [
        `El Cliente puede dejar de usar el servicio y pedir el cierre de su cuenta en cualquier momento, escribiendo a ${email}.`,
        'El Proveedor puede terminar el servicio ante un incumplimiento grave o si deja de ofrecerlo, con aviso previo razonable. En ambos casos, el Cliente puede solicitar una copia de su información antes del cierre.',
        'Después del cierre, los datos se conservan o eliminan según la Política de Privacidad.',
      ],
    },
    {
      title: 'Modificaciones',
      blocks: [
        'El Proveedor puede actualizar estos términos. La versión vigente se publica en esta página con su fecha de actualización, y los cambios importantes se comunicarán por el servicio o por los datos de contacto registrados.',
        'Si no estás de acuerdo con un cambio, puedes pedir el cierre de tu cuenta.',
      ],
    },
    {
      title: 'Ley aplicable y jurisdicción',
      blocks: [
        'Estos términos se rigen por las leyes de la República del Perú. Las partes procurarán resolver de buena fe cualquier controversia. Si no llegan a un acuerdo, se someten a los jueces y tribunales competentes del domicilio del Proveedor, salvo que la ley otorgue al Cliente el derecho a otro fuero.',
      ],
    },
    {
      title: 'Contacto',
      blocks: [OWNER_CONTACT],
    },
  ],
};
