import { transactionsQueryFilterSchema } from './transaction.query';

describe('transactionsQueryFilterSchema', () => {
  it('reads page and pageSize from query-string values', () => {
    expect(
      transactionsQueryFilterSchema.parse({ page: '3', pageSize: '200' }),
    ).toMatchObject({ page: 3, pageSize: 200 });
  });

  it('falls back to page 1 and 50 rows when they are missing', () => {
    expect(transactionsQueryFilterSchema.parse({})).toMatchObject({
      page: 1,
      pageSize: 50,
    });
  });

  it('falls back for invalid values', () => {
    expect(
      transactionsQueryFilterSchema.parse({ page: '0', pageSize: 'abc' }),
    ).toMatchObject({ page: 1, pageSize: 50 });
    expect(
      transactionsQueryFilterSchema.parse({ page: '1.5', pageSize: '2.5' }),
    ).toMatchObject({ page: 1, pageSize: 50 });
  });

  it('does not allow more than 1000 rows a page', () => {
    expect(
      transactionsQueryFilterSchema.parse({ pageSize: '5000' }),
    ).toMatchObject({ pageSize: 50 });
    expect(
      transactionsQueryFilterSchema.parse({ pageSize: '1000' }),
    ).toMatchObject({ pageSize: 1000 });
  });
});
