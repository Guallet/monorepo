import { useState } from 'react';
import { Badge, Box, Collapse, UnstyledButton } from '@mantine/core';
import { Icon, IconChevronDown } from '@tabler/icons-react';
import { useNavigate } from '@tanstack/react-router';
import classes from './NavbarLinksGroup.module.css';

interface LinksGroupProps {
  icon: Icon;
  label: string;
  link?: string;
  badge?: number;
  subLinks?: { label: string; link: string }[];
  /** The most specific menu link matching the current route. */
  activeLink: string | null;
  onItemSelected: () => void;
}

export function LinksGroup({
  icon: Icon,
  label,
  link,
  badge,
  subLinks,
  activeLink,
  onItemSelected,
}: Readonly<LinksGroupProps>) {
  const hasLinks = Array.isArray(subLinks) && subLinks.length > 0;
  const navigate = useNavigate();

  const isDirectlyActive = !!link && link === activeLink;
  const hasActiveSub =
    hasLinks && subLinks.some((sub) => sub.link === activeLink);

  const [manuallyOpened, setManuallyOpened] = useState(false);
  const opened = manuallyOpened || hasActiveSub;

  return (
    <>
      <UnstyledButton
        className={classes.control}
        data-active={isDirectlyActive || hasActiveSub || undefined}
        aria-current={isDirectlyActive ? 'page' : undefined}
        aria-expanded={hasLinks ? opened : undefined}
        onClick={() => {
          if (hasLinks) {
            setManuallyOpened((isOpened) => !isOpened);
          } else if (link) {
            navigate({ to: link });
            onItemSelected();
          }
        }}
      >
        <Icon className={classes.icon} stroke={1.5} />
        <Box style={{ flex: 1 }}>{label}</Box>
        {!!badge && badge > 0 && (
          <Badge
            size="sm"
            variant="filled"
            radius="xl"
            className={classes.badge}
          >
            {badge > 99 ? '99+' : badge}
          </Badge>
        )}
        {hasLinks && (
          <IconChevronDown
            className={classes.chevron}
            stroke={1.5}
            data-opened={opened || undefined}
          />
        )}
      </UnstyledButton>
      {hasLinks && (
        <Collapse expanded={opened}>
          <Box className={classes.subLinksContainer}>
            {subLinks.map((sub) => {
              const isSubActive = sub.link === activeLink;
              return (
                <UnstyledButton
                  key={sub.link}
                  className={classes.subLink}
                  data-active={isSubActive || undefined}
                  aria-current={isSubActive ? 'page' : undefined}
                  onClick={() => {
                    navigate({ to: sub.link });
                    onItemSelected();
                  }}
                >
                  {sub.label}
                </UnstyledButton>
              );
            })}
          </Box>
        </Collapse>
      )}
    </>
  );
}
