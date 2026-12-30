import type { EmailTexts } from './en';

export const es: EmailTexts = {
  common: {
    greeting: (userName) => (userName ? `Hola, ${userName}:` : 'Hola:'),
    linkFallback: 'Si el botón no funciona, copia este enlace en tu navegador:',
    errorDetails: 'Qué ha fallado',
    tagline: 'Finanzas personales transparentes y de código abierto.',
    reason:
      'Este es un correo de servicio sobre tu cuenta de Guallet o sobre una solicitud hecha con esta dirección.',
  },
  emails: {
    welcome: {
      subject: 'Te damos la bienvenida a Guallet',
      preview: 'Tu cuenta está lista. Así puedes empezar.',
      title: 'Te damos la bienvenida a Guallet',
      intro:
        'Tu cuenta está lista. Guallet reúne tus cuentas, gastos y presupuestos en una sola vista clara.',
      stepsTitle: 'Tres buenos primeros pasos:',
      stepAccounts:
        'Añade tus cuentas o importa transacciones desde un archivo.',
      stepCategories: 'Organiza tus transacciones por categorías.',
      stepBudgets: 'Crea un presupuesto para lo que más te importa.',
      button: 'Abrir Guallet',
    },
    'auth-otp-sign-in': {
      subject: 'Tu código para iniciar sesión en Guallet',
      preview: 'Usa este código para iniciar sesión. Caduca en 5 minutos.',
      title: 'Tu código de inicio de sesión',
      intro: 'Introduce este código para iniciar sesión en Guallet:',
    },
    'auth-otp-reset-password': {
      subject: 'Tu código para restablecer la contraseña de Guallet',
      preview:
        'Usa este código para restablecer tu contraseña. Caduca en 5 minutos.',
      title: 'Tu código para restablecer la contraseña',
      intro: 'Introduce este código en Guallet para elegir otra contraseña:',
    },
    'auth-otp-verification': {
      subject: 'Tu código de verificación de Guallet',
      preview: 'Usa este código para confirmar tu correo. Caduca en 5 minutos.',
      title: 'Tu código de verificación',
      intro:
        'Introduce este código en Guallet para confirmar tu dirección de correo:',
    },
    'auth-otp': {
      expiry: 'El código caduca en 5 minutos.',
      security:
        'No compartas este código: nunca te lo pediremos. Si no lo has solicitado, puedes ignorar este correo.',
    },
    'auth-magic-link': {
      subject: 'Inicia sesión en Guallet',
      preview:
        'Tu enlace para iniciar sesión está listo. Caduca en 10 minutos.',
      title: 'Inicia sesión en Guallet',
      intro:
        'Usa el botón de abajo para iniciar sesión. No necesitas contraseña.',
      button: 'Iniciar sesión',
      expiry: 'El enlace caduca en 10 minutos y solo funciona una vez.',
      security:
        'Si no has solicitado este enlace, puedes ignorar este correo. No lo reenvíes: cualquiera que tenga el enlace puede entrar en tu cuenta.',
    },
    'auth-verification': {
      subject: 'Confirma tu dirección de correo de Guallet',
      preview: 'Confirma esta dirección para usarla con Guallet.',
      title: 'Confirma tu dirección de correo',
      intro:
        'Confirma que quieres usar esta dirección para iniciar sesión en Guallet. Hasta entonces, tu cuenta mantiene la dirección actual.',
      button: 'Confirmar dirección',
      expiry: 'El enlace caduca en 10 minutos.',
      security: 'Si no lo has solicitado, puedes ignorar este correo.',
    },
    'auth-email-change-notice': {
      subject: 'Se está cambiando tu dirección de correo de Guallet',
      preview: 'Comprueba que has pedido este cambio.',
      title: 'Se está cambiando tu dirección de correo',
      intro:
        'Alguien con la sesión iniciada en tu cuenta de Guallet ha pedido usar otra dirección de correo para iniciar sesión. El cambio se aplicará cuando se confirme la nueva dirección.',
      expected: 'Si has sido tú, no tienes que hacer nada más aquí.',
      unexpected:
        'Si no has sido tú, otra persona tiene acceso a tu cuenta. Restablece tu contraseña ahora mismo: así se cierra la sesión en todos los dispositivos y se cancela el cambio si aún no se ha confirmado.',
      button: 'Restablecer contraseña',
    },
    'password-reset': {
      subject: 'Restablece tu contraseña de Guallet',
      preview: 'Elige otra contraseña. El enlace caduca en 1 hora.',
      title: 'Restablece tu contraseña',
      intro:
        'Hemos recibido una solicitud para restablecer tu contraseña de Guallet. Usa el botón de abajo para elegir otra.',
      button: 'Elegir otra contraseña',
      expiry: 'El enlace caduca en 1 hora y solo funciona una vez.',
      security:
        'Si no lo has solicitado, puedes ignorar este correo. Tu contraseña no cambiará.',
    },
    'import-completion': {
      subject: 'Tu importación ha terminado',
      preview: 'Tus transacciones ya están en Guallet.',
      title: 'Tu importación ha terminado',
      intro: 'Tus transacciones ya están en Guallet. Este es el resumen:',
      total: 'Transacciones en el archivo',
      processed: 'Importadas',
      failed: 'No importadas',
      button: 'Ver transacciones',
    },
    'import-completion-with-errors': {
      subject: 'Tu importación ha terminado con errores',
      preview: 'Algunas transacciones no se han podido importar.',
      title: 'Tu importación ha terminado con errores',
      intro:
        'Algunas transacciones no se han podido importar. Revisa si en tu archivo faltan fechas o importes, o si alguno no es válido. Este es el resumen:',
    },
    'import-completion-empty': {
      subject: 'Tu importación ha fallado',
      preview: 'No se ha importado ninguna transacción.',
      title: 'Tu importación ha fallado',
      intro:
        'No se ha importado ninguna transacción. Comprueba que las fechas y los importes de tu archivo sean válidos. Si lo son, puede que el problema sea nuestro, así que inténtalo de nuevo. Este es el resumen:',
      button: 'Intentar de nuevo',
    },
    'import-error': {
      subject: 'Tu importación ha fallado',
      preview: 'No hemos podido terminar de importar tu archivo.',
      title: 'Tu importación ha fallado',
      intro: 'No hemos podido terminar de importar tu archivo.',
      advice: 'Revisa el archivo e inténtalo de nuevo.',
      button: 'Intentar de nuevo',
    },
    'export-completion': {
      subject: 'Tu exportación de datos está lista',
      preview: 'Tu exportación está adjunta a este correo.',
      title: 'Tu exportación de datos está lista',
      attachment: (format) =>
        `Tu archivo ${format} está adjunto a este correo.`,
      transactions: 'Transacciones exportadas',
      security:
        'El archivo contiene tus datos financieros y no está cifrado. Guárdalo en un lugar seguro.',
    },
    'export-error': {
      subject: 'Tu exportación de datos ha fallado',
      preview: 'No hemos podido terminar tu exportación de datos.',
      title: 'Tu exportación de datos ha fallado',
      intro:
        'No hemos podido terminar tu exportación de datos. Nada ha cambiado en tu cuenta.',
      advice: 'Inténtalo de nuevo dentro de unos minutos.',
      button: 'Intentar de nuevo',
    },
  },
};
