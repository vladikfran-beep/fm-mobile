// End of season: the user's result, trophies, the board's verdict, expiring
// contracts, job offers and the start of the next season; career history.
import { h, notifyError, toast, setChildren } from './dom.js';
import { clubBadge } from './theme.js';
import { stars } from './stars.js';
import { getSession, persist } from '../state.js';
import { navigate } from '../router.js';
import { seasonReview } from '../season/review.js';
import { startNewSeason, canStartNewSeason } from '../season/offseason.js';
import { standings } from '../season/season.js';
import { formatDate } from '../season/dates.js';
import { formatMoney } from '../economy.js';
import { formatSeason } from '../format.js';
import { ratingToHalfStars, overall, POSITION_SHORT } from '../players.js';
import { COUNTRY_BY_ID } from '../../data/index.js';
import { awardsCard } from './history.js';
import { worldAwardsCard } from './awards.js';
import { worldAwards } from '../season/worldAwards.js';

export function renderSeasonEnd() {
  const { game } = getSession();
  if (!game.season.finished) return renderHistory(game);
  const review = seasonReview(game);
  const root = h('div', {});
  const paint = () => setChildren(root,
    resultCard(game, review),
    boardCard(game, review),
    moneyCard(game, review),
    awardsCard(game, review.awards, `Нагороди: ${game.leagues[review.leagueId].name}`),
    worldAwardsCard(game, worldAwards(game)),
    contractsCard(game),
    offersCard(game, review, paint),
    championsCard(game),
    startButton(game, review),
  );
  paint();
  return root;
}

function outcomeText(review, league) {
  if (review.promoted) return 'Підвищення в класі!';
  if (review.relegated) return 'Виліт у нижчий дивізіон';
  return review.position === 1 ? `Чемпіон: ${league.name}!` : `${review.position} місце · ${review.points} очок`;
}

function resultCard(game, review) {
  const club = game.clubs[review.clubId];
  const league = game.leagues[review.leagueId];
  return h('section', { class: 'card club-hero' },
    clubBadge(club, 64),
    h('h1', {}, `Сезон ${formatSeason(review.year)}`),
    h('p', {}, `${club.name} · ${review.position} місце, ${league.name}`),
    h('p', { class: review.relegated ? 'text-bad' : review.promoted || review.position === 1 ? 'text-good' : 'muted' }, outcomeText(review, league)),
    review.trophies.length ? h('p', {}, `🏆 ${review.trophies.join(' · ')}`) : h('p', { class: 'muted small' }, 'Без трофеїв цього сезону'),
  );
}

function boardCard(game, review) {
  const sign = review.repDelta > 0 ? '+' : '';
  return h('section', { class: 'card' },
    h('h2', { class: 'card-heading' }, 'Рада директорів'),
    h('p', { class: review.sacked ? 'text-bad' : '' }, review.verdict),
    h('p', { class: 'muted small' }, `Очікування: ${review.expected} місце. Репутація ${sign}${review.repDelta} → ${Math.max(0, Math.min(100, game.manager.reputation + review.repDelta))}`),
    review.euro ? h('p', { class: 'small' }, `🌍 ${review.euro.name}: ${review.euro.won ? 'перемога!' : review.euro.ko ? `плей-оф, виграно раундів: ${review.euro.roundsWon}` : 'груповий етап'} · репутація +${review.euroRep} (і +1 за кожен пройдений раунд)`) : null,
  );
}

// Prize money of the season and what is still to come.
function moneyCard(game, review) {
  const rows = [
    ['Призові УЄФА за сезон', review.euroPrizes],
    ['Призові кубків', (review.prizes || 0) - (review.euroPrizes || 0)],
    [`За ${review.position} місце в лізі (на старті сезону)`, review.merit],
  ].filter(([, amount]) => amount > 0);
  if (!rows.length) return null;
  return h('section', { class: 'card info-list' },
    h('h2', { class: 'card-heading' }, '💶 Призові'),
    rows.map(([label, amount]) => h('div', { class: 'info-row' }, h('span', { class: 'muted' }, label), h('strong', {}, formatMoney(amount)))),
    h('p', { class: 'muted small' }, 'Успіхи підвищують і рейтинг клубу: титули, підвищення, кубки та єврокубки додають престиж.'));
}

