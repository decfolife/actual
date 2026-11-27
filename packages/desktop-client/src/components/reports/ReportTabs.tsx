import { useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgCheveronDown } from '@actual-app/components/icons/v1';
import { Menu } from '@actual-app/components/menu';
import { Popover } from '@actual-app/components/popover';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { Link } from '#components/common/Link';
import { useNavigate } from '#hooks/useNavigate';

const tabStyle = {
  padding: '5px 11px',
  borderRadius: 3,
  textDecoration: 'none',
  whiteSpace: 'nowrap',
  fontWeight: 600,
  color: theme.tableText,
} as const;

/** Tabs for moving from one report to another. */
export function ReportTabs({ current }: { current: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const moreRef = useRef<HTMLButtonElement>(null);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const tabs = [
    { path: '/reports/debt-payoff', title: t('Debt Payoff') },
    { path: '/reports', title: t('Dashboard') },
    { path: '/reports/net-worth', title: t('Net Worth') },
    { path: '/reports/cash-flow', title: t('Cash Flow') },
    { path: '/reports/spending', title: t('Spending') },
  ];
  // Less-used reports, in the "More" menu
  const moreTabs = [
    { path: '/reports/calendar', title: t('Calendar') },
    { path: '/reports/age-of-money', title: t('Age of Money') },
    { path: '/reports/custom', title: t('Custom') },
  ];

  return (
    <View
      role="navigation"
      aria-label={t('Reports')}
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'flex-end',
        gap: 2,
        padding: 2,
        borderRadius: 5,
        border: `1px solid ${theme.tableBorder}`,
        backgroundColor: theme.tableBackground,
      }}
    >
      {tabs.map(tab => (
        <Link
          key={tab.path}
          variant="internal"
          to={tab.path}
          isExactPathMatch
          style={{
            ...tabStyle,
            ':hover': { backgroundColor: theme.tableRowBackgroundHover },
            ...(tab.path === current && {
              color: theme.sidebarItemTextSelected,
              backgroundColor: theme.sidebarItemBackgroundSelected,
              ':hover': {
                backgroundColor: theme.sidebarItemBackgroundSelected,
              },
            }),
          }}
        >
          {tab.title}
        </Link>
      ))}
      <Button
        ref={moreRef}
        variant="bare"
        style={{ ...tabStyle, gap: 4 }}
        onPress={() => setIsMoreOpen(true)}
      >
        <Trans>More</Trans>
        <SvgCheveronDown style={{ width: 12, height: 12 }} />
      </Button>
      <Popover
        triggerRef={moreRef}
        placement="bottom end"
        isOpen={isMoreOpen}
        onOpenChange={() => setIsMoreOpen(false)}
      >
        <Menu
          onMenuSelect={path => {
            setIsMoreOpen(false);
            void navigate(path);
          }}
          items={moreTabs.map(tab => ({ name: tab.path, text: tab.title }))}
        />
      </Popover>
    </View>
  );
}
