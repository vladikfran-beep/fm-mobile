// UEFA associations: real season coefficients and the clubs of associations
// whose leagues are not played in the game ("background" clubs: they only
// play European matches; their domestic seasons are resolved by strength).
//
// Coefficients 2022/23, 2023/24, 2024/25 from the UEFA association ranking
// (Wikipedia, "UEFA coefficient"). 2021/22 is not in that table and is
// approximated with the 2022/23 value. Russia is suspended and left out.
//
// [code, name, iso, nameNat (name pool), [c22, c23, c24], clubs]
// club: [short, name, badge colour, badge text, level]
const A = (code, name, iso, nameNat, coefficients, clubs = []) => ({ code, name, iso, nameNat, coefficients, clubs });

export const ASSOCIATIONS = [
  A('ENG', 'Англія', 'gb-eng', 'ENG', [23.0, 17.375, 29.464]),
  A('ITA', 'Італія', 'it', 'ITA', [22.357, 21.0, 21.875]),
  A('ESP', 'Іспанія', 'es', 'ESP', [16.571, 16.062, 23.892]),
  A('GER', 'Німеччина', 'de', 'GER', [17.125, 19.357, 18.421]),
  A('FRA', 'Франція', 'fr', 'FRA', [12.583, 16.25, 17.928]),
  A('POR', 'Португалія', 'pt', 'POR', [12.5, 11.0, 16.25]),
  A('BEL', 'Бельгія', 'be', 'BEL', [14.2, 14.4, 15.65]),
  A('NED', 'Нідерланди', 'nl', 'NED', [13.5, 10.0, 15.25]),
  A('TUR', 'Туреччина', 'tr', 'TUR', [11.8, 12.0, 10.3]),
  A('CZE', 'Чехія', 'cz', 'CZE', [6.75, 13.5, 10.55], [['SLA', 'Славія Прага', '#E30613', '#FFFFFF', 72], ['SPA', 'Спарта Прага', '#7A1E2D', '#FFFFFF', 71], ['PLZ', 'Вікторія Пльзень', '#0047AB', '#E30613', 69], ['BAN', 'Баник Острава', '#0047AB', '#FFFFFF', 65], ['SIG', 'Сігма Оломоуц', '#0047AB', '#FFFFFF', 63]]),
  A('POL', 'Польща', 'pl', 'POL', [7.75, 6.875, 11.75], [['LEG', 'Легія Варшава', '#FFFFFF', '#00843D', 67], ['LPO', 'Лех Познань', '#0047AB', '#FFFFFF', 66], ['JAG', 'Ягеллонія', '#FFD200', '#E30613', 65], ['RAK', 'Ракув', '#E30613', '#0047AB', 66]]),
  A('GRE', 'Греція', 'gr', 'GRE', [2.125, 11.4, 12.687], [['OLY', 'Олімпіакос', '#E30613', '#FFFFFF', 73], ['PAO', 'ПАОК', '#000000', '#FFFFFF', 71], ['AEK', 'АЕК Афіни', '#FFD200', '#000000', 70], ['PNT', 'Панатінаїкос', '#00843D', '#FFFFFF', 70]]),
  A('NOR', 'Норвегія', 'no', 'NOR', [5.75, 8.0, 11.812], [['BOD', 'Буде-Глімт', '#FFD200', '#000000', 71], ['BRA', 'Бранн', '#E30613', '#FFFFFF', 66], ['MOL', 'Мольде', '#0047AB', '#FFFFFF', 65], ['ROS', 'Русенборг', '#FFFFFF', '#000000', 63]]),
  A('DEN', 'Данія', 'dk', 'DEN', [5.9, 8.5, 7.656], [['FCK', 'Копенгаген', '#FFFFFF', '#0047AB', 71], ['FCM', 'Мідтьюлланн', '#000000', '#E30613', 70], ['BIF', 'Брондбю', '#FFD200', '#0047AB', 66], ['FCN', 'Нордшелланн', '#E30613', '#FFFFFF', 66]]),
  A('CYP', 'Кіпр', 'cy', 'GRE', [5.1, 3.75, 10.562], [['PAF', 'Пафос', '#0047AB', '#FFFFFF', 66], ['APO', 'АПОЕЛ', '#FFD200', '#0047AB', 64], ['OMO', 'Омонія', '#00843D', '#FFFFFF', 64], ['AEL', 'АЕК Ларнака', '#FFD200', '#00843D', 63]]),
  A('SUI', 'Швейцарія', 'ch', 'SUI', [8.5, 5.2, 7.05], [['BAS', 'Базель', '#E30613', '#0047AB', 70], ['YBO', 'Янг Бойз', '#FFD200', '#000000', 69], ['LUG', 'Лугано', '#000000', '#FFFFFF', 66], ['SER', 'Серветт', '#7A1E2D', '#FFFFFF', 65], ['LAU', 'Лозанна', '#0047AB', '#FFFFFF', 64]]),
  A('AUT', 'Австрія', 'at', 'AUT', [4.9, 4.8, 9.65], [['RBS', 'Зальцбург', '#FFFFFF', '#DD0741', 72], ['STU', 'Штурм Грац', '#000000', '#FFFFFF', 69], ['RAP', 'Рапід Відень', '#00843D', '#FFFFFF', 67], ['LAS', 'ЛАСК', '#000000', '#FFFFFF', 65]]),
  A('HUN', 'Угорщина', 'hu', 'HUN', [5.875, 4.5, 6.625], [['FTC', 'Ференцварош', '#00843D', '#FFFFFF', 68], ['PUS', 'Пушкаш Академія', '#FFD200', '#0047AB', 62]]),
  A('SCO', 'Шотландія', 'gb-sct', 'SCO', [3.5, 6.4, 9.25]),
  A('CRO', 'Хорватія', 'hr', 'CRO', [3.375, 5.875, 5.875], [['DZG', 'Динамо Загреб', '#0047AB', '#FFFFFF', 70], ['HAJ', 'Хайдук', '#FFFFFF', '#0047AB', 66], ['RIJ', 'Рієка', '#FFFFFF', '#0047AB', 65]]),
  A('SWE', 'Швеція', 'se', 'SWE', [6.25, 1.875, 11.375], [['MFF', 'Мальме', '#87CEEB', '#FFFFFF', 67], ['HAC', 'Геккен', '#FFD200', '#000000', 64], ['AIK', 'АІК', '#000000', '#FFD200', 63], ['MJA', 'Мйельбю', '#FFD200', '#000000', 62]]),
  A('ROU', 'Румунія', 'ro', 'ROU', [6.25, 3.25, 7.75], [['FCS', 'ФКСБ', '#E30613', '#0047AB', 65], ['CFR', 'ЧФР Клуж', '#7A1E2D', '#FFFFFF', 63], ['UCR', 'Університатя Крайова', '#0047AB', '#FFFFFF', 63]]),
  A('UKR', 'Україна', 'ua', 'UKR', [5.7, 4.1, 3.6]),
  A('ISR', 'Ізраїль', 'il', 'ISR', [6.25, 8.75, 2.875], [['MTA', 'Маккабі Тель-Авів', '#FFD200', '#0047AB', 66], ['MHA', 'Маккабі Хайфа', '#00843D', '#FFFFFF', 64], ['HBS', 'Хапоель Беер-Шева', '#E30613', '#FFFFFF', 64]]),
  A('AZE', 'Азербайджан', 'az', 'TUR', [4.0, 5.875, 2.875], [['QAR', 'Карабах', '#000000', '#FFFFFF', 68], ['SAB', 'Сабах', '#0047AB', '#FFFFFF', 61]]),
  A('SVN', 'Словенія', 'si', 'CRO', [2.125, 3.875, 9.093], [['CEL', 'Целє', '#FFD200', '#0047AB', 62], ['OLI', 'Олімпія Любляна', '#00843D', '#FFFFFF', 61]]),
  A('SVK', 'Словаччина', 'sk', 'CZE', [6.0, 5.0, 4.625], [['SLO', 'Слован Братислава', '#87CEEB', '#FFFFFF', 63], ['TRN', 'Спартак Трнава', '#000000', '#E30613', 60]]),
  A('BUL', 'Болгарія', 'bg', 'SRB', [4.5, 4.375, 3.625], [['LUD', 'Лудогорець', '#00843D', '#FFFFFF', 66], ['CSK', 'ЦСКА Софія', '#E30613', '#FFFFFF', 61]]),
  A('SRB', 'Сербія', 'rs', 'SRB', [5.375, 1.4, 3.725], [['CZV', 'Црвена Звезда', '#E30613', '#FFFFFF', 69], ['PAR', 'Партизан', '#000000', '#FFFFFF', 64], ['TSC', 'ТСЦ', '#0047AB', '#FFFFFF', 60]]),
  A('ISL', 'Ісландія', 'is', 'NOR', [3.0, 3.833, 4.562], [['BRE', 'Брейдаблік', '#00843D', '#FFFFFF', 57], ['VIK', 'Вікінгур', '#E30613', '#000000', 57]]),
  A('IRL', 'Ірландія', 'ie', 'IRL', [3.375, 1.5, 5.343], [['SHR', 'Шемрок Роверс', '#00843D', '#FFFFFF', 59], ['SHE', 'Шелбурн', '#E30613', '#FFFFFF', 57]]),
  A('ARM', 'Вірменія', 'am', 'GRE', [2.375, 2.25, 4.375], [['NOA', 'Ноа', '#000000', '#FFFFFF', 58], ['PYU', 'Пюнік', '#0047AB', '#FFFFFF', 56]]),
  A('KOS', 'Косово', 'xk', 'SRB', [2.875, 3.0, 2.0], [['DRI', 'Дріта', '#0047AB', '#E30613', 56], ['BAL', 'Балкані', '#E30613', '#FFFFFF', 56]]),
  A('BIH', 'Боснія і Герцеговина', 'ba', 'CRO', [2.0, 2.25, 4.531], [['ZRI', 'Зріньскі', '#E30613', '#FFFFFF', 58], ['BOR', 'Борац', '#0047AB', '#E30613', 58]]),
  A('LVA', 'Латвія', 'lv', 'POL', [2.75, 1.625, 3.875], [['RFS', 'РФШ', '#0047AB', '#FFFFFF', 57], ['RIG', 'Ріга', '#000000', '#FFFFFF', 56]]),
  A('FIN', 'Фінляндія', 'fi', 'SWE', [2.625, 1.75, 2.25], [['KUP', 'КуПС', '#FFD200', '#000000', 57], ['HJK', 'ГІК', '#0047AB', '#FFFFFF', 57]]),
  A('KAZ', 'Казахстан', 'kz', 'UKR', [1.125, 3.125, 3.0], [['KAI', 'Кайрат', '#FFD200', '#000000', 61], ['AST', 'Астана', '#FFD200', '#0047AB', 60]]),
  A('LIE', 'Ліхтенштейн', 'li', 'SUI', [6.5, 0.5, 0.5], [['VAD', 'Вадуц', '#E30613', '#FFFFFF', 55]]),
  A('MDA', 'Молдова', 'md', 'ROU', [3.75, 2.0, 2.125], [['SHF', 'Шериф', '#FFD200', '#000000', 58], ['PET', 'Петрокуб', '#0047AB', '#FFFFFF', 52]]),
  A('FRO', 'Фарерські острови', 'fo', 'DEN', [2.25, 2.75, 1.5], [['KLA', 'КІ Клаксвік', '#0047AB', '#FFFFFF', 55], ['VGO', 'Вікінгур Гета', '#E30613', '#FFFFFF', 52]]),
  A('ALB', 'Албанія', 'al', 'SRB', [0.875, 2.125, 1.25], [['EGN', 'Егнатія', '#E30613', '#000000', 54], ['PRT', 'Партизані', '#E30613', '#FFFFFF', 53]]),
  A('MKD', 'Північна Македонія', 'mk', 'SRB', [1.625, 1.5, 0.666], [['SHK', 'Шкендія', '#E30613', '#000000', 54], ['STR', 'Струга', '#0047AB', '#FFFFFF', 52]]),
  A('BLR', 'Білорусь', 'by', 'UKR', [0.625, 1.75, 1.875], [['DMI', 'Динамо Мінськ', '#0047AB', '#FFFFFF', 56], ['BAT', 'БАТЕ', '#FFD200', '#0047AB', 54]]),
  A('LTU', 'Литва', 'lt', 'POL', [2.375, 1.125, 1.375], [['ZAL', 'Жальгіріс', '#00843D', '#FFFFFF', 56], ['KZA', 'Каунас Жальгіріс', '#00843D', '#000000', 54]]),
  A('AND', 'Андорра', 'ad', 'ESP', [0.666, 1.666, 1.0], [['INT', 'Інтер Ескальдес', '#0047AB', '#FFFFFF', 48], ['ATE', 'Атлетік Ескальдес', '#E30613', '#FFFFFF', 47]]),
  A('MLT', 'Мальта', 'mt', 'ITA', [2.625, 1.5, 1.0], [['HAM', 'Хамрун Спартанс', '#E30613', '#000000', 54], ['FLO', 'Флоріана', '#00843D', '#FFFFFF', 51]]),
  A('GIB', 'Гібралтар', 'gi', 'ENG', [0.875, 0.166, 1.5], [['LRI', 'Лінкольн Ред Імпс', '#E30613', '#FFFFFF', 52], ['STJ', 'Сент-Джозефс', '#0047AB', '#FFFFFF', 48]]),
  A('EST', 'Естонія', 'ee', 'SWE', [1.166, 0.125, 1.625], [['LEV', 'Левадія', '#00843D', '#FFFFFF', 54], ['FLR', 'Флора', '#00843D', '#000000', 53]]),
  A('NIR', 'Північна Ірландія', 'gb-nir', 'IRL', [1.25, 1.125, 1.5], [['LAR', 'Ларн', '#E30613', '#FFFFFF', 53], ['LFD', 'Лінфілд', '#0047AB', '#FFFFFF', 53]]),
  A('GEO', 'Грузія', 'ge', 'GRE', [1.125, 1.25, 1.25], [['IBE', 'Іберія 1999', '#0047AB', '#FFFFFF', 55], ['DTB', 'Динамо Тбілісі', '#FFFFFF', '#0047AB', 55]]),
  A('LUX', 'Люксембург', 'lu', 'FRA', [1.125, 2.25, 1.25], [['DIF', 'Дифферданж', '#E30613', '#FFFFFF', 50], ['DUD', 'Дюделанж', '#E30613', '#000000', 50]]),
  A('MNE', 'Чорногорія', 'me', 'SRB', [1.0, 1.333, 2.5], [['BUD', 'Будучност', '#0047AB', '#FFFFFF', 52], ['DEC', 'Дечич', '#E30613', '#FFFFFF', 50]]),
  A('WAL', 'Уельс', 'gb-wls', 'WAL', [1.166, 0.625, 2.0], [['TNS', 'ТНС', '#00843D', '#FFFFFF', 54], ['PEN', 'Пенібонт', '#E30613', '#FFFFFF', 47]]),
  A('SMR', 'Сан-Марино', 'sm', 'ITA', [0.833, 0.333, 0.666], [['VIR', 'Віртус', '#000000', '#FFFFFF', 45], ['FIO', 'Ла Фіоріта', '#0047AB', '#FFFFFF', 45]]),
];

