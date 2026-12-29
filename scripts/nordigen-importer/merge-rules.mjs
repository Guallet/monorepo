/**
 * Rules `dedupe.mjs` uses to decide which provider records are the same bank.
 *
 * A record belongs to the first network that takes it: one of its countries
 * must be in `countries` (any country when absent), and either its name matches
 * `match` or its logo is byte-identical to the one of a provider ID in
 * `sameLogoAs`. Records no network takes are merged by name, without the
 * suffixes below.
 *
 * An institution gets the logo most of its records use. `logoOf` picks another
 * one, where every regional member has its own.
 */

/** Endings that name a login or customer type of a bank, not another bank. */
export const CHANNEL_SUFFIXES = [
  'bankline',
  'beta',
  'business',
  'businessnet',
  'clearspend',
  'commercial',
  'commercial payments',
  'corporate',
  'corporate ibk',
  'decoupled',
  'medium enterprise',
  'personal',
  'private',
  'retail',
  'small enterprise',
  'smart',
  'uc ebanking global',
  'wealth',
  'wholesale banking',
];

/**
 * Logo the provider shows for unrelated banks and cards. Never used as a logo,
 * nor as evidence that two records are the same bank.
 */
export const PLACEHOLDER_LOGO_OF = 'GLOBECARD_DK_SKHSFI21';

