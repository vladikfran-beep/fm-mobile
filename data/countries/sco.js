// Scotland, season 2025/26. Club row: [short, name, badge colour, badge text, stadium, level].
export const country = {
  id: 'SCO',
  name: 'Шотландія',
  iso: 'gb-sct',
  domestic: { 1: 0.55 },
  foreign: {
    ENG: 4, IRL: 2, WAL: 1, NED: 1, BEL: 1, DEN: 1, SWE: 1, NOR: 1, USA: 1, JPN: 1, POL: 1, GER: 1,
    FRA: 1, NGA: 1, GHA: 1, CRO: 1,
  },
};

export const leagues = [
  {
    id: 'sco1', name: 'Прем\'єршип', tier: 1, cycles: 3,
    clubs: [
      ['ABE', 'Абердин', '#C8102E', '#FFFFFF', 'Піттодрі', 68],
      ['CEL', 'Селтік', '#018749', '#FFFFFF', 'Селтік Парк', 77],
      ['DUN', 'Данді', '#002F6C', '#FFFFFF', 'Денс Парк', 63],
      ['DUU', 'Данді Юнайтед', '#F58220', '#000000', 'Таннадайс', 65],
      ['FAL', 'Фолкерк', '#002F6C', '#FFFFFF', 'Фолкерк Стедіум', 63],
      ['HEA', 'Гартс', '#7A263A', '#FFFFFF', 'Тайнкасл', 68],
      ['HIB', 'Гіберніан', '#00843D', '#FFFFFF', 'Істер Роуд', 67],
      ['KIL', 'Кілмарнок', '#0047AB', '#FFFFFF', 'Регбі Парк', 64],
      ['LVS', 'Лівінгстон', '#FFD200', '#000000', 'Тоні Мейсі Арена', 62],
      ['MOT', 'Мотервелл', '#FFB81C', '#7A263A', 'Фір Парк', 64],
      ['RAN', 'Рейнджерс', '#1B458F', '#FFFFFF', 'Айброкс', 75],
      ['STM', 'Сент-Міррен', '#000000', '#FFFFFF', 'СМІСА Стедіум', 64],
    ],
  },
];
