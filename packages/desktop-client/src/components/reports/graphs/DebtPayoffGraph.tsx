import { useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import {
  getColorScale,
  useRechartsAnimation,
} from '#components/reports/chart-theme';
import { Container } from '#components/reports/Container';
import { useFormat } from '#hooks/useFormat';
import { usePrivacyMode } from '#hooks/usePrivacyMode';

export type DebtPayoffSeries = { id: string; name: string };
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
  const colors = getColorScale('qualitative');

  return (
    <Container style={{ height: 320 }}>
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
            tick={{ fill: theme.reportsLabel, fontSize: 12 }}
            tickLine={{ stroke: theme.reportsLabel }}
            minTickGap={30}
          />
          <YAxis
            tickFormatter={value =>
              privacyMode ? '•••' : format(value, 'financial-no-decimals')
            }
            tick={{ fill: theme.reportsLabel, fontSize: 12 }}
            tickLine={{ stroke: theme.reportsLabel }}
            width={80}
          />
          <Tooltip
            isAnimationActive={false}
            formatter={(value, name) => [
              privacyMode ? '•••' : format(Number(value), 'financial'),
              String(name),
            ]}
            labelFormatter={label => t('Month: {{month}}', { month: label })}
          />
          {series.map((s, i) => (
            <Area
              key={s.id}
              type="monotone"
              stackId="debt"
              dataKey={s.id}
              name={s.name}
              stroke={colors[i % colors.length]}
              fill={colors[i % colors.length]}
              fillOpacity={0.6}
              {...animationProps}
            />
          ))}
        </AreaChart>
      )}
    </Container>
  );
}
