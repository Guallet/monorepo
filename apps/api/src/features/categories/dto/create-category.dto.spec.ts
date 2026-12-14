import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateCategoryDto } from './create-category.dto';

const options = { whitelist: true, forbidNonWhitelisted: true };

const validBody = {
  name: 'Groceries',
  icon: 'IconShoppingCart',
  colour: '#00aa00',
  parentId: null,
};

async function errorsFor(body: Record<string, unknown>) {
  const errors = await validate(
    plainToInstance(CreateCategoryDto, body),
    options,
  );
  return errors.map((error) => error.property);
}

describe('CreateCategoryDto validation', () => {
  it('accepts a category with an icon and a colour', async () => {
    expect(await errorsFor(validBody)).toEqual([]);
  });

  it('accepts a root category without parentId', async () => {
    const body: Record<string, unknown> = { ...validBody };
    delete body.parentId;
    expect(await errorsFor(body)).toEqual([]);
  });

  it.each(['icon', 'colour'])('rejects a missing %s', async (field) => {
    const body: Record<string, unknown> = { ...validBody };
    delete body[field];
    expect(await errorsFor(body)).toEqual([field]);
  });

  it.each(['icon', 'colour'])('rejects a null %s', async (field) => {
    expect(await errorsFor({ ...validBody, [field]: null })).toEqual([field]);
  });

  it.each(['icon', 'colour'])('rejects an empty %s', async (field) => {
    expect(await errorsFor({ ...validBody, [field]: '' })).toEqual([field]);
  });
});
