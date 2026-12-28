/** English email texts. The other languages must have the same shape. */
export const en = {
  common: {
    greeting: (userName?: string) =>
      userName ? `Hello ${userName},` : 'Hello,',
    linkFallback:
      'If the button doesn’t work, copy this link into your browser:',
    errorDetails: 'What went wrong',
    tagline: 'Open-source personal finances, made transparent.',
    reason:
      'This is a service email about your Guallet account or a request made with this address.',
  },
  emails: {
    welcome: {
      subject: 'Welcome to Guallet',
      preview: 'Your account is ready. Here is how to get started.',
      title: 'Welcome to Guallet',
      intro:
        'Your account is ready. Guallet brings your accounts, spending and budgets into one clear view.',
      stepsTitle: 'Three good first steps:',
      stepAccounts: 'Add your accounts, or import transactions from a file.',
      stepCategories: 'Sort your transactions into categories.',
      stepBudgets: 'Set a budget for what matters to you.',
      button: 'Open Guallet',
    },
    'auth-otp-sign-in': {
      subject: 'Your Guallet sign-in code',
      preview: 'Use this code to sign in. It expires in 5 minutes.',
      title: 'Your sign-in code',
      intro: 'Enter this code to sign in to Guallet:',
    },
    'auth-otp-reset-password': {
      subject: 'Your Guallet password reset code',
      preview: 'Use this code to reset your password. It expires in 5 minutes.',
      title: 'Your password reset code',
      intro: 'Enter this code in Guallet to choose a new password:',
    },
    'auth-otp-verification': {
      subject: 'Your Guallet verification code',
      preview: 'Use this code to confirm your email. It expires in 5 minutes.',
      title: 'Your verification code',
      intro: 'Enter this code in Guallet to confirm your email address:',
    },
    'auth-otp': {
      expiry: 'The code expires in 5 minutes.',
      security:
        'Never share this code: we will never ask you for it. If you didn’t request it, you can ignore this email.',
    },
    'auth-magic-link': {
      subject: 'Sign in to Guallet',
      preview: 'Your sign-in link is ready. It expires in 10 minutes.',
      title: 'Sign in to Guallet',
      intro: 'Use the button below to sign in. You don’t need a password.',
      button: 'Sign in',
      expiry: 'The link expires in 10 minutes and works only once.',
      security:
        'If you didn’t request this link, you can ignore this email. Don’t forward it: anyone with the link can sign in as you.',
    },
    'auth-verification': {
      subject: 'Confirm your Guallet email address',
      preview: 'Confirm this address to use it with Guallet.',
      title: 'Confirm your email address',
      intro:
        'Confirm that you want to use this address to sign in to Guallet. Until you do, your account keeps its current address.',
      button: 'Confirm email address',
      expiry: 'The link expires in 10 minutes.',
      security: 'If you didn’t request this, you can ignore this email.',
    },
    'auth-email-change-notice': {
      subject: 'Your Guallet email address is being changed',
      preview: 'Check that you asked for this change.',
      title: 'Your email address is being changed',
      intro:
        'Someone signed in to your Guallet account asked to use a different email address to sign in. The change takes effect once the new address is confirmed.',
      expected: 'If this was you, there is nothing else to do here.',
      unexpected:
        'If it wasn’t you, someone else has access to your account. Reset your password right away: this signs out every device and cancels the change if it hasn’t been confirmed yet.',
      button: 'Reset your password',
    },
    'password-reset': {
      subject: 'Reset your Guallet password',
      preview: 'Choose a new password. The link expires in 1 hour.',
      title: 'Reset your password',
      intro:
        'We received a request to reset your Guallet password. Use the button below to choose a new one.',
      button: 'Choose a new password',
      expiry: 'The link expires in 1 hour and works only once.',
      security:
        'If you didn’t request this, you can ignore this email. Your password stays the same.',
    },
    'import-completion': {
      subject: 'Your import is complete',
      preview: 'Your transactions are now in Guallet.',
      title: 'Your import is complete',
      intro: 'Your transactions are now in Guallet. Here is the summary:',
      total: 'Transactions in the file',
      processed: 'Imported',
      failed: 'Not imported',
      button: 'View transactions',
    },
    'import-completion-with-errors': {
      subject: 'Your import finished with errors',
      preview: 'Some transactions couldn’t be imported.',
      title: 'Your import finished with errors',
      intro:
        'Some transactions couldn’t be imported. Check your file for missing or invalid dates and amounts. Here is the summary:',
    },
    'import-completion-empty': {
      subject: 'Your import failed',
      preview: 'None of your transactions were imported.',
      title: 'Your import failed',
      intro:
        'None of your transactions were imported. Check that your file has valid dates and amounts. If it does, the problem may be on our side, so please try again. Here is the summary:',
      button: 'Try again',
    },
    'import-error': {
      subject: 'Your import failed',
      preview: 'We couldn’t finish importing your file.',
      title: 'Your import failed',
      intro: 'We couldn’t finish importing your file.',
      advice: 'Check the file and try again.',
      button: 'Try again',
    },
    'export-completion': {
      subject: 'Your data export is ready',
      preview: 'Your export is attached to this email.',
      title: 'Your data export is ready',
      attachment: (format: string) =>
        `Your ${format} file is attached to this email.`,
      transactions: 'Transactions exported',
      security:
        'The file contains your financial data and isn’t encrypted. Store it somewhere safe.',
    },
    'export-error': {
      subject: 'Your data export failed',
      preview: 'We couldn’t finish your data export.',
      title: 'Your data export failed',
      intro:
        'We couldn’t finish your data export. Nothing in your account has changed.',
      advice: 'Try again in a few minutes.',
      button: 'Try again',
    },
  },
};

export type EmailTexts = typeof en;
