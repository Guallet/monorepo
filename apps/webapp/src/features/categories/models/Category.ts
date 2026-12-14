export type Category = {
  id: string;
  name: string;
  icon: string | null;
  colour: string | null;
  parentId: string | null;
};

export type AppCategory = {
  id: string;
  name: string;
  icon: string | null;
  colour: string | null;
  subCategories: AppCategory[];
};
