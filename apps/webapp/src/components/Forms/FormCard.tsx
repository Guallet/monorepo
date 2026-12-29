import { Card, CardProps, Divider } from '@mantine/core';
import { Children, Fragment, ReactNode, isValidElement } from 'react';

interface FormCardProps extends CardProps {
  children: ReactNode;
}

/** White card holding `FormSection`s separated by hairlines. */
export function FormCard({ children, ...props }: Readonly<FormCardProps>) {
  const sections = Children.toArray(children).filter(isValidElement);

  return (
    <Card padding={0} {...props}>
      {sections.map((section, index) => (
        <Fragment key={section.key ?? index}>
          {index > 0 && <Divider />}
          <Card.Section m={0} p={{ base: 'md', sm: 'lg' }}>
            {section}
          </Card.Section>
        </Fragment>
      ))}
    </Card>
  );
}