export const NETWORKS = [
  // Regional networks: independent members under one brand and logo.
  {
    name: 'Volksbank Raiffeisenbank',
    countries: ['DE'],
    match: /volksbank|raiffeisen|volks- und|^(vereinigte )?vr[ -]/i,
    sameLogoAs: ['AACHENER_BANK_GENODED1AAC'],
    except: /^DZ BANK/,
  },
  {
    name: 'Cassa di Risparmio di Bolzano',
    logoOf: 'SUDTIROLER_SPARKASSE_NIEDERLASSUNG_MUNCHEN_SUSKDEM1XXX',
    match: /^(cassa di risparmio di bolzano|südtiroler sparkasse)/i,
  },
  {
    name: 'Sparkasse',
    countries: ['DE'],
    match: /sparkasse/i,
    sameLogoAs: ['BERLINER_SPARKASSE_BELADEBEXXX'],
    except: /^(LBBW|Landesbank Saar|NORD\/LB|Weberbank)$/,
  },
  { name: 'Sparda-Bank', countries: ['DE'], match: /^sparda[ -]bank/i },
  { name: 'PSD Bank', match: /^psd bank/i },
  {
    name: 'Erste Bank und Sparkasse',
    countries: ['AT'],
    match: /sparkasse|sparcasse|^erste /i,
  },
  { name: 'Erste Bank', match: /^erste( bank|&steierm)/i },
  { name: 'Banka Sparkasse', countries: ['SI'], match: /^sparkasse$/i },
  {
    name: 'Volksbank',
    logoOf: 'VOLKSBANK_WIEN_VBOEATWW',
    countries: ['AT'],
    match: /^volksbank/i,
  },
  { name: 'Crédit Agricole', match: /^crédit agricole/i },
  { name: "Caisse d'Epargne", match: /^caisse d'epargne/i },
  { name: 'Banque Populaire', match: /^banque populaire/i },
  {
    name: 'Crédit Mutuel',
    logoOf: 'MUTUEL_CMCIFRPAXXX',
    match: /^crédit mutuel/i,
  },
  { name: 'Crédit Maritime', match: /^crédit maritime/i },
  {
    name: 'Caja Rural',
    countries: ['ES'],
    match: /^(caja|caixa) rural/i,
    sameLogoAs: ['CR_ZAMORA_BCOEESMM085'],
    except: /^Globalcaja$/,
  },
  {
    name: 'Crédito Agrícola',
    logoOf: 'CAIXA_CENTRAL_DE_CREDITO_AGRICOLA_CCCMPTPL',
    countries: ['PT'],
    match: /^caixa (central )?de credito agricola/i,
  },
  {
    name: 'Raiffeisen Südtirol',
    countries: ['IT'],
    match: /^(raiffeisen|cassa raiffeisen|cassa rurale renon$)/i,
  },
  {
    name: 'BCC - Credito Cooperativo',
    countries: ['IT'],
    match:
      /^(bcc |cra |banca di credito cooperativo|cassa rurale|credito cooperativo)/i,
    sameLogoAs: ['BCC_AGRIGENTINO_ICRAITRRUS0', 'BCC_DI_ANAGNI_CCRTIT2TN00'],
    except:
      /^(Prader Bank|Solution Bank|Banca di Macerata|Banca di Risparmio di Savigliano|Banca Santa Giulia|Cassa Centrale Banca)$/,
  },
  {
    name: 'SpareBank 1',
    logoOf: 'SPAREBANK_SR_BANK_SPRONO22',
    match: /^sparebank 1 /i,
  },
  { name: 'Sparebanken Norge', match: /^sparebanken norge/i },

  // One bank under several names.
  { name: 'ABN AMRO', match: /^abn amro/i },
  { name: 'Agram Banka', match: /^agram banka/i },
  { name: 'Allied Irish Banks (AIB)', match: /^allied irish banks/i },
  { name: 'Arkéa Banque', match: /^arkéa /i },
  { name: 'Banco BPM', match: /^banco bpm/i },
  { name: 'Santander', match: /^(banco )?santander/i },
  { name: 'Bank of Ireland', match: /^bank of ireland/i },
  { name: 'Banka Creditas', match: /^banka creditas/i },
  { name: 'Banque de Luxembourg', match: /^banque de luxembourg/i },
  { name: 'Barclaycard', match: /^barclaycard/i },
  { name: 'Barclays', match: /^barclays/i },
  {
    name: 'BNP Paribas',
    match:
      /^(bnp paribas( (antilles|entreprise|nouvelle|réunion|corporate).*)?|connexis cash)$/i,
  },
  { name: 'BPER Banca', match: /^bper /i },
  { name: 'BTV Bank', match: /^btv bank/i },
  { name: 'CIC', match: /^(cic |crédit industriel et commercial)/i },
  { name: 'Coutts', match: /^coutts/i },
  {
    name: 'Eurobank',
    logoOf: 'HELLENIC_BANK_HEBACY2NXXX',
    match: /^eurobank/i,
  },
  { name: 'Eurocard', match: /^eurocard/i },
  { name: 'Facit Bank', match: /^facit ?bank/i },
  { name: 'HSBC', match: /^hsbc/i },
  { name: 'Intesa Sanpaolo', match: /^intesa sanpaolo/i },
  { name: 'Jyske Bank', match: /^jyske /i },
  { name: 'KBC', match: /^kbc/i },
  { name: 'Landkreditt Bank', match: /^landkreditt /i },
  { name: 'Lån & Spar Bank', match: /^lån & spar/i },
  { name: 'MBH Bank', match: /mbh bank/i },
  { name: 'Mediobanca Premier', match: /^(chebanca!|mediobanca premier)/i },
  { name: 'NatWest', match: /^natwest/i },
  { name: 'OTP Bank', match: /^otp banka?$/i },
  { name: 'PKO Bank Polski', match: /^pko bank polski/i },
  { name: 'Raiffeisen Bank', match: /^raiffeisen banka?( corporate)?$/i },
  { name: 'Royal Bank of Scotland', match: /^royal bank of scotland/i },
  { name: 'SEB', match: /^seb( |$)/i },
  { name: 'Société Générale', match: /^soci[eé]t[eé] g[eé]n[eé]rale/i },
  { name: 'Triodos Bank', match: /triodos/i },
  { name: 'UniCredit', match: /^unicredit(?! bulbank)/i },
  { name: 'UniCredit Bulbank', match: /^unicredit bulbank/i },
  { name: 'Union Bancaire Privée', match: /^union bancaire privée/i },
  { name: 'Virgin Money', match: /^virgin money/i },

  // Different banks that share a name.
  {
    name: 'Sparda-Bank Austria',
    countries: ['AT'],
    match: /^sparda[ -]bank/i,
  },
  { name: 'Postbank (Bulgaria)', countries: ['BG'], match: /^postbank$/i },
];
