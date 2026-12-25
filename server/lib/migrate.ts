import { type ModelAttributes, type ModelStatic, DataTypes as T } from 'sequelize';
import { Comment, DifficultyLevel, db, Gender, NotificationType, Occupation, Tech } from '../models/index.ts';
import { NOTIFICATION_TYPES } from './notify.ts';

const LOOKUPS: [ModelStatic<Gender | Occupation | DifficultyLevel | Tech>, string[]][] = [
  [Gender, ['Female', 'Male', 'Other']],
  [
    Occupation,
    [
      'Student',
      'Frontend Developer',
      'Backend Developer',
      'Full Stack Developer',
      'Designer',
      'QA Engineer',
      'Other',
    ],
  ],
  [DifficultyLevel, ['Easy', 'Medium', 'Hard']],
  [
    Tech,
    'HTML,CSS,JavaScript,TypeScript,React,Vue,Angular,Node.js,Express,Python,Flask,C#,.NET,Java,MySQL,PostgreSQL,MongoDB,Redis,WebSockets,Docker'.split(
      ',',
    ),
  ],
];

/** Version 1 stored comments as draft-js JSON. Returns the plain text, or null if it isn't that format. */
export function draftToText(value: string): string | null {
  if (!value.startsWith('{')) return null;
  try {
    const { blocks } = JSON.parse(value) as { blocks?: { text?: unknown }[] };
    if (!Array.isArray(blocks) || !blocks.every((b) => typeof b.text === 'string')) return null;
    return (
      blocks
        .map((b) => b.text)
        .join('\n')
        .trim() || '(empty comment)'
    );
  } catch {
    return null;
  }
}

/**
 * Brings an empty database, or one from version 1, up to date. Safe to run again.
 * Only adds or widens: no table or column is dropped.
 */
export async function migrate(): Promise<void> {
  const qi = db.getQueryInterface();
  await db.sync();

  const addMissing = async (table: string, columns: ModelAttributes) => {
    const existing = await qi.describeTable(table);
    for (const [name, spec] of Object.entries(columns)) {
      if (!existing[name]) await qi.addColumn(table, name, spec);
    }
  };
  await addMissing('users', {
    bio: { type: T.STRING(300) },
    github_url: { type: T.STRING(255) },
    session_version: { type: T.INTEGER, allowNull: false, defaultValue: 0 },
  });
  await addMissing('projects', { estimated_hours: { type: T.INTEGER } });
  await addMissing('build_steps', { done_at: { type: T.DATE } });

  // SQLite does not enforce lengths, and changing a column there rebuilds the whole table.
  if (db.getDialect() === 'mysql') {
    await qi.changeColumn('projects', 'description', { type: T.STRING(2000), allowNull: true });
    await qi.changeColumn('comments', 'text', { type: T.STRING(2000), allowNull: false });
  }

  for (const [model, names] of LOOKUPS) {
    if ((await model.count()) === 0) await model.bulkCreate(names.map((name) => ({ name })));
  }
  for (const [name, { id, text }] of Object.entries(NOTIFICATION_TYPES)) {
    if (!(await NotificationType.findByPk(id))) await NotificationType.create({ id, name, text });
  }

  for (const comment of await Comment.findAll()) {
    const text = draftToText(comment.text);
    if (text) await comment.update({ text });
  }
}