function contractsCard(game) {
  const club = game.clubs[game.userClubId];
  const year = game.season.startYear + 1;
  const expiring = club.playerIds.map((id) => game.players[id]).filter((p) => p.contract && p.contract.until <= year && !p.loan);
  if (!expiring.length) return null;
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, 'Контракти, що закінчуються'),
    h('p', { class: 'muted small card-note' }, 'Хто не продовжить — піде вільним агентом з початком нового сезону.'),
    expiring.sort((a, b) => overall(b) - overall(a)).map((player) => h('button', { class: 'player-row', onClick: () => navigate(`/renew/${player.id}`) },
      h('span', { class: 'pos-badge' }, POSITION_SHORT[player.pos]),
      h('span', { class: 'player-main' }, h('strong', {}, player.name), h('span', { class: 'muted small' }, `${year - player.born} р. · рейтинг ${overall(player)}`)),
      h('span', { class: 'btn-inline' }, 'Продовжити'))));
}

function offersCard(game, review, paint) {
  if (!review.offers.length) return null;
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, review.sacked ? 'Обери новий клуб' : 'Пропозиції роботи'),
    review.offers.map((id) => {
      const club = game.clubs[id];
      const league = game.leagues[club.leagueId];
      const selected = review.newClubId === id;
      return h('button', { class: selected ? 'player-row selected' : 'player-row', 'aria-pressed': String(selected),
        onClick: () => { review.newClubId = selected && !review.sacked ? null : id; paint(); } },
        clubBadge(club, 32),
        h('span', { class: 'player-main' }, h('strong', {}, club.name),
          h('span', { class: 'muted small' }, `${COUNTRY_BY_ID[club.country].flag} ${league.name}`)),
        selected ? h('strong', { class: 'text-good' }, '✓') : stars(ratingToHalfStars(club.level), 'stars-sm'));
    }),
    review.sacked ? null : h('p', { class: 'muted small card-note' }, review.newClubId ? 'Перейдеш у новий клуб з початком сезону.' : 'Можна залишитися — просто не обирай нічого.'));
}

function championsCard(game) {
  const rows = Object.values(game.leagues).filter((league) => league.tier === 1)
    .map((league) => ({ league, club: game.clubs[standings(game, league.id)[0].clubId] }));
  const cups = ['ucl', 'uel', 'uecl'].map((id) => game.competitions?.[id]).filter((comp) => comp?.winner);
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, 'Чемпіони та єврокубки'),
    [...cups.map((comp) => ({ title: comp.name, club: game.clubs[comp.winner] })),
      ...rows.map(({ league, club }) => ({ title: `${COUNTRY_BY_ID[league.country].flag} ${league.name}`, club }))]
      .map(({ title, club }) => h('div', { class: 'player-row' }, clubBadge(club, 24),
        h('span', { class: 'player-main' }, h('strong', {}, club.name), h('span', { class: 'muted small' }, title)))));
}

function startButton(game, review) {
  const ready = canStartNewSeason(game);
  return h('button', {
    class: 'btn btn-primary btn-block', disabled: !ready,
    onClick: async (event) => {
      event.currentTarget.disabled = true;
      event.currentTarget.textContent = 'Готуємо новий сезон…';
      await new Promise((resolve) => setTimeout(resolve, 20));
      try {
        startNewSeason(game);
        await persist();
        toast(`Сезон ${formatSeason(game.season.startYear)}`);
        navigate('/club');
      } catch (error) {
        notifyError(error);
      }
    },
  }, ready ? `Почати сезон ${formatSeason(review.year + 1)}` : 'Спершу обери клуб');
}

// Manager career: past seasons and trophies.
export function renderHistory(game) {
  const history = [...(game.history || [])].reverse();
  const trophies = game.manager.trophies || [];
  return [
    h('section', { class: 'card' },
      h('h2', { class: 'card-heading' }, `Кар'єра: ${game.manager.name}`),
      h('p', { class: 'muted small' }, `Трофеїв: ${trophies.length} · сезонів: ${history.length} · репутація ${game.manager.reputation}`)),
    history.length ? h('section', { class: 'card card-flush' },
      history.map((row) => h('div', { class: 'player-row' }, clubBadge(game.clubs[row.clubId], 28),
        h('span', { class: 'player-main' },
          h('strong', {}, `${formatSeason(row.year)} · ${game.clubs[row.clubId].name}`),
          h('span', { class: 'muted small' }, [row.left ? `пішов ${formatDate(row.left, true)} (${row.position} місце)` : `${row.position} місце, ${game.leagues[row.leagueId]?.name || ''}`,
            row.promoted ? 'підвищення' : '', row.relegated ? 'виліт' : '', ...row.trophies.map((t) => `🏆 ${t}`)].filter(Boolean).join(' · ')))))) : h('p', { class: 'muted' }, 'Перший сезон ще триває.'),
  ];
}
