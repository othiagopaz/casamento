type Listed = { reserve: boolean };

/** The guests who are actually invited: totals, quotes and the home page count only these. */
export const mainList = <T extends Listed>(guests: T[]): T[] => guests.filter((guest) => !guest.reserve);

/** The guests waiting for a place on the main list. */
export const reserveList = <T extends Listed>(guests: T[]): T[] => guests.filter((guest) => guest.reserve);
