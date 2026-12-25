import { col, fn, Op, where } from 'sequelize';

/** Case-insensitive "contains" where % and _ have no special meaning, unlike LIKE. */
export const contains = (column: string, text: string) =>
  where(fn('instr', fn('lower', col(column)), text.toLowerCase()), Op.gt, 0);
