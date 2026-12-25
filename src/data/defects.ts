/**
 * Known data defects gate. Must remain empty (0 entries) for `validate-data` to pass.
 */
export interface DataDefect {
  cardId: string;
  issue: string;
}

export const DATA_DEFECTS: DataDefect[] = [];
