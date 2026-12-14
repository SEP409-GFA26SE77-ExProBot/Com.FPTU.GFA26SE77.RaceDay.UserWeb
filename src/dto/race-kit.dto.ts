export type ShirtSize = {
  size: string;
  chestWidth: number;
  shirtLength: number;
  sleeveLength: number;
};

export type Design = {
  name: string;
  description: string | null;
  imageUrl: string | null;
};

export type RaceKit = {
  shirt: (Design & {
    backImageUrl: string | null;
    availableSizes: ShirtSize[] | null;
  }) | null;
  bib: Design | null;
};
