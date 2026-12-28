export default {
  locales: ['en', 'es'], // Add your supported locales here
  output: 'public/locales/$LOCALE/$NAMESPACE.json', // Output path for the translation files
  defaultNamespace: 'translation',
  createOldCatalogs: false, // Save previous translations to the \_old files
  // Keep the keys that the code builds from a value, which the parser can't
  // find. A pattern has to match the group's own key too. `src/i18n/locales.test.ts` checks that they exist.
  keepRemoved: [
    /feature\.accounts\.accountType/,
    /components\.dateRangePicker\.presets/,
    /components\.iconPicker\.icons/,
    /screens\.tools\.salary\.breakdown\.bands/,
  ],
  lexers: {
    js: ['JsxLexer'], // Use JsxLexer for JavaScript files
    ts: ['JsxLexer'], // Use JsxLexer for TypeScript files
    jsx: ['JsxLexer'], // Use JsxLexer for JSX files
    tsx: ['JsxLexer'], // Use JsxLexer for TSX files
    default: ['JsxLexer'], // Fallback lexer
  },
  // Add more options as needed
};
