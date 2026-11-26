import type { Candidate, RankingMode } from '../../types/scheduling';
import { useTranslation } from 'react-i18next';

function hours(value: number): string {
  return `${Number(value.toFixed(1))}`;
}

/**
 * A candidate's load in the assign and "who else" lists: their hours in this plan this week
 * against their contract, then what they are ranked by - this shift's cost, or their fairness
 * points (weighted hours over the last 8 approved weeks plus this week, so not this week's
 * hours, hence not shown in hours).
 */
export function CandidateLoad({ candidate, rankingMode }: { candidate: Candidate; rankingMode: RankingMode }) {
  const { t } = useTranslation();
  const contract = candidate.contract_hours;
  const over = contract !== null && candidate.week_hours !== null && candidate.week_hours > contract.max;

  return (
    <>
      {candidate.week_hours !== null && (
        <span
          className={`font-semibold tabular-nums ${over ? 'text-rose-600' : 'text-slate-600'}`}
          title={t('scheduling.candidate.week_hours_title')}
        >
          {hours(candidate.week_hours)}
          {contract &&
            ` / ${
              contract.min !== null && contract.min !== contract.max
                ? `${hours(contract.min)}–${hours(contract.max)}`
                : hours(contract.max)
            }`}{' '}
          {t('common.hours_short')}
        </span>
      )}
      {candidate.score !== null &&
        (rankingMode === 'cost' ? (
          <span className="tabular-nums" title={t('scheduling.candidate.cost_title')}>
            €{candidate.score.toFixed(2)}
          </span>
        ) : (
          <span
            className="tabular-nums text-slate-400"
            title={t('scheduling.candidate.fairness_title')}
          >
            <i className="fa-solid fa-scale-balanced mr-1" />
            {t('scheduling.candidate.points', { count: Math.round(candidate.score) })}
          </span>
        ))}
    </>
  );
}
