import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { theme } from '@actual-app/components/theme';
import { css } from '@emotion/css';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { useRechartsAnimation } from '#components/reports/chart-theme';
import { Container } from '#components/reports/Container';
import { useFormat } from '#hooks/useFormat';
import { usePrivacyMode } from '#hooks/usePrivacyMode';

/** Saturated, clearly distinct colors so each debt is easy to tell apart. */
export const DEBT_COLORS = [
  '#1f77b4',
  '#d62728',
  '#2ca02c',
  '#ff7f0e',
  '#9467bd',
  '#8c564b',
  '#e377c2',
  '#17becf',
  '#bcbd22',
  '#393b79',
];

export function debtColor(index: number) {
  return DEBT_COLORS[index % DEBT_COLORS.length];
}

export type DebtPayoffSeries = { id: string; name: string; color: string };
export type DebtPayoffPoint = { month: string } & Record<
  string,
  number | string
>;

type DebtPayoffGraphProps = {
  series: DebtPayoffSeries[];
  data: DebtPayoffPoint[];
  /** Sets the accounts' balances to those of a month; click the chart to pick one */
  onApplyBalances?: (point: DebtPayoffPoint) => Promise<void>;
};

function Swatch({ color }: { color: string }) {
  return (
    <span
      style={{
        display: 'inline-block',
        width: 10,
        height: 10,
        borderRadius: 2,
        marginRight: 6,
        flexShrink: 0,
        backgroundColor: color,
      }}
    />
  );
}

/** What each debt still owes in the hovered month. */
function BalancesTooltip({
  point,
  series,
}: {
  point: DebtPayoffPoint;
  series: DebtPayoffSeries[];
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const privacyMode = usePrivacyMode();
  const money = (v: number) => (privacyMode ? '•••' : format(v, 'financial'));

  const owed = series.filter(s => Number(point[s.id]) > 0);
  const total = owed.reduce((sum, s) => sum + Number(point[s.id]), 0);
  const rowStyle = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 20,
    lineHeight: 1.5,
  } as const;

  return (
    <div
      className={css({
        pointerEvents: 'none',
        borderRadius: 4,
        boxShadow: '0 1px 6px rgba(0, 0, 0, .20)',
        backgroundColor: theme.menuBackground,
        color: theme.menuItemText,
        fontSize: 13,
        padding: 10,
      })}
    >
      <div style={{ fontWeight: 700, marginBottom: 4 }}>
        {t('Month: {{month}}', { month: point.month })}
      </div>
      {owed.map(s => (
        <div key={s.id} style={rowStyle}>
          <span style={{ display: 'flex', alignItems: 'center' }}>
            <Swatch color={s.color} />
            {s.name}
          </span>
          <span>{money(Number(point[s.id]))}</span>
        </div>
      ))}
      <div style={{ ...rowStyle, fontWeight: 700, marginTop: 4 }}>
        <span>
          <Trans>Total</Trans>
        </span>
        <span>{money(total)}</span>
      </div>
    </div>
  );
}

export function DebtPayoffGraph({
  series,
  data,
  onApplyBalances,
}: DebtPayoffGraphProps) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const pickedPoint = picked != null ? data[picked] : undefined;
  const format = useFormat();
  const privacyMode = usePrivacyMode();
  const animationProps = useRechartsAnimation();

  return (
    <>
      <Container style={{ height: 380 }}>
        {(width, height) => (
          <AreaChart
            width={width}
            height={height}
            data={data}
            onClick={state => {
              const i = Number(state?.activeTooltipIndex);
              if (Number.isInteger(i) && i > 0) {
                setPicked(i);
                setConfirming(false);
              }
            }}
            margin={{ top: 10, right: 10, left: 10, bottom: 10 }}
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fill: theme.tableText, fontSize: 13 }}
              tickLine={{ stroke: theme.tableText }}
              minTickGap={30}
            />
            <YAxis
              tickFormatter={value =>
                privacyMode ? '•••' : format(value, 'financial-no-decimals')
              }
              tick={{ fill: theme.tableText, fontSize: 13 }}
              tickLine={{ stroke: theme.tableText }}
              width={80}
            />
            {/* The default legend and popout are colored like the area
              outlines, which match the background */}
            <Legend
              verticalAlign="bottom"
              content={() => (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    columnGap: 16,
                    color: theme.tableText,
                    fontSize: 13,
                  }}
                >
                  {series.map(s => (
                    <span
                      key={s.id}
                      style={{ display: 'flex', alignItems: 'center' }}
                    >
                      <Swatch color={s.color} />
                      {s.name}
                    </span>
                  ))}
                </div>
              )}
            />
            <Tooltip
              isAnimationActive={false}
              // Above the legend when the list is taller than the chart
              wrapperStyle={{ zIndex: 1000 }}
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <BalancesTooltip
                    point={payload[0].payload as DebtPayoffPoint}
                    series={series}
                  />
                ) : null
              }
            />
            {series.map(s => (
              <Area
                key={s.id}
                type="monotone"
                stackId="debt"
                dataKey={s.id}
                name={s.name}
                stroke={theme.tableBackground}
                strokeWidth={1}
                fill={s.color}
                fillOpacity={0.95}
                {...animationProps}
              />
            ))}
          </AreaChart>
        )}
      </Container>
      {onApplyBalances && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            marginTop: 8,
            color: theme.tableText,
            fontSize: 13,
          }}
        >
          {!pickedPoint ? (
            <span style={{ color: theme.pageTextSubdued }}>
              <Trans>
                Click a month on the chart to set the account balances to it.
              </Trans>
            </span>
          ) : confirming ? (
            <>
              <span>
                {t(
                  'Add a balance adjustment to each account so its balance is as projected for {{month}}?',
                  { month: pickedPoint.month },
                )}
              </span>
              <Button
                variant="primary"
                isDisabled={busy}
                onPress={async () => {
                  setBusy(true);
                  try {
                    await onApplyBalances(pickedPoint);
                  } finally {
                    setBusy(false);
                    setConfirming(false);
                  }
                }}
              >
                <Trans>Confirm</Trans>
              </Button>
              <Button isDisabled={busy} onPress={() => setConfirming(false)}>
                <Trans>Cancel</Trans>
              </Button>
            </>
          ) : (
            <Button onPress={() => setConfirming(true)}>
              {t('Set account balances to {{month}}', {
                month: pickedPoint.month,
              })}
            </Button>
          )}
        </div>
      )}
    </>
  );
}