// Season 2024/25: final top places (playable leagues), cup winners and
// European trophy winners — the starting point of the first season.
export const LAST_SEASON = {
  champions: { ENG: 'LIV', ESP: 'BAR', ITA: 'NAP', GER: 'FCB', FRA: 'PSG', POR: 'SCP', NED: 'PSV', BEL: 'USG', TUR: 'GAL', SCO: 'CEL', UKR: 'DYN' },
  runnersUp: { ENG: 'ARS', ESP: 'RMA', ITA: 'INT', GER: 'B04', FRA: 'MAR', POR: 'BEN', NED: 'AJA', BEL: 'CLU', TUR: 'FEN', SCO: 'RAN', UKR: 'OLE' },
  cupWinners: { ENG: 'CRY', ESP: 'BAR', ITA: 'BOL', GER: 'VFB', FRA: 'PSG', POR: 'SCP', NED: 'GAE', BEL: 'CLU', TUR: 'GAL', SCO: 'ABE', UKR: 'SHA' },
  cupRunnersUp: { ESP: 'RMA', ITA: 'MIL' },
  europe: { ucl: 'FRA_PSG', uel: 'ENG_TOT', uecl: 'ENG_CHE' },
  // Real league-phase line-ups of 2025/26 (after qualifying).
  entrants: {
    ucl: ['ENG_LIV', 'ENG_ARS', 'ENG_MCI', 'ENG_CHE', 'ENG_NEW', 'ENG_TOT', 'ESP_BAR', 'ESP_RMA', 'ESP_ATM', 'ESP_ATH',
      'ESP_VIL', 'ITA_NAP', 'ITA_INT', 'ITA_ATA', 'ITA_JUV', 'GER_FCB', 'GER_B04', 'GER_SGE', 'GER_BVB', 'FRA_PSG',
      'FRA_MAR', 'FRA_ASM', 'NED_PSV', 'NED_AJA', 'POR_SCP', 'POR_BEN', 'BEL_USG', 'BEL_CLU', 'TUR_GAL', 'CZE_SLA',
      'DEN_FCK', 'NOR_BOD', 'GRE_OLY', 'CYP_PAF', 'KAZ_KAI', 'AZE_QAR'],
    uel: ['ENG_AVL', 'ENG_NFO', 'ESP_BET', 'ESP_CEL', 'ITA_ROM', 'ITA_BOL', 'GER_SCF', 'GER_VFB', 'FRA_LYO', 'FRA_LIL',
      'FRA_NIC', 'POR_FCP', 'POR_SCB', 'NED_FEY', 'NED_GAE', 'NED_UTR', 'BEL_GNK', 'TUR_FEN', 'SCO_CEL', 'SCO_RAN',
      'DEN_FCM', 'GRE_PAO', 'GRE_PNT', 'HUN_FTC', 'AUT_RBS', 'AUT_STU', 'SUI_YBO', 'SUI_BAS', 'CRO_DZG', 'SRB_CZV',
      'ROU_FCS', 'BUL_LUD', 'SWE_MFF', 'NOR_BRA', 'ISR_MTA', 'CZE_PLZ'],
    uecl: ['ENG_CRY', 'ESP_RAY', 'ITA_FIO', 'GER_M05', 'FRA_RCS', 'NED_AZ', 'UKR_SHA', 'UKR_DYN', 'TUR_SAM', 'SCO_ABE',
      'POL_LEG', 'POL_LPO', 'POL_JAG', 'POL_RAK', 'CZE_SPA', 'CZE_SIG', 'GRE_AEK', 'CYP_AEL', 'CYP_OMO', 'AUT_RAP',
      'SUI_LAU', 'IRL_SHE', 'IRL_SHR', 'MKD_SHK', 'KOS_DRI', 'ISL_BRE', 'FIN_KUP', 'ARM_NOA', 'SWE_HAC', 'SVN_CEL',
      'BIH_ZRI', 'SVK_SLO', 'ROU_UCR', 'CRO_RIJ', 'GIB_LRI', 'MLT_HAM'],
  },
  // Real super cup line-ups of 2025/26 (four clubs: semi-finals 1–4 and 2–3).
  superCups: {
    ENG: ['LIV', 'CRY'], ESP: ['BAR', 'RMA', 'ATM', 'ATH'], ITA: ['NAP', 'INT', 'BOL', 'MIL'], GER: ['FCB', 'VFB'],
    FRA: ['PSG', 'MAR'], POR: ['SCP', 'BEN'], NED: ['PSV', 'GAE'], BEL: ['USG', 'CLU'], TUR: ['GAL', 'FEN', 'SAM', 'TRA'],
  },
};

// Country-coded short ids → full club ids.
export function firstSeasonHistory() {
  const full = (map) => Object.fromEntries(Object.entries(map).map(([code, id]) => [code, `${code}_${id}`]));
  return {
    champions: full(LAST_SEASON.champions),
    runnersUp: full(LAST_SEASON.runnersUp),
    cupWinners: full(LAST_SEASON.cupWinners),
    cupRunnersUp: full(LAST_SEASON.cupRunnersUp),
    europe: { ...LAST_SEASON.europe },
    entrants: LAST_SEASON.entrants,
    superCups: Object.fromEntries(Object.entries(LAST_SEASON.superCups).map(([code, ids]) => [code, ids.map((id) => `${code}_${id}`)])),
    standings: {},
  };
}
