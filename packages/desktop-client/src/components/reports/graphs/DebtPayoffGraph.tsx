import { useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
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
};

export function DebtPayoffGraph({ series, data }: DebtPayoffGraphProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const privacyMode = usePrivacyMode();
  const animationProps = useRechartsAnimation();

  return (
    <Container style={{ height: 380 }}>
      {(width, height) => (
        <AreaChart
          width={width}
          height={height}
          data={data}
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
          <Legend
            verticalAlign="bottom"
            wrapperStyle={{ color: theme.tableText, fontSize: 13 }}
          />
          <Tooltip
            isAnimationActive={false}
            formatter={(value, name) => [
              privacyMode ? '•••' : format(Number(value), 'financial'),
              String(name),
            ]}
            labelFormatter={label => t('Month: {{month}}', { month: label })}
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
  );
}
